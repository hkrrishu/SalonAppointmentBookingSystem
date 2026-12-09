const {
  DataTypes
} = require("sequelize");
const database = require("../utils/dbConnection");

const Refund = database.define("refund", {
  appointmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  refundId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  orderId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: "INITIATED",
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
});

module.exports = Refund;