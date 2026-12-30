package com.careslot.booking.repository;

import com.careslot.booking.entity.TimeOff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface TimeOffRepository extends JpaRepository<TimeOff, Long> {

    List<TimeOff> findByProviderIdOrderByStartAtAsc(Long providerId);

    @Query("""
            SELECT t FROM TimeOff t
            WHERE t.provider.id = :providerId
              AND t.startAt < :rangeEnd
              AND t.endAt > :rangeStart
            ORDER BY t.startAt ASC
            """)
    List<TimeOff> findOverlapping(
            @Param("providerId") Long providerId,
            @Param("rangeStart") Instant rangeStart,
            @Param("rangeEnd") Instant rangeEnd
    );
}
