const { Staff, Service, StaffAvailability, Appointment } = require("../models");
const { Op } = require("sequelize");
const fail = (res, e) =>
  res
    .status(e.name === "SequelizeValidationError" || e.name === "SequelizeUniqueConstraintError" ? 400 : 500)
    .json({
      message: e.message,
    });
const includes = [
  {
    model: Service,
    as: "services",
    through: {
      attributes: [],
    },
  },
  {
    model: StaffAvailability,
    as: "availability",
  },
];
exports.list = async (req, res) => {
  try {
    res.json(
      await Staff.findAll({
        include: includes,
        order: [["id", "ASC"]],
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.one = async (req, res) => {
  try {
    const s = await Staff.findByPk(req.params.id, {
      include: includes,
    });
    s
      ? res.json(s)
      : res.status(404).json({
          message: "Staff not found",
        });
  } catch (e) {
    fail(res, e);
  }
};
exports.create = async (req, res) => {
  try {
    const { name, email, phone, specializations, bio } = req.body;
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.includes("@"))
      return res.status(400).json({
        message: "Name and valid email required",
      });
    res.status(201).json(
      await Staff.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone,
        specializations,
        bio,
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};
exports.update = async (req, res) => {
  try {
    const s = await Staff.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Staff not found",
      });
    const data = {};
    for (const k of ["name", "email", "phone", "specializations", "bio"])
      if (req.body[k] !== undefined) data[k] = req.body[k];
    if (
      (data.name !== undefined && (typeof data.name !== "string" || !data.name.trim())) ||
      (data.email !== undefined && (typeof data.email !== "string" || !data.email.includes("@")))
    )
      return res.status(400).json({
        message: "Invalid staff data",
      });
    if (data.email) data.email = data.email.trim().toLowerCase();
    await s.update(data);
    res.json(s);
  } catch (e) {
    fail(res, e);
  }
};
exports.remove = async (req, res) => {
  try {
    const s = await Staff.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Staff not found",
      });
    try {
      if (
        await Appointment.count({
          where: {
            staffId: s.id,
          },
        })
      )
        return res.status(409).json({
          message: "This professional has appointment history and cannot be deleted",
        });
      await s.destroy();
      res.json({
        message: "Staff removed",
      });
    } catch (e) {
      res.status(409).json({
        message: "Staff has linked appointments",
      });
    }
  } catch (e) {
    fail(res, e);
  }
};
exports.assign = async (req, res) => {
  try {
    const s = await Staff.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Staff not found",
      });
    const ids = req.body.serviceIds;
    if (!Array.isArray(ids) || !ids.every((v) => Number.isInteger(Number(v)) && Number(v) > 0))
      return res.status(400).json({
        message: "serviceIds must be an array of IDs",
      });
    const found = await Service.findAll({
      where: {
        id: {
          [Op.in]: ids,
        },
      },
    });
    if (found.length !== new Set(ids.map(Number)).size)
      return res.status(400).json({
        message: "One or more services not found",
      });
    await s.setServices(found);
    res.json({
      message: "Services assigned",
      serviceIds: ids,
    });
  } catch (e) {
    fail(res, e);
  }
};
exports.getAvailability = async (req, res) => {
  try {
    const s = await Staff.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Staff not found",
      });
    res.json(
      await StaffAvailability.findAll({
        where: {
          staffId: s.id,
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
    const s = await Staff.findByPk(req.params.id);
    if (!s)
      return res.status(404).json({
        message: "Staff not found",
      });
    const slots = req.body.availability;
    const time = (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v);
    if (
      !Array.isArray(slots) ||
      !slots.every(
        (v) =>
          Number.isInteger(v.dayOfWeek) &&
          v.dayOfWeek >= 0 &&
          v.dayOfWeek <= 6 &&
          time(v.startTime) &&
          time(v.endTime) &&
          v.startTime < v.endTime,
      )
    )
      return res.status(400).json({
        message: "Invalid availability slots",
      });
    await Staff.sequelize.transaction(async (t) => {
      await StaffAvailability.destroy({
        where: {
          staffId: s.id,
        },
        transaction: t,
      });
      if (slots.length)
        await StaffAvailability.bulkCreate(
          slots.map((v) => ({
            ...v,
            staffId: s.id,
          })),
          {
            transaction: t,
          },
        );
    });
    res.json({
      message: "Staff availability updated",
      availability: await StaffAvailability.findAll({
        where: {
          staffId: s.id,
        },
      }),
    });
  } catch (e) {
    fail(res, e);
  }
};
