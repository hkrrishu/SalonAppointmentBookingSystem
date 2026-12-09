const { User, Appointment, Service, Staff } = require("../models");
const { dateTime } = require("../services/slotService");
const { ensureInvoice } = require("../services/invoiceService");
const { notifyAppointment } = require("../services/emailService");
const fail = (res, e) => {
  console.error(e);
  res.status(e.status || 500).json({
    message: e.status ? e.message : "Admin request failed",
  });
};
exports.customers = async (req, res) => {
  try {
    res.json(
      await User.findAll({
        where: {
          role: "customer",
        },
        attributes: {
          exclude: ["password"],
        },
        order: [["id", "DESC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.editCustomer = async (req, res) => {
  try {
    const u = await User.findByPk(req.params.id);
    if (!u || u.role !== "customer")
      return res.status(404).json({
        message: "Customer not found",
      });
    const updates = {};
    for (const k of ["name", "email", "phone", "preferences"])
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    if (Object.keys(updates).some((k) => typeof updates[k] !== "string" || !updates[k].trim()))
      return res.status(400).json({
        message: "Invalid customer fields",
      });
    if (updates.email) updates.email = updates.email.toLowerCase();
    await u.update(updates);
    res.json({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      preferences: u.preferences,
    });
  } catch (e) {
    fail(res, e);
  }
};
exports.removeCustomer = async (req, res) => {
  try {
    const u = await User.findByPk(req.params.id);
    if (!u || u.role !== "customer")
      return res.status(404).json({
        message: "Customer not found",
      });
    const count = await Appointment.count({
      where: {
        userId: u.id,
      },
    });
    if (count)
      return res.status(409).json({
        message: "Customer has appointments; preserve booking records",
      });
    await u.destroy();
    res.json({
      message: "Customer deleted",
    });
  } catch (e) {
    fail(res, e);
  }
};
exports.updateAppointment = async (req, res) => {
  try {
    const a = await Appointment.findByPk(req.params.id);
    if (!a)
      return res.status(404).json({
        message: "Appointment not found",
      });
    const { status } = req.body;
    if (status === "completed") {
      const refund = await Refund.findOne({
        where: {
          appointmentId: a.id,
        },
      });
      if (refund && !["FAILED", "CANCELLED"].includes(refund.status)) {
        return res.status(409).json({
          message: "Cannot complete an appointment with an active or successful refund",
        });
      }
      if (!["confirmed", "rescheduled"].includes(a.status) || a.paymentStatus !== "paid")
        return res.status(400).json({
          message: "Only paid confirmed appointments can be completed",
        });
      if (dateTime(a.date, a.endTime) > new Date())
        return res.status(400).json({
          message: "Appointment is not finished yet",
        });
      await Appointment.sequelize.transaction(async (transaction) => {
        await a.update(
          {
            status: "completed",
          },
          {
            transaction,
          },
        );
        await ensureInvoice(a, transaction);
      });
      return res.json({
        message: "Appointment completed",
        appointment: a,
      });
    }
    if (status === "cancelled") {
      if (a.paymentStatus === "paid")
        return res.status(409).json({
          message: "Paid bookings require refund handling before cancellation",
        });
      if (!["confirmed", "rescheduled", "pending_payment"].includes(a.status))
        return res.status(400).json({
          message: "Cannot cancel this appointment",
        });
      await a.update({
        status: "cancelled",
      });
      notifyAppointment(a, "Your appointment was cancelled").catch(console.error);
      return res.json({
        message: "Appointment cancelled",
        appointment: a,
      });
    }
    res.status(400).json({
      message: "Use reschedule endpoint for date/time changes; allowed statuses: completed, cancelled",
    });
  } catch (e) {
    fail(res, e);
  }
};

exports.activateStaff = async (req, res) => {
  try {
    const member = await Staff.findByPk(req.params.id);
    if (!member)
      return res.status(404).json({
        message: "Professional not found",
      });
    const account = await User.findOne({
      where: {
        email: member.email.toLowerCase(),
      },
    });
    if (!account)
      return res.status(404).json({
        message: "Ask this professional to register with their staff profile email first",
      });
    if (account.role === "admin")
      return res.status(409).json({
        message: "Admin accounts cannot be converted into staff accounts",
      });
    if (account.role !== "staff")
      await account.update({
        role: "staff",
      });
    return res.json({
      message: "Staff login enabled",
      userId: account.id,
    });
  } catch (e) {
    fail(res, e);
  }
};
