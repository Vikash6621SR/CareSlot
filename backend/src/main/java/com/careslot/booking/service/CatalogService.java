package com.careslot.booking.service;

import com.careslot.booking.dto.CatalogDtos.*;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.ConflictException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.AvailabilityRuleRepository;
import com.careslot.booking.repository.ProviderRepository;
import com.careslot.booking.repository.ServiceRepository;
import com.careslot.booking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private final ServiceRepository serviceRepository;
    private final ProviderRepository providerRepository;
    private final UserRepository userRepository;
    private final AvailabilityRuleRepository availabilityRuleRepository;
    private final PasswordEncoder passwordEncoder;
    private final SettingsService settingsService;
    private final EmailService emailService;

    // ---------- Services ----------

    @Transactional(readOnly = true)
    public List<ServiceResponse> listServices(boolean includeInactive) {
        List<ServiceItem> items = includeInactive
                ? serviceRepository.findAllByOrderByNameAsc()
                : serviceRepository.findByActiveTrueOrderByNameAsc();
        List<Provider> allProviders = providerRepository.findAllWithDetails();
        return items.stream().map(s -> toServiceResponse(s, allProviders)).toList();
    }

    @Transactional
    public ServiceResponse createService(ServiceRequest req) {
        ServiceItem item = ServiceItem.builder()
                .name(req.name().trim())
                .description(req.description() != null ? req.description().trim() : null)
                .durationMinutes(req.durationMinutes())
                .price(req.price())
                .active(req.active() == null || req.active())
                .build();
        ServiceItem saved = serviceRepository.save(item);
        syncServiceProviders(saved, req.providerIds());
        return toServiceResponse(saved, providerRepository.findAllWithDetails());
    }

    @Transactional
    public ServiceResponse updateService(Long id, ServiceRequest req) {
        ServiceItem item = serviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service not found: " + id));
        item.setName(req.name().trim());
        item.setDescription(req.description() != null ? req.description().trim() : null);
        item.setDurationMinutes(req.durationMinutes());
        item.setPrice(req.price());
        if (req.active() != null) {
            item.setActive(req.active());
        }
        ServiceItem saved = serviceRepository.save(item);
        if (req.providerIds() != null) {
            syncServiceProviders(saved, req.providerIds());
        }
        return toServiceResponse(saved, providerRepository.findAllWithDetails());
    }

    private void syncServiceProviders(ServiceItem service, List<Long> providerIds) {
        Set<Long> targetIds = providerIds == null ? Set.of() : new HashSet<>(providerIds);
        List<Provider> allProviders = providerRepository.findAllWithDetails();
        for (Provider p : allProviders) {
            boolean shouldHave = targetIds.contains(p.getId());
            boolean currentlyHas = p.getServices().stream().anyMatch(s -> s.getId().equals(service.getId()));
            if (shouldHave && !currentlyHas) {
                p.getServices().add(service);
                providerRepository.save(p);
            } else if (!shouldHave && currentlyHas) {
                p.getServices().removeIf(s -> s.getId().equals(service.getId()));
                providerRepository.save(p);
            }
        }
    }

    @Transactional
    public void deactivateService(Long id) {
        ServiceItem item = serviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service not found: " + id));
        item.setActive(false);
        serviceRepository.save(item);
    }

    // ---------- Providers ----------

    @Transactional(readOnly = true)
    public List<ProviderResponse> listProviders(Long serviceId, boolean includeInactive) {
        List<Provider> providers;
        if (serviceId != null) {
            providers = providerRepository.findActiveByServiceId(serviceId);
        } else if (includeInactive) {
            providers = providerRepository.findAllWithDetails();
        } else {
            providers = providerRepository.findAllActiveWithDetails();
        }
        return providers.stream().map(this::toProviderResponse).toList();
    }

    @Transactional(readOnly = true)
    public ProviderResponse getProvider(Long id) {
        Provider p = providerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + id));
        p.getServices().size();
        return toProviderResponse(p);
    }

    @Transactional
    public ProviderResponse createProvider(CreateProviderRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with email " + email + " already exists.");
        }

        User user = User.builder()
                .name(req.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(req.password()))
                .phone(req.phone() != null ? req.phone().trim() : null)
                .role(Role.PROVIDER)
                .timezone(settingsService.getEntity().getDefaultTimezone())
                .build();
        User savedUser = userRepository.save(user);

        Set<ServiceItem> assignedServices = resolveServices(req.serviceIds());

        String doctorCode = generateUniqueDoctorCode();

        Provider provider = Provider.builder()
                .user(savedUser)
                .doctorCode(doctorCode)
                .specialty(req.specialty().trim())
                .bio(req.bio() != null ? req.bio().trim() : null)
                .active(true)
                .services(assignedServices)
                .build();
        Provider savedProvider = providerRepository.save(provider);

        // Seed sensible default Mon-Fri schedule (09:00-17:00 with 13:00-14:00 lunch break)
        for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)) {
            availabilityRuleRepository.save(AvailabilityRule.builder()
                    .provider(savedProvider).dayOfWeek(day)
                    .startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(17, 0))
                    .ruleType(RuleType.WORKING).build());
            availabilityRuleRepository.save(AvailabilityRule.builder()
                    .provider(savedProvider).dayOfWeek(day)
                    .startTime(LocalTime.of(13, 0)).endTime(LocalTime.of(14, 0))
                    .ruleType(RuleType.BREAK).build());
        }

        emailService.sendDoctorWelcomeEmail(
                doctorCode,
                savedUser.getName(),
                savedUser.getEmail(),
                req.password(),
                settingsService.getEntity().getClinicName()
        );

        return toProviderResponse(savedProvider);
    }

    private String generateUniqueDoctorCode() {
        long seq = providerRepository.count() + 1001;
        String candidate = "DOC-" + seq;
        while (providerRepository.existsByDoctorCodeIgnoreCase(candidate)) {
            seq++;
            candidate = "DOC-" + seq;
        }
        return candidate;
    }

    @Transactional
    public void resetProviderPassword(Long id, ResetProviderPasswordRequest req) {
        Provider provider = providerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + id));
        User user = provider.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public ProviderResponse updateProvider(Long id, UpdateProviderRequest req) {
        Provider provider = providerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + id));
        provider.setSpecialty(req.specialty().trim());
        provider.setBio(req.bio() != null ? req.bio().trim() : null);
        if (req.active() != null) {
            provider.setActive(req.active());
        }
        if (req.serviceIds() != null) {
            provider.setServices(resolveServices(req.serviceIds()));
        }
        return toProviderResponse(providerRepository.save(provider));
    }

    private Set<ServiceItem> resolveServices(List<Long> serviceIds) {
        if (serviceIds == null || serviceIds.isEmpty()) {
            return new HashSet<>();
        }
        List<ServiceItem> found = serviceRepository.findAllById(serviceIds);
        return new HashSet<>(found);
    }

    private ServiceResponse toServiceResponse(ServiceItem s, List<Provider> allProviders) {
        List<ProviderSummary> assigned = allProviders.stream()
                .filter(p -> p.getServices().stream().anyMatch(ps -> ps.getId().equals(s.getId())))
                .map(p -> new ProviderSummary(p.getId(), p.getDoctorCode(), p.getUser().getName(), p.getSpecialty()))
                .toList();
        return new ServiceResponse(s.getId(), s.getName(), s.getDescription(), s.getDurationMinutes(), s.getPrice(), s.getActive(), assigned);
    }

    private ProviderResponse toProviderResponse(Provider p) {
        List<ServiceSummary> summaries = p.getServices().stream()
                .sorted(Comparator.comparing(ServiceItem::getName))
                .map(s -> new ServiceSummary(s.getId(), s.getName(), s.getDurationMinutes(), s.getPrice()))
                .toList();
        return new ProviderResponse(
                p.getId(),
                p.getUser().getId(),
                p.getDoctorCode(),
                p.getUser().getName(),
                p.getUser().getEmail(),
                p.getUser().getPhone(),
                p.getSpecialty(),
                p.getBio(),
                p.getActive(),
                summaries
        );
    }
}
