package com.careslot.booking.integration;

import com.careslot.booking.dto.BookingDtos.CreateBookingRequest;
import com.careslot.booking.entity.*;
import com.careslot.booking.repository.*;
import com.careslot.booking.security.UserPrincipal;
import com.careslot.booking.service.BookingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.*;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Integration test using Testcontainers (real MySQL 8 instance).
 * Fires 6 concurrent booking requests for the exact same provider & slot
 * and asserts that EXACTLY ONE succeeds while the other 5 fail cleanly.
 *
 * Proves that SELECT ... FOR UPDATE + unique constraint prevent double-booking!
 */
@SpringBootTest
@org.springframework.test.context.ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
@TestPropertySource(properties = {
        "app.seed.enabled=false",
        "app.mail.enabled=false"
})
class BookingConcurrencyIntegrationTest {

    @Container
    @ServiceConnection
    static MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.4");

    @Autowired BookingService bookingService;
    @Autowired UserRepository userRepository;
    @Autowired ServiceRepository serviceRepository;
    @Autowired ProviderRepository providerRepository;
    @Autowired AvailabilityRuleRepository availabilityRuleRepository;
    @Autowired BookingRepository bookingRepository;

    @Test
    void onlyOneBookingSucceedsUnderConcurrentRequestsForSameSlot() throws InterruptedException {
        User docUser = userRepository.save(User.builder()
                .name("Dr. Concurrent").email("doc-test@careslot.in")
                .passwordHash("hash").role(Role.PROVIDER).timezone("Asia/Kolkata").build());

        ServiceItem service = serviceRepository.save(ServiceItem.builder()
                .name("Test Consult").durationMinutes(30).price(new BigDecimal("500.00")).active(true).build());

        Provider provider = providerRepository.save(Provider.builder()
                .user(docUser).specialty("General").active(true).services(Set.of(service)).build());

        // Pick a future Monday at 10:00 IST
        LocalDate futureMonday = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(7);
        while (futureMonday.getDayOfWeek() != DayOfWeek.MONDAY) {
            futureMonday = futureMonday.plusDays(1);
        }
        availabilityRuleRepository.save(AvailabilityRule.builder()
                .provider(provider).dayOfWeek(DayOfWeek.MONDAY)
                .startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(17, 0))
                .ruleType(RuleType.WORKING).build());

        Instant slotStart = futureMonday.atTime(10, 0).atZone(ZoneId.of("Asia/Kolkata")).toInstant();

        int threadCount = 6;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch ready = new CountDownLatch(threadCount);
        CountDownLatch startGun = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(threadCount);
        AtomicInteger successes = new AtomicInteger();
        AtomicInteger failures = new AtomicInteger();

        for (int i = 0; i < threadCount; i++) {
            User customer = userRepository.save(User.builder()
                    .name("Customer " + i).email("cust" + i + "@example.com")
                    .passwordHash("hash").role(Role.CUSTOMER).timezone("Asia/Kolkata").build());
            UserPrincipal principal = new UserPrincipal(customer);

            executor.submit(() -> {
                ready.countDown();
                try {
                    startGun.await();
                    bookingService.createBooking(
                            new CreateBookingRequest(provider.getId(), service.getId(), slotStart, "race test"),
                            principal
                    );
                    successes.incrementAndGet();
                } catch (Exception ex) {
                    failures.incrementAndGet();
                } finally {
                    done.countDown();
                }
            });
        }

        ready.await();
        startGun.countDown();
        done.await();
        executor.shutdown();

        assertThat(successes.get()).isEqualTo(1);
        assertThat(failures.get()).isEqualTo(threadCount - 1);
        assertThat(bookingRepository.countByStatus(BookingStatus.PENDING_PAYMENT)).isEqualTo(1);
    }
}
