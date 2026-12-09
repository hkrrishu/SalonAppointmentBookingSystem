const { Op } = require("sequelize");
const { Service, Staff, StaffService, StaffAvailability, ServiceAvailability, SalonAvailability, Appointment } = require("../models");
const TZ = "+05:30";
const minutes = time => { const s = String(time).split(":"); return Number(s[0])*60+Number(s[1]); };
const hhmm = m => String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const validDate = date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date+"T00:00:00Z").toISOString().slice(0,10) === date;
const dateTime = (date,time) => new Date(date+"T"+String(time).slice(0,5)+":00"+TZ);
const todayIST = () => new Date(Date.now()+330*60000).toISOString().slice(0,10);
const dayOfWeek = date => new Date(date+"T00:00:00Z").getUTCDay();
const future = (date,time) => dateTime(date,time).getTime() > Date.now();
const statuses = ["confirmed","rescheduled"];
const activeWhere = () => ({ [Op.or]: [{status:{[Op.in]:statuses}},{status:"pending_payment",createdAt:{[Op.gte]:new Date(Date.now()-15*60*1000)}}] });
async function getContext(serviceId,staffId,date,options={}) {
  if(!validDate(date)) throw Object.assign(new Error("Invalid date (YYYY-MM-DD)"),{status:400});
  const [service,staff,assignment] = await Promise.all([
    Service.findByPk(serviceId,options),
    Staff.findByPk(staffId,options),
    StaffService.findOne({where:{serviceId,staffId},...options})
  ]);
  if(!service || !staff || !assignment) throw Object.assign(new Error("Service or staff assignment not found"),{status:404});
  return { service,staff,day:dayOfWeek(date) };
}
async function getSlots(serviceId,staffId,date,options={}) {
  const {service,day} = await getContext(serviceId,staffId,date,options);
  if(date < todayIST()) return [];
  const [salon,staffHours,serviceHours,booked] = await Promise.all([
    SalonAvailability.findAll({where:{dayOfWeek:day,isOpen:true},...options}),
    StaffAvailability.findAll({where:{staffId,dayOfWeek:day},...options}),
    ServiceAvailability.findAll({where:{serviceId,dayOfWeek:day},...options}),
    Appointment.findAll({where:{staffId,date,...activeWhere(),...(options.excludeAppointmentId?{id:{[Op.ne]:options.excludeAppointmentId}}:{})},...options,excludeAppointmentId:undefined})
  ]);
  const slots=[];const duration=Number(service.duration);
  for(const a of salon)for(const b of staffHours)for(const c of serviceHours){
    const open=Math.max(minutes(a.startTime),minutes(b.startTime),minutes(c.startTime));
    const close=Math.min(minutes(a.endTime),minutes(b.endTime),minutes(c.endTime));
    for(let start=Math.ceil(open/30)*30; start+duration<=close;start+=30){
      const end=start+duration;
      if(!future(date,hhmm(start)))continue;
      if(booked.some(x=>start<minutes(x.endTime)&&end>minutes(x.startTime)))continue;
      slots.push({startTime:hhmm(start),endTime:hhmm(end)});
    }
  }
  return [...new Map(slots.map(s=>[s.startTime,s])).values()].sort((a,b)=>a.startTime.localeCompare(b.startTime));
}
function canChange(appointment) {
  return dateTime(appointment.date,appointment.startTime).getTime()-Date.now() >= 2*60*60*1000;
}
module.exports = { getSlots,getContext,validDate,dateTime,todayIST,minutes,hhmm,canChange,activeWhere };