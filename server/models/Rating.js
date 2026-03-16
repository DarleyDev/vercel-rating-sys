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
  period: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Rating", ratingSchema);
