package com.careslot.booking.service;

import com.careslot.booking.dto.AvailabilityDtos.AvailableSlotsResponse;
import com.careslot.booking.entity.*;
import com.careslot.booking.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SlotGenerationServiceTest {

    @Mock ProviderRepository providerRepository;
    @Mock ServiceRepository serviceRepository;
    @Mock AvailabilityRuleRepository availabilityRuleRepository;
    @Mock TimeOffRepository timeOffRepository;
    @Mock BookingRepository bookingRepository;
    @Mock SettingsService settingsService;
    @Mock Clock clock;

    @InjectMocks SlotGenerationService slotGenerationService;

    @Test
    void generatesSlotsExcludingBreaksTimeOffAndExistingBookings() {
        ZoneId ist = ZoneId.of("Asia/Kolkata");
        LocalDate date = LocalDate.of(2026, 12, 28); // Monday
        Instant now = date.minusDays(1).atTime(10, 0).atZone(ist).toInstant();

        ServiceItem service = ServiceItem.builder()
                .id(10L).name("General Consultation").durationMinutes(30)
                .price(new BigDecimal("500.00")).active(true).build();

        Provider provider = Provider.builder()
                .id(1L).active(true).services(Set.of(service)).build();

        AppSettings settings = AppSettings.builder()
                .defaultTimezone("Asia/Kolkata").slotIntervalMinutes(30).build();

        // Working 09:00-12:00 IST, Break 10:00-10:30 IST
        AvailabilityRule work = AvailabilityRule.builder()
                .dayOfWeek(DayOfWeek.MONDAY).startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(12, 0))
                .ruleType(RuleType.WORKING).build();
        AvailabilityRule brk = AvailabilityRule.builder()
                .dayOfWeek(DayOfWeek.MONDAY).startTime(LocalTime.of(10, 0)).endTime(LocalTime.of(10, 30))
                .ruleType(RuleType.BREAK).build();

        // Existing booking 11:00-11:30 IST
        Booking existing = Booking.builder()
                .startAt(date.atTime(11, 0).atZone(ist).toInstant())
                .endAt(date.atTime(11, 30).atZone(ist).toInstant())
                .status(BookingStatus.CONFIRMED).build();

        // Time off 11:30-12:00 IST
        TimeOff leave = TimeOff.builder()
                .startAt(date.atTime(11, 30).atZone(ist).toInstant())
                .endAt(date.atTime(12, 0).atZone(ist).toInstant())
                .reason("Meeting").build();

        when(providerRepository.findById(1L)).thenReturn(Optional.of(provider));
        when(serviceRepository.findById(10L)).thenReturn(Optional.of(service));
        when(settingsService.getEntity()).thenReturn(settings);
        when(settingsService.validateZoneId("Asia/Kolkata")).thenReturn(ist);
        when(settingsService.resolveZoneId("Asia/Kolkata")).thenReturn(ist);
        when(clock.instant()).thenReturn(now);
        when(availabilityRuleRepository.findByProviderIdAndDayOfWeekOrderByStartTimeAsc(1L, DayOfWeek.MONDAY))
                .thenReturn(List.of(work, brk));
        when(timeOffRepository.findOverlapping(eq(1L), any(), any())).thenReturn(List.of(leave));
        when(bookingRepository.findActiveSlotHoldsOverlapping(eq(1L), any(), any()))
                .thenReturn(List.of(existing));

        AvailableSlotsResponse res = slotGenerationService.generateSlots(1L, 10L, date, "Asia/Kolkata");

        // Expected free slots: 09:00, 09:30, 10:30 (10:00 is break, 11:00 is booked, 11:30 is time-off)
        assertThat(res.slots()).hasSize(3);
        assertThat(res.slots().get(0).displayStart()).isEqualTo("09:00 am");
        assertThat(res.slots().get(1).displayStart()).isEqualTo("09:30 am");
        assertThat(res.slots().get(2).displayStart()).isEqualTo("10:30 am");
        // Verify stored Instant is exact UTC (09:00 IST == 03:30 UTC)
        assertThat(res.slots().get(0).startAt()).isEqualTo(Instant.parse("2026-12-28T03:30:00Z"));
    }
}
