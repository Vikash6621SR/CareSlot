-- Stores the Razorpay order id created for each booking so payment callbacks can be matched to it.
ALTER TABLE bookings ADD COLUMN gateway_order_id VARCHAR(64) NULL;
CREATE INDEX idx_bookings_gateway_order ON bookings (gateway_order_id);
