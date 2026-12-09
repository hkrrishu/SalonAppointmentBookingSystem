let client;
async function sendEmail(to,subject,textContent){
  if(!process.env.BREVO_API_KEY||!(process.env.BREVO_SENDER_EMAIL||process.env.SENDER_EMAIL)){console.warn("Email skipped: BREVO_API_KEY or SENDER_EMAIL missing");return false;}
  if(!client){const {BrevoClient}=require("@getbrevo/brevo");client=new BrevoClient({apiKey:process.env.BREVO_API_KEY});}
  await client.transactionalEmails.sendTransacEmail({
    sender:{name:"ELORA Salon",email:(process.env.BREVO_SENDER_EMAIL||process.env.SENDER_EMAIL)},
    to:[{email:to}],subject,textContent
  });
  return true;
}
const format=a=>a.date+" at "+String(a.startTime).slice(0,5)+" IST";
async function notifyAppointment(a,subject,extra=""){
  try{
    const {User,Service,Staff}=require("../models");
    const [user,service,staff]=await Promise.all([User.findByPk(a.userId),Service.findByPk(a.serviceId),Staff.findByPk(a.staffId)]);
    if(!user)return false;
    return await sendEmail(user.email,subject,
      "Hello "+user.name+",\n\n"+subject+"\nService: "+(service?.name||a.serviceId)+
      "\nProfessional: "+(staff?.name||a.staffId)+"\nDate and time: "+format(a)+
      "\nAppointment #"+a.id+"\n"+extra+"\n\nELORA Salon");
  }catch(err){console.error("Email failure:",err.message);return false;}
}
module.exports={sendEmail,notifyAppointment};