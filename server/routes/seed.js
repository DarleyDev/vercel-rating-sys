const express = require("express");
const router = express.Router();
const Criteria = require("../models/Criteria");
const Employee = require("../models/Employee");
const auth = require("../middleware/auth");

// Seed demo data
router.post("/", auth, async (req, res) => {
  try {
    // Clear
    await Criteria.deleteMany({});
    await Employee.deleteMany({});

    // Criteria
    const criteriaData = [
      {
        name: "Продуктивность",
        weight: 0.3,
        description: "Скорость и качество работы",
      },
      {
        name: "Командная работа",
        weight: 0.2,
        description: "Взаимодействие с коллегами",
      },
      { name: "Инициатива", weight: 0.2, description: "Самостоятельность" },
      { name: "Качество", weight: 0.3, description: "Точность результатов" },
    ];

    const criteria = await Criteria.insertMany(criteriaData);

    // Employees
    const employees = await Employee.insertMany([
      { name: "Иван Иванов", position: "Разработчик", department: "IT" },
      { name: "Мария Петрова", position: "Менеджер", department: "HR" },
      { name: "Петр Сидоров", position: "Дизайнер", department: "Design" },
    ]);

    res.json({ msg: "Demo data seeded", criteria, employees });
  } catch (err) {
    res.status(500).json({ msg: "Seed error" });
  }
});

module.exports = router;
