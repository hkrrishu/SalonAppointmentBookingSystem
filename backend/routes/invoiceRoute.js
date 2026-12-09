const router = require("express").Router();
const auth = require("../middleware/auth");
router.get("/:id", auth, require("../controllers/invoiceController").download);
module.exports = router;