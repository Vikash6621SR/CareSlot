package com.careslot.booking.dto;

import com.careslot.booking.entity.ReminderStatus;
import com.careslot.booking.entity.ReminderType;

import java.time.Instant;

public class ReminderDtos {

    public record ReminderSummary(
            Long id,
            ReminderType type,
            Instant scheduledFor,
            Instant sentAt,
            Integer attempts,
            ReminderStatus status
    ) {}

    public record ReminderDetailResponse(
            Long id,
            Long bookingId,
            String customerName,
            String customerEmail,
            String serviceName,
            String providerName,
            Instant appointmentStartAt,
            ReminderType type,
            Instant scheduledFor,
            Instant sentAt,
            Integer attempts,
            Integer maxAttempts,
            ReminderStatus status,
            String lastError
    ) {}

    public record ReminderRunResult(
            int processed,
            int sent,
            int failed,
            int skipped
    ) {}
}
