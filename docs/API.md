# ÉLORA API Documentation

Base URL: `http://localhost:3000` (replace with deployed origin).

**JSON requests:** `Content-Type: application/json`

**Authentication:** Header `Authorization: Bearer <JWT>` on protected routes.

**Roles:** Public, Customer (registered customer only), Admin, Staff (authenticated user with `staff` role). Booking and payment creation reject admin/staff accounts.

**Times:** Local IST in `HH:mm`; dates in `YYYY-MM-DD`; 0=Sunday, 1=Monday, ..., 6=Saturday.

## 1. Authentication and profiles

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/user/signup` | Public | Register customer |
| POST | `/user/login` | Public | Log in, obtain JWT |
| GET | `/user/profile` | Authenticated | Fetch own profile |
| PUT | `/user/profile` | Authenticated | Update own profile |

```json
POST /user/signup
{"name":"Demo Customer","email":"customer@example.com","phone":"9876543210","password":"StrongPass123!"}

POST /user/login
{"identifier":"customer@example.com","password":"StrongPass123!"}

PUT /user/profile
{"name":"Demo Customer","phone":"9876543210","preferences":"Hair spa, relaxing treatments"}
```

Login returns `token` and `user`. Registering always assigns `customer` role.

## 2. Service management

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/services` | Public | List services with availability |
| GET | `/services/:id` | Public | Service details |
| POST | `/services` | Admin | Create service |
| PUT | `/services/:id` | Admin | Update service |
| DELETE | `/services/:id` | Admin | Remove service if not linked |
| GET | `/services/salon-hours` | Public | List salon working hours |
| PUT | `/services/salon-hours` | Admin | Replace salon working hours |
| GET | `/services/:id/availability` | Public | Get service availability |
| PUT | `/services/:id/availability` | Admin | Replace service availability |

```json
POST /services
{"name":"Signature Haircut","description":"Personalised precision cut","duration":60,"price":899}

PUT /services/salon-hours
{"hours":[{"dayOfWeek":2,"startTime":"10:00","endTime":"19:00","isOpen":true},{"dayOfWeek":3,"startTime":"10:00","endTime":"19:00","isOpen":true}]}

PUT /services/1/availability
{"availability":[{"dayOfWeek":2,"startTime":"10:00","endTime":"19:00"},{"dayOfWeek":3,"startTime":"10:00","endTime":"19:00"}]}
```

The `PUT` availability endpoints replace the entire availability array for that scope. Salon hours must contain at most one entry for each day. A service can have multiple windows per day.

## 3. Staff management

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/staff` | Public | List staff, assigned services and schedules |
| GET | `/staff/:id` | Public | Staff details |
| POST | `/staff` | Admin | Create staff profile |
| PUT | `/staff/:id` | Admin | Edit staff |
| DELETE | `/staff/:id` | Admin | Delete staff if unreferenced |
| PUT | `/staff/:id/services` | Admin | Replace service assignments |
| GET | `/staff/:id/availability` | Public | View staff schedule |
| PUT | `/staff/:id/availability` | Admin | Replace staff schedule |

```json
POST /staff
{"name":"Aanya Sharma","email":"aanya@example.com","phone":"9000000001","specializations":"Haircut, styling","bio":"Expert hairstylist"}

PUT /staff/1/services
{"serviceIds":[1,2]}

PUT /staff/1/availability
{"availability":[{"dayOfWeek":2,"startTime":"10:00","endTime":"18:00"},{"dayOfWeek":3,"startTime":"11:00","endTime":"19:00"}]}
```

## 4. Appointment booking and management

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/appointments/available-slots?serviceId=1&staffId=1&date=2026-12-15` | Public | Available slots |
| POST | `/appointments/book` | Authenticated | Reserve 15-minute slot pending payment |
| GET | `/appointments/my` | Authenticated | My appointment history |
| GET | `/appointments/:id` | Owner / Admin | Appointment details |
| GET | `/appointments/all` | Admin | All appointments with customer details |
| PUT | `/appointments/:id/reschedule` | Owner / Admin | Move confirmed booking |
| PUT | `/appointments/:id/cancel` | Owner / Admin | Cancel unpaid booking |
| PUT | `/appointments/:id/complete` | Admin | Complete paid, finished appointment (invoice already generated after payment) |

```json
POST /appointments/book
{"serviceId":1,"staffId":1,"date":"2026-12-15","startTime":"11:00"}

PUT /appointments/1/reschedule
{"date":"2026-12-16","startTime":"12:00"}
```

Time-slot response example:

```json
{"serviceId":1,"staffId":1,"date":"2026-12-15","slots":[{"startTime":"10:00","endTime":"11:00"},{"startTime":"10:30","endTime":"11:30"}]}
```

Slots are filtered using salon working hours, staff availability, service availability, service duration, existing overlapping bookings and current time. A chosen professional must be assigned to the service.

Cancel/reschedule policy: 2+ hours before appointment; customer cancellation of paid bookings is blocked and admins use a verified Cashfree refund. Completed appointments cannot be rescheduled. Pending-payment holds expire after 15 minutes for availability calculations.

