const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: true,
  },
  criteria: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Criteria",
    required: true,
  },
  // Фактическое значение показателя (для расчёта KPI по норме критерия)
  score: { type: Number, required: true, min: 0 },
  reviewer: String,
  // Период KPI как диапазон дат (включительно). Нужен для произвольных периодов (10–25 фев, 11–19 мар, ...)
  periodStart: { type: Date, default: Date.now },
  periodEnd: { type: Date, default: Date.now },
  // Backward compatibility: ранее использовалось одно поле period (обычно 1-е число месяца)
  period: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Rating", ratingSchema);
