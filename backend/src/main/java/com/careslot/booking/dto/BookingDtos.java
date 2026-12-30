package com.careslot.booking.dto;

import com.careslot.booking.entity.BookingStatus;
import com.careslot.booking.entity.PaymentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class BookingDtos {

    public record CreateBookingRequest(
            @NotNull Long providerId,
            @NotNull Long serviceId,
            @NotNull Instant startAt,
            @Size(max = 500) String notes
    ) {}

    public record RescheduleBookingRequest(
            @NotNull Instant newStartAt,
            @Size(max = 500) String notes
    ) {}

    public record CancelBookingRequest(
            @Size(max = 300) String reason
    ) {}

    public record UpdateBookingStatusRequest(
            @NotNull BookingStatus status
    ) {}

    public record UpdateClinicalNotesRequest(
            @Size(max = 1000) String clinicalNotes
    ) {}

    public record BookingResponse(
            Long id,
            Long providerId,
            String providerName,
            String providerSpecialty,
            Long serviceId,
            String serviceName,
            Integer durationMinutes,
            Long customerId,
            String customerName,
            String customerEmail,
            Instant startAt,
            Instant endAt,
            BookingStatus status,
            PaymentStatus paymentStatus,
            String transactionRef,
            String doctorReceivingAccount,
            String assistantName,
            BigDecimal totalPrice,
            String notes,
            String clinicalNotes,
            String cancellationReason,
            Instant createdAt,
            Instant updatedAt,
            boolean canModify,
            List<ReminderDtos.ReminderSummary> reminders
    ) {}
}
