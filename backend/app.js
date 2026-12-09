require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const sequelize = require("./utils/dbConnection");

require("./models");

const userRoute = require("./routes/userRoute");

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(
    path.join(__dirname, "../frontend")
));

app.use("/user", userRoute);

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Salon API is running"
    });
});

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing");
    process.exit(1);
}

sequelize
    .sync()
    .then(() => {
        console.log("Database connected successfully");

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.log("Database connection failed:", err);
        process.exit(1);
    });