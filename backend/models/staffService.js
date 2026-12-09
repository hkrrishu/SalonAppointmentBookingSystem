const { DataTypes } = require("sequelize");
const db = require("../utils/dbConnection");
module.exports = db.define(
  "staffService",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
  },
  {
    indexes: [
      {
        unique: true,
        fields: ["staffId", "serviceId"],
      },
    ],
  },
);
