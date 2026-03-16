const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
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
    uptime: process.uptime(),
  });
});

// Import models
const User = require("./models/User");
const Employee = require("./models/Employee");
const Criteria = require("./models/Criteria");
const Rating = require("./models/Rating");

// Relax MongoDB collection validator for employees so Mongoose fields (_id, __v, timestamps) are allowed
const ensureEmployeesValidator = async () => {
  try {
    await mongoose.connection.db.command({
      collMod: "employees",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["name"],
          properties: {
            _id: { bsonType: "objectId" },
            name: { bsonType: "string" },
            position: { bsonType: "string" },
            department: { bsonType: "string" },
            averageRating: { bsonType: ["double", "int"], minimum: 0, maximum: 10 },
            ratings: { bsonType: "array" },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" },
            __v: { bsonType: "int" },
          },
          additionalProperties: true,
        },
      },
      validationLevel: "moderate",
    });
    console.log("Employees collection validator updated");
  } catch (err) {
    // Ignore if collection doesn't exist yet or command not supported
    if (err.codeName !== "NamespaceNotFound") {
      console.warn("Could not update employees validator:", err.message);
    }
  }
};

// Relax MongoDB collection validator for ratings (allow Mongoose fields, score as int/double)
const ensureRatingsValidator = async () => {
  try {
    await mongoose.connection.db.command({
      collMod: "ratings",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["employee", "criteria", "score"],
          properties: {
            _id: { bsonType: "objectId" },
            employee: { bsonType: "objectId" },
            criteria: { bsonType: "objectId" },
            score: { bsonType: ["double", "int"], minimum: 0 },
            reviewer: { bsonType: "string" },
            period: { bsonType: "date" },
            __v: { bsonType: "int" },
          },
          additionalProperties: true,
        },
      },
      validationLevel: "moderate",
    });
    console.log("Ratings collection validator updated");
  } catch (err) {
    if (err.codeName !== "NamespaceNotFound") {
      console.warn("Could not update ratings validator:", err.message);
    }
  }
  try {
    await mongoose.connection.db.collection("ratings").dropIndex("employee_1_criteria_1");
    console.log("Dropped old unique index employee_1_criteria_1 (KPI per month)");
  } catch (e) {
    if (e.codeName !== "IndexNotFound" && e.code !== 27) {
      console.warn("Ratings index drop:", e.message);
    }
  }
};

// DB Connection with retry logic
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/employee_rating";
  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      bufferCommands: false,
    });
    console.log("MongoDB connected successfully");
    await ensureEmployeesValidator();
    await ensureRatingsValidator();
    return true;
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    setTimeout(() => {
      console.log("Retrying MongoDB connection in 5s...");
      connectDB();
    }, 5000);
    return false;
  }
};

// Middleware: проверка JWT и привязка пользователя к req
const requireAuth = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");
    if (!token) return res.status(401).json({ message: "Требуется авторизация" });
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecretjwt");
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return res.status(401).json({ message: "Пользователь не найден" });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ message: "Недействительный токен" });
  }
};

// Только для роли admin (добавление пользователей в БД)
const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Доступ только для администратора" });
  }
  next();
};

