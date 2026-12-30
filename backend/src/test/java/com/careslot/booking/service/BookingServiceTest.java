package com.careslot.booking.service;

import com.careslot.booking.dto.BookingDtos.CancelBookingRequest;
import com.careslot.booking.dto.BookingDtos.CreateBookingRequest;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ConflictException;
import com.careslot.booking.repository.*;
import com.careslot.booking.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock ProviderRepository providerRepository;
    @Mock ServiceRepository serviceRepository;
    @Mock UserRepository userRepository;
    @Mock ReminderRepository reminderRepository;
    @Mock SlotGenerationService slotGenerationService;
    @Mock SettingsService settingsService;
    @Mock EmailService emailService;
    @Mock AuditService auditService;
    @Mock NotificationService notificationService;
    @Mock Clock clock;

    @InjectMocks BookingService bookingService;

    private User customer;
    private UserPrincipal principal;
    private Provider provider;
    private ServiceItem service;
    private Instant now;

    @BeforeEach
    void setUp() {
        now = Instant.parse("2026-12-25T10:00:00Z");
        customer = User.builder().id(99L).name("Rahul").email("rahul@example.com")
                .passwordHash("hash").role(Role.CUSTOMER).timezone("Asia/Kolkata").build();
        principal = new UserPrincipal(customer);

        service = ServiceItem.builder().id(10L).name("Consult").durationMinutes(30)
                .price(new BigDecimal("500.00")).active(true).build();

        User doc = User.builder().id(2L).name("Dr. Priya").email("priya@careslot.in")
                .role(Role.PROVIDER).timezone("Asia/Kolkata").build();
        provider = Provider.builder().id(1L).user(doc).specialty("Physician")
                .active(true).services(Set.of(service)).build();
    }

    @Test
    void createBookingLocksProviderRowAndRejectsOverlap() {
        Instant slotStart = now.plus(Duration.ofHours(5));
        CreateBookingRequest req = new CreateBookingRequest(1L, 10L, slotStart, null);

        when(userRepository.findById(99L)).thenReturn(Optional.of(customer));
        when(providerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(provider));
        when(serviceRepository.findById(10L)).thenReturn(Optional.of(service));
        when(bookingRepository.existsOverlappingConfirmed(eq(1L), eq(slotStart), eq(slotStart.plus(Duration.ofMinutes(30))), eq(null)))
                .thenReturn(true);

        assertThatThrownBy(() -> bookingService.createBooking(req, principal))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already booked");

        verify(providerRepository).findByIdForUpdate(1L);
    }

    @Test
    void cancelBookingWithinPolicyWindowIsRejected() {
        Booking booking = Booking.builder()
                .id(5L).provider(provider).service(service).customer(customer)
                .startAt(now.plus(Duration.ofMinutes(90))) // only 1.5h away, policy is 2h
                .endAt(now.plus(Duration.ofMinutes(120)))
                .status(BookingStatus.CONFIRMED).build();

        when(bookingRepository.findByIdWithDetails(5L)).thenReturn(Optional.of(booking));
        when(settingsService.getEntity()).thenReturn(AppSettings.builder().cancellationWindowHours(2).build());
        when(clock.instant()).thenReturn(now);

        assertThatThrownBy(() -> bookingService.cancelBooking(5L, new CancelBookingRequest("late"), principal))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("2 hour(s)");
    }
}
