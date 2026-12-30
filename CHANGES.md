# CareSlot — Security and payment changes

This version fixes the issues found in the code review. Read this before you run the app.

## What changed

**Security**
- `GET /api/providers/{id}/payout-account` now requires login. Only the doctor, their assistant's account, or an admin can read it. Before, anyone could read a doctor's UPI ID, bank name, account digits and IFSC.
- The patient checkout page uses a new `GET /api/payments/bookings/{id}/payment-info` endpoint, which returns only the payee name and UPI ID.
- `JWT_SECRET` and the database password have no defaults. The app refuses to start without them.
- The JWT secret must decode to at least 32 bytes.
- JWT lifetime changed from 24 hours to 8 hours (`JWT_EXPIRATION_MS` still overrides it).
- Swagger can be turned off with `SWAGGER_ENABLED=false`.
- `docker-compose.yml` and `start-mysql-backend.ps1` no longer contain secrets or personal paths.

**Payments**
- Payments are created and verified on the server with Razorpay.
  1. `POST /api/payments/bookings/{id}/order`: the server sets the amount from the booking and creates a Razorpay order.
  2. The browser opens Razorpay Checkout.
  3. `POST /api/payments/bookings/{id}/verify`: the server checks the Razorpay signature before marking the booking paid.
- The browser no longer handles card numbers, CVV, or typed payment references.
- Repeated verify calls don't charge twice.
- A new Flyway migration (`V6`) adds `bookings.gateway_order_id`.

## Setup

1. Install Java 21, Maven, Node 22, and MySQL 8.
2. Copy `.env.example` to `.env` and fill it in. Generate the JWT secret with `openssl rand -base64 32`.
3. Create Razorpay test keys in the Razorpay Dashboard (Account & Settings > API Keys). Use `rzp_test_` keys while developing.
4. Start the backend: `cd backend && mvn spring-boot:run` (set the environment variables first).
5. Start the frontend: `cd frontend && npm install && npm run dev`.
6. Run the tests: `cd backend && mvn test`.

Rotate the old JWT secret and the old `root` database password. Anyone who has seen the previous code should be assumed to have them.

## Not done yet (next steps)

- **Refunds.** `declineAndRefund` still only updates the local ledger. It must call the Razorpay refund API, or money is not returned to the patient.
- **Webhooks.** Payments succeed only if the browser calls `/verify`. Add Razorpay webhooks (`payment.captured`) to cover cases where the browser closes after paying.
- **Token storage.** The JWT is still in `localStorage`. Move it to an httpOnly cookie.
- **Rate limiting** on login, doctor login, and registration.
- **Password reset** and email verification.
- **Password rules.** The minimum is still 6 characters.
- **Encryption** of clinical notes at rest.

## Verification status

- Frontend: `npm run build` passes.
- Backend: not compiled in this environment, because it has no JDK and no access to Maven Central. Run `mvn test` before you rely on it. The Razorpay SDK is pinned to `1.4.10`.
