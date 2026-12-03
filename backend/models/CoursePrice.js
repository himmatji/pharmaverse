// Correct project path: backend/models/CoursePrice.js

const mongoose = require("mongoose");

const COURSE_NAMES = [
  "B.Pharm",
  "D.Pharm",
  "M.Pharm",
  "Pharm.D",
  "PharmaD",
  "PhD",
];

/**
 * Parses durations such as:
 *   5 days
 *   6 months
 *   5 years
 *   5 days 4 months 5 years
 *   4 months 5 years
 *
 * Units can be in any order, but each unit may appear only once.
 * All quantities must be positive whole numbers.
 */
function parseDurationText(value) {
  const input = String(value ?? "6 months").trim().toLowerCase();

  if (!input) {
    throw new Error("Set Time Duration is required (example: 6 months).");
  }

  const tokenRegex = /(\d+)\s*(days?|months?|years?)/gy;
  const result = { days: 0, months: 0, years: 0 };
  const seen = new Set();
  let position = 0;
  let match;

  while (position < input.length) {
    while (position < input.length && /\s/.test(input[position])) {
      position += 1;
    }

    tokenRegex.lastIndex = position;
    match = tokenRegex.exec(input);

    if (!match) {
      throw new Error(
        'Invalid duration. Use formats like "5 days", "6 months", "5 years" or "5 days 4 months 5 years".'
      );
    }

    const amount = Number(match[1]);
    const unitText = match[2];
    const unit = unitText.startsWith("day")
      ? "days"
      : unitText.startsWith("month")
      ? "months"
      : "years";

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error("Duration values must be positive whole numbers.");
    }

    if (seen.has(unit)) {
      throw new Error(`Duration unit "${unit}" can be entered only once.`);
    }

    seen.add(unit);
    result[unit] = amount;
    position = tokenRegex.lastIndex;
  }

  if (!seen.size) {
    throw new Error("Please enter a valid duration.");
  }

  return result;
}

const PriceSchema = new mongoose.Schema(
  {
    price: {
      type: Number,
      default: 99,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  { _id: false }
);

const ContentPriceSchema = new mongoose.Schema(
  {
    course: {
      type: String,
      required: true,
      enum: COURSE_NAMES,
      trim: true,
    },

    // Examples: Notes, Exam Crash Course, PYQs.
    category: {
      type: String,
      required: true,
      trim: true,
    },

    // Semester for B.Pharm/M.Pharm; year for D.Pharm/Pharm.D.
    semester: {
      type: Number,
      min: 1,
      max: 12,
      default: undefined,
    },

    year: {
      type: Number,
      min: 1,
      max: 10,
      default: undefined,
    },

    // D.Pharm language-specific content may use Hindi or English.
    language: {
      type: String,
      enum: ["Hindi", "English", "Both", "Other"],
      default: undefined,
    },

    // Used for specialization-specific courses, e.g. M.Pharm.
    specialization: {
      type: String,
      trim: true,
      default: undefined,
    },

    accessType: {
      type: String,
      enum: ["free", "paid"],
      default: "paid",
      required: true,
    },

    price: {
      type: Number,
      default: 99,
      min: 0,
      required: true,
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // Admin-configured duration. Payment route must copy these values
    // into the Payment record when the order is created.
    durationText: {
      type: String,
      trim: true,
      default: "6 months",
      required: true,
    },
    durationDays: {
      type: Number,
      min: 0,
      default: 0,
    },
    durationMonths: {
      type: Number,
      min: 0,
      default: 6,
    },
    durationYears: {
      type: Number,
      min: 0,
      default: 0,
    },

    contentKey: {
      type: String,
      trim: true,
      required: true,
    },

    updatedAt: {
      type: Date,
      default: Date.now,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  { _id: true }
);

// Keep the numeric duration fields synchronized with the admin's text input.
ContentPriceSchema.pre("validate", function () {
  if (this.accessType === "free") {
    // Free content does not require a purchase duration.
    return;
  }

  const parsed = parseDurationText(this.durationText);
  this.durationDays = parsed.days;
  this.durationMonths = parsed.months;
  this.durationYears = parsed.years;
});

const CoursePriceSchema = new mongoose.Schema({
  // Legacy course-wide prices retained for existing dashboard/API compatibility.
  // Map keys must not contain dots, so use BPharm rather than B.Pharm.
  prices: {
    type: Map,
    of: PriceSchema,
    default: () =>
      new Map([
        ["BPharm", { price: 99, discount: 0 }],
        ["DPharm", { price: 79, discount: 0 }],
        ["MPharm", { price: 149, discount: 0 }],
        ["PharmD", { price: 129, discount: 0 }],
        ["PhD", { price: 199, discount: 0 }],
      ]),
  },

  // Exact content-scope pricing entries.
  contentPrices: {
    type: [ContentPriceSchema],
    default: [],
  },

  updatedAt: {
    type: Date,
    default: Date.now,
  },

  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Admin",
    default: null,
  },
});

CoursePriceSchema.pre("save", function () {
  this.updatedAt = new Date();
});

// Expose parser for reuse by admin/payment routes if needed.
CoursePriceSchema.statics.parseDurationText = parseDurationText;

module.exports = mongoose.model("CoursePrice", CoursePriceSchema);
