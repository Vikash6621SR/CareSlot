package com.careslot.booking.service;

import com.careslot.booking.dto.ReminderDtos.ReminderRunResult;
import com.careslot.booking.entity.*;
import com.careslot.booking.repository.ReminderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReminderSchedulerServiceTest {

    @Mock ReminderRepository reminderRepository;
    @Mock EmailService emailService;
    @Mock NotificationService notificationService;
    @Mock SettingsService settingsService;
    @Mock Clock clock;

    @InjectMocks ReminderSchedulerService scheduler;

    @Test
    void skipsAlreadySentRemindersForIdempotencyAndMarksRetryOnFailure() {
        Instant now = Instant.parse("2026-12-25T10:00:00Z");
        AppSettings settings = AppSettings.builder()
                .clinicName("CareSlot").defaultTimezone("Asia/Kolkata").reminderEmailEnabled(true).build();

        Booking booking = Booking.builder()
                .id(1L).status(BookingStatus.CONFIRMED).startAt(now.plus(Duration.ofHours(1))).build();

        Reminder alreadySent = Reminder.builder()
                .id(1L).booking(booking).type(ReminderType.REMINDER_24H)
                .sentAt(now.minus(Duration.ofMinutes(5))).status(ReminderStatus.SENT).attempts(1).maxAttempts(3).build();

        Reminder failing = Reminder.builder()
                .id(2L).booking(booking).type(ReminderType.REMINDER_1H)
                .sentAt(null).status(ReminderStatus.PENDING).attempts(0).maxAttempts(3).build();

        when(settingsService.getEntity()).thenReturn(settings);
        when(clock.instant()).thenReturn(now);
        when(reminderRepository.findDueReminders(now)).thenReturn(List.of(alreadySent, failing));
        doThrow(new RuntimeException("SMTP timeout")).when(emailService)
                .sendReminderEmail(any(), eq(ReminderType.REMINDER_1H), any(), any());

        ReminderRunResult result = scheduler.processDueReminders();

        assertThat(result.skipped()).isEqualTo(1);
        assertThat(result.failed()).isEqualTo(1);
        assertThat(failing.getStatus()).isEqualTo(ReminderStatus.RETRY);
        assertThat(failing.getAttempts()).isEqualTo(1);
        assertThat(failing.getLastError()).contains("SMTP timeout");
        verify(emailService, times(1)).sendReminderEmail(any(), any(), any(), any());
    }
}
