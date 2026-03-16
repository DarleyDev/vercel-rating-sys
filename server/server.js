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
    const { employee, month, year, periodStart, periodEnd } = req.query;
    let query = {};
    if (employee) query.employee = employee;
    // Произвольный диапазон дат (включительно): ?periodStart=YYYY-MM-DD&periodEnd=YYYY-MM-DD
    if (periodStart && periodEnd) {
      const start = new Date(String(periodStart).trim());
      const end = new Date(String(periodEnd).trim() + "T23:59:59.999Z");
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return res.status(400).json({ message: "Некорректный период (ожидается periodStart/periodEnd в формате YYYY-MM-DD)" });
      }
      // Ищем записи именно этого диапазона (чтобы KPI периода не смешивались)
      query.periodStart = start;
      query.periodEnd = new Date(end.getTime());
    } else if (month != null && year != null) {
      const start = new Date(Number(year), Number(month) - 1, 1);
      const end = new Date(Number(year), Number(month), 0, 23, 59, 59);
      // Backward compatibility: month/year фильтруем по старому полю period
      query.period = { $gte: start, $lte: end };
    }
    const ratings = await Rating.find(query).populate("employee").populate("criteria");
    res.json(ratings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

function parsePeriodMonth({ period, year, month }) {
  if (period) {
    const s = String(period).trim();
    if (/^\d{4}-\d{2}$/.test(s)) {
      const [y, m] = s.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
  }
  if (year != null && month != null) {
    return new Date(Number(year), Number(month) - 1, 1);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function parsePeriodRange({ period }) {
  const s = String(period || "").trim();
  // YYYY-MM-DD..YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [a, b] = s.split("..");
    const start = new Date(a);
    const end = new Date(b + "T23:59:59.999Z");
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    return { start, end };
  }
  // YYYY-MM
  if (/^\d{4}-\d{2}$/.test(s)) {
    const [y, m] = s.split("-").map(Number);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0, 23, 59, 59);
    return { start, end };
  }
  return null;
}

function formatYYYYMM(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function formatYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function calcFulfillmentPercent(actual, criterion) {
  if (!criterion || criterion.norm == null || criterion.norm === 0) return null;
  const dir = criterion.normDirection === "less" ? "less" : "more";
  if (dir === "more") return Math.min(100, (actual / criterion.norm) * 100);
  return actual > 0 ? Math.min(100, (criterion.norm / actual) * 100) : 0;
}

function calculateKPIForEmployee({ employee, ratings, criteriaById }) {
  if (!employee || !employee.department) return { kpiPercent: 0, metricsCount: 0 };
  let weightedSum = 0;
  let weightSum = 0;
  let metricsCount = 0;
  for (const r of ratings) {
    const criterion = criteriaById.get(String(r.criteria));
    if (!criterion) continue;
    if ((criterion.department || "") !== (employee.department || "")) continue;
    const fulfillment = calcFulfillmentPercent(r.score, criterion);
    if (fulfillment == null) continue;
    const weight = Number(criterion.weight || 0);
    if (weight <= 0) continue;
    weightedSum += fulfillment * weight;
    weightSum += weight;
    metricsCount += 1;
  }
  const kpiPercent = weightSum > 0 ? weightedSum / weightSum : 0;
  return { kpiPercent, metricsCount };
}

// Список доступных периодов (месяцы и произвольные диапазоны) по сохранённым KPI-показателям
app.get("/api/kpi/periods", async (req, res) => {
  try {
    const items = await Rating.aggregate([
      {
        $project: {
          // если новые поля отсутствуют, берём period как старт месяца
          periodStart: { $ifNull: ["$periodStart", "$period"] },
          periodEnd: { $ifNull: ["$periodEnd", "$period"] },
        },
      },
      { $group: { _id: { s: "$periodStart", e: "$periodEnd" } } },
      { $sort: { "_id.s": 1 } },
    ]);

    const periods = (items || [])
      .map((x) => {
        const s = new Date(x?._id?.s);
        const e = new Date(x?._id?.e);
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
        // если диапазон ровно месяц (1..последний день) — возвращаем YYYY-MM
        const isMonth =
          s.getDate() === 1 &&
          e.getFullYear() === s.getFullYear() &&
          e.getMonth() === s.getMonth() &&
          new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate() === e.getDate();
        if (isMonth) return formatYYYYMM(s);
        return `${formatYYYYMMDD(s)}..${formatYYYYMMDD(e)}`;
      })
      .filter(Boolean);

    res.json(periods);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// KPI сотрудников за выбранный период (месяц или диапазон; не среднее). period=YYYY-MM или YYYY-MM-DD..YYYY-MM-DD.
app.get("/api/kpi/leaderboard", async (req, res) => {
  try {
    const range = parsePeriodRange(req.query) || (() => {
      const monthStart = parsePeriodMonth(req.query);
      const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59);
      return { start: monthStart, end: monthEnd };
    })();

    const [employees, ratings, criteria] = await Promise.all([
      Employee.find().select("name position department"),
      Rating.find({
        periodStart: range.start,
        periodEnd: range.end,
      }).select("employee criteria score periodStart periodEnd"),
      Criteria.find().select("department weight norm normDirection"),
    ]);

    const criteriaById = new Map((criteria || []).map((c) => [String(c._id), c]));
    const ratingsByEmployee = new Map();
    for (const r of ratings || []) {
      const key = String(r.employee);
      if (!ratingsByEmployee.has(key)) ratingsByEmployee.set(key, []);
      ratingsByEmployee.get(key).push(r);
    }

    const rows = (employees || []).map((emp) => {
      const empRatings = ratingsByEmployee.get(String(emp._id)) || [];
      const { kpiPercent, metricsCount } = calculateKPIForEmployee({
        employee: emp,
        ratings: empRatings,
        criteriaById,
      });
      return {
        _id: emp._id,
        name: emp.name,
        position: emp.position,
        department: emp.department,
        period: req.query?.period ? String(req.query.period).trim() : formatYYYYMM(range.start),
        kpiPercent: Math.round(kpiPercent * 10) / 10,
        metricsCount,
      };
    });

    res.json(rows);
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
    const { employee, criteria, score, reviewer, period, periodStart, periodEnd } = req.body;
    if (!employee || !criteria) {
      return res.status(400).json({ message: "employee и criteria обязательны" });
    }
    const scoreNum = typeof score === "string" ? parseFloat(score, 10) : Number(score);
    if (Number.isNaN(scoreNum) || scoreNum < 0) {
      return res.status(400).json({ message: "score должен быть неотрицательным числом" });
    }
    // Новый режим: произвольный диапазон
    let rangeStart;
    let rangeEnd;
    if (periodStart && periodEnd) {
      rangeStart = new Date(String(periodStart).trim());
      rangeEnd = new Date(String(periodEnd).trim() + "T23:59:59.999Z");
      if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
        return res.status(400).json({ message: "Некорректный период (ожидается periodStart/periodEnd в формате YYYY-MM-DD)" });
      }
      if (rangeEnd < rangeStart) {
        return res.status(400).json({ message: "periodEnd не может быть раньше periodStart" });
      }
    } else {
      // Старый режим (дата или месяц) → период месяца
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
      rangeStart = new Date(periodDate.getFullYear(), periodDate.getMonth(), 1);
      rangeEnd = new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0, 23, 59, 59);
    }

    const savedRating = await Rating.findOneAndUpdate(
      { employee, criteria, periodStart: rangeStart, periodEnd: rangeEnd },
      {
        $set: {
          score: scoreNum,
          reviewer: reviewer != null ? String(reviewer) : "",
          periodStart: rangeStart,
          periodEnd: rangeEnd,
          // поддержка старого поля period: пишем start диапазона
          period: rangeStart,
        },
      },
      { new: true, upsert: true }
    );
    // averageRating в Employee сейчас исторически хранит KPI месяца.
    // Для произвольных диапазонов не перетираем месячный KPI автоматически.
    if (!periodStart || !periodEnd) {
      await updateEmployeeKPI(savedRating.employee, rangeStart);
    }
    res.status(201).json(savedRating);
  } catch (error) {
    const message = error.reason?.message || error.message || "Ошибка сохранения оценки";
    res.status(400).json({ message });
  }
});

// Seed route — реалистичные данные: сотрудники, критерии, KPI за несколько периодов (фев 10–25, мар 11–19, месяцы)
app.post("/api/seed", async (req, res) => {
  try {
    // Полный сброс БД: после этого останутся только сидовые данные
    await mongoose.connection.db.dropDatabase();
    await ensureEmployeesValidator();
    await ensureRatingsValidator();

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
      { name: "Алексей Козлов", position: "Разработчик", department: "IT", averageRating: 0 },
      { name: "Елена Соколова", position: "Тестировщик", department: "IT", averageRating: 0 },
      { name: "Дмитрий Волков", position: "DevOps", department: "IT", averageRating: 0 },
      { name: "Иван Петров", position: "Менеджер по продажам", department: "Отдел продаж", averageRating: 0 },
      { name: "Ольга Новикова", position: "Старший менеджер", department: "Отдел продаж", averageRating: 0 },
      { name: "Мария Сидорова", position: "Главный бухгалтер", department: "Бухгалтерия", averageRating: 0 },
      { name: "Сергей Кузнецов", position: "Бухгалтер", department: "Бухгалтерия", averageRating: 0 },
    ];

    await Employee.deleteMany({});
    const savedEmployees = await Employee.insertMany(employees);

    const criteriaList = [
      { name: "Качество кода", weight: 0.35, description: "Без критичных багов, код-ревью пройдено", department: "IT", norm: 9, normUnit: "баллов", normDirection: "more" },
      { name: "Скорость выполнения задач", weight: 0.35, description: "Сдача в срок по спринту", department: "IT", norm: 8, normUnit: "баллов", normDirection: "more" },
      { name: "Документация", weight: 0.3, description: "Актуальность и полнота", department: "IT", norm: 7, normUnit: "баллов", normDirection: "more" },
      { name: "Продажи (ед.)", weight: 0.4, description: "Количество закрытых сделок за период", department: "Отдел продаж", norm: 12, normUnit: "ед.", normDirection: "more" },
      { name: "Конверсия (%)", weight: 0.35, description: "Доля контактов в сделку", department: "Отдел продаж", norm: 25, normUnit: "%", normDirection: "more" },
      { name: "Время ответа клиенту", weight: 0.25, description: "Среднее время ответа в часах", department: "Отдел продаж", norm: 2, normUnit: "ч", normDirection: "less" },
      { name: "Закрытие отчётности в срок", weight: 0.5, description: "Доля отчётов сданных вовремя", department: "Бухгалтерия", norm: 100, normUnit: "%", normDirection: "more" },
      { name: "Без ошибок в проводках", weight: 0.5, description: "Количество сверок без замечаний", department: "Бухгалтерия", norm: 10, normUnit: "шт.", normDirection: "more" },
    ];

    await Criteria.deleteMany({});
    const savedCriteria = await Criteria.insertMany(criteriaList);

    // Периоды в UTC, как в API: январь, 10–25 фев, 11–19 мар, март целиком
    const periods = [
      { start: new Date("2026-01-01"), end: new Date("2026-01-31T23:59:59.999Z") },
      { start: new Date("2026-02-10"), end: new Date("2026-02-25T23:59:59.999Z") },
      { start: new Date("2026-03-11"), end: new Date("2026-03-19T23:59:59.999Z") },
      { start: new Date("2026-03-01"), end: new Date("2026-03-31T23:59:59.999Z") },
    ];

    const ratings = [];

    // Фактические показатели по периодам (KPI различаются по периодам: у Ивана в фев выше, в мар ниже) (чтобы KPI отличались: у Ивана в фев 90%, в мар 60% и т.д.)
    const kpiData = {
      "Алексей Козлов": [
        { periodIdx: 0, scores: { "Качество кода": 8.5, "Скорость выполнения задач": 7.5, "Документация": 7 } },
        // Февраль (10–25): просадка по документации
        { periodIdx: 1, scores: { "Качество кода": 8.7, "Скорость выполнения задач": 8.2, "Документация": 4 } },
        // Март (11–19): провал по скорости и документации
        { periodIdx: 2, scores: { "Качество кода": 8.2, "Скорость выполнения задач": 5.5, "Документация": 3 } },
        { periodIdx: 3, scores: { "Качество кода": 8.8, "Скорость выполнения задач": 8.2, "Документация": 7.5 } },
      ],
      "Елена Соколова": [
        { periodIdx: 0, scores: { "Качество кода": 8, "Скорость выполнения задач": 8, "Документация": 8 } },
        { periodIdx: 1, scores: { "Качество кода": 9, "Скорость выполнения задач": 8.5, "Документация": 8 } },
        // Март (11–19): небольшой спад
        { periodIdx: 2, scores: { "Качество кода": 7.8, "Скорость выполнения задач": 7.2, "Документация": 6.5 } },
        { periodIdx: 3, scores: { "Качество кода": 9, "Скорость выполнения задач": 8, "Документация": 8 } },
      ],
      "Дмитрий Волков": [
        { periodIdx: 0, scores: { "Качество кода": 7.5, "Скорость выполнения задач": 8, "Документация": 6 } },
        // Февраль (10–25): много инцидентов → падение качества/доков
        { periodIdx: 1, scores: { "Качество кода": 6.2, "Скорость выполнения задач": 7.8, "Документация": 4.5 } },
        // Март (11–19): восстановление
        { periodIdx: 2, scores: { "Качество кода": 8.6, "Скорость выполнения задач": 9, "Документация": 7 } },
        { periodIdx: 3, scores: { "Качество кода": 8, "Скорость выполнения задач": 8.5, "Документация": 7 } },
      ],
      "Иван Петров": [
        { periodIdx: 0, scores: { "Продажи (ед.)": 10, "Конверсия (%)": 22, "Время ответа клиенту": 2.5 } },
        // Февраль (10–25): хороший период
        { periodIdx: 1, scores: { "Продажи (ед.)": 14, "Конверсия (%)": 30, "Время ответа клиенту": 1.2 } },
        // Март (11–19): плохой период — провал по продажам/конверсии, долго отвечает (чтобы KPI сильно просел)
        { periodIdx: 2, scores: { "Продажи (ед.)": 4, "Конверсия (%)": 10, "Время ответа клиенту": 6 } },
        { periodIdx: 3, scores: { "Продажи (ед.)": 13, "Конверсия (%)": 26, "Время ответа клиенту": 2 } },
      ],
      "Ольга Новикова": [
        { periodIdx: 0, scores: { "Продажи (ед.)": 14, "Конверсия (%)": 28, "Время ответа клиенту": 1.2 } },
        { periodIdx: 1, scores: { "Продажи (ед.)": 15, "Конверсия (%)": 30, "Время ответа клиенту": 1 } },
        // Март (11–19): умеренный спад (болела)
        { periodIdx: 2, scores: { "Продажи (ед.)": 8, "Конверсия (%)": 20, "Время ответа клиенту": 2.8 } },
        { periodIdx: 3, scores: { "Продажи (ед.)": 16, "Конверсия (%)": 29, "Время ответа клиенту": 1.5 } },
      ],
      "Мария Сидорова": [
        { periodIdx: 0, scores: { "Закрытие отчётности в срок": 100, "Без ошибок в проводках": 10 } },
        { periodIdx: 1, scores: { "Закрытие отчётности в срок": 100, "Без ошибок в проводках": 10 } },
        // Март (11–19): завал по проводкам и срокам
        { periodIdx: 2, scores: { "Закрытие отчётности в срок": 80, "Без ошибок в проводках": 4 } },
        { periodIdx: 3, scores: { "Закрытие отчётности в срок": 100, "Без ошибок в проводках": 11 } },
      ],
      "Сергей Кузнецов": [
        // Сделаем Сергея явным “аутсайдером” для контраста в рейтинге/аналитике
        { periodIdx: 0, scores: { "Закрытие отчётности в срок": 85, "Без ошибок в проводках": 5 } },
        { periodIdx: 1, scores: { "Закрытие отчётности в срок": 90, "Без ошибок в проводках": 6 } },
        { periodIdx: 2, scores: { "Закрытие отчётности в срок": 70, "Без ошибок в проводках": 3 } },
        { periodIdx: 3, scores: { "Закрытие отчётности в срок": 88, "Без ошибок в проводках": 6 } },
      ],
    };

    for (const employee of savedEmployees) {
      const rows = kpiData[employee.name];
      if (!rows) continue;
      const deptCriteria = savedCriteria.filter((c) => (c.department || "") === (employee.department || ""));
      for (const row of rows) {
        const { start, end } = periods[row.periodIdx];
        for (const criterion of deptCriteria) {
          const score = row.scores[criterion.name];
          if (score == null) continue;
          ratings.push({
            employee: employee._id,
            criteria: criterion._id,
            score: Number(score),
            reviewer: "Администратор",
            periodStart: start,
            periodEnd: end,
            period: start,
          });
        }
      }
    }

    await Rating.deleteMany({});
    await Rating.insertMany(ratings);

    // Обновить averageRating у сотрудников по последнему месяцу (март 2026) для совместимости
    const marchStart = new Date(2026, 2, 1);
    const marchEnd = new Date(2026, 2, 31, 23, 59, 59);
    for (const emp of savedEmployees) {
      await updateEmployeeKPI(emp._id, marchStart);
    }

    res.json({
      message: "Database seeded successfully",
      employees: savedEmployees.length,
      criteria: savedCriteria.length,
      ratings: ratings.length,
      periods: "2026-01, 2026-02-10..25, 2026-03-11..19, 2026-03",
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
