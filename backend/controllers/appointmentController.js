const { Op } = require("sequelize");
const { Appointment, Service, Staff, User, Refund } = require("../models");
const db = require("../utils/dbConnection");
const { notifyAppointment } = require("../services/emailService");
const slots = require("../services/slotService");
const include = [
  {
    model: Service,
    attributes: ["id", "name", "description", "duration", "price"],
  },
  {
    model: Staff,
    attributes: ["id", "name", "specializations"],
  },
  {
    model: Refund,
    attributes: ["refundId", "status", "amount"],
  },
];
const error = (res, e) => {
  console.error(e);
  res.status(e.status || 500).json({
    message: e.status ? e.message : "Unable to process appointment",
  });
};
exports.availableSlots = async (req, res) => {
  try {
    const { serviceId, staffId, date } = req.query;
    if (!serviceId || !staffId || !date)
      return res.status(400).json({
        message: "serviceId, staffId and date required",
      });
    const available = await slots.getSlots(serviceId, staffId, date);
    res.json({
      serviceId: Number(serviceId),
      staffId: Number(staffId),
      date,
      slots: available,
    });
  } catch (e) {
    error(res, e);
  }
};
exports.book = async (req, res) => {
  try {
    const { serviceId, staffId, date, startTime } = req.body;
    if (
      !serviceId ||
      !staffId ||
      !date ||
      typeof startTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
    )
      return res.status(400).json({
        message: "serviceId, staffId, date and startTime (HH:mm) required",
      });
    const appointment = await db.transaction(async (transaction) => {
      // Serialize all bookings for the same staff using a row lock.
      const staff = await Staff.findByPk(staffId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!staff)
        throw Object.assign(new Error("Staff not found"), {
          status: 404,
        });
      const available = await slots.getSlots(serviceId, staffId, date, {
        transaction,
      });
      const chosen = available.find((s) => s.startTime === startTime);
      if (!chosen)
        throw Object.assign(new Error("Time slot is unavailable"), {
          status: 409,
        });
      const service = await Service.findByPk(serviceId, {
        transaction,
      });
      return Appointment.create(
        {
          userId: req.user.id,
          serviceId,
          staffId,
          date,
          startTime: chosen.startTime,
          endTime: chosen.endTime,
          amount: service.price,
          status: "pending_payment",
          paymentStatus: "unpaid",
        },
        {
          transaction,
        },
      );
    });
    res.status(201).json({
      message: "Appointment reserved for 15 minutes. Complete online payment to confirm.",
      appointment,
    });
  } catch (e) {
    error(res, e);
  }
};
exports.mine = async (req, res) => {
  try {
    const appointments = await Appointment.findAll({
      where: {
        userId: req.user.id,
      },
      include,
      order: [
        ["date", "DESC"],
        ["startTime", "DESC"],
      ],
    });
    res.json(appointments);
  } catch (e) {
    error(res, e);
  }
};
exports.details = async (req, res) => {
  try {
    const item = await Appointment.findByPk(req.params.id, {
      include,
    });
    if (!item)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (req.user.role !== "admin" && item.userId !== req.user.id)
      return res.status(403).json({
        message: "Access denied",
      });
    res.json(item);
  } catch (e) {
    error(res, e);
  }
};
exports.all = async (req, res) => {
  try {
    res.json(
      await Appointment.findAll({
        include: [
          ...include,
          {
            model: User,
            attributes: ["id", "name", "email", "phone"],
          },
        ],
        order: [
          ["date", "DESC"],
          ["startTime", "DESC"],
        ],
      }),
    );
  } catch (e) {
    error(res, e);
  }
};
exports.reschedule = async (req, res) => {
  try {
    const { date, startTime } = req.body;
    if (
      !slots.validDate(date) ||
      typeof startTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
    )
      return res.status(400).json({
        message: "Valid date and startTime required",
      });
    const updated = await db.transaction(async (transaction) => {
      const appointment = await Appointment.findByPk(req.params.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!appointment)
        throw Object.assign(new Error("Appointment not found"), {
          status: 404,
        });
      if (req.user.role !== "admin" && appointment.userId !== req.user.id)
        throw Object.assign(new Error("Access denied"), {
          status: 403,
        });
      if (!["confirmed", "rescheduled"].includes(appointment.status))
        throw Object.assign(new Error("Only confirmed appointments can be rescheduled"), {
          status: 400,
        });
      const refund = await Refund.findOne({
        where: {
          appointmentId: appointment.id,
        },
        transaction,
      });
      if (refund && !["FAILED", "CANCELLED"].includes(refund.status)) {
        throw Object.assign(new Error("This appointment has an active or completed refund"), {
          status: 409,
        });
      }
      if (!slots.canChange(appointment))
        throw Object.assign(new Error("Rescheduling must be at least 2 hours before appointment"), {
          status: 400,
        });
      // Serialize availability checks with booking for the same staff.
      await Staff.findByPk(appointment.staffId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const available = await slots.getSlots(appointment.serviceId, appointment.staffId, date, {
        transaction,
        excludeAppointmentId: appointment.id,
      });
      const choice = available.find((s) => s.startTime === startTime);
      // The current appointment is shown as occupied; allow unchanged date and time.
      if (!choice && !(appointment.date === date && appointment.startTime.slice(0, 5) === startTime))
        throw Object.assign(new Error("New time slot is unavailable"), {
          status: 409,
        });
      const endTime = choice ? choice.endTime : appointment.endTime;
      await appointment.update(
        {
          date,
          startTime,
          endTime,
          status: "rescheduled",
          reminderSent: false,
        },
        {
          transaction,
        },
      );
      return appointment;
    });
    notifyAppointment(updated, "Your appointment was rescheduled").catch((err) => console.error(err));
    res.json({
      message: "Appointment rescheduled",
      appointment: updated,
    });
  } catch (e) {
    error(res, e);
  }
};
exports.cancel = async (req, res) => {
  try {
    const item = await Appointment.findByPk(req.params.id);
    if (!item)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (req.user.role !== "admin" && item.userId !== req.user.id)
      return res.status(403).json({
        message: "Access denied",
      });
    if (!["confirmed", "rescheduled", "pending_payment"].includes(item.status))
      return res.status(400).json({
        message: "Appointment cannot be cancelled",
      });
    if (item.status !== "pending_payment" && !slots.canChange(item))
      return res.status(400).json({
        message: "Cancellation must be at least 2 hours before appointment",
      });
    if (item.paymentStatus === "paid")
      return res.status(409).json({
        message: "Paid appointment refund requires administrator handling",
      });
    await item.update({
      status: "cancelled",
    });
    notifyAppointment(item, "Your appointment was cancelled").catch((err) => console.error(err));
    res.json({
      message: "Appointment cancelled",
      appointment: item,
    });
  } catch (e) {
    error(res, e);
  }
};
