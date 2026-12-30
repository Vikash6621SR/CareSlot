package com.careslot.booking.service;

import com.careslot.booking.dto.BookingDtos.*;
import com.careslot.booking.dto.ReminderDtos.ReminderSummary;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ConflictException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.*;
import com.careslot.booking.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final ProviderRepository providerRepository;
    private final ServiceRepository serviceRepository;
    private final UserRepository userRepository;
    private final ReminderRepository reminderRepository;
    private final SlotGenerationService slotGenerationService;
    private final SettingsService settingsService;
    private final EmailService emailService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final Clock clock;

    @Value("${app.reminders.max-attempts:3}")
    private int reminderMaxAttempts = 3;

    /**
     * Creates a booking atomically with double-booking prevention:
     * 1. Locks the provider row via SELECT ... FOR UPDATE (PESSIMISTIC_WRITE).
     * 2. Validates the slot falls within working hours, not in a break or time off.
     * 3. Checks for any overlapping CONFIRMED booking for the same provider.
     * 4. Inserts the booking and schedules idempotent 24h & 1h reminders.
     */
    @Transactional
    public BookingResponse createBooking(CreateBookingRequest request, UserPrincipal principal) {
        User customer = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Step 1: Pessimistic write lock on the provider row
        Provider provider = providerRepository.findByIdForUpdate(request.providerId())
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + request.providerId()));

        if (!Boolean.TRUE.equals(provider.getActive())) {
            throw new BadRequestException("Selected provider is not currently accepting bookings.");
        }

        ServiceItem service = serviceRepository.findById(request.serviceId())
                .orElseThrow(() -> new ResourceNotFoundException("Service not found: " + request.serviceId()));

        if (!Boolean.TRUE.equals(service.getActive())) {
            throw new BadRequestException("Selected service is not currently active.");
        }

        boolean offersService = provider.getServices().stream()
                .anyMatch(s -> s.getId().equals(service.getId()));
        if (!offersService) {
            throw new BadRequestException("Selected provider does not offer this service.");
        }

        Instant startAt = request.startAt();
        Instant endAt = startAt.plus(Duration.ofMinutes(service.getDurationMinutes()));

        // Step 2: Validate schedule (future, working hours, breaks, time-off)
        slotGenerationService.validateWithinProviderSchedule(provider.getId(), startAt, endAt);

        // Step 3: Check overlap inside the locked transaction
        if (bookingRepository.existsOverlappingConfirmed(provider.getId(), startAt, endAt, null)) {
            throw new ConflictException("This time slot is already booked. Please choose another available slot.");
        }

        // Step 4: Save booking as PENDING_PAYMENT (slot is held safely under lock while customer pays)
        Booking booking = Booking.builder()
                .provider(provider)
                .service(service)
                .customer(customer)
                .startAt(startAt)
                .endAt(endAt)
                .status(BookingStatus.PENDING_PAYMENT)
                .paymentStatus(PaymentStatus.UNPAID)
                .totalPrice(service.getPrice())
                .notes(request.notes() != null ? request.notes().trim() : null)
                .build();
        Booking saved = bookingRepository.save(booking);

        AppSettings settings = settingsService.getEntity();
        return toResponse(saved, List.of(), settings.getCancellationWindowHours(), clock.instant());
    }

    @Transactional
    public BookingResponse rescheduleBooking(Long bookingId, RescheduleBookingRequest request, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        assertCanModify(booking, principal);

        if (booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.PENDING_SCHEDULE) {
            throw new BadRequestException("Only paid or confirmed bookings can be rescheduled.");
        }

        AppSettings settings = settingsService.getEntity();
        Instant now = clock.instant();
        enforcePolicyWindow(booking, principal, settings.getCancellationWindowHours(), now, "reschedule");

        // Lock provider row before checking new slot overlap
        providerRepository.findByIdForUpdate(booking.getProvider().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));

        Instant newStart = request.newStartAt();
        Instant newEnd = newStart.plus(Duration.ofMinutes(booking.getService().getDurationMinutes()));

        slotGenerationService.validateWithinProviderSchedule(booking.getProvider().getId(), newStart, newEnd);

        if (bookingRepository.existsOverlappingConfirmed(booking.getProvider().getId(), newStart, newEnd, booking.getId())) {
            throw new ConflictException("The new time slot conflicts with an existing booking.");
        }

        booking.setStartAt(newStart);
        booking.setEndAt(newEnd);
        if (request.notes() != null) {
            booking.setNotes(request.notes().trim());
        }
        Booking saved = bookingRepository.save(booking);

        // Reset reminders cleanly for the new appointment time
        List<Reminder> reminders = upsertRemindersForBooking(saved, now);
        notificationService.notify(
                saved.getCustomer(),
                "Appointment Rescheduled",
                saved.getService().getName() + " (#" + saved.getId() + ") moved to " + newStart + " (UTC).",
                "INFO"
        );
        return toResponse(saved, reminders, settings.getCancellationWindowHours(), now);
    }

    @Transactional
    public BookingResponse cancelBooking(Long bookingId, CancelBookingRequest request, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        assertCanModify(booking, principal);

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new BadRequestException("This booking is already cancelled.");
        }
        if (booking.getStatus() == BookingStatus.COMPLETED) {
            throw new BadRequestException("Completed bookings cannot be cancelled.");
        }

        AppSettings settings = settingsService.getEntity();
        Instant now = clock.instant();
        enforcePolicyWindow(booking, principal, settings.getCancellationWindowHours(), now, "cancel");

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancellationReason(request != null && request.reason() != null ? request.reason().trim() : null);
        Booking saved = bookingRepository.save(booking);

        // Cancel all unsent reminders for this booking
        List<Reminder> reminders = reminderRepository.findByBookingIdOrderByScheduledForAsc(saved.getId());
        for (Reminder r : reminders) {
            if (r.getSentAt() == null && r.getStatus() != ReminderStatus.SENT) {
                r.setStatus(ReminderStatus.CANCELLED);
                reminderRepository.save(r);
            }
        }

        auditService.record(principal, "BOOKING_CANCELLED", "BOOKING", saved.getId(),
                saved.getCancellationReason() != null ? saved.getCancellationReason() : "Cancelled");
        notificationService.notify(
                saved.getCustomer(),
                "Appointment Cancelled",
                "Your booking #" + saved.getId() + " (" + saved.getService().getName() + ") has been cancelled.",
                "WARNING"
        );

        return toResponse(saved, reminders, settings.getCancellationWindowHours(), now);
    }

    @Transactional
    public BookingResponse updateStatus(Long bookingId, UpdateBookingStatusRequest request, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        boolean isAdmin = "ADMIN".equals(principal.getRole());
        boolean isAssignedProvider = "PROVIDER".equals(principal.getRole())
                && booking.getProvider().getUser().getId().equals(principal.getId());

        if (!isAdmin && !isAssignedProvider) {
            throw new AccessDeniedException("Only admins or the assigned provider can update booking status.");
        }

        booking.setStatus(request.status());
        Booking saved = bookingRepository.save(booking);

        List<Reminder> reminders = reminderRepository.findByBookingIdOrderByScheduledForAsc(saved.getId());
        if (request.status() != BookingStatus.CONFIRMED) {
            for (Reminder r : reminders) {
                if (r.getSentAt() == null && r.getStatus() != ReminderStatus.SENT) {
                    r.setStatus(ReminderStatus.CANCELLED);
                    reminderRepository.save(r);
                }
            }
        }

        AppSettings settings = settingsService.getEntity();
        return toResponse(saved, reminders, settings.getCancellationWindowHours(), clock.instant());
    }

    @Transactional
    public BookingResponse updateClinicalNotes(Long bookingId, UpdateClinicalNotesRequest request, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        boolean isAdmin = "ADMIN".equals(principal.getRole());
        boolean isAssignedProvider = "PROVIDER".equals(principal.getRole())
                && booking.getProvider().getUser().getId().equals(principal.getId());

        if (!isAdmin && !isAssignedProvider) {
            throw new AccessDeniedException("Only admins or the assigned doctor can update clinical notes.");
        }

        booking.setClinicalNotes(request.clinicalNotes() != null ? request.clinicalNotes().trim() : null);
        Booking saved = bookingRepository.save(booking);
        auditService.record(principal, "CLINICAL_NOTES_UPDATED", "BOOKING", saved.getId(),
                "Clinical notes updated (encrypted at rest when APP_ENCRYPTION_KEY is configured).");
        List<Reminder> reminders = reminderRepository.findByBookingIdOrderByScheduledForAsc(saved.getId());
        AppSettings settings = settingsService.getEntity();
        return toResponse(saved, reminders, settings.getCancellationWindowHours(), clock.instant());
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(UserPrincipal principal) {
        List<Booking> bookings = bookingRepository.findByCustomerIdWithDetails(principal.getId());
        return mapBookingsWithReminders(bookings);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getProviderBookings(UserPrincipal principal) {
        Provider provider = providerRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Provider profile not found for current user."));
        List<Booking> bookings = bookingRepository.findByProviderIdWithDetails(provider.getId());
        return mapBookingsWithReminders(bookings);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getAllBookings() {
        List<Booking> bookings = bookingRepository.findAllWithDetails();
        return mapBookingsWithReminders(bookings);
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(Long bookingId, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));
        assertCanView(booking, principal);
        List<Reminder> reminders = reminderRepository.findByBookingIdOrderByScheduledForAsc(bookingId);
        return toResponse(booking, reminders, settingsService.getEntity().getCancellationWindowHours(), clock.instant());
    }

    /**
     * Creates or resets REMINDER_24H and REMINDER_1H rows for a booking.
     * Reuses existing rows (if rescheduled) to respect uk_reminders_booking_type.
     */
    List<Reminder> upsertRemindersForBooking(Booking booking, Instant now) {
        Map<ReminderType, Reminder> existing = reminderRepository.findByBookingIdOrderByScheduledForAsc(booking.getId())
                .stream()
                .collect(Collectors.toMap(Reminder::getType, r -> r));

        upsertSingleReminder(booking, ReminderType.REMINDER_24H, booking.getStartAt().minus(Duration.ofHours(24)), existing, now);
        upsertSingleReminder(booking, ReminderType.REMINDER_1H, booking.getStartAt().minus(Duration.ofHours(1)), existing, now);

        return reminderRepository.findByBookingIdOrderByScheduledForAsc(booking.getId());
    }

    private void upsertSingleReminder(Booking booking, ReminderType type, Instant scheduledFor,
                                      Map<ReminderType, Reminder> existing, Instant now) {
        Reminder reminder = existing.get(type);
        boolean inFuture = scheduledFor.isAfter(now);

        if (reminder == null) {
            reminder = Reminder.builder()
                    .booking(booking)
                    .type(type)
                    .scheduledFor(scheduledFor)
                    .attempts(0)
                    .maxAttempts(reminderMaxAttempts)
                    .status(inFuture ? ReminderStatus.PENDING : ReminderStatus.CANCELLED)
                    .lastError(inFuture ? null : "Booked within the reminder window; skipped.")
                    .build();
        } else {
            reminder.setScheduledFor(scheduledFor);
            reminder.setSentAt(null);
            reminder.setAttempts(0);
            reminder.setMaxAttempts(reminderMaxAttempts);
            reminder.setStatus(inFuture ? ReminderStatus.PENDING : ReminderStatus.CANCELLED);
            reminder.setLastError(inFuture ? null : "Rescheduled within the reminder window; skipped.");
        }
        reminderRepository.save(reminder);
    }

    private void enforcePolicyWindow(Booking booking, UserPrincipal principal, int policyHours, Instant now, String action) {
        if ("ADMIN".equals(principal.getRole())) {
            return; // Business owner can override the cutoff window
        }
        Duration timeUntil = Duration.between(now, booking.getStartAt());
        if (timeUntil.compareTo(Duration.ofHours(policyHours)) < 0) {
            throw new BadRequestException(String.format(
                    "Changes are not allowed within %d hour(s) of the appointment. Unable to %s this booking.",
                    policyHours, action
            ));
        }
    }

    private void assertCanView(Booking booking, UserPrincipal principal) {
        if ("ADMIN".equals(principal.getRole())) return;
        if (booking.getCustomer().getId().equals(principal.getId())) return;
        if (booking.getProvider().getUser().getId().equals(principal.getId())) return;
        throw new AccessDeniedException("You do not have access to this booking.");
    }

    private void assertCanModify(Booking booking, UserPrincipal principal) {
        if ("ADMIN".equals(principal.getRole())) return;
        if (booking.getCustomer().getId().equals(principal.getId())) return;
        throw new AccessDeniedException("Only the customer who booked this appointment or an admin can modify it.");
    }

    private List<BookingResponse> mapBookingsWithReminders(List<Booking> bookings) {
        int policyHours = settingsService.getEntity().getCancellationWindowHours();
        Instant now = clock.instant();
        return bookings.stream()
                .map(b -> toResponse(b, reminderRepository.findByBookingIdOrderByScheduledForAsc(b.getId()), policyHours, now))
                .toList();
    }

    public BookingResponse toResponsePublic(Booking b, List<Reminder> reminders, int policyHours, Instant now) {
        return toResponse(b, reminders, policyHours, now);
    }

    public static String formatDoctorAccount(Provider p) {
        if (p.getUpiId() != null && !p.getUpiId().isBlank()) {
            return p.getBankName() != null && p.getAccountLast4() != null
                    ? p.getUpiId() + " (" + p.getBankName() + " ••••" + p.getAccountLast4() + ")"
                    : p.getUpiId();
        }
        if (p.getBankName() != null && !p.getBankName().isBlank()) {
            return p.getBankName() + (p.getAccountLast4() != null ? " ••••" + p.getAccountLast4() : "");
        }
        return p.getUser().getName() + " Clinic Account";
    }

    private BookingResponse toResponse(Booking b, List<Reminder> reminders, int policyHours, Instant now) {
        boolean canModify = (b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.PENDING_SCHEDULE || b.getStatus() == BookingStatus.PENDING_PAYMENT)
                && Duration.between(now, b.getStartAt()).compareTo(Duration.ofHours(policyHours)) >= 0;

        String accountSummary = formatDoctorAccount(b.getProvider());

        List<ReminderSummary> reminderSummaries = reminders.stream()
                .map(r -> new ReminderSummary(r.getId(), r.getType(), r.getScheduledFor(), r.getSentAt(), r.getAttempts(), r.getStatus()))
                .toList();

        return new BookingResponse(
                b.getId(),
                b.getProvider().getId(),
                b.getProvider().getUser().getName(),
                b.getProvider().getSpecialty(),
                b.getService().getId(),
                b.getService().getName(),
                b.getService().getDurationMinutes(),
                b.getCustomer().getId(),
                b.getCustomer().getName(),
                b.getCustomer().getEmail(),
                b.getStartAt(),
                b.getEndAt(),
                b.getStatus(),
                b.getPaymentStatus(),
                b.getTransactionRef(),
                accountSummary,
                b.getProvider().getAssistantName(),
                b.getTotalPrice(),
                b.getNotes(),
                b.getClinicalNotes(),
                b.getCancellationReason(),
                b.getCreatedAt(),
                b.getUpdatedAt(),
                canModify,
                reminderSummaries
        );
    }
}
