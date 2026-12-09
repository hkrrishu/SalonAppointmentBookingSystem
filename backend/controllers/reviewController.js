const { Review, Appointment, Staff, User, Service } = require("../models");
const fail = (res, e) => {
  console.error(e);
  res.status(e.name === "SequelizeUniqueConstraintError" ? 409 : 500).json({
    message: "Unable to process review",
  });
};
exports.list = async (req, res) => {
  try {
    res.json(
      await Review.findAll({
        include: [
          {
            model: User,
            attributes: ["id", "name"],
          },
          {
            model: Service,
            attributes: ["id", "name"],
          },
          {
            model: Staff,
            attributes: ["id", "name"],
          },
        ],
        order: [["createdAt", "DESC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.create = async (req, res) => {
  try {
    const { appointmentId, rating, comment } = req.body;
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      typeof comment !== "string" ||
      !comment.trim()
    )
      return res.status(400).json({
        message: "Rating 1-5 and a comment required",
      });
    const a = await Appointment.findByPk(appointmentId);
    if (!a || a.userId !== req.user.id)
      return res.status(404).json({
        message: "Appointment not found",
      });
    if (a.status !== "completed")
      return res.status(400).json({
        message: "Only completed appointments can be reviewed",
      });
    if (
      await Review.findOne({
        where: {
          appointmentId: a.id,
        },
      })
    )
      return res.status(409).json({
        message: "This appointment already has a review",
      });
    const review = await Review.create({
      appointmentId: a.id,
      userId: req.user.id,
      staffId: a.staffId,
      serviceId: a.serviceId,
      rating,
      comment: comment.trim(),
    });
    res.status(201).json(review);
  } catch (e) {
    fail(res, e);
  }
};
exports.update = async (req, res) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review)
      return res.status(404).json({
        message: "Review not found",
      });
    if (review.userId !== req.user.id)
      return res.status(403).json({
        message: "Access denied",
      });
    const { rating, comment } = req.body;
    if (
      (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) ||
      (comment !== undefined && (typeof comment !== "string" || !comment.trim()))
    )
      return res.status(400).json({
        message: "Invalid rating or comment",
      });
    await review.update({
      ...(rating !== undefined
        ? {
            rating,
          }
        : {}),
      ...(comment !== undefined
        ? {
            comment: comment.trim(),
          }
        : {}),
    });
    res.json(review);
  } catch (e) {
    fail(res, e);
  }
};
exports.remove = async (req, res) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review)
      return res.status(404).json({
        message: "Review not found",
      });
    if (review.userId !== req.user.id && req.user.role !== "admin")
      return res.status(403).json({
        message: "Access denied",
      });
    await review.destroy();
    res.json({
      message: "Review deleted",
    });
  } catch (e) {
    fail(res, e);
  }
};
exports.reply = async (req, res) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review)
      return res.status(404).json({
        message: "Review not found",
      });
    if (req.user.role !== "admin") {
      if (req.user.role !== "staff")
        return res.status(403).json({
          message: "Staff access required",
        });
      const staff = await Staff.findByPk(review.staffId);
      if (!staff || staff.email.toLowerCase() !== req.user.email.toLowerCase())
        return res.status(403).json({
          message: "Only the assigned staff member can respond",
        });
    }
    if (typeof req.body.reply !== "string" || !req.body.reply.trim())
      return res.status(400).json({
        message: "Reply required",
      });
    await review.update({
      staffReply: req.body.reply.trim(),
    });
    res.json(review);
  } catch (e) {
    fail(res, e);
  }
};
