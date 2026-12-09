const User = require("./user");
const Service = require("./service");
const Staff = require("./staff");
const StaffService = require("./staffService");
const SalonAvailability = require("./salonAvailability");
const StaffAvailability = require("./staffAvailability");
const ServiceAvailability = require("./serviceAvailability");
const Appointment = require("./appointment");
const Payment = require("./payment");
const Review = require("./review");
const Invoice = require("./invoice");
const Refund = require("./refund");

Staff.belongsToMany(Service, {
  through: StaffService,
  as: "services",
});
Service.belongsToMany(Staff, {
  through: StaffService,
  as: "staff",
});
Staff.hasMany(StaffAvailability, {
  as: "availability",
  onDelete: "CASCADE",
});
StaffAvailability.belongsTo(Staff);
Service.hasMany(ServiceAvailability, {
  as: "availability",
  onDelete: "CASCADE",
});
ServiceAvailability.belongsTo(Service);
User.hasMany(Appointment, {
  foreignKey: "userId",
});
Appointment.belongsTo(User, {
  foreignKey: "userId",
});
Staff.hasMany(Appointment, {
  foreignKey: "staffId",
});
Appointment.belongsTo(Staff, {
  foreignKey: "staffId",
});
Service.hasMany(Appointment, {
  foreignKey: "serviceId",
});
Appointment.belongsTo(Service, {
  foreignKey: "serviceId",
});

Appointment.hasOne(Payment, {
  foreignKey: "appointmentId",
  onDelete: "RESTRICT",
});
Payment.belongsTo(Appointment, {
  foreignKey: "appointmentId",
});
Appointment.hasOne(Invoice, {
  foreignKey: "appointmentId",
  onDelete: "RESTRICT",
});
Invoice.belongsTo(Appointment, {
  foreignKey: "appointmentId",
});
Appointment.hasOne(Refund, {
  foreignKey: "appointmentId",
  onDelete: "RESTRICT",
});
Refund.belongsTo(Appointment, {
  foreignKey: "appointmentId",
});
Appointment.hasOne(Review, {
  foreignKey: "appointmentId",
  onDelete: "RESTRICT",
});
Review.belongsTo(Appointment, {
  foreignKey: "appointmentId",
});
User.hasMany(Review, {
  foreignKey: "userId",
});
Review.belongsTo(User, {
  foreignKey: "userId",
});
Service.hasMany(Review, {
  foreignKey: "serviceId",
});
Review.belongsTo(Service, {
  foreignKey: "serviceId",
});
Staff.hasMany(Review, {
  foreignKey: "staffId",
});
Review.belongsTo(Staff, {
  foreignKey: "staffId",
});

module.exports = {
  User,
  Service,
  Staff,
  StaffService,
  SalonAvailability,
  StaffAvailability,
  ServiceAvailability,
  Appointment,
  Payment,
  Review,
  Invoice,
  Refund,
};
