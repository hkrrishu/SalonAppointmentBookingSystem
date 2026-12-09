require("dotenv").config();
const express=require("express");
const cors=require("cors");
const path=require("path");
const sequelize=require("./utils/dbConnection");
require("./models");
const app=express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname,"../frontend")));
app.use("/user",require("./routes/userRoute"));
app.use("/services",require("./routes/serviceRoute"));
app.use("/staff",require("./routes/staffRoute"));
app.use("/appointments",require("./routes/appointmentRoute"));
app.get("/health",(req,res)=>res.json({success:true,message:"Salon API is running"}));
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({message:"Internal server error"});});
const PORT=process.env.PORT||3000;
if(!process.env.JWT_SECRET){console.error("JWT_SECRET is missing");process.exit(1);}
sequelize.sync().then(()=>{console.log("Database connected successfully");app.listen(PORT,()=>console.log("Server running on port "+PORT));}).catch(err=>{console.error("Database connection failed:",err);process.exit(1);});