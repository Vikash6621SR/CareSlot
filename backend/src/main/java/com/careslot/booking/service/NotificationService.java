package com.careslot.booking.service;

import com.careslot.booking.entity.Notification;
import com.careslot.booking.entity.User;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Transactional
    public void notify(User user, String title, String message, String type) {
        notificationRepository.save(Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type != null ? type : "INFO")
                .readFlag(false)
                .build());
        // Ready extension hook for WhatsApp / SMS providers (Twilio, Gupshup, Interakt)
        log.info("[NOTIFICATION-CHANNEL] to={} type={} title='{}' (WhatsApp/SMS hook ready)",
                user.getPhone() != null ? user.getPhone() : user.getEmail(), type, title);
    }

    @Transactional(readOnly = true)
    public List<NotificationView> listForUser(Long userId) {
        return notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(n -> new NotificationView(n.getId(), n.getTitle(), n.getMessage(), n.getType(), n.getReadFlag(), n.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notificationRepository.countByUserIdAndReadFlagFalse(userId);
    }

    @Transactional
    public void markRead(Long userId, Long notificationId) {
        Notification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (n.getUser().getId().equals(userId)) {
            n.setReadFlag(true);
            notificationRepository.save(n);
        }
    }

    @Transactional
    public void markAllRead(Long userId) {
        List<Notification> list = notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
        for (Notification n : list) {
            if (!Boolean.TRUE.equals(n.getReadFlag())) {
                n.setReadFlag(true);
                notificationRepository.save(n);
            }
        }
    }

    public record NotificationView(
            Long id,
            String title,
            String message,
            String type,
            Boolean read,
            Instant createdAt
    ) {}
}
