const express = require("express");
const router = express.Router();
const Rating = require("../models/Rating");
const Employee = require("../models/Employee");
const { calculateAverageRating } = require("../utils/calcRating");
const auth = require("../middleware/auth");

// Assign rating
router.post("/", auth, async (req, res) => {
  const { employee, criteria, score, reviewer } = req.body;
  try {
    const rating = new Rating({ employee, criteria, score, reviewer });
    await rating.save();

    // Update employee average
    const avg = await calculateAverageRating(employee);
    await Employee.findByIdAndUpdate(employee, { averageRating: avg });

    res.json(rating);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

// Get employee ratings
router.get("/:employeeId", auth, async (req, res) => {
  try {
    const ratings = await Rating.find({
      employee: req.params.employeeId,
    }).populate("criteria");
    res.json(ratings);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
