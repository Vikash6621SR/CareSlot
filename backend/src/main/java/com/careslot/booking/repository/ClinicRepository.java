package com.careslot.booking.repository;

import com.careslot.booking.entity.Clinic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ClinicRepository extends JpaRepository<Clinic, Long> {
    Optional<Clinic> findByClinicCodeIgnoreCase(String clinicCode);
    boolean existsByClinicCodeIgnoreCase(String clinicCode);
    List<Clinic> findAllByOrderByCreatedAtDesc();
}
