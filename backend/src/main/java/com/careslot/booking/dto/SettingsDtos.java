package com.careslot.booking.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public class SettingsDtos {

    public record AppSettingsRequest(
            @NotBlank @Size(max = 150) String clinicName,
            @NotBlank @Size(max = 60) String defaultTimezone,
            @NotNull @Min(0) @Max(168) Integer cancellationWindowHours,
            @NotNull @Min(5) @Max(120) Integer slotIntervalMinutes,
            @NotNull Boolean reminderEmailEnabled,
            @Size(max = 40) String contactPhone,
            @Size(max = 180) String contactEmail,
            @Size(max = 300) String clinicAddress
    ) {}

    public record AppSettingsResponse(
            String clinicName,
            String defaultTimezone,
            Integer cancellationWindowHours,
            Integer slotIntervalMinutes,
            Boolean reminderEmailEnabled,
            String contactPhone,
            String contactEmail,
            String clinicAddress,
            Instant updatedAt
    ) {}

    public record DashboardStatsResponse(
            long totalServices,
            long activeProviders,
            long totalCustomers,
            long confirmedBookings,
            long cancelledBookings,
            long completedBookings,
            long pendingReminders,
            long sentReminders,
            long failedReminders
    ) {}

    public record PatientSummaryResponse(
            Long id,
            String name,
            String email,
            String phone,
            String timezone,
            long totalBookings,
            long completedBookings,
            java.math.BigDecimal totalSpent,
            Instant joinedAt
    ) {}

    public record ServiceRevenuePoint(
            String serviceName,
            long bookingCount,
            java.math.BigDecimal revenue
    ) {}

    public record AnalyticsResponse(
            java.math.BigDecimal totalRevenue,
            long totalBookings,
            long confirmedCount,
            long completedCount,
            long cancelledCount,
            long noShowCount,
            double reminderDeliveryRate,
            java.util.List<ServiceRevenuePoint> revenueByService
    ) {}
}
