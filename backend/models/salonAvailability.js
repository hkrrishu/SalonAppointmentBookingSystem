const { DataTypes } = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define("salonAvailability", {
  dayOfWeek: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    validate: {
      min: 0,
      max: 6,
    },
  },
  startTime: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  endTime: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  isOpen: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
});
