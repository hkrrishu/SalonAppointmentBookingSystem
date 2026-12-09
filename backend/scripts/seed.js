require("dotenv").config();
const sequelize = require("../utils/dbConnection");
const {
  Service,
  Staff,
  SalonAvailability,
  StaffAvailability,
  ServiceAvailability
} = require("../models");
const catalogue = [{
    name: "Signature Haircut",
    description: "A precision cut shaped around your features, style and everyday routine.",
    duration: 60,
    price: 899
  },
  {
    name: "Luxury Hair Spa",
    description: "A deep-conditioning scalp and hair ritual for softer, healthier-looking hair.",
    duration: 75,
    price: 1599
  },
  {
    name: "Radiance Facial",
    description: "Thoughtful skin cleansing, massage and nourishment for a refreshed glow.",
    duration: 60,
    price: 1899
  },
  {
    name: "Bridal Glam",
    description: "A personalised occasion makeup experience with an elegant, lasting finish.",
    duration: 120,
    price: 4999
  },
  {
    name: "Manicure & Care",
    description: "Nail shaping, cuticle care, a relaxing hand ritual and polished finish.",
    duration: 45,
    price: 799
  },
  {
    name: "Relaxation Massage",
    description: "A restorative relaxation session to ease everyday tension.",
    duration: 60,
    price: 1699
  }
];
const team = [{
    name: "Aanya Sharma",
    email: "aanya@elora.example",
    phone: "9000000001",
    specializations: "Haircuts, hair spa, styling",
    bio: "A detail-focused hair stylist who believes every cut tells a story.",
    skills: [0, 1]
  },
  {
    name: "Meera Kapoor",
    email: "meera@elora.example",
    phone: "9000000002",
    specializations: "Facials, bridal beauty, makeup",
    bio: "Specialist in radiant skin and natural occasion looks.",
    skills: [2, 3]
  },
  {
    name: "Riya Sen",
    email: "riya@elora.example",
    phone: "9000000003",
    specializations: "Nail care, massage, wellness",
    bio: "Passionate about simple rituals of self-care.",
    skills: [4, 5]
  }
];
const days = [0, 2, 3, 4, 5, 6];
async function main() {
  await sequelize.authenticate();
  await sequelize.sync();
  await sequelize.transaction(async transaction => {
    const s = [];
    for (const item of catalogue) {
      const [record] = await Service.findOrCreate({
        where: {
          name: item.name
        },
        defaults: item,
        transaction
      });
      s.push(record);
    }
    for (const dayOfWeek of days) {
      await SalonAvailability.findOrCreate({
        where: {
          dayOfWeek
        },
        defaults: {
          dayOfWeek,
          startTime: "10:00",
          endTime: "19:00",
          isOpen: true
        },
        transaction
      });
    }
    for (const item of team) {
      const [member] = await Staff.findOrCreate({
        where: {
          email: item.email
        },
        defaults: item,
        transaction
      });
      await member.setServices(item.skills.map(i => s[i]), {
        transaction
      });
      const count = await StaffAvailability.count({
        where: {
          staffId: member.id
        },
        transaction
      });
      if (count === 0) await StaffAvailability.bulkCreate(days.map(dayOfWeek => ({
        staffId: member.id,
        dayOfWeek,
        startTime: "10:00",
        endTime: "19:00"
      })), {
        transaction
      });
    }
    for (const service of s) {
      const count = await ServiceAvailability.count({
        where: {
          serviceId: service.id
        },
        transaction
      });
      if (count === 0) await ServiceAvailability.bulkCreate(days.map(dayOfWeek => ({
        serviceId: service.id,
        dayOfWeek,
        startTime: "10:00",
        endTime: "19:00"
      })), {
        transaction
      });
    }
  });
  console.log("ÉLORA sample data ready: 6 services, 3 staff profiles and weekly availability.");
  console.log(
    "Sample staff use .example email addresses; replace them with real staff emails before production.");
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1
}).finally(() => sequelize.close());