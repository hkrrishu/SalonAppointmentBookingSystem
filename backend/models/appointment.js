const { DataTypes } = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define(
  "appointment",
  {
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    startTime: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    endTime: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("pending_payment", "confirmed", "rescheduled", "cancelled", "completed"),
      allowNull: false,
      defaultValue: "pending_payment",
    },
    paymentStatus: {
      type: DataTypes.ENUM("unpaid", "paid"),
      allowNull: false,
      defaultValue: "unpaid",
    },
    reminderSent: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    indexes: [
      {
        fields: ["staffId", "date", "status"],
      },
      {
        fields: ["userId", "date"],
      },
    ],
  },
);
