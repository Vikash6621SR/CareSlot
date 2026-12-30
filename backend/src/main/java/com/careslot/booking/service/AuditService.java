package com.careslot.booking.service;

import com.careslot.booking.entity.AuditLog;
import com.careslot.booking.repository.AuditLogRepository;
import com.careslot.booking.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void record(UserPrincipal actor, String action, String entityType, Object entityId, String details) {
        auditLogRepository.save(AuditLog.builder()
                .actorUserId(actor != null ? actor.getId() : null)
                .actorEmail(actor != null ? actor.getEmail() : "SYSTEM/WEBHOOK")
                .actorRole(actor != null ? actor.getRole() : "SYSTEM")
                .action(action)
                .entityType(entityType)
                .entityId(entityId != null ? String.valueOf(entityId) : null)
                .details(details != null && details.length() > 490 ? details.substring(0, 490) : details)
                .build());
    }

    @Transactional(readOnly = true)
    public List<AuditLog> getRecentLogs() {
        return auditLogRepository.findTop200ByOrderByCreatedAtDesc();
    }
}
