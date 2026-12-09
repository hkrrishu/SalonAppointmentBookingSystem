const crypto = require("crypto");
const { Payment, Appointment, User, Staff } = require("../models");
const { ensureInvoice } = require("../services/invoiceService");
const { Op } = require("sequelize");
const cashfree = require("../services/cashfreeService");
const { notifyAppointment } = require("../services/emailService");
const { dateTime } = require("../services/slotService");
const error = (res, e) => {
  console.error("Payment error:", e.response?.data || e.message);
  res.status(e.status || 502).json({
    message: e.status ? e.message : "Payment provider request failed",
  });
};
exports.createOrder = async (req, res) => {
  try {
    const a = await Appointment.findByPk(req.body.appointmentId);
    if (!a)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (req.user.role !== "customer" || a.userId !== req.user.id)
      return res.status(403).json({
        message: "Only the customer who booked can pay",
      });
    if (a.status !== "pending_payment" || a.paymentStatus !== "unpaid")
      return res.status(400).json({
        message: "Appointment does not require payment",
      });
    if (
      Date.now() - new Date(a.createdAt).getTime() > 15 * 60 * 1000 ||
      dateTime(a.date, a.startTime) <= new Date()
    )
      return res.status(409).json({
        message: "Reservation expired; book again",
      });
    const existing = await Payment.findOne({
      where: {
        appointmentId: a.id,
      },
    });
    if (existing)
      return res.status(409).json({
        message: "Payment order already exists; check its status",
        orderId: existing.orderId,
      });
    const u = await User.findByPk(req.user.id);
    const orderId = "elora_" + a.id + "_" + crypto.randomBytes(7).toString("hex");
    const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
    const request = {
      order_id: orderId,
      order_amount: Number(a.amount),
      order_currency: "INR",
      customer_details: {
        customer_id: String(u.id),
        customer_name: u.name,
        customer_email: u.email,
        customer_phone: u.phone,
      },
      order_meta: {
        return_url: base + "/payment-success.html?order_id={order_id}",
      },
    };
    if (request.order_amount <= 0)
      return res.status(400).json({
        message: "Online checkout requires a positive service price",
      });
    const order = await cashfree.createOrder(request);
    if (!order.payment_session_id)
      throw Object.assign(new Error("Cashfree did not return a checkout session"), {
        status: 502,
      });
    await Payment.create({
      appointmentId: a.id,
      orderId,
      amount: a.amount,
      status: "created",
    });
    res.status(201).json({
      orderId,
      paymentSessionId: order.payment_session_id,
      amount: Number(a.amount),
      currency: "INR",
    });
  } catch (e) {
    error(res, e);
  }
};
exports.status = async (req, res) => {
  try {
    const record = await Payment.findOne({
      where: {
        orderId: req.params.orderId,
      },
    });
    if (!record)
      return res.status(404).json({
        message: "Order not found",
      });
    const a = await Appointment.findByPk(record.appointmentId);
    if (!a)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (req.user.role !== "admin" && a.userId !== req.user.id)
      return res.status(403).json({
        message: "Access denied",
      });
    if (record.status === "paid") {
      if (a.paymentStatus === "paid" && ["confirmed", "rescheduled", "completed"].includes(a.status)) {
        await ensureInvoice(a);
      }
      return res.json({
        status: "paid",
        appointmentId: a.id,
        appointmentStatus: a.status,
        needsSupport: !["confirmed", "rescheduled", "completed"].includes(a.status),
      });
    }
    const order = await cashfree.fetchOrder(record.orderId);
    if (
      order.order_id !== record.orderId ||
      order.order_currency !== "INR" ||
      Number(order.order_amount) !== Number(record.amount)
    )
      return res.status(409).json({
        message: "Gateway order verification mismatch",
      });
    if (order.order_status !== "PAID")
      return res.json({
        status: order.order_status,
        appointmentId: a.id,
        appointmentStatus: a.status,
      });
    let newlyConfirmed = false;
    await Payment.sequelize.transaction(async (transaction) => {
      const locked = await Payment.findByPk(record.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (locked.status === "paid") return;
      const item = await Appointment.findByPk(a.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      await locked.update(
        {
          status: "paid",
        },
        {
          transaction,
        },
      );
      // Never confirm an expired reservation whose staff slot could have been taken.
      const expired = Date.now() - new Date(item.createdAt).getTime() > 15 * 60 * 1000;
      const started = dateTime(item.date, item.startTime).getTime() <= Date.now();
      if (item.status !== "pending_payment" || expired || started) return;
      const conflicts = await Appointment.findOne({
        where: {
          id: {
            [Op.ne]: item.id,
          },
          staffId: item.staffId,
          date: item.date,
          [Op.or]: [
            {
              status: {
                [Op.in]: ["confirmed", "rescheduled"],
              },
            },
            {
              status: "pending_payment",
              createdAt: {
                [Op.gte]: new Date(Date.now() - 15 * 60 * 1000),
              },
            },
          ],
          startTime: {
            [Op.lt]: item.endTime,
          },
          endTime: {
            [Op.gt]: item.startTime,
          },
        },
        transaction,
      });
      if (conflicts) return;
      await item.update(
        {
          paymentStatus: "paid",
          status: "confirmed",
        },
        {
          transaction,
        },
      );
      await ensureInvoice(item, transaction);
      newlyConfirmed = true;
    });
    if (newlyConfirmed)
      await notifyAppointment(await Appointment.findByPk(a.id), "Your booking is confirmed!");
    const current = await Appointment.findByPk(a.id);
    if (
      current.paymentStatus === "paid" &&
      ["confirmed", "rescheduled", "completed"].includes(current.status)
    ) {
      await ensureInvoice(current);
    }
    res.json({
      status: "paid",
      appointmentId: a.id,
      appointmentStatus: current.status,
      needsSupport: !["confirmed", "rescheduled", "completed"].includes(current.status),
    });
  } catch (e) {
    error(res, e);
  }
};

exports.byAppointment = async (req, res) => {
  try {
    const a = await Appointment.findByPk(req.params.id);
    if (!a)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (req.user.role !== "admin" && a.userId !== req.user.id)
      return res.status(403).json({
        message: "Access denied",
      });
    const p = await Payment.findOne({
      where: {
        appointmentId: a.id,
      },
    });
    if (!p)
      return res.status(404).json({
        message: "No payment order exists for this appointment",
      });
    res.json({
      orderId: p.orderId,
      status: p.status,
      appointmentStatus: a.status,
    });
  } catch (e) {
    error(res, e);
  }
};
