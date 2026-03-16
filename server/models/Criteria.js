const mongoose = require("mongoose");

const criteriaSchema = new mongoose.Schema({
  name: { type: String, required: true },
  weight: { type: Number, required: true, min: 0, max: 1 },
  description: String,
  // Группа критериев по отделу (для каждого отдела свои критерии)
  department: { type: String, default: "", trim: true },
  // Норма — целевое значение для начисления KPI
  norm: { type: Number, default: null },
  // Единица измерения (например: "%", "ч", "шт.")
  normUnit: { type: String, default: "", trim: true },
  // "more" — чем больше значение, тем лучше; "less" — чем меньше, тем лучше
  normDirection: { type: String, enum: ["more", "less"], default: "more" },
});

module.exports = mongoose.model("Criteria", criteriaSchema);
