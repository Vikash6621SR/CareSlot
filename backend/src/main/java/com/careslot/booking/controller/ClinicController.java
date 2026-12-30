package com.careslot.booking.controller;

import com.careslot.booking.dto.ClinicDtos.*;
import com.careslot.booking.service.ClinicService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/clinics")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ClinicController {

    private final ClinicService clinicService;

    @GetMapping
    public List<ClinicResponse> listClinics() {
        return clinicService.listClinics();
    }

    @PostMapping
    public ResponseEntity<ClinicResponse> createClinic(@Valid @RequestBody CreateClinicRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(clinicService.createClinic(request));
    }

    @PostMapping("/login")
    public ClinicResponse loginClinic(@Valid @RequestBody ClinicLoginRequest request) {
        return clinicService.loginClinic(request);
    }

    @PutMapping("/{id}")
    public ClinicResponse updateClinic(@PathVariable Long id, @Valid @RequestBody UpdateClinicRequest request) {
        return clinicService.updateClinic(id, request);
    }

    @PostMapping("/{id}/reset-password")
    public ResponseEntity<Void> resetPassword(
            @PathVariable Long id,
            @Valid @RequestBody ResetClinicPasswordRequest request
    ) {
        clinicService.resetClinicPassword(id, request);
        return ResponseEntity.noContent().build();
    }
}
