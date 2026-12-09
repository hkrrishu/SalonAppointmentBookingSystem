const test = require("node:test");
const assert = require("node:assert/strict");
const { emailTemplate } = require("../services/emailService");

const appointment = {
  id: 42,
  date: "2026-12-15",
  startTime: "10:00:00",
  paymentStatus: "paid",
  status: "confirmed",
  amount: "1299.00",
  serviceId: 3,
  staffId: 7,
};

test("booking email contains reservation and invoice details", () => {
  const html = emailTemplate({
    name: "A Guest",
    title: "Your booking is confirmed!",
    description: "Your treatment awaits.",
    appointment,
    service: { name: "Signature Facial" },
    staff: { name: "Stylist One" },
    extra: {},
  });
  assert.match(html, /ÉLORA/);
  assert.match(html, /Signature Facial/);
  assert.match(html, /Stylist One/);
  assert.match(html, /2026-12-15/);
  assert.match(html, /invoice is available/i);
  assert.match(html, /myAppointments\.html/);
});

test("rescheduling email displays the previous appointment", () => {
  const html = emailTemplate({
    name: "A Guest",
    title: "Your appointment was rescheduled",
    description: "Your new appointment details.",
    appointment,
    service: { name: "Signature Facial" },
    staff: { name: "Stylist One" },
    extra: { previousDate: "2026-12-12", previousTime: "12:00" },
  });
  assert.match(html, /Previous appointment/);
  assert.match(html, /2026-12-12/);
  assert.match(html, /12:00 IST/);
});

test("email safely escapes customer-supplied HTML", () => {
  const html = emailTemplate({
    name: '<script>alert("x")</script>',
    title: "Appointment confirmed",
    description: "Your visit is booked",
    appointment,
    service: { name: "<strong>unsafe</strong>" },
    staff: { name: "Stylist One" },
    extra: {},
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;strong&gt;unsafe&lt;\/strong&gt;/);
});
