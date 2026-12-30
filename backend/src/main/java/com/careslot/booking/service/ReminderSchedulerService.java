package com.careslot.booking.service;

import com.careslot.booking.dto.ReminderDtos.ReminderDetailResponse;
import com.careslot.booking.dto.ReminderDtos.ReminderRunResult;
import com.careslot.booking.entity.*;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.ReminderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * Idempotent scheduled reminder dispatcher.
 * - Protected by ShedLock so multiple instances do not double-run the job.
 * - Only processes reminders where sent_at IS NULL, status in (PENDING, RETRY),
 *   scheduled_for <= now, and attempts < max_attempts.
 * - Tracks attempts & last_error for safe retries.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderSchedulerService {

    private final ReminderRepository reminderRepository;
    private final EmailService emailService;
    private final NotificationService notificationService;
    private final SettingsService settingsService;
    private final Clock clock;

    @Scheduled(fixedDelayString = "${app.reminders.poll-interval-ms:60000}", initialDelay = 15000)
    @SchedulerLock(name = "sendDueReminders", lockAtMostFor = "PT5M", lockAtLeastFor = "PT10S")
    public void scheduledRun() {
        ReminderRunResult result = processDueReminders();
        if (result.processed() > 0) {
            log.info("Reminder job finished: processed={}, sent={}, failed={}, skipped={}",
                    result.processed(), result.sent(), result.failed(), result.skipped());
        }
    }

    @Transactional
    public ReminderRunResult processDueReminders() {
        AppSettings settings = settingsService.getEntity();
        if (!Boolean.TRUE.equals(settings.getReminderEmailEnabled())) {
            log.debug("Reminder emails are disabled in clinic settings; skipping run.");
            return new ReminderRunResult(0, 0, 0, 0);
        }

        Instant now = clock.instant();
        List<Reminder> due = reminderRepository.findDueReminders(now);

        int sent = 0;
        int failed = 0;
        int skipped = 0;

        for (Reminder reminder : due) {
            // Idempotency guard: never re-send a reminder that already has sent_at populated
            if (reminder.getSentAt() != null || reminder.getStatus() == ReminderStatus.SENT) {
                skipped++;
                continue;
            }

            Booking booking = reminder.getBooking();
            if (booking.getStatus() != BookingStatus.CONFIRMED || !booking.getStartAt().isAfter(now)) {
                reminder.setStatus(ReminderStatus.CANCELLED);
                reminder.setLastError("Booking is no longer active or already passed.");
                reminderRepository.save(reminder);
                skipped++;
                continue;
            }

            int nextAttempt = reminder.getAttempts() + 1;
            reminder.setAttempts(nextAttempt);

            try {
                emailService.sendReminderEmail(
                        booking,
                        reminder.getType(),
                        settings.getClinicName(),
                        settings.getDefaultTimezone()
                );
                reminder.setSentAt(clock.instant());
                reminder.setStatus(ReminderStatus.SENT);
                reminder.setLastError(null);
                notificationService.notify(
                        booking.getCustomer(),
                        reminder.getType() == ReminderType.REMINDER_24H ? "Reminder: Tomorrow's Visit" : "Reminder: Visit in 1 Hour",
                        booking.getService().getName() + " with " + booking.getProvider().getUser().getName()
                                + " is coming up soon (Booking #" + booking.getId() + ").",
                        "REMINDER"
                );
                sent++;
            } catch (Exception ex) {
                String err = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
                reminder.setLastError(err.length() > 490 ? err.substring(0, 490) : err);
                if (nextAttempt >= reminder.getMaxAttempts()) {
                    reminder.setStatus(ReminderStatus.FAILED);
                } else {
                    reminder.setStatus(ReminderStatus.RETRY);
                }
                failed++;
                log.warn("Failed to send reminder #{} (attempt {}/{}): {}",
                        reminder.getId(), nextAttempt, reminder.getMaxAttempts(), err);
            }
            reminderRepository.save(reminder);
        }

        return new ReminderRunResult(due.size(), sent, failed, skipped);
    }

    @Transactional(readOnly = true)
    public List<ReminderDetailResponse> getAllReminders() {
        return reminderRepository.findAllWithDetails().stream()
                .map(r -> new ReminderDetailResponse(
                        r.getId(),
                        r.getBooking().getId(),
                        r.getBooking().getCustomer().getName(),
                        r.getBooking().getCustomer().getEmail(),
                        r.getBooking().getService().getName(),
                        r.getBooking().getProvider().getUser().getName(),
                        r.getBooking().getStartAt(),
                        r.getType(),
                        r.getScheduledFor(),
                        r.getSentAt(),
                        r.getAttempts(),
                        r.getMaxAttempts(),
                        r.getStatus(),
                        r.getLastError()
                ))
                .toList();
    }

    @Transactional
    public ReminderDetailResponse retryReminder(Long reminderId) {
        Reminder r = reminderRepository.findById(reminderId)
                .orElseThrow(() -> new ResourceNotFoundException("Reminder not found: " + reminderId));
        if (r.getStatus() == ReminderStatus.SENT) {
            throw new BadRequestException("Reminder has already been sent.");
        }
        r.setStatus(ReminderStatus.RETRY);
        r.setAttempts(0);
        r.setScheduledFor(clock.instant());
        r.setLastError(null);
        reminderRepository.save(r);

        processDueReminders();

        Reminder updated = reminderRepository.findById(reminderId).orElse(r);
        Booking b = updated.getBooking();
        return new ReminderDetailResponse(
                updated.getId(),
                b.getId(),
                b.getCustomer().getName(),
                b.getCustomer().getEmail(),
                b.getService().getName(),
                b.getProvider().getUser().getName(),
                b.getStartAt(),
                updated.getType(),
                updated.getScheduledFor(),
                updated.getSentAt(),
                updated.getAttempts(),
                updated.getMaxAttempts(),
                updated.getStatus(),
                updated.getLastError()
        );
    }
}
