package com.careslot.booking.service;

import com.careslot.booking.dto.SettingsDtos.*;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.*;

@Service
@RequiredArgsConstructor
public class SettingsService {

    private final AppSettingsRepository settingsRepository;
    private final ServiceRepository serviceRepository;
    private final ProviderRepository providerRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final ReminderRepository reminderRepository;

    @Transactional(readOnly = true)
    public AppSettings getEntity() {
        return settingsRepository.findById(AppSettings.SINGLETON_ID)
                .orElseGet(() -> AppSettings.builder()
                        .id(AppSettings.SINGLETON_ID)
                        .clinicName("CareSlot Clinic")
                        .defaultTimezone("Asia/Kolkata")
                        .cancellationWindowHours(2)
                        .slotIntervalMinutes(15)
                        .reminderEmailEnabled(true)
                        .contactPhone(null)
                        .contactEmail(null)
                        .clinicAddress(null)
                        .build());
    }

    @Transactional(readOnly = true)
    public AppSettingsResponse getSettings() {
        return toResponse(getEntity());
    }

    @Transactional
    public AppSettingsResponse updateSettings(AppSettingsRequest request) {
        validateZoneId(request.defaultTimezone());
        AppSettings settings = getEntity();
        settings.setId(AppSettings.SINGLETON_ID);
        settings.setClinicName(request.clinicName().trim());
        settings.setDefaultTimezone(request.defaultTimezone().trim());
        settings.setCancellationWindowHours(request.cancellationWindowHours());
        settings.setSlotIntervalMinutes(request.slotIntervalMinutes());
        settings.setReminderEmailEnabled(request.reminderEmailEnabled());
        settings.setContactPhone(trimOrNull(request.contactPhone()));
        settings.setContactEmail(trimOrNull(request.contactEmail()));
        settings.setClinicAddress(trimOrNull(request.clinicAddress()));
        return toResponse(settingsRepository.save(settings));
    }

    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        return new DashboardStatsResponse(
                serviceRepository.count(),
                providerRepository.findAllActiveWithDetails().size(),
                userRepository.findByRoleOrderByNameAsc(Role.CUSTOMER).size(),
                bookingRepository.countByStatus(BookingStatus.CONFIRMED),
                bookingRepository.countByStatus(BookingStatus.CANCELLED),
                bookingRepository.countByStatus(BookingStatus.COMPLETED),
                reminderRepository.countByStatus(ReminderStatus.PENDING) + reminderRepository.countByStatus(ReminderStatus.RETRY),
                reminderRepository.countByStatus(ReminderStatus.SENT),
                reminderRepository.countByStatus(ReminderStatus.FAILED)
        );
    }

    @Transactional(readOnly = true)
    public List<PatientSummaryResponse> getPatientsDirectory() {
        List<User> customers = userRepository.findByRoleOrderByNameAsc(Role.CUSTOMER);
        List<Booking> allBookings = bookingRepository.findAllWithDetails();

        Map<Long, List<Booking>> byCustomer = new HashMap<>();
        for (Booking b : allBookings) {
            byCustomer.computeIfAbsent(b.getCustomer().getId(), k -> new ArrayList<>()).add(b);
        }

        return customers.stream().map(u -> {
            List<Booking> list = byCustomer.getOrDefault(u.getId(), List.of());
            long completed = list.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED).count();
            BigDecimal spent = list.stream()
                    .filter(b -> b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.COMPLETED)
                    .map(Booking::getTotalPrice)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            return new PatientSummaryResponse(
                    u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getTimezone(),
                    list.size(), completed, spent, u.getCreatedAt()
            );
        }).toList();
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse getAnalytics() {
        List<Booking> all = bookingRepository.findAllWithDetails();
        long confirmed = 0, completed = 0, cancelled = 0, noShow = 0;
        BigDecimal totalRevenue = BigDecimal.ZERO;
        Map<String, long[]> countBySvc = new LinkedHashMap<>();
        Map<String, BigDecimal> revBySvc = new LinkedHashMap<>();

        for (Booking b : all) {
            switch (b.getStatus()) {
                case CONFIRMED -> confirmed++;
                case COMPLETED -> completed++;
                case CANCELLED -> cancelled++;
                case NO_SHOW -> noShow++;
            }
            String svcName = b.getService().getName();
            if (b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.COMPLETED) {
                totalRevenue = totalRevenue.add(b.getTotalPrice());
                countBySvc.computeIfAbsent(svcName, k -> new long[1])[0]++;
                revBySvc.merge(svcName, b.getTotalPrice(), BigDecimal::add);
            }
        }

        List<ServiceRevenuePoint> revenueByService = revBySvc.entrySet().stream()
                .map(e -> new ServiceRevenuePoint(e.getKey(), countBySvc.getOrDefault(e.getKey(), new long[]{0})[0], e.getValue()))
                .sorted(Comparator.comparing(ServiceRevenuePoint::revenue).reversed())
                .toList();

        long sent = reminderRepository.countByStatus(ReminderStatus.SENT);
        long failed = reminderRepository.countByStatus(ReminderStatus.FAILED);
        double deliveryRate = (sent + failed) == 0 ? 100.0 : Math.round((sent * 1000.0) / (sent + failed)) / 10.0;

        return new AnalyticsResponse(
                totalRevenue, all.size(), confirmed, completed, cancelled, noShow, deliveryRate, revenueByService
        );
    }

    public ZoneId resolveZoneId(String requestedTimezone) {
        String zoneStr = (requestedTimezone == null || requestedTimezone.isBlank())
                ? getEntity().getDefaultTimezone()
                : requestedTimezone.trim();
        return validateZoneId(zoneStr);
    }

    public ZoneId validateZoneId(String zoneId) {
        try {
            return ZoneId.of(zoneId);
        } catch (Exception ex) {
            throw new BadRequestException("Invalid timezone ID: " + zoneId + ". Example: Asia/Kolkata or UTC");
        }
    }

    private String trimOrNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private AppSettingsResponse toResponse(AppSettings s) {
        return new AppSettingsResponse(
                s.getClinicName(),
                s.getDefaultTimezone(),
                s.getCancellationWindowHours(),
                s.getSlotIntervalMinutes(),
                s.getReminderEmailEnabled(),
                s.getContactPhone(),
                s.getContactEmail(),
                s.getClinicAddress(),
                s.getUpdatedAt()
        );
    }
}
