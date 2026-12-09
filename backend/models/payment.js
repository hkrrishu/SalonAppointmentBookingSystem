const { DataTypes } = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define("payment", {
  orderId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM("created", "paid", "failed"),
    defaultValue: "created",
    allowNull: false,
  },
  provider: {
    type: DataTypes.STRING,
    defaultValue: "cashfree",
  },
});
