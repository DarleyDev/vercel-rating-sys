const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Basic middleware
app.use(cors());
app.use(express.json());

// Basic route
app.get("/", (req, res) => {
  res.send("Employee Rating API running");
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({ 
    status: "OK", 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// DB Connection with retry logic
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000, // 10 seconds timeout
      bufferCommands: false, // Disable mongoose buffering
    });
    
    console.log("MongoDB connected successfully");
    return conn;
  } catch (error) {
    console.error("MongoDB connection error:", error);
    
    // Retry connection after 5 seconds
    setTimeout(() => {
      console.log("Retrying MongoDB connection...");
      connectDB();
    }, 5000);
  }
};

// Wait for DB connection before starting server
const startServer = async () => {
  try {
    await connectDB();
    
    // Import models after DB connection
    const User = require("./models/User");
    const Employee = require("./models/Employee");
    const Criteria = require("./models/Criteria");
    const Rating = require("./models/Rating");

    // Auth routes
    app.post("/api/auth/login", async (req, res) => {
      try {
        const { username, password } = req.body;
        
        // Find or create admin user
        let user = await User.findOne({ username });
        
        if (!user) {
          // Create admin user if not exists
          const bcrypt = require("bcryptjs");
          const hashedPassword = await bcrypt.hash(password, 10);
          
          user = new User({
            username,
            password: hashedPassword,
            role: "admin"
          });
          
          await user.save();
        }
        
        // Simple password check for demo
        if (username === "admin" && password === "pass") {
          const jwt = require("jsonwebtoken");
          const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || "supersecretjwt");
          
          res.json({
            token,
            user: {
              _id: user._id,
              username: user.username,
              role: user.role
            }
          });
        } else {
          res.status(401).json({ message: "Invalid credentials" });
        }
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    app.get("/api/auth/verify", async (req, res) => {
      try {
        const token = req.header("Authorization")?.replace("Bearer ", "");
        
        if (!token) {
          return res.status(401).json({ message: "No token provided" });
        }
        
        const jwt = require("jsonwebtoken");
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecretjwt");
        
        const user = await User.findById(decoded.id).select("-password");
        
        if (!user) {
          return res.status(401).json({ message: "Invalid token" });
        }
        
        res.json({ user });
      } catch (error) {
        res.status(401).json({ message: "Invalid token" });
      }
    });

    // Employees routes
    app.get("/api/employees", async (req, res) => {
      try {
        const employees = await Employee.find().populate('ratings');
        res.json(employees);
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    app.post("/api/employees", async (req, res) => {
      try {
        const employee = new Employee(req.body);
        const savedEmployee = await employee.save();
        res.status(201).json(savedEmployee);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });

    app.put("/api/employees/:id", async (req, res) => {
      try {
        const employee = await Employee.findByIdAndUpdate(
          req.params.id, 
          req.body, 
          { new: true, runValidators: true }
        );
        if (!employee) {
          return res.status(404).json({ message: "Employee not found" });
        }
        res.json(employee);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });

    app.delete("/api/employees/:id", async (req, res) => {
      try {
        const employee = await Employee.findByIdAndDelete(req.params.id);
        if (!employee) {
          return res.status(404).json({ message: "Employee not found" });
        }
        
        // Also delete related ratings
        await Rating.deleteMany({ employee: req.params.id });
        
        res.json({ message: "Employee deleted successfully" });
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    // Criteria routes
    app.get("/api/criteria", async (req, res) => {
      try {
        const criteria = await Criteria.find();
        res.json(criteria);
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    app.post("/api/criteria", async (req, res) => {
      try {
        const criteria = new Criteria(req.body);
        const savedCriteria = await criteria.save();
        res.status(201).json(savedCriteria);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });

    app.put("/api/criteria/:id", async (req, res) => {
      try {
        const criteria = await Criteria.findByIdAndUpdate(
          req.params.id, 
          req.body, 
          { new: true, runValidators: true }
        );
        if (!criteria) {
          return res.status(404).json({ message: "Criteria not found" });
        }
        res.json(criteria);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });

    app.delete("/api/criteria/:id", async (req, res) => {
      try {
        const criteria = await Criteria.findByIdAndDelete(req.params.id);
        if (!criteria) {
          return res.status(404).json({ message: "Criteria not found" });
        }
        
        // Also delete related ratings
        await Rating.deleteMany({ criteria: req.params.id });
        
        res.json({ message: "Criteria deleted successfully" });
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    // Ratings routes
    app.get("/api/ratings", async (req, res) => {
      try {
        const ratings = await Rating.find().populate('employee').populate('criteria');
        res.json(ratings);
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    app.post("/api/ratings", async (req, res) => {
      try {
        const rating = new Rating(req.body);
        const savedRating = await rating.save();
        
        // Update employee average rating
        const employeeRatings = await Rating.find({ employee: savedRating.employee });
        const avgRating = employeeRatings.reduce((sum, r) => sum + r.score, 0) / employeeRatings.length;
        
        await Employee.findByIdAndUpdate(savedRating.employee, { averageRating: avgRating });
        
        res.status(201).json(savedRating);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });

    // Seed route
    app.post("/api/seed", async (req, res) => {
      try {
        const bcrypt = require("bcryptjs");
        
        // Create admin user
        const adminUser = new User({
          username: "admin",
          password: await bcrypt.hash("pass", 10),
          role: "admin"
        });
        await User.deleteMany({});
        await adminUser.save();
        
        // Create sample employees
        const employees = [
          { name: "John Doe", position: "Developer", department: "IT", averageRating: 8.5 },
          { name: "Jane Smith", position: "Manager", department: "HR", averageRating: 9.0 },
          { name: "Bob Johnson", position: "Designer", department: "Creative", averageRating: 7.8 },
          { name: "Alice Brown", position: "QA Engineer", department: "IT", averageRating: 8.2 },
          { name: "Charlie Wilson", position: "DevOps", department: "IT", averageRating: 8.9 }
        ];
        
        await Employee.deleteMany({});
        const savedEmployees = await Employee.insertMany(employees);
        
        // Create sample criteria
        const criteriaList = [
          { name: "Качество работы", weight: 0.3, description: "Оценка качества выполняемых задач" },
          { name: "Скорость выполнения", weight: 0.25, description: "Оценка скорости и своевременности" },
          { name: "Коммуникация", weight: 0.2, description: "Навыки коммуникации в команде" },
          { name: "Инициативность", weight: 0.15, description: "Проявление инициативы" },
          { name: "Технические навыки", weight: 0.1, description: "Уровень технической компетенции" }
        ];
        
        await Criteria.deleteMany({});
        const savedCriteria = await Criteria.insertMany(criteriaList);
        
        // Create sample ratings
        const ratings = [];
        for (let employee of savedEmployees) {
          for (let criteria of savedCriteria) {
            const score = Math.floor(Math.random() * 4) + 7; // Random score 7-10
            ratings.push({
              employee: employee._id,
              criteria: criteria._id,
              score: score,
              reviewer: "Admin",
              period: new Date()
            });
          }
        }
        
        await Rating.deleteMany({});
        await Rating.insertMany(ratings);
        
        res.json({ 
          message: "Database seeded successfully",
          employees: savedEmployees.length,
          criteria: savedCriteria.length,
          ratings: ratings.length
        });
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    });

    // Start server only after DB is connected
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
