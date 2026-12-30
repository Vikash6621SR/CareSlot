package com.careslot.booking.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record RegisterRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            @Size(max = 30) String phone,
            String timezone,
            Boolean consentAccepted
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record DoctorLoginRequest(
            @NotBlank @Size(max = 30) String doctorCode,
            @NotBlank String password
    ) {}

    public record UserResponse(
            Long id,
            String name,
            String email,
            String phone,
            String role,
            String timezone,
            Long providerId,
            String doctorCode
    ) {}

    public record AuthResponse(
            String token,
            UserResponse user
    ) {}

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 30) String phone,
            @NotBlank @Size(max = 60) String timezone
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {}

    public record SetupStatusResponse(
            boolean hasAdmin
    ) {}

    public record SetupAdminRequest(
            @Size(max = 150) String clinicName,
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            @Size(max = 30) String phone,
            String timezone
    ) {}
}
