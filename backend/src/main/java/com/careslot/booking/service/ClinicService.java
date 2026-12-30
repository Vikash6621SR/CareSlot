package com.careslot.booking.service;

import com.careslot.booking.dto.ClinicDtos.*;
import com.careslot.booking.entity.Clinic;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.ClinicRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ClinicService {

    private final ClinicRepository clinicRepository;
    private final PasswordEncoder passwordEncoder;
    private final SettingsService settingsService;

    @Transactional(readOnly = true)
    public List<ClinicResponse> listClinics() {
        return clinicRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public ClinicResponse createClinic(CreateClinicRequest req) {
        String code = generateUniqueClinicCode();
        String tz = settingsService.resolveZoneId(req.timezone()).getId();

        Clinic saved = clinicRepository.save(Clinic.builder()
                .clinicCode(code)
                .name(req.name().trim())
                .passwordHash(passwordEncoder.encode(req.password()))
                .phone(trimOrNull(req.phone()))
                .email(trimOrNull(req.email()))
                .address(trimOrNull(req.address()))
                .timezone(tz)
                .cancellationWindowHours(2)
                .slotIntervalMinutes(15)
                .reminderEmailEnabled(true)
                .active(true)
                .build());

        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ClinicResponse loginClinic(ClinicLoginRequest req) {
        String code = req.clinicCode().trim().toUpperCase();
        Clinic clinic = clinicRepository.findByClinicCodeIgnoreCase(code)
                .orElseThrow(() -> new BadRequestException("Invalid Clinic ID or password."));

        if (!Boolean.TRUE.equals(clinic.getActive())) {
            throw new BadRequestException("This clinic is currently deactivated.");
        }

        if (!passwordEncoder.matches(req.password(), clinic.getPasswordHash())) {
            throw new BadRequestException("Invalid Clinic ID or password.");
        }

        return toResponse(clinic);
    }

    @Transactional
    public ClinicResponse updateClinic(Long id, UpdateClinicRequest req) {
        Clinic clinic = clinicRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Clinic not found: " + id));
        settingsService.validateZoneId(req.timezone());

        clinic.setName(req.name().trim());
        clinic.setPhone(trimOrNull(req.phone()));
        clinic.setEmail(trimOrNull(req.email()));
        clinic.setAddress(trimOrNull(req.address()));
        clinic.setTimezone(req.timezone().trim());
        clinic.setCancellationWindowHours(req.cancellationWindowHours());
        clinic.setSlotIntervalMinutes(req.slotIntervalMinutes());
        clinic.setReminderEmailEnabled(req.reminderEmailEnabled());
        if (req.active() != null) {
            clinic.setActive(req.active());
        }
        return toResponse(clinicRepository.save(clinic));
    }

    @Transactional
    public void resetClinicPassword(Long id, ResetClinicPasswordRequest req) {
        Clinic clinic = clinicRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Clinic not found: " + id));
        clinic.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        clinicRepository.save(clinic);
    }

    private String generateUniqueClinicCode() {
        long seq = clinicRepository.count() + 1001;
        String candidate = "CLN-" + seq;
        while (clinicRepository.existsByClinicCodeIgnoreCase(candidate)) {
            seq++;
            candidate = "CLN-" + seq;
        }
        return candidate;
    }

    private String trimOrNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private ClinicResponse toResponse(Clinic c) {
        return new ClinicResponse(
                c.getId(),
                c.getClinicCode(),
                c.getName(),
                c.getPhone(),
                c.getEmail(),
                c.getAddress(),
                c.getTimezone(),
                c.getCancellationWindowHours(),
                c.getSlotIntervalMinutes(),
                c.getReminderEmailEnabled(),
                c.getActive(),
                c.getCreatedAt()
        );
    }
}
