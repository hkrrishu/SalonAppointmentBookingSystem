# ÉLORA — Salon Appointment Booking System

A backend-focused Node.js salon scheduling project with a premium HTML/CSS/JavaScript frontend. Built for **Test Question 1**: customers, salon services, staff, working hours, available appointment slots, online payment, appointment management, automated reminders, reviews and an administration dashboard.

![Node.js](https://img.shields.io/badge/Node.js-Express-3c6b4b) ![Database](https://img.shields.io/badge/Database-MySQL%20%2B%20Sequelize-426d98) ![Authentication](https://img.shields.io/badge/Auth-JWT-a9704e)

## Technologies

**Backend:** Node.js, Express, Sequelize, MySQL, JWT, bcrypt, Cashfree PG, Brevo transactional email, cron, PDFKit.

**Frontend:** HTML, CSS, JavaScript and GSAP animations. All frontend files are served by Express.

## Local setup

Requirements: Node.js **20.19+** (or newer), MySQL 8+, npm.

1. Clone the repository and enter `backend`.
2. Run `npm install`.
3. Run `CREATE DATABASE IF NOT EXISTS salon_booking;` in MySQL.
4. Copy `.env.example` to `.env`, add MySQL credentials and a long random `JWT_SECRET`.
5. Run `npm run seed` once to load **six sample services**, **three staff profiles** and their weekly working hours.
6. Run `npm start` or `npm run dev` (requires nodemon).
7. Open **http://localhost:3000**.

```bash
cd backend
npm install
# Create the salon_booking database in MySQL and configure backend/.env first
npm run seed
npm start
```

Seed is designed to be rerunnable without duplicating sample services or staff. Existing availability is preserved. Monday is closed in the sample schedule. Seed staff email addresses are fictional and must be replaced for real staff login/replies.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | Express port, defaults to 3000 |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` | MySQL connection |
| `JWT_SECRET` | Strong secret for JWT signing; never commit |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Cashfree payment gateway |
| `CASHFREE_ENV` | `SANDBOX` or `PRODUCTION` |
| `BREVO_API_KEY` | Brevo transactional email API |
| `BREVO_SENDER_EMAIL` | Verified sender address in Brevo |
| `APP_URL` | Exact public origin, e.g. `https://salon.example.com` |

**Secure test admin account:** register as a customer through `/signup.html`, then promote **only that trusted account** using the following SQL in your local database:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-admin-email@example.com';
```

Then log in again. Customer signup **never** accepts a role supplied by the browser.

To allow a staff member to answer assigned reviews, ask them to register with the **same email as their staff profile**. Then, as admin, choose **Staff Login** on their row in the dashboard. This uses an admin-only API and never exposes role selection during public signup.

## Booking flow

1. Register/log in.
2. Choose a service, assigned professional, date and a free slot.
3. Backend checks three intersecting schedules: salon hours, professional hours and service availability; also checks existing appointments.
4. A **15-minute pending-payment reservation** is created, with a staff database row lock to serialize booking requests.
5. Cashfree creates the payment order for the **actual saved service amount**.
6. Server fetches and checks the Cashfree order status, amount, currency and ID before confirming the booking.
7. Brevo sends a confirmation email (if configured).
8. Cron checks for upcoming appointments every **15 minutes** and sends reminders within **24 hours** before start.
9. A customer may reschedule/cancel under a **2-hour cutoff**, subject to payment/refund restrictions.
10. A PDF invoice is generated as soon as Cashfree verifies a successful paid appointment. Customers can download it immediately from the payment confirmation page or My Bookings. Admins mark the salon visit `completed` later, after the service has ended.
11. A customer can leave a rating/review after completing an appointment; the matching staff member can reply.

All booking times use **Asia/Kolkata (IST)**. Sunday is `dayOfWeek: 0`, Monday `1`, through Saturday `6`. Appointment slots are spaced in 30-minute increments; duration comes from the chosen service.

**Payment policy:** Only customers can book and pay. Admins can reschedule and issue full Cashfree refunds for verified paid bookings. Refunds have saved IDs and provider-verified statuses; a refund request is not considered successful until Cashfree reports `SUCCESS`. Paid orders reaching the server after their hold expires or conflict with another booking are flagged for manual reconciliation.

## API documentation

Complete method, authentication and body information is in [docs/API.md](docs/API.md).

### Main API groups

| Group | Prefix |
| --- | --- |
| Authentication and profile | `/user` |
| Services and salon opening hours | `/services` |
| Staff and working schedules | `/staff` |
| Available slots and appointments | `/appointments` |
| Cashfree payments | `/payment` |
| Reviews and replies | `/reviews` |
| Admin customer/appointment management | `/admin` |
| Invoice PDF download | `/invoices` |

Use `Authorization: Bearer <JWT>` for authenticated routes.

## Frontend pages

| URL | Function |
| --- | --- |
| `/` or `/index.html` | Cinematic landing page |
| `/services.html` | Service catalogue |
| `/signup.html`, `/login.html` | Customer registration and login |
| `/booking.html` | Booking and Cashfree checkout |
| `/payment-success.html` | Server-side payment status verification after checkout |
| `/myAppointments.html` | My appointments, cancellation, rescheduling, reviews, invoice downloads |
| `/profile.html` | Profile and preferences |
| `/admin.html` | Services, staff, availability, customers, appointments and review responses |

Features rely on live APIs; after seeding they display realistic data. GSAP is loaded from a CDN, and images are hosted remotely. These assets require an internet connection.

## Quick testing

After starting the server, open a **second terminal** in `backend`:

```bash
npm run smoke
```

The smoke test checks public endpoint responses and selected unauthorized-access restrictions. It does **not** process real/sandbox payments, send mail, simulate concurrency, validate CSS in a browser or deploy to AWS.

For authenticated manual testing:

1. Register through the website, then sign in.
2. Promote your own test user to admin (SQL command above), log in again.
3. Visit `/admin.html`, confirm services, staff, weekly hours and assignments.
4. Visit `/booking.html`, select a non-Monday future date; confirm slots appear.
5. For checkout, add **Cashfree sandbox** credentials to `.env`. Confirm using the provider's sandbox payment flow.
6. For notifications, configure Brevo API key and a verified sender (`BREVO_SENDER_EMAIL` in `.env`).
7. Immediately after a successful Cashfree sandbox payment, download the PDF invoice from the success page or My Bookings. After the visit ends, mark the appointment completed to enable the customer review.

## AWS deployment

See [docs/AWS_DEPLOYMENT.md](docs/AWS_DEPLOYMENT.md) for EC2, MySQL, Nginx, HTTPS and production environment setup.

**Deployment status:** Configuration instructions are included; this repository is **not automatically deployed** to AWS. Deployment needs your AWS credentials, public domain, HTTPS and real configuration. Do not represent a local server as a live AWS deployment.

## Security and implementation notes

- Passwords hashed with bcrypt; JWT verifies authenticated user.
- Admin routes use admin-only middleware.
- Customers can only read or change their own bookings; prices are read from the database.
- Payments must be verified by the server; the redirect page alone never marks an appointment paid.
- Input validation, unique emails and conflict checks help prevent invalid records.
- `sequelize.sync()` is for a coursework demo; production deployments should use versioned database migrations.
- `localStorage` stores the frontend JWT in this demo; for a production app, consider secure HttpOnly cookies, rate limiting, CSRF controls, restricted CORS and audited payment webhooks.
- The current application uses email for required notifications; SMS is not separately configured.

## References

- UX inspiration: [Fresha](https://www.fresha.com/)
- API documentation inspiration: [nodejs-ecommerce-api](https://github.com/dinushchathurya/nodejs-ecommerce-api)
- Functional reference: [Salon-Appointment-Booking-System](https://github.com/khushbookachhi09/Salon-Appointment-Booking-System)

This project uses its own implementation and has not been copied verbatim from those references.

## Final demo fixes

- Weekly availability fields accept 24-hour `HH:mm` or `HH:mm:ss` times.
- If a checkout is interrupted, use **My Bookings → Check Payment** on the pending reservation to re-query Cashfree.
- Admins can reschedule confirmed appointments from the dashboard and enable login for existing registered staff accounts.
- Email sender configuration uses `BREVO_SENDER_EMAIL` (with `SENDER_EMAIL` supported for compatibility).
- An admin can request a full Cashfree refund using the Appointments dashboard, then check its provider-reported status. Partial refunds and automatic scheduled refund polling are not included.
- Never publish credentials or paste them into issues, commits or chats. Rotate exposed keys immediately.


## Customer and admin responsibilities

- **Customers** use the public booking, checkout, invoice and self-service appointment pages.
- **Admins** use `/admin.html` for service/staff management, customer management, appointment rescheduling and full Cashfree refunds. Admins cannot create customer bookings or checkout, even if they navigate directly to those API endpoints.
- An invoice is created at verified payment, remains downloadable after appointment completion, and remains part of the payment record if a later refund is issued.
- Emails for confirmation, rescheduling, cancellation and cron reminders use a responsive, branded ÉLORA HTML layout with plain-text content for accessibility.

## Code quality

The project's JavaScript, HTML and CSS files are formatted for review. To keep future edits consistently formatted, run `npm install` and `npm run format` inside `backend/`. Run `npm test` for the built-in email-template tests, and `npm run smoke` while the server is running for public API checks. Gateway transactions and real email delivery still require separate manual tests with sandbox accounts.

**Security:** never commit local `.env` files or paste credentials into chat, issues or screenshots. Rotate keys that have been exposed.
