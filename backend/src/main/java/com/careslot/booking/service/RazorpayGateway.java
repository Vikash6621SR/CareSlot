package com.careslot.booking.service;

import com.careslot.booking.exception.BadRequestException;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Refund;
import com.razorpay.Utils;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Thin wrapper around the Razorpay Java SDK (1.4.10).
 * The server is the only place that creates orders, issues refunds,
 * and verifies checkout / webhook HMAC signatures.
 */
@Component
public class RazorpayGateway {

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;

    public RazorpayGateway(
            @Value("${razorpay.key-id}") String keyId,
            @Value("${razorpay.key-secret}") String keySecret,
            @Value("${razorpay.webhook-secret:}") String webhookSecret
    ) {
        this.keyId = keyId;
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
    }

    /** Public key id, safe to send to the browser for Razorpay Checkout. */
    public String keyId() {
        return keyId;
    }

    /** Creates an order on Razorpay. amountPaise is INR x 100. */
    public String createOrder(long amountPaise, String receipt) {
        try {
            RazorpayClient client = new RazorpayClient(keyId, keySecret);
            JSONObject request = new JSONObject();
            request.put("amount", amountPaise);
            request.put("currency", "INR");
            request.put("receipt", receipt);
            Order order = client.orders.create(request);
            return order.get("id");
        } catch (RazorpayException ex) {
            throw new IllegalStateException("Could not create payment order with Razorpay", ex);
        }
    }

    /**
     * Issues a real refund through Razorpay (verified against razorpay-java 1.4.10:
     * PaymentClient.refund(String paymentId, JSONObject request)).
     */
    public String createRefund(String paymentId, long amountPaise, String reason) {
        try {
            RazorpayClient client = new RazorpayClient(keyId, keySecret);
            JSONObject request = new JSONObject();
            request.put("amount", amountPaise);
            if (StringUtils.hasText(reason)) {
                JSONObject notes = new JSONObject();
                notes.put("reason", reason.length() > 200 ? reason.substring(0, 200) : reason);
                request.put("notes", notes);
            }
            Refund refund = client.payments.refund(paymentId, request);
            return refund.get("id");
        } catch (RazorpayException ex) {
            throw new IllegalStateException("Razorpay refund failed for payment " + paymentId, ex);
        }
    }

    /** Throws BadRequestException unless the signature proves Razorpay issued this payment for this order. */
    public void verifySignature(String orderId, String paymentId, String signature) {
        try {
            JSONObject attributes = new JSONObject();
            attributes.put("razorpay_order_id", orderId);
            attributes.put("razorpay_payment_id", paymentId);
            attributes.put("razorpay_signature", signature);
            if (!Utils.verifyPaymentSignature(attributes, keySecret)) {
                throw new BadRequestException("Payment signature verification failed.");
            }
        } catch (RazorpayException ex) {
            throw new BadRequestException("Payment signature verification failed.");
        }
    }

    /** Verifies Razorpay webhook HMAC signature using RAZORPAY_WEBHOOK_SECRET. */
    public void verifyWebhookSignature(String payload, String signature) {
        if (!StringUtils.hasText(webhookSecret)) {
            throw new BadRequestException("Webhook secret is not configured.");
        }
        if (!StringUtils.hasText(signature)) {
            throw new BadRequestException("Missing X-Razorpay-Signature header.");
        }
        try {
            if (!Utils.verifyWebhookSignature(payload, signature, webhookSecret)) {
                throw new BadRequestException("Invalid Razorpay webhook signature.");
            }
        } catch (RazorpayException ex) {
            throw new BadRequestException("Invalid Razorpay webhook signature.");
        }
    }
}
