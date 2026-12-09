const { DataTypes } = require("sequelize");
const sequelize = require("../utils/dbConnection");

const User = sequelize.define("user", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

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

    phone: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },

    password: {
        type: DataTypes.STRING,
        allowNull: false
    },

    role: {
        type: DataTypes.ENUM("customer", "admin", "staff"),
        defaultValue: "customer",
        allowNull: false
    },

    preferences: {
        type: DataTypes.TEXT,
        allowNull: true
    }
});

module.exports = User;