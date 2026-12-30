package com.careslot.booking.dto;

import com.careslot.booking.entity.PaymentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class PaymentDtos {

    /** Returned to the browser to open Razorpay Checkout. Contains only public values. */
    public record CreateOrderResponse(
            String orderId,
            long amountPaise,
            String currency,
            String keyId
    ) {}

    /** Sent by the browser after Razorpay Checkout succeeds. The server verifies the signature. */
    public record VerifyPaymentRequest(
            @NotBlank @Size(max = 64) String razorpayOrderId,
            @NotBlank @Size(max = 64) String razorpayPaymentId,
            @NotBlank @Size(max = 256) String razorpaySignature
    ) {}

    /** Patient-safe payment details: only what is needed to show who is being paid. */
    public record PatientPaymentInfoResponse(
            Long providerId,
            String doctorName,
            String upiId,
            String accountHolderName
    ) {}

    public record PaymentResponse(
            Long id,
            Long bookingId,
            Long providerId,
            String providerName,
            String customerName,
            String serviceName,
            BigDecimal amount,
            String currency,
            String paymentMethod,
            String transactionRef,
            String creditedAccount,
            PaymentStatus status,
            Instant paidAt,
            Instant refundedAt
    ) {}

    public record PayoutAccountRequest(
            @Size(max = 120) String upiId,
            @Size(max = 120) String accountHolderName,
            @Size(max = 120) String bankName,
            @Size(max = 10) String accountLast4,
            @Size(max = 20) String ifscCode,
            @Size(max = 120) String assistantName,
            @Size(max = 180) String assistantEmail
    ) {}

    /** Full payout details. Only the owning doctor and admins may receive this. */
    public record PayoutAccountResponse(
            Long providerId,
            String providerName,
            String upiId,
            String accountHolderName,
            String bankName,
            String accountLast4,
            String ifscCode,
            String assistantName,
            String assistantEmail,
            String summaryLabel
    ) {}

    public record DoctorEarningsResponse(
            Long providerId,
            BigDecimal totalReceived,
            long paidPaymentsCount,
            long awaitingScheduleCount,
            long confirmedPaidCount,
            PayoutAccountResponse payoutAccount,
            List<PaymentResponse> payments
    ) {}

    public record ConfirmScheduleRequest(
            Instant confirmedStartAt,
            @Size(max = 500) String notes
    ) {}

    public record RefundBookingRequest(
            @Size(max = 300) String reason
    ) {}
}
