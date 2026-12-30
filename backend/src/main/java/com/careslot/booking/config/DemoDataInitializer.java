package com.careslot.booking.config;

import com.careslot.booking.entity.Role;
import com.careslot.booking.entity.User;
import com.careslot.booking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Ensures the configured bootstrap ADMIN account exists when credentials are provided
 * via environment variables (BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD) or the
 * local preview profile. No sample clinics, doctors, services, or patients are seeded.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DemoDataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.bootstrap-admin.email:}")
    private String adminEmail;

    @Value("${app.bootstrap-admin.password:}")
    private String adminPassword;

    @Value("${app.bootstrap-admin.name:CareSlot Admin}")
    private String adminName;

    @Override
    public void run(String... args) {
        if (!StringUtils.hasText(adminEmail) || !StringUtils.hasText(adminPassword)) {
            log.info("CareSlot started cleanly with no pre-loaded data.");
            return;
        }

        String normalized = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalized)) {
            log.info("Bootstrap admin account '{}' already exists.", normalized);
            return;
        }

        userRepository.save(User.builder()
                .name(adminName)
                .email(normalized)
                .passwordHash(passwordEncoder.encode(adminPassword))
                .role(Role.ADMIN)
                .timezone("Asia/Kolkata")
                .build());
        log.info("Bootstrap admin account ready for '{}'.", normalized);
    }
}