## 5. Payments

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/payment/create-order` | Appointment owner | Create Cashfree checkout session |
| GET | `/payment/status/:orderId` | Appointment owner / Admin | Fetch gateway order and verify payment |

```json
POST /payment/create-order
{"appointmentId":1}
```

Create-order success returns `orderId`, `paymentSessionId`, `amount`, `currency`. Use Cashfree JS checkout with `paymentSessionId`. After redirect to `/payment-success.html?order_id=...`, the status endpoint verifies payment on the **server**.

An order reporting `PAID` is not alone sufficient for confirming an expired/conflicting booking. The server may return `needsSupport: true` for manual reconciliation.

## 6. Appointment reminders and invoices

Every 15 minutes, a cron task checks confirmed/rescheduled appointments whose start time falls within the next 24 hours and sends a Brevo email reminder once.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/invoices/:id` | Appointment owner / Admin | Download PDF invoice immediately after verified payment |

The invoice is generated idempotently as soon as Cashfree payment verification confirms the appointment. Customers can download it from the payment success page or My Bookings. Admins may mark the visit completed later without creating a duplicate invoice.

## 7. Reviews and feedback

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/reviews` | Public | All customer reviews |
| POST | `/reviews` | Authenticated appointment owner | Review completed appointment |
| PUT | `/reviews/:id` | Review owner | Edit rating/comment |
| DELETE | `/reviews/:id` | Review owner / Admin | Delete review |
| PUT | `/reviews/:id/reply` | Assigned Staff / Admin | Respond to review |

```json
POST /reviews
{"appointmentId":1,"rating":5,"comment":"A lovely experience"}

PUT /reviews/1/reply
{"reply":"Thank you! We look forward to your next visit."}
```

A customer can leave **one review per appointment**. Staff reply access requires a staff-role user whose email matches the assigned staff profile; admin can also reply.

## 8. Admin dashboard

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/customers` | Admin | List customers |
| PUT | `/admin/customers/:id` | Admin | Edit customer |
| DELETE | `/admin/customers/:id` | Admin | Delete customer without linked bookings |
| PUT | `/admin/appointments/:id` | Admin | Mark paid appointment completed or cancel unpaid |
| POST | `/admin/appointments/:id/refund` | Admin | Request idempotent full Cashfree refund (`{"reason":"..."}`) |
| GET | `/admin/appointments/:id/refund` | Admin | Refresh refund status directly from Cashfree |

```json
PUT /admin/appointments/1
{"status":"completed"}
```

All admin endpoints enforce both JWT authentication and the admin role.

## 9. Operational

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/health` | Public |

### HTTP response conventions

The API returns JSON for most endpoints. Common codes: `200` success, `201` created, `400` invalid request/policy violation, `401` missing/invalid JWT, `403` role or ownership denied, `404` missing resource, `409` booking conflict or data constraint, `500` server error, `502` payment gateway issue, `503` provider not configured. PDF download returns `application/pdf`.

### Manual test checklist

- [ ] Register and log in; verify profile update
- [ ] Non-admin cannot POST services, manage staff or see customer list
- [ ] Admin can CRUD services/staff and configure all three schedules
- [ ] Assigned staff and eligible service show correct available slots
- [ ] Two overlapping bookings for same staff are rejected
- [ ] Pending reservation blocks slot while active
- [ ] Cashfree sandbox successful payment confirms booking
- [ ] Confirmation/reminder email sends with valid Brevo credentials
- [ ] Reschedule respects cutoff and available slots
- [ ] Customer cancellation respects cutoff and paid refund policy
- [ ] Admin full refund status is verified with Cashfree and never duplicated
- [ ] Successful payment immediately generates downloadable PDF invoice
- [ ] Only completed appointment owner can submit review
- [ ] Assigned staff can reply to its review
- [ ] Admin can inspect appointments and customers


## Additional endpoints and UI support

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/payment/appointment/:id` | Owner / Admin | Find the existing Cashfree order to recover a payment-status check |
| PUT | `/admin/staff/:id/activate-login` | Admin | Enable staff role for a registered user whose email matches that staff profile |

**Reminder:** configure `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` with a verified Brevo sender. Successful customer payment is confirmed only after gateway verification; email delivery itself is independently dependent on Brevo.


## Booking, refund and invoice policy

`POST /appointments/book` and `POST /payment/create-order` are customer-only endpoints. Admins can use `PUT /appointments/:id/reschedule` and the dashboard controls to reschedule an appointment on behalf of its customer, but cannot book.

Refund requests require an admin JWT, a verified paid appointment and a saved Cashfree order. The backend saves one refund ID per appointment and queries Cashfree for the result; statuses such as `PENDING`, `FAILED` and `SUCCESS` are never treated as interchangeable. Successfully refunded confirmed/rescheduled appointments are cancelled and emailed; a completed visit stays completed in the historical record. The original invoice remains available as a record of the payment.

Brevo transactional emails use responsive inline-styled HTML, preserving the ÉLORA editorial palette and typography. They also include plain-text content. The email link opens the authenticated bookings page rather than exposing an invoice without authentication.
