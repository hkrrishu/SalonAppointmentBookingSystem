const {
  Op
} = require("sequelize");
const {
  Service,
  Staff,
  StaffService,
  StaffAvailability,
  ServiceAvailability,
  SalonAvailability,
  Appointment
} = require("../models");
const TZ = "+05:30";
const minutes = time => {
  const s = String(time).split(":");
  return Number(s[0]) * 60 + Number(s[1]);
};
const hhmm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const validDate = date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date
  .parse(date)) && new Date(date + "T00:00:00Z").toISOString().slice(0, 10) === date;
const dateTime = (date, time) => new Date(date + "T" + String(time).slice(0, 5) + ":00" + TZ);
const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const dayOfWeek = date => new Date(date + "T00:00:00Z").getUTCDay();
const future = (date, time) => dateTime(date, time).getTime() > Date.now();

function activeWhere() {
  return {
    [Op.or]: [{
      status: {
        [Op.in]: ["confirmed", "rescheduled"]
      }
    }, {
      status: "pending_payment",
      createdAt: {
        [Op.gte]: new Date(Date.now() - 15 * 60 * 1000)
      }
    }]
  };
}
async function getContext(serviceId, staffId, date, options = {}) {
  if (!validDate(date)) throw Object.assign(new Error("Invalid date (YYYY-MM-DD)"), {
    status: 400
  });
  const {
    excludeAppointmentId,
    ...queryOptions
  } = options;
  const [service, staff, assignment] = await Promise.all([
    Service.findByPk(serviceId, queryOptions),
    Staff.findByPk(staffId, queryOptions),
    StaffService.findOne({
      where: {
        serviceId,
        staffId
      },
      ...queryOptions
    })
  ]);
  if (!service || !staff || !assignment) throw Object.assign(new Error(
    "Service or staff assignment not found"), {
    status: 404
  });
  return {
    service,
    staff,
    day: dayOfWeek(date)
  };
}
async function getSlots(serviceId, staffId, date, options = {}) {
  const {
    excludeAppointmentId,
    ...queryOptions
  } = options;
  const {
    service,
    day
  } = await getContext(serviceId, staffId, date, queryOptions);
  if (date < todayIST()) return [];
  const where = {
    staffId,
    date,
    ...activeWhere()
  };
  if (excludeAppointmentId) where.id = {
    [Op.ne]: excludeAppointmentId
  };
  const [salon, staffHours, serviceHours, booked] = await Promise.all([
    SalonAvailability.findAll({
      where: {
        dayOfWeek: day,
        isOpen: true
      },
      ...queryOptions
    }),
    StaffAvailability.findAll({
      where: {
        staffId,
        dayOfWeek: day
      },
      ...queryOptions
    }),
    ServiceAvailability.findAll({
      where: {
        serviceId,
        dayOfWeek: day
      },
      ...queryOptions
    }),
    Appointment.findAll({
      where,
      ...queryOptions
    })
  ]);
  const duration = Number(service.duration),
    available = [];
  for (const salonHours of salon)
    for (const staffSlot of staffHours)
      for (const serviceSlot of serviceHours) {
        const open = Math.max(minutes(salonHours.startTime), minutes(staffSlot.startTime), minutes(
          serviceSlot.startTime));
        const close = Math.min(minutes(salonHours.endTime), minutes(staffSlot.endTime), minutes(serviceSlot
          .endTime));
        for (let start = Math.ceil(open / 30) * 30; start + duration <= close; start += 30) {
          const end = start + duration;
          if (!future(date, hhmm(start))) continue;
          if (booked.some(a => start < minutes(a.endTime) && end > minutes(a.startTime))) continue;
          available.push({
            startTime: hhmm(start),
            endTime: hhmm(end)
          });
        }
      }
  return [...new Map(available.map(s => [s.startTime, s])).values()].sort((a, b) => a.startTime
    .localeCompare(b.startTime));
}

function canChange(appointment) {
  return dateTime(appointment.date, appointment.startTime).getTime() - Date.now() >= 2 * 60 * 60 * 1000;
}
module.exports = {
  getSlots,
  getContext,
  validDate,
  dateTime,
  todayIST,
  minutes,
  hhmm,
  canChange,
  activeWhere
};