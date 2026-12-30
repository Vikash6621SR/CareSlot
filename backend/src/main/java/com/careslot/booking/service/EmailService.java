package com.careslot.booking.service;

import com.careslot.booking.entity.Booking;
import com.careslot.booking.entity.ReminderType;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

@Service
@Slf4j
public class EmailService {

    private static final DateTimeFormatter DISPLAY_FMT =
            DateTimeFormatter.ofPattern("EEE, dd MMM yyyy 'at' hh:mm a z");

    private final Optional<JavaMailSender> mailSender;
    private final String fromAddress;
    private final String mailHost;
    private final boolean mailEnabled;

    public EmailService(
            Optional<JavaMailSender> mailSender,
            @Value("${app.mail.from:no-reply@careslot.local}") String fromAddress,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${app.mail.enabled:true}") boolean mailEnabled
    ) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.mailHost = mailHost;
        this.mailEnabled = mailEnabled;
    }

    public void sendReminderEmail(Booking booking, ReminderType type, String clinicName, String defaultTimezone) {
        ZoneId zone = ZoneId.of(
                StringUtils.hasText(booking.getCustomer().getTimezone())
                        ? booking.getCustomer().getTimezone()
                        : defaultTimezone
        );
        String formattedTime = DISPLAY_FMT.format(booking.getStartAt().atZone(zone));
        String windowLabel = (type == ReminderType.REMINDER_24H) ? "24 hours" : "1 hour";

        String subject = String.format("[%s] Appointment Reminder (%s before) - %s",
                clinicName, windowLabel, booking.getService().getName());

        String body = String.format("""
                Hello %s,

                This is a friendly reminder that you have an upcoming appointment in %s.

                Clinic:    %s
                Service:   %s (%d mins)
                Provider:  %s (%s)
                When:      %s
                Booking #: %d

                Need to reschedule or cancel? Please log in to your account before the clinic's cancellation cutoff window.

                Thank you,
                %s
                """,
                booking.getCustomer().getName(),
                windowLabel,
                clinicName,
                booking.getService().getName(),
                booking.getService().getDurationMinutes(),
                booking.getProvider().getUser().getName(),
                booking.getProvider().getSpecialty(),
                formattedTime,
                booking.getId(),
                clinicName
        );

        send(booking.getCustomer().getEmail(), subject, body);
    }

    public void sendBookingConfirmation(Booking booking, String clinicName, String defaultTimezone) {
        ZoneId zone = ZoneId.of(
                StringUtils.hasText(booking.getCustomer().getTimezone())
                        ? booking.getCustomer().getTimezone()
                        : defaultTimezone
        );
        String formattedTime = DISPLAY_FMT.format(booking.getStartAt().atZone(zone));
        String subject = String.format("[%s] Booking Confirmed - #%d", clinicName, booking.getId());
        String body = String.format("""
                Hello %s,

                Your appointment has been confirmed!

                Booking #: %d
                Service:   %s (%d mins)
                Provider:  %s (%s)
                When:      %s
                Fee:       INR %s

                You will automatically receive email reminders 24 hours and 1 hour before your appointment.

                Thank you,
                %s
                """,
                booking.getCustomer().getName(),
                booking.getId(),
                booking.getService().getName(),
                booking.getService().getDurationMinutes(),
                booking.getProvider().getUser().getName(),
                booking.getProvider().getSpecialty(),
                formattedTime,
                booking.getTotalPrice().toPlainString(),
                clinicName
        );

        try {
            send(booking.getCustomer().getEmail(), subject, body);
        } catch (Exception ex) {
            // Confirmation email failure should not roll back a valid booking transaction.
            log.warn("Could not send confirmation email for booking #{}: {}", booking.getId(), ex.getMessage());
        }
    }

    public void sendDoctorWelcomeEmail(String doctorCode, String doctorName, String doctorEmail, String tempPassword, String clinicName) {
        String subject = String.format("[%s] Your Doctor Portal Login (%s)", clinicName, doctorCode);
        String body = String.format("""
                Hello %s,

                Welcome to %s! Your Doctor Portal account has been created by the clinic administrator.

                Doctor ID:   %s
                Password:    %s
                Portal URL:  /doctor.html

                Use your Doctor ID (%s) and Password to sign in. You can change your password anytime under Account & Password.

                Best regards,
                %s
                """, doctorName, clinicName, doctorCode, tempPassword, doctorCode, clinicName);

        try {
            send(doctorEmail, subject, body);
        } catch (Exception ex) {
            log.warn("Could not send onboarding email to {}: {}", doctorEmail, ex.getMessage());
        }
    }

    private void send(String to, String subject, String body) {
        if (!mailEnabled || !StringUtils.hasText(mailHost) || mailSender.isEmpty()) {
            log.info("""
                    [EMAIL-DEV-PREVIEW] (SMTP not configured - logged instead of sent)
                    To: {}
                    From: {}
                    Subject: {}
                    {}
                    """, to, fromAddress, subject, body.trim());
            return;
        }

        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(fromAddress);
        msg.setTo(to);
        msg.setSubject(subject);
        msg.setText(body);
        mailSender.get().send(msg);
        log.info("Sent email to {} with subject '{}'", to, subject);
    }
}
