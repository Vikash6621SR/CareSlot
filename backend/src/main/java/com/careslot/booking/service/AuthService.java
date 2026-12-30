package com.careslot.booking.service;

import com.careslot.booking.dto.AuthDtos.*;
import com.careslot.booking.entity.AppSettings;
import com.careslot.booking.entity.Provider;
import com.careslot.booking.entity.Role;
import com.careslot.booking.entity.User;
import com.careslot.booking.exception.ConflictException;
import com.careslot.booking.repository.AppSettingsRepository;
import com.careslot.booking.repository.ProviderRepository;
import com.careslot.booking.repository.UserRepository;
import com.careslot.booking.security.JwtTokenProvider;
import com.careslot.booking.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final ProviderRepository providerRepository;
    private final AppSettingsRepository settingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final SettingsService settingsService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        // Generic error avoids revealing whether an email already has an account (prevents user enumeration)
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Unable to create account with the provided details. Try signing in instead.");
        }

        String timezone = settingsService.resolveZoneId(request.timezone()).getId();

        User user = User.builder()
                .name(request.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .phone(request.phone() != null ? request.phone().trim() : null)
                .role(Role.CUSTOMER)
                .timezone(timezone)
                .consentAcceptedAt(Boolean.TRUE.equals(request.consentAccepted()) ? java.time.Instant.now() : null)
                .build();

        User saved = userRepository.save(user);
        String token = jwtTokenProvider.generateToken(saved.getId(), saved.getEmail(), saved.getRole());
        return new AuthResponse(token, toUserResponse(saved));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();
        authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email, request.password()));
        User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole());
        return new AuthResponse(token, toUserResponse(user));
    }

    /**
     * Dedicated Doctor Portal login using Clinic Doctor Staff ID (e.g. DOC-1001) + Password.
     * Prevents patients from attempting to log in using patient emails.
     */
    @Transactional(readOnly = true)
    public AuthResponse loginDoctor(DoctorLoginRequest request) {
        String code = request.doctorCode().trim().toUpperCase();
        Provider provider = providerRepository.findByDoctorCodeIgnoreCase(code)
                .orElseThrow(() -> new org.springframework.security.authentication.BadCredentialsException(
                        "Invalid Doctor ID or password."));
        if (!Boolean.TRUE.equals(provider.getActive())) {
            throw new org.springframework.security.authentication.BadCredentialsException(
                    "This doctor account is inactive. Contact your clinic administrator.");
        }
        User user = provider.getUser();
        authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(user.getEmail(), request.password()));
        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole());
        return new AuthResponse(token, toUserResponse(user));
    }

    @Transactional(readOnly = true)
    public SetupStatusResponse getSetupStatus() {
        return new SetupStatusResponse(userRepository.countByRole(Role.ADMIN) > 0);
    }

    /**
     * Allows first-time clinic owner setup ONLY when no ADMIN account exists yet.
     * Permanently locked once the first admin is created.
     */
    private final Object adminSetupLock = new Object();

    @Transactional
    public AuthResponse setupFirstAdmin(SetupAdminRequest request) {
        synchronized (adminSetupLock) {
            if (userRepository.countByRole(Role.ADMIN) > 0) {
                throw new ConflictException("Clinic setup has already been completed. Please sign in with your admin account.");
            }

        String email = request.email().trim().toLowerCase();
        String timezone = settingsService.resolveZoneId(request.timezone()).getId();

        User admin = userRepository.save(User.builder()
                .name(request.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .phone(request.phone() != null ? request.phone().trim() : null)
                .role(Role.ADMIN)
                .timezone(timezone)
                .build());

        String clinicName = (request.clinicName() != null && !request.clinicName().isBlank())
                ? request.clinicName().trim()
                : "CareSlot Clinic";
        AppSettings settings = settingsService.getEntity();
        settings.setId(AppSettings.SINGLETON_ID);
        settings.setClinicName(clinicName);
        settings.setDefaultTimezone(timezone);
        settingsRepository.save(settings);

            String token = jwtTokenProvider.generateToken(admin.getId(), admin.getEmail(), admin.getRole());
            return new AuthResponse(token, toUserResponse(admin));
        }
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UserPrincipal principal) {
        User user = userRepository.findById(principal.getId()).orElseThrow();
        return toUserResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(UserPrincipal principal, UpdateProfileRequest request) {
        User user = userRepository.findById(principal.getId()).orElseThrow();
        user.setName(request.name().trim());
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setTimezone(settingsService.resolveZoneId(request.timezone()).getId());
        return toUserResponse(userRepository.save(user));
    }

    @Transactional
    public void changePassword(UserPrincipal principal, ChangePasswordRequest request) {
        User user = userRepository.findById(principal.getId()).orElseThrow();
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new com.careslot.booking.exception.BadRequestException("Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    private UserResponse toUserResponse(User user) {
        Long providerId = null;
        String doctorCode = null;
        if (user.getRole() == Role.PROVIDER) {
            Provider p = providerRepository.findByUserId(user.getId()).orElse(null);
            if (p != null) {
                providerId = p.getId();
                doctorCode = p.getDoctorCode();
            }
        }
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole().name(),
                user.getTimezone(),
                providerId,
                doctorCode
        );
    }
}
