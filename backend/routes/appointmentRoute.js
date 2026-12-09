const router = require("express").Router();
const ctrl = require("../controllers/appointmentController");
const auth = require("../middleware/auth");
const admin = require("../middleware/isAdmin");
router.get("/available-slots", ctrl.availableSlots);
router.post("/book", auth, ctrl.book);
router.get("/my", auth, ctrl.mine);
router.get("/all", auth, admin, ctrl.all);
router.get("/:id", auth, ctrl.details);
router.put("/:id/reschedule", auth, ctrl.reschedule);
router.put("/:id/cancel", auth, ctrl.cancel);
router.put("/:id/complete", auth, admin, (req, res) => {
  req.body.status = "completed";
  return require("../controllers/adminController").updateAppointment(req, res);
});
module.exports = router;