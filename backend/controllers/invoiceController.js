const { Appointment } = require("../models");
const { pdf } = require("../services/invoiceService");
exports.download = async (req, res) => {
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
    await pdf(a.id, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent)
      res.status(500).json({
        message: "Invoice download failed",
      });
  }
};
