const express = require("express");
const router = express.Router();
const Employee = require("../models/Employee");
const Rating = require("../models/Rating");
const Criteria = require("../models/Criteria");

// Get department statistics
router.get("/departments", async (req, res) => {
  try {
    const departments = await Employee.aggregate([
      {
        $group: {
          _id: "$department",
          count: { $sum: 1 },
          avgRating: { $avg: "$averageRating" },
          employees: { $push: { name: "$name", averageRating: "$averageRating" } }
        }
      },
      { $sort: { avgRating: -1 } }
    ]);

    res.json(departments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get rating trends over time
router.get("/trends", async (req, res) => {
  try {
    const { period = "monthly", employeeId } = req.query;
    
    let groupBy;
    switch (period) {
      case "daily":
        groupBy = { $dateToString: { format: "%Y-%m-%d", date: "$period" } };
        break;
      case "weekly":
        groupBy = { $dateToString: { format: "%Y-W%U", date: "$period" } };
        break;
      case "monthly":
        groupBy = { $dateToString: { format: "%Y-%m", date: "$period" } };
        break;
      default:
        groupBy = { $dateToString: { format: "%Y-%m", date: "$period" } };
    }

    const matchStage = employeeId ? { employee: mongoose.Types.ObjectId(employeeId) } : {};

    const trends = await Rating.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: groupBy,
          avgScore: { $avg: "$score" },
          count: { $sum: 1 }
        }
      },
      { $sort: { "_id": 1 } }
    ]);

    res.json(trends);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get top performers
router.get("/top-performers", async (req, res) => {
  try {
    const { limit = 10, department } = req.query;
    
    const matchStage = department ? { department } : {};
    
    const topPerformers = await Employee.find(matchStage)
      .sort({ averageRating: -1 })
      .limit(parseInt(limit))
      .populate("ratings")
      .select("name position department averageRating ratings");

    res.json(topPerformers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get criteria performance analysis
router.get("/criteria-analysis", async (req, res) => {
  try {
    const criteriaAnalysis = await Rating.aggregate([
      {
        $group: {
          _id: "$criteria",
          avgScore: { $avg: "$score" },
          count: { $sum: 1 },
          minScore: { $min: "$score" },
          maxScore: { $max: "$score" }
        }
      },
      {
        $lookup: {
          from: "criteria",
          localField: "_id",
          foreignField: "_id",
          as: "criteriaInfo"
        }
      },
      { $unwind: "$criteriaInfo" },
      {
        $project: {
          criteriaName: "$criteriaInfo.name",
          weight: "$criteriaInfo.weight",
          avgScore: 1,
          count: 1,
          minScore: 1,
          maxScore: 1
        }
      },
      { $sort: { avgScore: -1 } }
    ]);

    res.json(criteriaAnalysis);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get employee performance distribution
router.get("/performance-distribution", async (req, res) => {
  try {
    const distribution = await Employee.aggregate([
      {
        $bucket: {
          groupBy: "$averageRating",
          boundaries: [0, 2, 4, 6, 8, 10],
          default: "other",
          output: {
            count: { $sum: 1 },
            employees: { $push: { name: "$name", averageRating: "$averageRating" } }
          }
        }
      }
    ]);

    const labels = ["0-2", "2-4", "4-6", "6-8", "8-10"];
    const result = labels.map((label, index) => ({
      range: label,
      count: distribution[index]?.count || 0,
      employees: distribution[index]?.employees || []
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get improvement suggestions
router.get("/improvement-suggestions", async (req, res) => {
  try {
    const { employeeId } = req.query;
    
    if (!employeeId) {
      return res.status(400).json({ message: "Employee ID is required" });
    }

    const employee = await Employee.findById(employeeId).populate({
      path: "ratings",
      populate: { path: "criteria" }
    });

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // Find criteria with lowest scores
    const criteriaScores = {};
    employee.ratings.forEach(rating => {
      if (!criteriaScores[rating.criteria._id]) {
        criteriaScores[rating.criteria._id] = {
          name: rating.criteria.name,
          scores: [],
          weight: rating.criteria.weight
        };
      }
      criteriaScores[rating.criteria._id].scores.push(rating.score);
    });

    const suggestions = Object.values(criteriaScores)
      .map(criteria => ({
        criteria: criteria.name,
        averageScore: criteria.scores.reduce((a, b) => a + b, 0) / criteria.scores.length,
        weight: criteria.weight,
        recommendation: criteria.scores.reduce((a, b) => a + b, 0) / criteria.scores.length < 5 
          ? "Требует улучшения" 
          : "Хороший результат"
      }))
      .sort((a, b) => a.averageScore - b.averageScore)
      .slice(0, 3);

    res.json({
      employee: employee.name,
      currentRating: employee.averageRating,
      suggestions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