// Auth routes
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Username and password required" });
    }

    let user = await User.findOne({ username });
    if (!user) {
      const userCount = await User.countDocuments();
      if (userCount === 0) {
        user = new User({
          username: username.trim(),
          password: password.trim(),
          role: "admin",
          displayName: "Администратор",
        });
        await user.save();
      } else {
        return res.status(401).json({ message: "Неверный логин или пароль" });
      }
    } else {
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: "Неверный логин или пароль" });
      }
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || "supersecretjwt",
      { expiresIn: process.env.JWT_EXPIRE || "7d" }
    );

    res.json({
      token,
      user: {
        _id: user._id,
        username: user.username,
        role: user.role,
        displayName: user.displayName || user.username,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get("/api/auth/verify", async (req, res) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");
    if (!token) return res.status(401).json({ message: "No token provided" });
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecretjwt");
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return res.status(401).json({ message: "Invalid token" });
    res.json({
      user: {
        _id: user._id,
        username: user.username,
        role: user.role,
        displayName: user.displayName || user.username,
      },
    });
  } catch (error) {
    res.status(401).json({ message: "Invalid token" });
  }
});

// Управление пользователями (только админ)
app.get("/api/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ role: 1, username: 1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const MAIN_ADMIN_USERNAME = "admin";

app.post("/api/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { username, password, role, displayName } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Укажите логин и пароль" });
    }
    const allowedRoles = ["admin", "manager"];
    const roleToSave = allowedRoles.includes(role) ? role : "manager";
    if (await User.findOne({ username })) {
      return res.status(400).json({ message: "Пользователь с таким логином уже существует" });
    }
    const user = new User({
      username: username.trim(),
      password: password.trim(),
      role: roleToSave,
      displayName: (displayName || "").trim(),
    });
    await user.save();
    res.status(201).json({
      _id: user._id,
      username: user.username,
      role: user.role,
      displayName: user.displayName || "",
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.put("/api/users/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    if (user.username === MAIN_ADMIN_USERNAME) {
      const { role } = req.body;
      if (role && role !== "admin") {
        return res.status(400).json({ message: "Роль главного администратора нельзя изменить" });
      }
    }
    const { displayName, role, password } = req.body;
    if (displayName !== undefined) user.displayName = (displayName || "").trim();
    if (role !== undefined) {
      const allowed = ["admin", "manager"];
      if (allowed.includes(role)) user.role = role;
    }
    if (password && String(password).trim().length >= 6) {
      user.password = String(password).trim();
    }
    await user.save();
    res.json({
      _id: user._id,
      username: user.username,
      role: user.role,
      displayName: user.displayName || "",
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.delete("/api/users/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    if (user.username === MAIN_ADMIN_USERNAME) {
      return res.status(400).json({ message: "Главного администратора удалить нельзя" });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "Нельзя удалить самого себя" });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "Пользователь удалён" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Employees routes
app.get("/api/employees", async (req, res) => {
  try {
    const employees = await Employee.find();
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
    await Rating.deleteMany({ employee: req.params.id });
    res.json({ message: "Employee deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Criteria routes (опционально фильтр по отделу: ?department=Тех.поддержка)
app.get("/api/criteria", async (req, res) => {
  try {
    const query = {};
    if (req.query.department !== undefined && req.query.department !== "") {
      query.department = req.query.department;
    }
    const criteria = await Criteria.find(query).sort({ department: 1, name: 1 });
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
    await Rating.deleteMany({ criteria: req.params.id });
    res.json({ message: "Criteria deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Ratings routes
app.get("/api/ratings", async (req, res) => {
  try {
    const { employee, month, year } = req.query;
    let query = {};
    if (employee) query.employee = employee;
    if (month != null && year != null) {
      const start = new Date(Number(year), Number(month) - 1, 1);
      const end = new Date(Number(year), Number(month), 0, 23, 59, 59);
      query.period = { $gte: start, $lte: end };
    }
    const ratings = await Rating.find(query).populate("employee").populate("criteria");
    res.json(ratings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Расчёт KPI сотрудника за период (выполнение норм): 0–100% → сохраняем в averageRating как 0–10
async function updateEmployeeKPI(employeeId, periodDate) {
  const employee = await Employee.findById(employeeId);
  if (!employee || !employee.department) return;
  const periodStart = new Date(periodDate.getFullYear(), periodDate.getMonth(), 1);
  const periodEnd = new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0, 23, 59, 59);
  const criteriaList = await Criteria.find({ department: employee.department });
  const ratings = await Rating.find({
    employee: employeeId,
    period: { $gte: periodStart, $lte: periodEnd },
  }).populate("criteria");
  if (criteriaList.length === 0 || ratings.length === 0) return;
  const critMap = new Map(criteriaList.map((c) => [c._id.toString(), c]));
  let weightedSum = 0;
  let weightSum = 0;
  for (const r of ratings) {
    const c = r.criteria && critMap.get(r.criteria._id.toString());
    if (!c || c.norm == null || c.norm === 0) continue;
    const dir = c.normDirection === "less" ? "less" : "more";
    let fulfillment = 0;
    if (dir === "more") {
      fulfillment = Math.min(100, (r.score / c.norm) * 100);
    } else {
      fulfillment = r.score > 0 ? Math.min(100, (c.norm / r.score) * 100) : 0;
    }
    weightedSum += fulfillment * (c.weight || 0);
    weightSum += c.weight || 0;
  }
  const kpiPercent = weightSum > 0 ? weightedSum / weightSum : 0;
  await Employee.findByIdAndUpdate(employeeId, {
    averageRating: Math.round((kpiPercent / 10) * 10) / 10,
  });
}

// KPI хранится по месяцам: период нормализуется к первому дню месяца, одна запись на (сотрудник, критерий, месяц)
app.post("/api/ratings", async (req, res) => {
  try {
    const { employee, criteria, score, reviewer, period } = req.body;
    if (!employee || !criteria) {
      return res.status(400).json({ message: "employee и criteria обязательны" });
    }
    const scoreNum = typeof score === "string" ? parseFloat(score, 10) : Number(score);
    if (Number.isNaN(scoreNum) || scoreNum < 0) {
      return res.status(400).json({ message: "score должен быть неотрицательным числом" });
    }
    let periodDate;
    if (!period) {
      periodDate = new Date();
    } else if (typeof period === "string" && /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(period.trim())) {
      const [d, m, y] = period.trim().split(".").map(Number);
      periodDate = new Date(y, m - 1, d);
    } else {
      const s = String(period).trim();
      periodDate = s.length <= 7 ? new Date(s + (s.length === 7 ? "-01" : "")) : new Date(s);
    }
    if (Number.isNaN(periodDate.getTime())) {
      return res.status(400).json({ message: "Некорректная дата периода (ожидается ДД.ММ.ГГГГ или ГГГГ-ММ)" });
    }
    const periodMonthStart = new Date(periodDate.getFullYear(), periodDate.getMonth(), 1);
    const savedRating = await Rating.findOneAndUpdate(
      { employee, criteria, period: periodMonthStart },
      { $set: { score: scoreNum, reviewer: reviewer != null ? String(reviewer) : "", period: periodMonthStart } },
      { new: true, upsert: true }
    );
    await updateEmployeeKPI(savedRating.employee, periodMonthStart);
    res.status(201).json(savedRating);
  } catch (error) {
    const message = error.reason?.message || error.message || "Ошибка сохранения оценки";
    res.status(400).json({ message });
  }
});

// Seed route
app.post("/api/seed", async (req, res) => {
  try {
    await User.deleteMany({});
    const adminUser = new User({
      username: "admin",
      password: "pass",
      role: "admin",
      displayName: "Администратор",
    });
    await adminUser.save();
    const managerUser = new User({
      username: "director",
      password: "pass",
      role: "manager",
      displayName: "Директор",
    });
    await managerUser.save();

    const employees = [
      { name: "John Doe", position: "Developer", department: "IT", averageRating: 8.5 },
      { name: "Jane Smith", position: "Manager", department: "HR", averageRating: 9.0 },
      { name: "Bob Johnson", position: "Designer", department: "Creative", averageRating: 7.8 },
      { name: "Alice Brown", position: "QA Engineer", department: "IT", averageRating: 8.2 },
      { name: "Charlie Wilson", position: "DevOps", department: "IT", averageRating: 8.9 },
      { name: "Иван Петров", position: "Специалист", department: "Отдел продаж", averageRating: 0 },
      { name: "Мария Сидорова", position: "Бухгалтер", department: "Бухгалтерия", averageRating: 0 },
    ];

    await Employee.deleteMany({});
    const savedEmployees = await Employee.insertMany(employees);

    const criteriaList = [
      { name: "Качество работы", weight: 0.3, description: "Оценка качества выполняемых задач", department: "IT", norm: 8, normUnit: "баллов", normDirection: "more" },
      { name: "Скорость выполнения", weight: 0.25, description: "Оценка скорости и своевременности", department: "IT", norm: 7, normUnit: "баллов", normDirection: "more" },
      { name: "Показатель A", weight: 0.35, description: "Целевой показатель отдела", department: "Отдел продаж", norm: 10, normUnit: "ед.", normDirection: "more" },
      { name: "Показатель B (%)", weight: 0.35, description: "Доля в процентах", department: "Отдел продаж", norm: 80, normUnit: "%", normDirection: "more" },
      { name: "Время выполнения", weight: 0.3, description: "Целевое время", department: "Отдел продаж", norm: 1, normUnit: "ч", normDirection: "less" },
      { name: "Выполнение плана", weight: 0.5, description: "Количество за период", department: "Бухгалтерия", norm: 5, normUnit: "шт.", normDirection: "more" },
      { name: "Соблюдение сроков", weight: 0.5, description: "Доля в срок, %", department: "Бухгалтерия", norm: 100, normUnit: "%", normDirection: "more" },
    ];

    await Criteria.deleteMany({});
    const savedCriteria = await Criteria.insertMany(criteriaList);

    const ratings = [];
    for (const employee of savedEmployees) {
      const deptCriteria = savedCriteria.filter((c) => (c.department || "") === (employee.department || ""));
      for (const criteria of deptCriteria) {
        const score = criteria.norm != null
          ? criteria.norm * (0.8 + Math.random() * 0.4)
          : Math.floor(Math.random() * 4) + 7;
        ratings.push({
          employee: employee._id,
          criteria: criteria._id,
          score: Math.round(score * 100) / 100,
          reviewer: "Admin",
          period: new Date(),
        });
      }
    }
    await Rating.deleteMany({});
    await Rating.insertMany(ratings);

    res.json({
      message: "Database seeded successfully",
      employees: savedEmployees.length,
      criteria: savedCriteria.length,
      ratings: ratings.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Start server only after DB is connected
const startServer = () => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
  });
};

connectDB().then((connected) => {
  if (connected) {
    startServer();
  } else {
    // Still start server so health check works; DB will retry in background
    startServer();
  }
});
