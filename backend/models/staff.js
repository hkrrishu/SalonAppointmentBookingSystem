const {
  DataTypes
} = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define("staff", {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  phone: DataTypes.STRING,
  specializations: DataTypes.TEXT,
  bio: DataTypes.TEXT
});