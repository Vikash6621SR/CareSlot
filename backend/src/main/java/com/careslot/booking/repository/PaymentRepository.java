package com.careslot.booking.repository;

import com.careslot.booking.entity.Payment;
import com.careslot.booking.entity.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findTopByBookingIdOrderByPaidAtDesc(Long bookingId);

    @Query("""
            SELECT p FROM Payment p
            JOIN FETCH p.booking b
            JOIN FETCH b.service
            JOIN FETCH p.customer
            JOIN FETCH p.provider pr
            JOIN FETCH pr.user
            WHERE p.provider.id = :providerId
            ORDER BY p.paidAt DESC
            """)
    List<Payment> findByProviderIdWithDetails(@Param("providerId") Long providerId);

    @Query("""
            SELECT p FROM Payment p
            JOIN FETCH p.booking b
            JOIN FETCH b.service
            JOIN FETCH p.customer
            JOIN FETCH p.provider pr
            JOIN FETCH pr.user
            ORDER BY p.paidAt DESC
            """)
    List<Payment> findAllWithDetails();

    @Query("""
            SELECT COALESCE(SUM(p.amount), 0) FROM Payment p
            WHERE p.provider.id = :providerId AND p.status = :status
            """)
    BigDecimal sumAmountByProviderAndStatus(
            @Param("providerId") Long providerId,
            @Param("status") PaymentStatus status
    );

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.status = :status")
    BigDecimal sumTotalByStatus(@Param("status") PaymentStatus status);
}
