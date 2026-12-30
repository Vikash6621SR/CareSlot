package com.careslot.booking.controller;

import com.careslot.booking.dto.BookingDtos.BookingResponse;
import com.careslot.booking.dto.PaymentDtos.*;
import com.careslot.booking.security.UserPrincipal;
import com.careslot.booking.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    /** Step 1 of checkout: creates a Razorpay order for the booking's server-side price. */
    @PostMapping("/payments/bookings/{bookingId}/order")
    public CreateOrderResponse createOrder(
            @PathVariable Long bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.createOrder(bookingId, principal);
    }

    /** Step 2 of checkout: verifies the Razorpay signature and records the payment. */
    @PostMapping("/payments/bookings/{bookingId}/verify")
    public PaymentResponse verifyPayment(
            @PathVariable Long bookingId,
            @Valid @RequestBody VerifyPaymentRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.verifyAndRecordPayment(bookingId, request, principal);
    }

    /** Patient-safe payee details for the checkout page. */
    @GetMapping("/payments/bookings/{bookingId}/payment-info")
    public PatientPaymentInfoResponse getPaymentInfo(
            @PathVariable Long bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.getPaymentInfoForBooking(bookingId, principal);
    }

    /** Razorpay server-to-server webhook (verified via X-Razorpay-Signature). */
    @PostMapping("/payments/webhook")
    public org.springframework.http.ResponseEntity<java.util.Map<String, String>> razorpayWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature
    ) {
        paymentService.handleWebhook(rawPayload, signature);
        return org.springframework.http.ResponseEntity.ok(java.util.Map.of("status", "ok"));
    }

    @PostMapping("/bookings/{bookingId}/confirm-schedule")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public BookingResponse confirmSchedule(
            @PathVariable Long bookingId,
            @RequestBody(required = false) ConfirmScheduleRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.confirmAndSchedule(bookingId, request, principal);
    }

    @PostMapping("/bookings/{bookingId}/refund")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public BookingResponse declineAndRefund(
            @PathVariable Long bookingId,
            @RequestBody(required = false) RefundBookingRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.declineAndRefund(bookingId, request, principal);
    }

    @GetMapping("/providers/{providerId}/earnings")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public DoctorEarningsResponse getDoctorEarnings(
            @PathVariable Long providerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.getDoctorEarnings(providerId, principal);
    }

    @GetMapping("/providers/{providerId}/payout-account")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public PayoutAccountResponse getPayoutAccount(
            @PathVariable Long providerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.getPayoutAccount(providerId, principal);
    }

    @PutMapping("/providers/{providerId}/payout-account")
    @PreAuthorize("hasAnyRole('ADMIN', 'PROVIDER')")
    public PayoutAccountResponse updatePayoutAccount(
            @PathVariable Long providerId,
            @Valid @RequestBody PayoutAccountRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return paymentService.updatePayoutAccount(providerId, request, principal);
    }

    @GetMapping("/admin/payments")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PaymentResponse> getAllPayments() {
        return paymentService.getAllPayments();
    }
}
