package com.careslot.booking.repository;

import com.careslot.booking.entity.Booking;
import com.careslot.booking.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            JOIN FETCH b.service
            JOIN FETCH b.customer
            WHERE b.id = :id
            """)
    Optional<Booking> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            JOIN FETCH b.service
            JOIN FETCH b.customer
            WHERE b.customer.id = :customerId
            ORDER BY b.startAt DESC
            """)
    List<Booking> findByCustomerIdWithDetails(@Param("customerId") Long customerId);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            JOIN FETCH b.service
            JOIN FETCH b.customer
            WHERE b.provider.id = :providerId
            ORDER BY b.startAt ASC
            """)
    List<Booking> findByProviderIdWithDetails(@Param("providerId") Long providerId);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            JOIN FETCH b.service
            JOIN FETCH b.customer
            ORDER BY b.startAt DESC
            """)
    List<Booking> findAllWithDetails();

    @Query("""
            SELECT b FROM Booking b
            WHERE b.provider.id = :providerId
              AND b.status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED')
              AND b.startAt < :rangeEnd
              AND b.endAt > :rangeStart
            ORDER BY b.startAt ASC
            """)
    List<Booking> findActiveSlotHoldsOverlapping(
            @Param("providerId") Long providerId,
            @Param("rangeStart") Instant rangeStart,
            @Param("rangeEnd") Instant rangeEnd
    );

    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
            WHERE b.provider.id = :providerId
              AND b.status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED')
              AND (:excludeBookingId IS NULL OR b.id <> :excludeBookingId)
              AND b.startAt < :endAt
              AND b.endAt > :startAt
            """)
    boolean existsOverlappingConfirmed(
            @Param("providerId") Long providerId,
            @Param("startAt") Instant startAt,
            @Param("endAt") Instant endAt,
            @Param("excludeBookingId") Long excludeBookingId
    );

    Optional<Booking> findByGatewayOrderId(String gatewayOrderId);

    long countByStatus(BookingStatus status);
}
