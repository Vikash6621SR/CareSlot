package com.careslot.booking.config;

import com.careslot.booking.security.EncryptedStringConverter;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

@Configuration
@Slf4j
public class EncryptionConfig {

    @Value("${app.encryption.key:}")
    private String encryptionKey;

    @PostConstruct
    public void init() {
        if (StringUtils.hasText(encryptionKey)) {
            EncryptedStringConverter.configureKey(encryptionKey);
            log.info("AES-256-GCM encryption enabled for clinical notes at rest.");
        } else {
            EncryptedStringConverter.configureKey(null);
            log.warn("APP_ENCRYPTION_KEY not set — clinical notes stored unencrypted (set a 32-byte Base64 key in production!).");
        }
    }
}
