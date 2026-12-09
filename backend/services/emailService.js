/**
 * Transactional emails are deliberately self-contained:
 * email clients do not support the website's CSS or GSAP animations.
 */
let client;

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const timeLabel = (appointment) =>
  appointment.date + " · " + String(appointment.startTime).slice(0, 5) + " IST";

function row(label, value) {
  return `<tr>
    <td style="padding:12px 0;border-bottom:1px solid #e9e0d5;color:#8b796d;font-size:12px;vertical-align:top;">${escapeHTML(label)}</td>
    <td style="padding:12px 0;border-bottom:1px solid #e9e0d5;color:#302720;font-size:13px;font-weight:600;text-align:right;vertical-align:top;">${escapeHTML(value)}</td>
  </tr>`;
}

function emailTemplate({
  name,
  title,
  description,
  appointment,
  service,
  staff,
  extra
}) {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const manageUrl = escapeHTML(base + "/myAppointments.html");
  const paymentComplete = appointment.paymentStatus === "paid";
  const details = [
    row("Booking reference", "#" + appointment.id),
    row("Treatment", service?.name || appointment.serviceId),
    row("Professional", staff?.name || appointment.staffId),
    row("Date & time", timeLabel(appointment)),
    row("Amount", "₹" + Number(appointment.amount).toFixed(2)),
  ];

  if (extra?.previousDate && extra?.previousTime) {
    details.splice(3, 0, row("Previous appointment", extra.previousDate + " · " + extra.previousTime +
      " IST"));
  }

  if (extra?.refundStatus) {
    details.push(row("Refund status", extra.refundStatus));
    details.push(row("Refund amount", "₹" + Number(extra.refundAmount).toFixed(2)));
  }

  const note = paymentComplete && ["confirmed", "rescheduled", "completed"].includes(appointment.status) ?
    "Your PDF invoice is available under My Bookings." :
    "You can manage your reservation from your account.";

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f0e9df;color:#302720;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;">
    ${escapeHTML(description)}
  </div>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background:#f0e9df;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:580px;background:#fffdfa;border-collapse:collapse;">
        <tr><td style="background:#302720;text-align:center;padding:34px 22px;">
          <div style="font-family:Georgia,serif;font-size:39px;line-height:1;letter-spacing:5px;color:#f8f1e8;">ÉLORA</div>
          <div style="font-size:10px;letter-spacing:4px;margin-top:11px;color:#d8bd9f;">BEAUTY &amp; BEYOND</div>
        </td></tr>
        <tr><td style="height:5px;background:#b39166;font-size:1px;">&nbsp;</td></tr>
        <tr><td style="padding:44px 38px 36px;">
          <p style="font-size:10px;letter-spacing:3px;color:#aa7756;font-weight:bold;margin:0 0 19px;">YOUR ÉLORA EXPERIENCE</p>
          <h1 style="font-family:Georgia,serif;font-weight:normal;line-height:1.22;font-size:35px;margin:0 0 19px;">${escapeHTML(title)}</h1>
          <p style="font-size:14px;color:#746b60;line-height:1.9;margin:0 0 9px;">Hello ${escapeHTML(name)},</p>
          <p style="font-size:14px;color:#746b60;line-height:1.9;margin:0 0 26px;">${escapeHTML(description)}</p>
          <p style="font-size:10px;letter-spacing:2px;font-weight:bold;color:#aa7756;margin:0 0 8px;">YOUR APPOINTMENT</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">${details.join("")}</table>
          <p style="color:#746b60;font-size:12px;line-height:1.8;margin:22px 0 25px;">${escapeHTML(note)}</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#302720;">
            <a href="${manageUrl}" style="display:inline-block;padding:17px 29px;font-size:11px;letter-spacing:2px;font-weight:bold;color:#fffdfa;text-decoration:none;">VIEW MY BOOKINGS &nbsp; ↗</a>
          </td></tr></table>
        </td></tr>
        <tr><td style="background:#f7f1ea;text-align:center;padding:24px 20px;color:#80756b;font-size:11px;line-height:1.8;">
          Thoughtful care. Beautiful moments. Just for you.<br>ÉLORA · BEAUTY &amp; BEYOND
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function sendEmail(to, subject, textContent, htmlContent) {
  const sender = process.env.BREVO_SENDER_EMAIL || process.env.SENDER_EMAIL;

  if (!process.env.BREVO_API_KEY || !sender) {
    console.warn("Email skipped: configure BREVO_API_KEY and BREVO_SENDER_EMAIL");
    return false;
  }

  if (!client) {
    const {
      BrevoClient
    } = require("@getbrevo/brevo");
    client = new BrevoClient({
      apiKey: process.env.BREVO_API_KEY
    });
  }

  await client.transactionalEmails.sendTransacEmail({
    sender: {
      name: "ÉLORA Beauty & Beyond",
      email: sender
    },
    to: [{
      email: to
    }],
    subject,
    textContent,
    ...(htmlContent ? {
      htmlContent
    } : {}),
  });

  return true;
}

async function notifyAppointment(appointment, subject, extra = {}) {
  try {
    const {
      User,
      Service,
      Staff
    } = require("../models");
    const [user, service, staff] = await Promise.all([
      User.findByPk(appointment.userId),
      Service.findByPk(appointment.serviceId),
      Staff.findByPk(appointment.staffId),
    ]);

    if (!user) return false;

    const details = typeof extra === "string" ? {
      note: extra
    } : extra;
    const description = details.refundStatus === "SUCCESS" ?
      "Your refund has been processed by Cashfree. Please allow your payment provider's normal settlement time." :
      subject.toLowerCase().includes("reschedul") ?
      "Your appointment has a new date and time. Here are the updated details of your beauty ritual." :
      subject.toLowerCase().includes("cancel") ?
      "Your appointment has been cancelled. We hope to welcome you another time." :
      subject.toLowerCase().includes("remind") ?
      "Your beauty ritual is approaching. We look forward to welcoming you soon." :
      "Your booking is confirmed. We can't wait to welcome you.";

    const body = [
      "Hello " + user.name,
      description,
      "Booking #" + appointment.id,
      "Service: " + (service?.name || appointment.serviceId),
      "Professional: " + (staff?.name || appointment.staffId),
      "Date & time: " + timeLabel(appointment),
      "Amount: INR " + Number(appointment.amount).toFixed(2),
      details.previousDate ? "Previous appointment: " + details.previousDate + " " + details
      .previousTime + " IST" : "",
      details.refundStatus ? "Refund status: " + details.refundStatus : "",
      details.note || "",
      "Manage: " + (process.env.APP_URL || "http://localhost:3000") + "/myAppointments.html",
      "ÉLORA Beauty & Beyond",
    ].filter(Boolean).join("\n");

    return await sendEmail(
      user.email,
      subject,
      body,
      emailTemplate({
        name: user.name,
        title: subject,
        description,
        appointment,
        service,
        staff,
        extra: details,
      }),
    );
  } catch (error) {
    console.error("Email failure:", error.message);
    return false;
  }
}

module.exports = {
  sendEmail,
  notifyAppointment,
  emailTemplate
};