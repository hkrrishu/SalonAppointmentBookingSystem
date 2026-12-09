require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const sequelize = require("./utils/dbConnection");
require("./models");
require("./cron/appointmentReminder");
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/user", require("./routes/userRoute"));
app.use("/services", require("./routes/serviceRoute"));
app.use("/staff", require("./routes/staffRoute"));
app.use("/appointments", require("./routes/appointmentRoute"));
app.use("/payment", require("./routes/paymentRoute"));
app.use("/reviews", require("./routes/reviewRoute"));
app.use("/admin", require("./routes/adminRoute"));
app.use("/invoices", require("./routes/invoiceRoute"));
app.get("/health", (req, res) =>
  res.json({
    success: true,
    message: "Salon API is running",
  }),
);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    message: "Internal server error",
  });
});
const PORT = process.env.PORT || 3000;
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing");
  process.exit(1);
}
if (process.env.JWT_SECRET === "YOUR_RANDOM_SECRET" || process.env.JWT_SECRET.length < 32) {
  if (process.env.NODE_ENV === "production") {
    console.error("A strong random JWT_SECRET is required in production");
    process.exit(1);
  }
  console.warn("SECURITY WARNING: Replace the placeholder/weak JWT_SECRET in backend/.env");
}
sequelize
  .sync()
  .then(() => {
    console.log("Database connected successfully");
    app.listen(PORT, () => console.log("Server running on port " + PORT));
  })
  .catch((err) => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });
