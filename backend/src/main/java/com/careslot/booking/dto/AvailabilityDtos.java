package com.careslot.booking.dto;

import com.careslot.booking.entity.RuleType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public class AvailabilityDtos {

    public record AvailabilityRuleRequest(
            @NotNull DayOfWeek dayOfWeek,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime,
            @NotNull RuleType ruleType
    ) {}

    public record ReplaceRulesRequest(
            @NotNull @Valid List<AvailabilityRuleRequest> rules
    ) {}

    public record AvailabilityRuleResponse(
            Long id,
            Long providerId,
            DayOfWeek dayOfWeek,
            LocalTime startTime,
            LocalTime endTime,
            RuleType ruleType
    ) {}

    public record TimeOffRequest(
            @NotNull Instant startAt,
            @NotNull Instant endAt,
            @Size(max = 255) String reason
    ) {}

    public record TimeOffResponse(
            Long id,
            Long providerId,
            Instant startAt,
            Instant endAt,
            String reason
    ) {}

    public record SlotResponse(
            Instant startAt,
            Instant endAt,
            String displayStart,
            String displayEnd,
            String timezone
    ) {}

    public record AvailableSlotsResponse(
            Long providerId,
            Long serviceId,
            LocalDate date,
            String timezone,
            Integer durationMinutes,
            List<SlotResponse> slots
    ) {}
}
