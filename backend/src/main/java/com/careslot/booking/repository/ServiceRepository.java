package com.careslot.booking.repository;

import com.careslot.booking.entity.ServiceItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceRepository extends JpaRepository<ServiceItem, Long> {
    List<ServiceItem> findByActiveTrueOrderByNameAsc();
    List<ServiceItem> findAllByOrderByNameAsc();
}
