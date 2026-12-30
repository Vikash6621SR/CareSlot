package com.careslot.booking.repository;

import com.careslot.booking.entity.AvailabilityRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.DayOfWeek;
import java.util.List;

public interface AvailabilityRuleRepository extends JpaRepository<AvailabilityRule, Long> {
    List<AvailabilityRule> findByProviderIdOrderByDayOfWeekAscStartTimeAsc(Long providerId);
    List<AvailabilityRule> findByProviderIdAndDayOfWeekOrderByStartTimeAsc(Long providerId, DayOfWeek dayOfWeek);
    void deleteByProviderId(Long providerId);
}
