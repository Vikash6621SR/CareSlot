package com.careslot.booking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "app_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AppSettings {

    public static final Long SINGLETON_ID = 1L;

    @Id
    private Long id;

    @Column(name = "clinic_name", nullable = false, length = 150)
    private String clinicName;

    @Column(name = "default_timezone", nullable = false, length = 60)
    private String defaultTimezone;

    @Column(name = "cancellation_window_hours", nullable = false)
    private Integer cancellationWindowHours;

    @Column(name = "slot_interval_minutes", nullable = false)
    private Integer slotIntervalMinutes;

    @Column(name = "reminder_email_enabled", nullable = false)
    private Boolean reminderEmailEnabled;

    @Column(name = "contact_phone", length = 40)
    private String contactPhone;

    @Column(name = "contact_email", length = 180)
    private String contactEmail;

    @Column(name = "clinic_address", length = 300)
    private String clinicAddress;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
