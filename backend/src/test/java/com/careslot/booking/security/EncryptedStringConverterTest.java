package com.careslot.booking.security;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class EncryptedStringConverterTest {

    @AfterEach
    void cleanup() {
        EncryptedStringConverter.configureKey(null);
    }

    @Test
    void encryptsAndDecryptsClinicalNotesWithAes256Gcm() {
        byte[] key = new byte[32];
        for (int i = 0; i < 32; i++) key[i] = (byte) (i + 7);
        EncryptedStringConverter.configureKey(Base64.getEncoder().encodeToString(key));

        EncryptedStringConverter converter = new EncryptedStringConverter();
        String plaintext = "BP 118/76. Prescribed Amoxicillin 500mg TID for 5 days.";

        String encrypted = converter.convertToDatabaseColumn(plaintext);
        assertThat(encrypted).startsWith("ENC:v1:");
        assertThat(encrypted).doesNotContain("Amoxicillin");

        String decrypted = converter.convertToEntityAttribute(encrypted);
        assertThat(decrypted).isEqualTo(plaintext);
    }
}
