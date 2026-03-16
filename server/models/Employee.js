const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    position: String,
    department: String,
    ratings: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Rating",
      },
    ],
    averageRating: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Employee", employeeSchema);
