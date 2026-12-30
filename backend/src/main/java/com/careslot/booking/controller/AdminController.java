package com.careslot.booking.controller;

import com.careslot.booking.dto.ReminderDtos.ReminderDetailResponse;
import com.careslot.booking.dto.ReminderDtos.ReminderRunResult;
import com.careslot.booking.dto.SettingsDtos.AnalyticsResponse;
import com.careslot.booking.dto.SettingsDtos.AppSettingsRequest;
import com.careslot.booking.dto.SettingsDtos.AppSettingsResponse;
import com.careslot.booking.dto.SettingsDtos.DashboardStatsResponse;
import com.careslot.booking.dto.SettingsDtos.PatientSummaryResponse;
import com.careslot.booking.entity.AuditLog;
import com.careslot.booking.service.AuditService;
import com.careslot.booking.service.ReminderSchedulerService;
import com.careslot.booking.service.SettingsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AdminController {

    private final SettingsService settingsService;
    private final ReminderSchedulerService reminderSchedulerService;
    private final AuditService auditService;

    @GetMapping("/settings/public")
    public AppSettingsResponse getPublicSettings() {
        return settingsService.getSettings();
    }

    @PutMapping("/admin/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public AppSettingsResponse updateSettings(@Valid @RequestBody AppSettingsRequest request) {
        return settingsService.updateSettings(request);
    }

    @GetMapping("/admin/stats")
    @PreAuthorize("hasRole('ADMIN')")
    public DashboardStatsResponse getStats() {
        return settingsService.getDashboardStats();
    }

    @GetMapping("/admin/analytics")
    @PreAuthorize("hasRole('ADMIN')")
    public AnalyticsResponse getAnalytics() {
        return settingsService.getAnalytics();
    }

    @GetMapping("/admin/patients")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PatientSummaryResponse> getPatients() {
        return settingsService.getPatientsDirectory();
    }

    @GetMapping("/admin/reminders")
    @PreAuthorize("hasRole('ADMIN')")
    public List<ReminderDetailResponse> listReminders() {
        return reminderSchedulerService.getAllReminders();
    }

    @PostMapping("/admin/reminders/run")
    @PreAuthorize("hasRole('ADMIN')")
    public ReminderRunResult runRemindersNow() {
        return reminderSchedulerService.processDueReminders();
    }

    @PostMapping("/admin/reminders/{id}/retry")
    @PreAuthorize("hasRole('ADMIN')")
    public ReminderDetailResponse retryReminder(@PathVariable Long id) {
        return reminderSchedulerService.retryReminder(id);
    }

    @GetMapping("/admin/audit-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public List<AuditLog> getAuditLogs() {
        return auditService.getRecentLogs();
    }
}
