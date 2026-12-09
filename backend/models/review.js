const { DataTypes } = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define("review", {
  rating: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 1,
      max: 5,
    },
  },
  comment: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  staffReply: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
});
