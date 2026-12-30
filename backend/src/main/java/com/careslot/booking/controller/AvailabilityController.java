package com.careslot.booking.controller;

import com.careslot.booking.dto.AvailabilityDtos.*;
import com.careslot.booking.security.UserPrincipal;
import com.careslot.booking.service.AvailabilityService;
import com.careslot.booking.service.SlotGenerationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AvailabilityController {

    private final AvailabilityService availabilityService;
    private final SlotGenerationService slotGenerationService;

    @GetMapping("/slots")
    public AvailableSlotsResponse getAvailableSlots(
            @RequestParam Long providerId,
            @RequestParam Long serviceId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String timezone
    ) {
        return slotGenerationService.generateSlots(providerId, serviceId, date, timezone);
    }

    @GetMapping("/providers/{providerId}/availability")
    public List<AvailabilityRuleResponse> getRules(@PathVariable Long providerId) {
        return availabilityService.getRules(providerId);
    }

    @PutMapping("/providers/{providerId}/availability")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public List<AvailabilityRuleResponse> replaceRules(
            @PathVariable Long providerId,
            @Valid @RequestBody ReplaceRulesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return availabilityService.replaceRules(providerId, request, principal);
    }

    @GetMapping("/providers/{providerId}/time-off")
    public List<TimeOffResponse> getTimeOff(@PathVariable Long providerId) {
        return availabilityService.getTimeOff(providerId);
    }

    @PostMapping("/providers/{providerId}/time-off")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public ResponseEntity<TimeOffResponse> addTimeOff(
            @PathVariable Long providerId,
            @Valid @RequestBody TimeOffRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(availabilityService.addTimeOff(providerId, request, principal));
    }

    @DeleteMapping("/providers/{providerId}/time-off/{timeOffId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public ResponseEntity<Void> deleteTimeOff(
            @PathVariable Long providerId,
            @PathVariable Long timeOffId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        availabilityService.deleteTimeOff(providerId, timeOffId, principal);
        return ResponseEntity.noContent().build();
    }
}
