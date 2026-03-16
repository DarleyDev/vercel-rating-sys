const express = require("express");
const router = express.Router();
const Criteria = require("../models/Criteria");
const auth = require("../middleware/auth");

// Get all
router.get("/", auth, async (req, res) => {
  try {
    const criteria = await Criteria.find();
    res.json(criteria);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

// Create
router.post("/", auth, async (req, res) => {
  const { name, weight, description } = req.body;
  try {
    const criteria = new Criteria({ name, weight, description });
    await criteria.save();
    res.json(criteria);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
