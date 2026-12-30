package com.careslot.booking.repository;

import com.careslot.booking.entity.Provider;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProviderRepository extends JpaRepository<Provider, Long> {

    Optional<Provider> findByUserId(Long userId);

    Optional<Provider> findByDoctorCodeIgnoreCase(String doctorCode);

    boolean existsByDoctorCodeIgnoreCase(String doctorCode);

    /**
     * Acquires a pessimistic write lock (SELECT ... FOR UPDATE) on the provider row.
     * Used inside @Transactional booking creation & rescheduling to prevent double-booking
     * even under concurrent requests with overlapping durations.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Provider p WHERE p.id = :id")
    Optional<Provider> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            SELECT DISTINCT p FROM Provider p
            LEFT JOIN FETCH p.services
            JOIN FETCH p.user
            WHERE p.active = true
            ORDER BY p.user.name ASC
            """)
    List<Provider> findAllActiveWithDetails();

    @Query("""
            SELECT DISTINCT p FROM Provider p
            LEFT JOIN FETCH p.services
            JOIN FETCH p.user
            ORDER BY p.user.name ASC
            """)
    List<Provider> findAllWithDetails();

    @Query("""
            SELECT DISTINCT p FROM Provider p
            JOIN p.services s
            LEFT JOIN FETCH p.services allS
            JOIN FETCH p.user
            WHERE p.active = true AND s.id = :serviceId AND s.active = true
            ORDER BY p.user.name ASC
            """)
    List<Provider> findActiveByServiceId(@Param("serviceId") Long serviceId);
}
