package com.careslot.booking.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public class CatalogDtos {

    public record ServiceRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 500) String description,
            @NotNull @Min(5) @Max(480) Integer durationMinutes,
            @NotNull @DecimalMin("0.00") BigDecimal price,
            Boolean active,
            List<Long> providerIds
    ) {}

    public record ProviderSummary(
            Long id,
            String doctorCode,
            String name,
            String specialty
    ) {}

    public record ServiceResponse(
            Long id,
            String name,
            String description,
            Integer durationMinutes,
            BigDecimal price,
            Boolean active,
            List<ProviderSummary> providers
    ) {}

    public record CreateProviderRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(min = 6, max = 100) String password,
            @Size(max = 30) String phone,
            @NotBlank @Size(max = 120) String specialty,
            @Size(max = 500) String bio,
            List<Long> serviceIds
    ) {}

    public record UpdateProviderRequest(
            @NotBlank @Size(max = 120) String specialty,
            @Size(max = 500) String bio,
            Boolean active,
            List<Long> serviceIds
    ) {}

    public record ResetProviderPasswordRequest(
            @NotBlank @Size(min = 6, max = 100) String newPassword
    ) {}

    public record ProviderResponse(
            Long id,
            Long userId,
            String doctorCode,
            String name,
            String email,
            String phone,
            String specialty,
            String bio,
            Boolean active,
            List<ServiceSummary> services
    ) {}

    public record ServiceSummary(
            Long id,
            String name,
            Integer durationMinutes,
            BigDecimal price
    ) {}
}
