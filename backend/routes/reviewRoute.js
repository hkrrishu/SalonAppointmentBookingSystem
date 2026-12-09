const router = require("express").Router();
const ctrl = require("../controllers/reviewController");
const auth = require("../middleware/auth");
router.get("/", ctrl.list);
router.post("/", auth, ctrl.create);
router.put("/:id", auth, ctrl.update);
router.delete("/:id", auth, ctrl.remove);
router.put("/:id/reply", auth, ctrl.reply);
module.exports = router;