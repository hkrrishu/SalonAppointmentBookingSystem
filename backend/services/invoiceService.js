const PDFDocument = require("pdfkit");
const {
  Invoice,
  Appointment,
  User,
  Service,
  Staff
} = require("../models");
async function ensureInvoice(appointment, transaction) {
  if (appointment.paymentStatus !== "paid" || !["confirmed", "rescheduled", "completed"].includes(
      appointment.status)) {
    const error = new Error("Invoice requires a verified paid appointment");
    error.status = 400;
    throw error;
  }
  const [invoice] = await Invoice.findOrCreate({
    where: {
      appointmentId: appointment.id
    },
    defaults: {
      invoiceNumber: "ELORA-" + String(appointment.id).padStart(6, "0"),
      amount: appointment.amount,
      issuedAt: new Date()
    },
    ...(transaction ? {
      transaction
    } : {})
  });
  return invoice;
}
async function pdf(appointmentId, res) {
  const appointment = await Appointment.findByPk(appointmentId, {
    include: [User, Service, Staff, Invoice]
  });
  if (!appointment || !appointment.invoice) return res.status(404).json({
    message: "Invoice not available"
  });
  const i = appointment.invoice;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'attachment; filename="' + i.invoiceNumber + '.pdf"');
  const doc = new PDFDocument({
    margin: 56,
    size: "A4"
  });
  doc.pipe(res);
  doc.fontSize(29).fillColor("#44362E").text("ÉLORA", {
    align: "right"
  });
  doc.moveDown(1).fontSize(21).text("INVOICE", {
    align: "left"
  });
  doc.moveDown(.4).fontSize(11).fillColor("#555").text("Invoice: " + i.invoiceNumber);
  doc.text("Issued: " + new Date(i.issuedAt).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata"
  }));
  doc.moveDown(1).text("Billed to: " + appointment.user.name);
  doc.text("Email: " + appointment.user.email);
  doc.moveDown(1.5).fillColor("#222").fontSize(13).text("Service: " + appointment.service.name);
  doc.fontSize(11).text("Professional: " + appointment.staff.name);
  doc.text("Appointment: " + appointment.date + "  " + appointment.startTime);
  doc.moveDown(1.2).fontSize(16).text("Total paid: INR " + Number(i.amount).toFixed(2));
  doc.moveDown(2).fontSize(10).fillColor("#777").text("Thank you for visiting ÉLORA Salon.");
  doc.end();
}
module.exports = {
  ensureInvoice,
  pdf
};