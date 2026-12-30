package com.careslot.booking.repository;

import com.careslot.booking.entity.Reminder;
import com.careslot.booking.entity.ReminderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface ReminderRepository extends JpaRepository<Reminder, Long> {

    List<Reminder> findByBookingIdOrderByScheduledForAsc(Long bookingId);

    @Query("""
            SELECT r FROM Reminder r
            JOIN FETCH r.booking b
            JOIN FETCH b.customer
            JOIN FETCH b.service
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            WHERE r.status IN ('PENDING', 'RETRY')
              AND r.sentAt IS NULL
              AND r.scheduledFor <= :now
              AND r.attempts < r.maxAttempts
            ORDER BY r.scheduledFor ASC
            """)
    List<Reminder> findDueReminders(@Param("now") Instant now);

    @Query("""
            SELECT r FROM Reminder r
            JOIN FETCH r.booking b
            JOIN FETCH b.customer
            JOIN FETCH b.service
            JOIN FETCH b.provider p
            JOIN FETCH p.user
            ORDER BY r.scheduledFor DESC
            """)
    List<Reminder> findAllWithDetails();

    long countByStatus(ReminderStatus status);
}
