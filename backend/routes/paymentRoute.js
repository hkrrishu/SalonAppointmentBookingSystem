const router = require("express").Router();
const ctrl = require("../controllers/paymentController");
const auth = require("../middleware/auth");
router.post("/create-order", auth, ctrl.createOrder);
router.get("/status/:orderId", auth, ctrl.status);
router.get("/appointment/:id", auth, ctrl.byAppointment);
module.exports = router;
