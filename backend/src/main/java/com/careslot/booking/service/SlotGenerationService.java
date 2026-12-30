package com.careslot.booking.service;

import com.careslot.booking.dto.AvailabilityDtos.AvailableSlotsResponse;
import com.careslot.booking.dto.AvailabilityDtos.SlotResponse;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Generates available time slots cleanly in UTC by combining:
 * 1. Provider weekly WORKING rules (interpreted in business default timezone)
 * 2. Minus BREAK rules
 * 3. Minus specific UTC time-off ranges
 * 4. Minus existing CONFIRMED bookings
 *
 * Output timestamps are UTC Instants accompanied by formatted strings in the caller's timezone.
 */
@Service
@RequiredArgsConstructor
public class SlotGenerationService {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("hh:mm a");

    private final ProviderRepository providerRepository;
    private final ServiceRepository serviceRepository;
    private final AvailabilityRuleRepository availabilityRuleRepository;
    private final TimeOffRepository timeOffRepository;
    private final BookingRepository bookingRepository;
    private final SettingsService settingsService;
    private final Clock clock;

    @Transactional(readOnly = true)
    public AvailableSlotsResponse generateSlots(Long providerId, Long serviceId, LocalDate date, String requestedTimezone) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + providerId));
        if (!Boolean.TRUE.equals(provider.getActive())) {
            throw new BadRequestException("This provider is currently inactive.");
        }

        ServiceItem service = serviceRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Service not found: " + serviceId));
        if (!Boolean.TRUE.equals(service.getActive())) {
            throw new BadRequestException("This service is currently inactive.");
        }

        boolean offersService = provider.getServices().stream()
                .anyMatch(s -> s.getId().equals(serviceId));
        if (!offersService) {
            throw new BadRequestException("Selected provider does not offer this service.");
        }

        AppSettings settings = settingsService.getEntity();
        ZoneId businessZone = settingsService.validateZoneId(settings.getDefaultTimezone());
        ZoneId displayZone = settingsService.resolveZoneId(requestedTimezone);

        int durationMinutes = service.getDurationMinutes();
        int stepMinutes = Math.max(5, settings.getSlotIntervalMinutes());
        Instant now = clock.instant();

        // Day boundaries in business timezone converted to UTC Instants
        Instant dayStartUtc = date.atStartOfDay(businessZone).toInstant();
        Instant dayEndUtc = date.plusDays(1).atStartOfDay(businessZone).toInstant();

        List<AvailabilityRule> dayRules = availabilityRuleRepository
                .findByProviderIdAndDayOfWeekOrderByStartTimeAsc(providerId, date.getDayOfWeek());

        List<Interval> workingIntervals = new ArrayList<>();
        List<Interval> blockedIntervals = new ArrayList<>();

        for (AvailabilityRule rule : dayRules) {
            Instant start = date.atTime(rule.getStartTime()).atZone(businessZone).toInstant();
            Instant end = date.atTime(rule.getEndTime()).atZone(businessZone).toInstant();
            if (!end.isAfter(start)) continue;

            if (rule.getRuleType() == RuleType.WORKING) {
                workingIntervals.add(new Interval(start, end));
            } else {
                blockedIntervals.add(new Interval(start, end));
            }
        }

        // Add time-off ranges overlapping this day
        for (TimeOff leave : timeOffRepository.findOverlapping(providerId, dayStartUtc, dayEndUtc)) {
            blockedIntervals.add(new Interval(leave.getStartAt(), leave.getEndAt()));
        }

        // Add existing active slot holds (PENDING_PAYMENT, PENDING_SCHEDULE, CONFIRMED) overlapping this day
        for (Booking booking : bookingRepository.findActiveSlotHoldsOverlapping(providerId, dayStartUtc, dayEndUtc)) {
            blockedIntervals.add(new Interval(booking.getStartAt(), booking.getEndAt()));
        }

        List<SlotResponse> slots = new ArrayList<>();
        Duration duration = Duration.ofMinutes(durationMinutes);
        Duration step = Duration.ofMinutes(stepMinutes);

        workingIntervals.sort(Comparator.comparing(Interval::start));

        for (Interval work : workingIntervals) {
            Instant cursor = work.start();
            while (!cursor.plus(duration).isAfter(work.end())) {
                Instant slotEnd = cursor.plus(duration);
                boolean inFuture = cursor.isAfter(now);
                boolean blocked = overlapsAny(cursor, slotEnd, blockedIntervals);

                if (inFuture && !blocked) {
                    slots.add(new SlotResponse(
                            cursor,
                            slotEnd,
                            TIME_FMT.format(cursor.atZone(displayZone)),
                            TIME_FMT.format(slotEnd.atZone(displayZone)),
                            displayZone.getId()
                    ));
                }
                cursor = cursor.plus(step);
            }
        }

        return new AvailableSlotsResponse(
                providerId,
                serviceId,
                date,
                displayZone.getId(),
                durationMinutes,
                slots
        );
    }

    /**
     * Verifies inside the booking transaction that the requested UTC interval
     * fits strictly inside working hours and does not hit a break or time-off.
     */
    @Transactional(readOnly = true)
    public void validateWithinProviderSchedule(Long providerId, Instant startAt, Instant endAt) {
        if (!startAt.isAfter(clock.instant())) {
            throw new BadRequestException("Appointment time must be in the future.");
        }
        if (!endAt.isAfter(startAt)) {
            throw new BadRequestException("Appointment end time must be after start time.");
        }

        ZoneId businessZone = settingsService.validateZoneId(settingsService.getEntity().getDefaultTimezone());
        ZonedDateTime localStart = startAt.atZone(businessZone);
        ZonedDateTime localEnd = endAt.atZone(businessZone);

        if (!localStart.toLocalDate().equals(localEnd.toLocalDate())) {
            throw new BadRequestException("Appointments must start and end on the same day in clinic timezone (" + businessZone + ").");
        }

        LocalDate localDate = localStart.toLocalDate();
        List<AvailabilityRule> rules = availabilityRuleRepository
                .findByProviderIdAndDayOfWeekOrderByStartTimeAsc(providerId, localDate.getDayOfWeek());

        boolean fitsInWorkingWindow = false;
        for (AvailabilityRule rule : rules) {
            if (rule.getRuleType() == RuleType.WORKING) {
                Instant winStart = localDate.atTime(rule.getStartTime()).atZone(businessZone).toInstant();
                Instant winEnd = localDate.atTime(rule.getEndTime()).atZone(businessZone).toInstant();
                if (!startAt.isBefore(winStart) && !endAt.isAfter(winEnd)) {
                    fitsInWorkingWindow = true;
                    break;
                }
            }
        }
        if (!fitsInWorkingWindow) {
            throw new BadRequestException("Selected time is outside the provider's working hours.");
        }

        for (AvailabilityRule rule : rules) {
            if (rule.getRuleType() == RuleType.BREAK) {
                Instant brkStart = localDate.atTime(rule.getStartTime()).atZone(businessZone).toInstant();
                Instant brkEnd = localDate.atTime(rule.getEndTime()).atZone(businessZone).toInstant();
                if (overlaps(startAt, endAt, brkStart, brkEnd)) {
                    throw new BadRequestException("Selected time overlaps with a provider break.");
                }
            }
        }

        List<TimeOff> overlappingLeave = timeOffRepository.findOverlapping(providerId, startAt, endAt);
        if (!overlappingLeave.isEmpty()) {
            throw new BadRequestException("Provider is on time off during the selected slot.");
        }
    }

    private boolean overlapsAny(Instant start, Instant end, List<Interval> intervals) {
        for (Interval iv : intervals) {
            if (overlaps(start, end, iv.start(), iv.end())) {
                return true;
            }
        }
        return false;
    }

    private boolean overlaps(Instant aStart, Instant aEnd, Instant bStart, Instant bEnd) {
        return aStart.isBefore(bEnd) && aEnd.isAfter(bStart);
    }

    private record Interval(Instant start, Instant end) {}
}
