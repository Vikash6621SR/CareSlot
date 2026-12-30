package com.careslot.booking.service;

import com.careslot.booking.dto.BookingDtos.BookingResponse;
import com.careslot.booking.dto.PaymentDtos.*;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ConflictException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.BookingRepository;
import com.careslot.booking.repository.PaymentRepository;
import com.careslot.booking.repository.ProviderRepository;
import com.careslot.booking.repository.ReminderRepository;
import com.careslot.booking.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Payment flow:
 *   1. createOrder: the server computes the amount from the booking and asks Razorpay for an order.
 *   2. The browser opens Razorpay Checkout with that order and returns a signed result.
 *   3. verifyAndRecordPayment: the server checks the signature before marking the booking PAID.
 *
 * The client never supplies the amount or the payment status.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final ProviderRepository providerRepository;
    private final ReminderRepository reminderRepository;
    private final SlotGenerationService slotGenerationService;
    private final BookingService bookingService;
    private final SettingsService settingsService;
    private final EmailService emailService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final RazorpayGateway gateway;
    private final Clock clock;

    @Transactional
    public CreateOrderResponse createOrder(Long bookingId, UserPrincipal principal) {
        Booking booking = loadBookingForPayer(bookingId, principal);

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new BadRequestException("Cannot pay for a cancelled booking.");
        }
        if (booking.getPaymentStatus() == PaymentStatus.PAID) {
            throw new BadRequestException("This booking is already paid.");
        }

        // Price comes from the database, never from the request.
        long amountPaise = booking.getTotalPrice().movePointRight(2).longValueExact();
        String orderId = gateway.createOrder(amountPaise, "CSL-" + bookingId);

        booking.setGatewayOrderId(orderId);
        bookingRepository.save(booking);

        return new CreateOrderResponse(orderId, amountPaise, "INR", gateway.keyId());
    }

    @Transactional
    public PaymentResponse verifyAndRecordPayment(Long bookingId, VerifyPaymentRequest req, UserPrincipal principal) {
        Booking booking = loadBookingForPayer(bookingId, principal);

        // Idempotent: a repeated callback returns the existing record and does not charge twice.
        if (booking.getPaymentStatus() == PaymentStatus.PAID) {
            return paymentRepository.findTopByBookingIdOrderByPaidAtDesc(bookingId)
                    .map(this::toPaymentResponse)
                    .orElseThrow(() -> new BadRequestException("This booking is already paid."));
        }

        // The order must be the one this server created for this booking.
        if (booking.getGatewayOrderId() == null
                || !booking.getGatewayOrderId().equals(req.razorpayOrderId())) {
            throw new BadRequestException("Payment does not match this booking.");
        }

        gateway.verifySignature(req.razorpayOrderId(), req.razorpayPaymentId(), req.razorpaySignature());

        Provider provider = booking.getProvider();
        Payment payment = paymentRepository.save(Payment.builder()
                .booking(booking)
                .provider(provider)
                .customer(booking.getCustomer())
                .amount(booking.getTotalPrice())
                .currency("INR")
                .paymentMethod("RAZORPAY")
                .transactionRef(req.razorpayPaymentId())
                .creditedAccount(BookingService.formatDoctorAccount(provider))
                .status(PaymentStatus.PAID)
                .paidAt(clock.instant())
                .build());

        booking.setPaymentStatus(PaymentStatus.PAID);
        booking.setTransactionRef(req.razorpayPaymentId());
        booking.setStatus(BookingStatus.PENDING_SCHEDULE);
        bookingRepository.save(booking);

        log.info("Razorpay payment {} verified for booking #{} (INR {}). Awaiting assistant scheduling.",
                req.razorpayPaymentId(), bookingId, booking.getTotalPrice());

        auditService.record(principal, "PAYMENT_VERIFIED", "BOOKING", bookingId,
                "Razorpay payment " + req.razorpayPaymentId() + " verified (INR " + booking.getTotalPrice() + ")");
        notificationService.notify(
                booking.getCustomer(),
                "Payment Received",
                "Payment " + req.razorpayPaymentId() + " (INR " + booking.getTotalPrice() + ") received for "
                        + booking.getService().getName() + ". Waiting for assistant confirmation.",
                "PAYMENT"
        );

        return toPaymentResponse(payment);
    }

    /**
     * Handles Razorpay `payment.captured` webhooks idempotently so payments succeed
     * even if the patient closes the browser before /verify executes.
     */
    @Transactional
    public void handleWebhook(String rawBody, String signatureHeader) {
        gateway.verifyWebhookSignature(rawBody, signatureHeader);

        org.json.JSONObject root = new org.json.JSONObject(rawBody);
        String event = root.optString("event", "");
        if (!"payment.captured".equals(event)) {
            log.debug("Ignoring Razorpay webhook event '{}'", event);
            return;
        }

        org.json.JSONObject entity = root.getJSONObject("payload")
                .getJSONObject("payment")
                .getJSONObject("entity");
        String orderId = entity.optString("order_id", null);
        String paymentId = entity.optString("id", null);
        if (orderId == null || paymentId == null) {
            return;
        }

        bookingRepository.findByGatewayOrderId(orderId).ifPresent(booking -> {
            if (booking.getPaymentStatus() == PaymentStatus.PAID) {
                return; // Idempotent: already processed via /verify or prior webhook delivery
            }
            Provider provider = booking.getProvider();
            paymentRepository.save(Payment.builder()
                    .booking(booking)
                    .provider(provider)
                    .customer(booking.getCustomer())
                    .amount(booking.getTotalPrice())
                    .currency("INR")
                    .paymentMethod("RAZORPAY_WEBHOOK")
                    .transactionRef(paymentId)
                    .creditedAccount(BookingService.formatDoctorAccount(provider))
                    .status(PaymentStatus.PAID)
                    .paidAt(clock.instant())
                    .build());

            booking.setPaymentStatus(PaymentStatus.PAID);
            booking.setTransactionRef(paymentId);
            booking.setStatus(BookingStatus.PENDING_SCHEDULE);
            bookingRepository.save(booking);

            auditService.record(null, "WEBHOOK_PAYMENT_CAPTURED", "BOOKING", booking.getId(),
                    "Captured via Razorpay webhook: " + paymentId);
            notificationService.notify(
                    booking.getCustomer(),
                    "Payment Received",
                    "Payment " + paymentId + " confirmed for " + booking.getService().getName()
                            + ". Waiting for assistant confirmation.",
                    "PAYMENT"
            );
        });
    }

    /** Patient-safe: shows the payee name and UPI ID for the booking's own doctor. */
    @Transactional(readOnly = true)
    public PatientPaymentInfoResponse getPaymentInfoForBooking(Long bookingId, UserPrincipal principal) {
        Booking booking = loadBookingForPayer(bookingId, principal);
        Provider provider = booking.getProvider();
        return new PatientPaymentInfoResponse(
                provider.getId(),
                provider.getUser().getName(),
                provider.getUpiId(),
                provider.getAccountHolderName()
        );
    }

    /** Doctor or assistant confirms the paid request and schedules the appointment. */
    @Transactional
    public BookingResponse confirmAndSchedule(Long bookingId, ConfirmScheduleRequest req, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        assertDoctorOrAdmin(booking.getProvider(), principal);

        if (booking.getPaymentStatus() != PaymentStatus.PAID) {
            throw new BadRequestException("Payment must be received before scheduling this appointment.");
        }
        if (booking.getStatus() != BookingStatus.PENDING_SCHEDULE) {
            throw new BadRequestException("Only bookings awaiting scheduling can be confirmed here.");
        }

        Instant now = clock.instant();
        if (req != null && req.confirmedStartAt() != null && !req.confirmedStartAt().equals(booking.getStartAt())) {
            providerRepository.findByIdForUpdate(booking.getProvider().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));

            Instant newStart = req.confirmedStartAt();
            Instant newEnd = newStart.plus(Duration.ofMinutes(booking.getService().getDurationMinutes()));
            slotGenerationService.validateWithinProviderSchedule(booking.getProvider().getId(), newStart, newEnd);
            if (bookingRepository.existsOverlappingConfirmed(booking.getProvider().getId(), newStart, newEnd, booking.getId())) {
                throw new ConflictException("The selected confirmation slot conflicts with another booking.");
            }
            booking.setStartAt(newStart);
            booking.setEndAt(newEnd);
        }

        if (req != null && req.notes() != null && !req.notes().isBlank()) {
            booking.setClinicalNotes(req.notes().trim());
        }

        booking.setStatus(BookingStatus.CONFIRMED);
        Booking saved = bookingRepository.save(booking);

        List<Reminder> reminders = bookingService.upsertRemindersForBooking(saved, now);
        AppSettings settings = settingsService.getEntity();
        emailService.sendBookingConfirmation(saved, settings.getClinicName(), settings.getDefaultTimezone());

        auditService.record(principal, "BOOKING_CONFIRMED_BY_STAFF", "BOOKING", saved.getId(),
                "Scheduled and confirmed for " + saved.getStartAt());
        notificationService.notify(
                saved.getCustomer(),
                "Appointment Confirmed",
                saved.getService().getName() + " with " + saved.getProvider().getUser().getName()
                        + " is confirmed. 24h & 1h reminders are scheduled.",
                "CONFIRMED"
        );

        return bookingService.toResponsePublic(saved, reminders, settings.getCancellationWindowHours(), now);
    }

    /**
     * Marks the booking cancelled and issues a real refund via Razorpay for live `pay_` payments.
     */
    @Transactional
    public BookingResponse declineAndRefund(Long bookingId, RefundBookingRequest req, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        assertDoctorOrAdmin(booking.getProvider(), principal);

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new BadRequestException("Booking is already cancelled.");
        }

        String reason = req != null && req.reason() != null && !req.reason().isBlank()
                ? req.reason().trim()
                : "Declined by doctor/assistant; refunded.";

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancellationReason(reason);

        String refundRef = null;
        if (booking.getPaymentStatus() == PaymentStatus.PAID) {
            Payment payment = paymentRepository.findTopByBookingIdOrderByPaidAtDesc(bookingId).orElse(null);
            if (payment != null && payment.getTransactionRef() != null && payment.getTransactionRef().startsWith("pay_")) {
                long amountPaise = payment.getAmount().movePointRight(2).longValueExact();
                refundRef = gateway.createRefund(payment.getTransactionRef(), amountPaise, reason);
                payment.setGatewayRefundId(refundRef);
            }
            booking.setPaymentStatus(PaymentStatus.REFUNDED);
            if (payment != null) {
                payment.setStatus(PaymentStatus.REFUNDED);
                payment.setRefundedAt(clock.instant());
                paymentRepository.save(payment);
            }
        }

        Booking saved = bookingRepository.save(booking);
        auditService.record(principal, "BOOKING_REFUNDED", "BOOKING", saved.getId(),
                "Reason: " + reason + (refundRef != null ? " | Razorpay Refund: " + refundRef : ""));
        notificationService.notify(
                saved.getCustomer(),
                "Appointment Cancelled & Refunded",
                "Your booking #" + saved.getId() + " (" + saved.getService().getName() + ") was cancelled and refunded."
                        + (refundRef != null ? " Refund ID: " + refundRef : ""),
                "REFUND"
        );
        List<Reminder> reminders = reminderRepository.findByBookingIdOrderByScheduledForAsc(bookingId);
        for (Reminder r : reminders) {
            if (r.getSentAt() == null && r.getStatus() != ReminderStatus.SENT) {
                r.setStatus(ReminderStatus.CANCELLED);
                reminderRepository.save(r);
            }
        }

        AppSettings settings = settingsService.getEntity();
        return bookingService.toResponsePublic(saved, reminders, settings.getCancellationWindowHours(), clock.instant());
    }

    @Transactional(readOnly = true)
    public DoctorEarningsResponse getDoctorEarnings(Long providerId, UserPrincipal principal) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + providerId));
        assertDoctorOrAdmin(provider, principal);

        List<Payment> payments = paymentRepository.findByProviderIdWithDetails(providerId);
        BigDecimal totalReceived = paymentRepository.sumAmountByProviderAndStatus(providerId, PaymentStatus.PAID);
        long paidCount = payments.stream().filter(p -> p.getStatus() == PaymentStatus.PAID).count();

        List<Booking> doctorBookings = bookingRepository.findByProviderIdWithDetails(providerId);
        long awaitingSchedule = doctorBookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.PENDING_SCHEDULE).count();
        long confirmedPaid = doctorBookings.stream()
                .filter(b -> (b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.COMPLETED)
                        && b.getPaymentStatus() == PaymentStatus.PAID).count();

        return new DoctorEarningsResponse(
                providerId,
                totalReceived,
                paidCount,
                awaitingSchedule,
                confirmedPaid,
                toPayoutAccountResponse(provider),
                payments.stream().map(this::toPaymentResponse).toList()
        );
    }

    /** Full bank and UPI details. Only the owning doctor, their assistant's login, or an admin may read this. */
    @Transactional(readOnly = true)
    public PayoutAccountResponse getPayoutAccount(Long providerId, UserPrincipal principal) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + providerId));
        assertDoctorOrAdmin(provider, principal);
        return toPayoutAccountResponse(provider);
    }

    @Transactional
    public PayoutAccountResponse updatePayoutAccount(Long providerId, PayoutAccountRequest req, UserPrincipal principal) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + providerId));
        assertDoctorOrAdmin(provider, principal);

        provider.setUpiId(trimOrNull(req.upiId()));
        provider.setAccountHolderName(trimOrNull(req.accountHolderName()));
        provider.setBankName(trimOrNull(req.bankName()));
        provider.setAccountLast4(trimOrNull(req.accountLast4()));
        provider.setIfscCode(trimOrNull(req.ifscCode()));
        provider.setAssistantName(trimOrNull(req.assistantName()));
        provider.setAssistantEmail(trimOrNull(req.assistantEmail()));

        return toPayoutAccountResponse(providerRepository.save(provider));
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getAllPayments() {
        return paymentRepository.findAllWithDetails().stream()
                .map(this::toPaymentResponse)
                .toList();
    }

    /** Loads a booking and checks the caller is its customer or an admin. */
    private Booking loadBookingForPayer(Long bookingId, UserPrincipal principal) {
        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        boolean isAdmin = "ADMIN".equals(principal.getRole());
        boolean isOwner = booking.getCustomer().getId().equals(principal.getId());
        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException("You can only access payments for your own booking.");
        }
        return booking;
    }

    private void assertDoctorOrAdmin(Provider provider, UserPrincipal principal) {
        boolean isAdmin = "ADMIN".equals(principal.getRole());
        boolean isSelf = provider.getUser().getId().equals(principal.getId());
        if (!isAdmin && !isSelf) {
            throw new AccessDeniedException("Only the assigned doctor/assistant or admin can perform this action.");
        }
    }

    private String trimOrNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private PayoutAccountResponse toPayoutAccountResponse(Provider p) {
        return new PayoutAccountResponse(
                p.getId(),
                p.getUser().getName(),
                p.getUpiId(),
                p.getAccountHolderName(),
                p.getBankName(),
                p.getAccountLast4(),
                p.getIfscCode(),
                p.getAssistantName(),
                p.getAssistantEmail(),
                BookingService.formatDoctorAccount(p)
        );
    }

    private PaymentResponse toPaymentResponse(Payment p) {
        return new PaymentResponse(
                p.getId(),
                p.getBooking().getId(),
                p.getProvider().getId(),
                p.getProvider().getUser().getName(),
                p.getCustomer().getName(),
                p.getBooking().getService().getName(),
                p.getAmount(),
                p.getCurrency(),
                p.getPaymentMethod(),
                p.getTransactionRef(),
                p.getCreditedAccount(),
                p.getStatus(),
                p.getPaidAt(),
                p.getRefundedAt()
        );
    }
}
