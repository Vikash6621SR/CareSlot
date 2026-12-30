package com.careslot.booking.dto;

import jakarta.validation.constraints.*;

import java.time.Instant;

public class ClinicDtos {

    public record CreateClinicRequest(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(min = 6, max = 100) String password,
            @Size(max = 40) String phone,
            @Size(max = 180) String email,
            @Size(max = 300) String address,
            @Size(max = 60) String timezone
    ) {}

    public record UpdateClinicRequest(
            @NotBlank @Size(max = 150) String name,
            @Size(max = 40) String phone,
            @Size(max = 180) String email,
            @Size(max = 300) String address,
            @NotBlank @Size(max = 60) String timezone,
            @NotNull @Min(0) @Max(168) Integer cancellationWindowHours,
            @NotNull @Min(5) @Max(120) Integer slotIntervalMinutes,
            @NotNull Boolean reminderEmailEnabled,
            Boolean active
    ) {}

    public record ClinicLoginRequest(
            @NotBlank @Size(max = 30) String clinicCode,
            @NotBlank String password
    ) {}

    public record ResetClinicPasswordRequest(
            @NotBlank @Size(min = 6, max = 100) String newPassword
    ) {}

    public record ClinicResponse(
            Long id,
            String clinicCode,
            String name,
            String phone,
            String email,
            String address,
            String timezone,
            Integer cancellationWindowHours,
            Integer slotIntervalMinutes,
            Boolean reminderEmailEnabled,
            Boolean active,
            Instant createdAt
    ) {}
}
