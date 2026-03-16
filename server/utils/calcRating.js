const Rating = require("../models/Rating");
const Criteria = require("../models/Criteria");

async function calculateAverageRating(employeeId) {
  try {
    const ratings = await Rating.find({ employee: employeeId }).populate(
      "criteria",
    );
    if (ratings.length === 0) return 0;

    let totalScore = 0;
    let totalWeight = 0;

    ratings.forEach((rating) => {
      const criteria = rating.criteria;
      totalScore += rating.score * criteria.weight;
      totalWeight += criteria.weight;
    });

    const average = totalWeight > 0 ? totalScore / totalWeight : 0;
    return Math.round(average * 10) / 10; // 1 decimal
  } catch (err) {
    console.error("Calc error:", err);
    return 0;
  }
}

module.exports = { calculateAverageRating };
