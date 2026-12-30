package com.careslot.booking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "clinics")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Clinic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "clinic_code", nullable = false, unique = true, length = 30)
    private String clinicCode;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(length = 40)
    private String phone;

    @Column(length = 180)
    private String email;

    @Column(length = 300)
    private String address;

    @Column(nullable = false, length = 60)
    @Builder.Default
    private String timezone = "Asia/Kolkata";

    @Column(name = "cancellation_window_hours", nullable = false)
    @Builder.Default
    private Integer cancellationWindowHours = 2;

    @Column(name = "slot_interval_minutes", nullable = false)
    @Builder.Default
    private Integer slotIntervalMinutes = 15;

    @Column(name = "reminder_email_enabled", nullable = false)
    @Builder.Default
    private Boolean reminderEmailEnabled = true;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
        if (timezone == null || timezone.isBlank()) {
            timezone = "Asia/Kolkata";
        }
        if (cancellationWindowHours == null) {
            cancellationWindowHours = 2;
        }
        if (slotIntervalMinutes == null) {
            slotIntervalMinutes = 15;
        }
        if (reminderEmailEnabled == null) {
            reminderEmailEnabled = true;
        }
        if (active == null) {
            active = true;
        }
    }
}
