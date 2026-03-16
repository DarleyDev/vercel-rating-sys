const express = require("express");
const router = express.Router();
const Employee = require("../models/Employee");
const auth = require("../middleware/auth");

// Get all
router.get("/", auth, async (req, res) => {
  try {
    const employees = await Employee.find().populate("ratings");
    res.json(employees);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

// Create
router.post("/", auth, async (req, res) => {
  const { name, position, department } = req.body;
  try {
    const employee = new Employee({ name, position, department });
    await employee.save();
    res.json(employee);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
