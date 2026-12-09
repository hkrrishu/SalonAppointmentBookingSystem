const { Service, ServiceAvailability, SalonAvailability, Appointment } = require("../models");
const { Op } = require("sequelize");
const time = (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v);
const checkSlots = (slots) =>
  Array.isArray(slots) &&
  slots.every(
    (s) =>
      Number.isInteger(s.dayOfWeek) &&
      s.dayOfWeek >= 0 &&
      s.dayOfWeek <= 6 &&
      time(s.startTime) &&
      time(s.endTime) &&
      s.startTime < s.endTime,
  );
const fail = (res, err) =>
  res
    .status(
      err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError" ? 400 : 500,
    )
    .json({
      message: err.message,
    });
exports.list = async (req, res) => {
  try {
    res.json(
      await Service.findAll({
        include: [
          {
            model: ServiceAvailability,
            as: "availability",
          },
        ],
        order: [["id", "ASC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.one = async (req, res) => {
  try {
    const item = await Service.findByPk(req.params.id, {
      include: [
        {
          model: ServiceAvailability,
          as: "availability",
        },
      ],
    });
    return item
      ? res.json(item)
      : res.status(404).json({
          message: "Service not found",
        });
  } catch (e) {
    fail(res, e);
  }
};
exports.create = async (req, res) => {
  try {
    const { name, description, duration, price } = req.body;
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      !Number.isInteger(Number(duration)) ||
      Number(duration) < 5 ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    )
      return res.status(400).json({
        message: "Valid name, description, duration and price required",
      });
    res.status(201).json(
      await Service.create({
        name: name.trim(),
        description: description.trim(),
        duration: Number(duration),
        price: Number(price),
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.update = async (req, res) => {
  try {
    const item = await Service.findByPk(req.params.id);
    if (!item)
      return res.status(404).json({
        message: "Service not found",
      });
    const data = {};
    for (const k of ["name", "description", "duration", "price"])
      if (req.body[k] !== undefined) data[k] = req.body[k];
    if (
      (data.name !== undefined && (typeof data.name !== "string" || !data.name.trim())) ||
      (data.description !== undefined &&
        (typeof data.description !== "string" || !data.description.trim())) ||
      (data.duration !== undefined &&
        (!Number.isInteger(Number(data.duration)) || Number(data.duration) < 5)) ||
      (data.price !== undefined && (!Number.isFinite(Number(data.price)) || Number(data.price) < 0))
    )
      return res.status(400).json({
        message: "Invalid service data",
      });
    await item.update(data);
    res.json(item);
  } catch (e) {
    fail(res, e);
  }
};
exports.remove = async (req, res) => {
  try {
    const item = await Service.findByPk(req.params.id);
    if (!item)
      return res.status(404).json({
        message: "Service not found",
      });
    try {
      if (
        await Appointment.count({
          where: {
            serviceId: item.id,
          },
        })
      )
        return res.status(409).json({
          message: "This service has appointment history and cannot be deleted",
        });
      await item.destroy();
      res.json({
        message: "Service removed",
      });
    } catch (e) {
      return res.status(409).json({
        message: "Service has linked records; update it instead",
      });
    }
  } catch (e) {
    fail(res, e);
  }
};
exports.getAvailability = async (req, res) => {
  try {
    const s = await Service.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Service not found",
      });
    res.json(
      await ServiceAvailability.findAll({
        where: {
          serviceId: s.id,
        },
        order: [["dayOfWeek", "ASC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.setAvailability = async (req, res) => {
  try {
    const s = await Service.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Service not found",
      });
    const slots = req.body.availability;
    if (!checkSlots(slots))
      return res.status(400).json({
        message: "Provide availability array with dayOfWeek (0-6), startTime and endTime",
      });
    await Service.sequelize.transaction(async (t) => {
      await ServiceAvailability.destroy({
        where: {
          serviceId: s.id,
        },
        transaction: t,
      });
      if (slots.length)
        await ServiceAvailability.bulkCreate(
          slots.map((v) => ({
            ...v,
            serviceId: s.id,
          })),
          {
            transaction: t,
          },
        );
    });
    res.json({
      message: "Service availability updated",
      availability: await ServiceAvailability.findAll({
        where: {
          serviceId: s.id,
        },
      }),
    });
  } catch (e) {
    fail(res, e);
  }
};
exports.getHours = async (req, res) => {
  try {
    res.json(
      await SalonAvailability.findAll({
        order: [["dayOfWeek", "ASC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.setHours = async (req, res) => {
  try {
    const hours = req.body.hours;
    if (!checkSlots(hours) || new Set(hours.map((h) => h.dayOfWeek)).size !== hours.length)
      return res.status(400).json({
        message: "Provide unique days (0-6) and valid opening/closing times",
      });
    await SalonAvailability.sequelize.transaction(async (t) => {
      await SalonAvailability.destroy({
        where: {},
        transaction: t,
      });
      if (hours.length)
        await SalonAvailability.bulkCreate(hours, {
          transaction: t,
        });
    });
    res.json({
      message: "Salon hours updated",
      hours: await SalonAvailability.findAll(),
    });
  } catch (e) {
    fail(res, e);
  }
};
