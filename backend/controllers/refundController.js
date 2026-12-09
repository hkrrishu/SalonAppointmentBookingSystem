const {
  Appointment,
  Payment,
  Refund
} = require("../models");
const cashfree = require("../services/cashfreeService");
const {
  notifyAppointment
} = require("../services/emailService");

function handleError(res, error) {
  console.error("Refund request:", error.response?.data || error.message);
  return res.status(error.status || 502).json({
    message: error.status ? error.message :
      "Unable to verify refund with Cashfree. Check again before retrying.",
  });
}

function normalizeStatus(value) {
  return String(value || "PENDING").toUpperCase();
}

async function applyGatewayStatus(appointment, record, result) {
  const status = normalizeStatus(result.refund_status);
  if (result.refund_id && result.refund_id !== record.refundId) {
    const error = new Error("Refund ID does not match the saved request");
    error.status = 409;
    throw error;
  }

  if (result.refund_amount != null && Number(result.refund_amount) !== Number(record.amount)) {
    const error = new Error("Refund amount does not match the saved request");
    error.status = 409;
    throw error;
  }

  const previousStatus = record.status;
  if (previousStatus !== status) {
    await record.update({
      status
    });
  }

  if (status === "SUCCESS" && previousStatus !== "SUCCESS") {
    // A completed service remains completed in history; other bookings release their slot.
    if (["confirmed", "rescheduled"].includes(appointment.status)) {
      await appointment.update({
        status: "cancelled"
      });
      notifyAppointment(appointment, "Your appointment was refunded", {
        refundStatus: "SUCCESS",
        refundAmount: Number(record.amount),
      }).catch(console.error);
    }
  }

  return {
    appointmentId: appointment.id,
    refundId: record.refundId,
    amount: Number(record.amount),
    status,
    appointmentStatus: appointment.status,
  };
}

async function getRecord(appointmentId) {
  const appointment = await Appointment.findByPk(appointmentId);
  if (!appointment) {
    const error = new Error("Appointment not found");
    error.status = 404;
    throw error;
  }

  const payment = await Payment.findOne({
    where: {
      appointmentId: appointment.id
    }
  });
  const refund = await Refund.findOne({
    where: {
      appointmentId: appointment.id
    }
  });
  return {
    appointment,
    payment,
    refund
  };
}

exports.request = async (req, res) => {
  try {
    const {
      appointment,
      payment,
      refund: existing
    } = await getRecord(req.params.id);
    if (!payment || payment.status !== "paid" || appointment.paymentStatus !== "paid") {
      return res.status(409).json({
        message: "Only verified paid appointments can be refunded"
      });
    }

    if (!["confirmed", "rescheduled", "completed", "cancelled"].includes(appointment.status)) {
      return res.status(409).json({
        message: "This appointment is not eligible for a refund"
      });
    }

    const reason = typeof req.body?.reason === "string" ?
      req.body.reason.trim().slice(0, 300) :
      "";

    // Saved before the provider request so retries use the same refund ID.
    const [record] = existing
      ?
      [existing] :
      await Refund.findOrCreate({
        where: {
          appointmentId: appointment.id
        },
        defaults: {
          refundId: "elora_refund_" + appointment.id,
          orderId: payment.orderId,
          amount: payment.amount,
          reason,
          status: "INITIATED",
        },
      });

    if (record.status === "SUCCESS") {
      return res.json({
        appointmentId: appointment.id,
        refundId: record.refundId,
        amount: Number(record.amount),
        status: record.status,
        appointmentStatus: appointment.status,
      });
    }

    let gateway;
    try {
      gateway = await cashfree.fetchRefund(record.orderId, record.refundId);
    } catch (lookupError) {
      const code = lookupError.response?.status;
      if (code !== 404) throw lookupError;
      // On the first request a refund won't exist at Cashfree yet.
      gateway = await cashfree.createRefund(record.orderId, {
        refund_id: record.refundId,
        refund_amount: Number(record.amount),
        refund_note: reason || "Refund requested by salon administration",
      });
    }

    return res.json(await applyGatewayStatus(appointment, record, gateway));
  } catch (error) {
    return handleError(res, error);
  }
};

exports.status = async (req, res) => {
  try {
    const {
      appointment,
      refund
    } = await getRecord(req.params.id);
    if (!refund) return res.status(404).json({
      message: "No refund has been requested"
    });

    if (refund.status === "SUCCESS") {
      return res.json({
        appointmentId: appointment.id,
        refundId: refund.refundId,
        amount: Number(refund.amount),
        status: refund.status,
        appointmentStatus: appointment.status,
      });
    }

    const gateway = await cashfree.fetchRefund(refund.orderId, refund.refundId);
    return res.json(await applyGatewayStatus(appointment, refund, gateway));
  } catch (error) {
    return handleError(res, error);
  }
};