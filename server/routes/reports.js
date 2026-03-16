const express = require("express");
const router = express.Router();
const Employee = require("../models/Employee");
const Rating = require("../models/Rating");
const Criteria = require("../models/Criteria");
const PDFDocument = require('pdfkit');

// Generate comprehensive employee report
router.get("/employee/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { format = "json" } = req.query;

    const employee = await Employee.findById(id)
      .populate({
        path: "ratings",
        populate: { path: "criteria" }
      });

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // Calculate detailed metrics
    const criteriaBreakdown = {};
    employee.ratings.forEach(rating => {
      if (!criteriaBreakdown[rating.criteria._id]) {
        criteriaBreakdown[rating.criteria._id] = {
          name: rating.criteria.name,
          weight: rating.criteria.weight,
          scores: [],
          totalScore: 0
        };
      }
      criteriaBreakdown[rating.criteria._id].scores.push(rating.score);
      criteriaBreakdown[rating.criteria._id].totalScore += rating.score * rating.criteria.weight;
    });

    const report = {
      employee: {
        name: employee.name,
        position: employee.position,
        department: employee.department,
        averageRating: employee.averageRating
      },
      criteriaBreakdown: Object.values(criteriaBreakdown).map(criteria => ({
        ...criteria,
        averageScore: criteria.scores.reduce((a, b) => a + b, 0) / criteria.scores.length,
        weightedScore: criteria.totalScore / criteria.scores.length
      })),
      totalRatings: employee.ratings.length,
      lastRating: employee.ratings.length > 0 
        ? employee.ratings[employee.ratings.length - 1].period 
        : null,
      generatedAt: new Date()
    };

    if (format === "pdf") {
      // Generate PDF report
      const doc = new PDFDocument();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=employee-report-${id}.pdf`);
      
      doc.pipe(res);
      
      // PDF content
      doc.fontSize(20).text('Отчет по сотруднику', { align: 'center' });
      doc.moveDown();
      
      doc.fontSize(14).text(`Имя: ${report.employee.name}`);
      doc.text(`Должность: ${report.employee.position}`);
      doc.text(`Отдел: ${report.employee.department}`);
      doc.text(`Средний рейтинг: ${report.employee.averageRating.toFixed(2)}`);
      doc.text(`Всего оценок: ${report.totalRatings}`);
      
      doc.moveDown();
      doc.fontSize(16).text('Детализация по критериям:');
      
      report.criteriaBreakdown.forEach(criteria => {
        doc.fontSize(12).text(`${criteria.name}: ${criteria.averageScore.toFixed(2)} (вес: ${criteria.weight})`);
      });
      
      doc.end();
    } else {
      res.json(report);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Generate department report
router.get("/department/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const { period = "monthly" } = req.query;

    const employees = await Employee.find({ department: name })
      .populate("ratings");

    if (employees.length === 0) {
      return res.status(404).json({ message: "No employees found in this department" });
    }

    const departmentStats = {
      department: name,
      totalEmployees: employees.length,
      averageRating: employees.reduce((sum, emp) => sum + emp.averageRating, 0) / employees.length,
      topPerformer: employees.reduce((best, emp) => emp.averageRating > best.averageRating ? emp : best),
      needsImprovement: employees.filter(emp => emp.averageRating < 5),
      employees: employees.map(emp => ({
        name: emp.name,
        position: emp.position,
        averageRating: emp.averageRating,
        totalRatings: emp.ratings.length
      }))
    };

    res.json(departmentStats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Generate company-wide summary
router.get("/company-summary", async (req, res) => {
  try {
    const totalEmployees = await Employee.countDocuments();
    const totalRatings = await Rating.countDocuments();
    const departments = await Employee.distinct("department");
    
    const avgCompanyRating = await Employee.aggregate([
      { $group: { _id: null, avgRating: { $avg: "$averageRating" } } }
    ]);

    const departmentStats = await Promise.all(
      departments.map(async (dept) => {
        const deptEmployees = await Employee.find({ department: dept });
        const avgRating = deptEmployees.reduce((sum, emp) => sum + emp.averageRating, 0) / deptEmployees.length;
        
        return {
          name: dept,
          employeeCount: deptEmployees.length,
          averageRating: avgRating
        };
      })
    );

    const summary = {
      totalEmployees,
      totalRatings,
      averageCompanyRating: avgCompanyRating[0]?.avgRating || 0,
      departments: departmentStats.sort((a, b) => b.averageRating - a.averageRating),
      generatedAt: new Date()
    };

    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Export data to CSV
router.get("/export/csv", async (req, res) => {
  try {
    const { type = "employees" } = req.query;
    
    let data;
    let filename;
    
    switch (type) {
      case "employees":
        data = await Employee.find().populate("ratings");
        filename = "employees.csv";
        break;
      case "ratings":
        data = await Rating.find()
          .populate("employee", "name position department")
          .populate("criteria", "name weight");
        filename = "ratings.csv";
        break;
      default:
        return res.status(400).json({ message: "Invalid export type" });
    }

    // Convert to CSV format (UTF-8 + BOM for Cyrillic in Excel)
    const csv = convertToCSV(data);
    const BOM = '\uFEFF';
    
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(BOM + csv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  const s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

function convertToCSV(data) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0].toObject ? data[0].toObject() : data[0]);
  const csvHeaders = headers.map(escapeCsvCell).join(',');
  
  const csvRows = data.map(item => {
    const obj = item.toObject ? item.toObject() : item;
    return headers.map(header => escapeCsvCell(obj[header])).join(',');
  });
  
  return [csvHeaders, ...csvRows].join('\r\n');
}

module.exports = router;
