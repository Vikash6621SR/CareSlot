package com.careslot.booking.controller;

import com.careslot.booking.dto.BookingDtos.*;
import com.careslot.booking.security.UserPrincipal;
import com.careslot.booking.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
            @Valid @RequestBody CreateBookingRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.createBooking(request, principal));
    }

    @GetMapping("/me")
    public List<BookingResponse> myBookings(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.getMyBookings(principal);
    }

    @GetMapping("/provider")
    @PreAuthorize("hasRole('PROVIDER')")
    public List<BookingResponse> providerBookings(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.getProviderBookings(principal);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<BookingResponse> allBookings() {
        return bookingService.getAllBookings();
    }

    @GetMapping("/{id}")
    public BookingResponse getBooking(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.getBookingById(id, principal);
    }

    @PutMapping("/{id}/reschedule")
    public BookingResponse reschedule(
            @PathVariable Long id,
            @Valid @RequestBody RescheduleBookingRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.rescheduleBooking(id, request, principal);
    }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(
            @PathVariable Long id,
            @RequestBody(required = false) CancelBookingRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.cancelBooking(id, request, principal);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public BookingResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateBookingStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.updateStatus(id, request, principal);
    }

    @PatchMapping("/{id}/clinical-notes")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public BookingResponse updateClinicalNotes(
            @PathVariable Long id,
            @Valid @RequestBody UpdateClinicalNotesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.updateClinicalNotes(id, request, principal);
    }
}
