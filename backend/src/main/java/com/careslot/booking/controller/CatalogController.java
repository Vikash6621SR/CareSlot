package com.careslot.booking.controller;

import com.careslot.booking.dto.CatalogDtos.*;
import com.careslot.booking.service.CatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping("/services")
    public List<ServiceResponse> listServices(@RequestParam(defaultValue = "false") boolean includeInactive) {
        return catalogService.listServices(includeInactive);
    }

    @PostMapping("/services")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServiceResponse> createService(@Valid @RequestBody ServiceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createService(request));
    }

    @PutMapping("/services/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ServiceResponse updateService(@PathVariable Long id, @Valid @RequestBody ServiceRequest request) {
        return catalogService.updateService(id, request);
    }

    @DeleteMapping("/services/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deactivateService(@PathVariable Long id) {
        catalogService.deactivateService(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/providers")
    public List<ProviderResponse> listProviders(
            @RequestParam(required = false) Long serviceId,
            @RequestParam(defaultValue = "false") boolean includeInactive
    ) {
        return catalogService.listProviders(serviceId, includeInactive);
    }

    @GetMapping("/providers/{id}")
    public ProviderResponse getProvider(@PathVariable Long id) {
        return catalogService.getProvider(id);
    }

    @PostMapping("/providers")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ProviderResponse> createProvider(@Valid @RequestBody CreateProviderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createProvider(request));
    }

    @PutMapping("/providers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ProviderResponse updateProvider(@PathVariable Long id, @Valid @RequestBody UpdateProviderRequest request) {
        return catalogService.updateProvider(id, request);
    }

    @PostMapping("/providers/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> resetProviderPassword(
            @PathVariable Long id,
            @Valid @RequestBody ResetProviderPasswordRequest request
    ) {
        catalogService.resetProviderPassword(id, request);
        return ResponseEntity.noContent().build();
    }
}
