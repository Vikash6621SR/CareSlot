package com.careslot.booking;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
public class AppointmentBookingApplication {

    @PostConstruct
    public void init() {
        // Store and process all timestamps strictly in UTC.
        // Conversion to user's timezone (e.g., Asia/Kolkata) happens only for slot day boundaries & display.
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(AppointmentBookingApplication.class, args);
    }
}
