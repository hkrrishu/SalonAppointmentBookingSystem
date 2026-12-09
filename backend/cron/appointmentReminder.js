const { CronJob } = require("cron");
const { Op } = require("sequelize");
const { Appointment } = require("../models");
const { notifyAppointment } = require("../services/emailService");
const { dateTime } = require("../services/slotService");
let running = false;
async function sendReminders() {
  if (running) return;
  running = true;
  try {
    if (!process.env.BREVO_API_KEY || !(process.env.BREVO_SENDER_EMAIL || process.env.SENDER_EMAIL)) return;
    const rows = await Appointment.findAll({
      where: {
        status: {
          [Op.in]: ["confirmed", "rescheduled"],
        },
        reminderSent: false,
      },
    });
    const now = Date.now();
    for (const a of rows) {
      const remaining = dateTime(a.date, a.startTime).getTime() - now;
      if (remaining > 0 && remaining <= 24 * 60 * 60 * 1000) {
        const sent = await notifyAppointment(
          a,
          "Your appointment reminder",
          "We look forward to seeing you!",
        );
        if (sent)
          await Appointment.update(
            {
              reminderSent: true,
            },
            {
              where: {
                id: a.id,
                reminderSent: false,
              },
            },
          );
      }
    }
  } catch (e) {
    console.error("Reminder job:", e);
  } finally {
    running = false;
  }
}
new CronJob("0 */15 * * * *", sendReminders, null, true, "Asia/Kolkata");
module.exports = {
  sendReminders,
};
