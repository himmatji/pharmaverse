const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const User = require("../models/User");
const Admin = require("../models/Admin");
const Note = require("../models/Note");
const Video = require("../models/Video");
const PaidPDF = require("../models/PaidPDF");
const Paper = require("../models/Paper");
const FreeMaterial = require("../models/FreeMaterial");
const Notice = require("../models/Notice");
const Payment = require("../models/Payment");
const CoursePrice = require("../models/CoursePrice");
// Backward-compatible schema extension for independently managed access durations.
// Composite fields are optional here so older single-unit records remain readable.
if (!CoursePrice.schema.path("contentDurations")) {
  CoursePrice.schema.add({
    contentDurations: [{
      course: { type: String, required: true },
      category: { type: String, required: true },
      semester: { type: String, default: "" },
      year: { type: String, default: "" },
      language: { type: String, default: "" },
      specialization: { type: String, default: "" },
      durationYears: { type: Number, min: 0 },
      durationMonths: { type: Number, min: 0 },
      durationDays: { type: Number, min: 0 },
      durationHours: { type: Number, min: 0 },
      durationMinutes: { type: Number, min: 0 },
      // Legacy fields retained only to read/migrate records saved by older versions.
      durationValue: { type: Number, min: 0 },
      durationUnit: { type: String, enum: ["minutes", "hours", "days", "months", "years"] },
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null }
    }]
  });
}
const InterviewMaterial = require("../models/InterviewMaterial");
const PushSubscription = require("../models/PushSubscription");
const webpush = require("web-push");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

// Keep uploader metadata available even when older InterviewMaterial schemas
// do not yet define these optional fields.
if (!InterviewMaterial.schema.path("uploadedBy")) {
  InterviewMaterial.schema.add({ uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null } });
}
if (!InterviewMaterial.schema.path("uploadedByName")) {
  InterviewMaterial.schema.add({ uploadedByName: { type: String, default: "" } });
}
if (!InterviewMaterial.schema.path("uploadedByRole")) {
  InterviewMaterial.schema.add({ uploadedByRole: { type: String, default: "" } });
}

// Notice media/link/target fields are added at runtime for backward compatibility
// with older Notice.js schemas. Keep Notice.js in sync with these fields.
if (!Notice.schema.path("imageUrl")) {
  Notice.schema.add({ imageUrl: { type: String, default: "", maxlength: 5000000 } });
}
if (!Notice.schema.path("linkUrl")) {
  Notice.schema.add({ linkUrl: { type: String, default: "", maxlength: 2048 } });
}
if (!Notice.schema.path("linkText")) {
  Notice.schema.add({ linkText: { type: String, default: "Open link", maxlength: 60 } });
}
if (!Notice.schema.path("target")) {
  Notice.schema.add({
    target: {
      type: String,
      enum: ["all", "bpharm", "dpharm", "mpharm", "pharmd", "phd"],
      default: "all"
    }
  });
}

const normalizeNoticeTarget = (value) => {
  const target = String(value || "all").trim().toLowerCase();
  return ["all", "bpharm", "dpharm", "mpharm", "pharmd", "phd"].includes(target)
    ? target
    : null;
};

/* =========================================================
   WEB PUSH - ADMIN NOTICE DELIVERY
   Sends a browser push when an admin publishes a notice.
   Only users who have logged in at least once and are active are eligible.
   Course-specific notices additionally check User.enrolledCourses.
========================================================= */
const PUSH_CONFIGURED = Boolean(
  process.env.VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY &&
  process.env.VAPID_SUBJECT
);

if (PUSH_CONFIGURED) {
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT,
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    console.log("✅ Admin notice Web Push configured");
  } catch (error) {
    console.error("❌ Admin notice Web Push configuration error:", error.message);
  }
} else {
  console.warn("⚠️ Admin notice Web Push is not configured; notices will still be saved.");
}

const normalizePushCourse = (value) => {
  const normalized = String(value || "").toLowerCase().replace(/[^a-z]/g, "");
  if (["pharmd", "pharmad", "pharmadoctor"].includes(normalized)) return "pharmd";
  return normalized;
};

const sendNoticePushNotifications = async (notice) => {
  if (!PUSH_CONFIGURED || !notice || notice.isActive === false) return;

  const now = new Date();
  if (notice.startDate && new Date(notice.startDate) > now) return;
  if (notice.endDate && new Date(notice.endDate) < now) return;

  try {
    const subscriptions = await PushSubscription.find()
      .populate("user", "enrolledCourses isActive lastLogin")
      .lean();

    const target = normalizePushCourse(notice.target || "all");
    const eligible = subscriptions.filter((subscription) => {
      const user = subscription.user;

      // Send only to active users who have successfully logged in at least once.
      if (!user || user.isActive === false || !user.lastLogin) return false;

      // "All Users" means all previously logged-in active users,
      // regardless of whether they have enrolled in a course.
      if (target === "all") return true;

      // Course-specific notices still require a matching course enrollment.
      const enrolledCourses = Array.isArray(user.enrolledCourses)
        ? user.enrolledCourses
        : [];
      return enrolledCourses.some((course) => normalizePushCourse(course) === target);
    });

    if (!eligible.length) {
      console.log(`ℹ️ No subscribed devices matched notice target: ${target || "all"}`);
      return;
    }

    // Keep the message and image in the exact fields understood by
    // Android Chrome's Service Worker notification options.
    const noticeTitle = String(notice.title || "PharmaVerse Notice").trim();
    const noticeMessage = String(
      notice.description || notice.message || ""
    ).trim();
    const noticeImage = String(notice.imageUrl || notice.image || "").trim();
    const noticeLink = String(notice.linkUrl || "").trim();

    const payload = JSON.stringify({
      title: noticeTitle,
      // Text/mixed notices show the admin-entered description. Image-only
      // notices get a clear fallback instead of the old generic message.
      body: noticeMessage || (noticeImage
        ? "A new image notice has been published."
        : "A new notice has been published on PharmaVerse."),
      noticeId: String(notice._id),
      // Android Chrome reads "image"; imageUrl is kept for SW compatibility.
      image: noticeImage || undefined,
      imageUrl: noticeImage,
      // Open the admin-provided link when the user taps the notification.
      // Fall back to the PharmaVerse home page when no link was added.
      url: noticeLink || "/",
      linkUrl: noticeLink,
      linkText: notice.linkText || "Open link"
    });

    const results = await Promise.allSettled(
      eligible.map(async (subscription) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: subscription.keys
            },
            payload
          );
          return "sent";
        } catch (error) {
          if (error.statusCode === 404 || error.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: subscription._id });
            return "expired";
          }
          throw error;
        }
      })
    );

    const sent = results.filter(
      (result) => result.status === "fulfilled" && result.value === "sent"
    ).length;
    const expired = results.filter(
      (result) => result.status === "fulfilled" && result.value === "expired"
    ).length;
    const failed = results.filter((result) => result.status === "rejected").length;

    console.log(
      `📲 Notice push result: ${sent} sent, ${expired} expired subscriptions removed, ${failed} failed`
    );
  } catch (error) {
    // Push failure must never roll back a notice that was successfully saved.
    console.error("❌ Notice push delivery error:", error);
  }
};

const normalizeNoticeImage = (value) => {
  if (value == null || value === "") return "";
  if (typeof value !== "string") return null;

  const imageValue = value.trim();
  if (!imageValue) return "";

  // Support externally hosted images using HTTP/HTTPS URLs.
  // Never allow javascript:, file:, or other unsafe URL schemes.
  if (/^https?:\/\//i.test(imageValue)) {
    try {
      const parsedUrl = new URL(imageValue);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
      if (imageValue.length > 2048) return null;
      return parsedUrl.href;
    } catch (_error) {
      return null;
    }
  }

  // Backward compatibility: admin form can send a Base64 data URL.
  const dataUrlPattern = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\r\n]+$/i;
  if (!dataUrlPattern.test(imageValue)) return null;
  if (imageValue.length > 4500000) return null;

  return imageValue;
};

const normalizeNoticeLink = (value) => {
  if (value == null || String(value).trim() === "") return "";
  try {
    const url = new URL(String(value).trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch (_error) {
    return null;
  }
};

const normalizeNoticeActive = (value) => {
  if (value === undefined || value === null) return true;
  if (value === false || value === 0 || value === "false" || value === "0") return false;
  if (value === true || value === 1 || value === "true" || value === "1") return true;
  return Boolean(value);
};

/*
 * D.Pharm safety:
 * D.Pharm content is identified by Year + Language.
 * Add these paths at runtime too, so an older Note.js schema
 * cannot silently drop the new fields.
 */
if (!Note.schema.path("year")) {
  Note.schema.add({
    year: { type: String, default: "" }
  });
}

if (!Note.schema.path("language")) {
  Note.schema.add({
    language: { type: String, default: "" }
  });
}

// M.Pharm specialization is stored in branch and mirrored in mpharmBranch
// so both old/new admin clients can read it safely.
if (!Note.schema.path("mpharmBranch")) {
  Note.schema.add({
    mpharmBranch: { type: String, default: "" }
  });
}

// Direct Exam Crash Course / PYQs files are stored on disk so files
// larger than MongoDB's BSON document limit can be uploaded safely.
if (!Note.schema.path("isDirectFile")) {
  Note.schema.add({
    isDirectFile: { type: Boolean, default: false }
  });
}

// Track the admin/sub-admin who uploaded each content file.
// Runtime schema additions preserve compatibility with existing model files.
const addUploaderFields = (model) => {
  // Add each field independently so older schemas that already contain only
  // uploadedBy still receive uploadedByName and uploadedByRole as well.
  if (!model.schema.path("uploadedBy")) {
    model.schema.add({
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null }
    });
  }
  if (!model.schema.path("uploadedByName")) {
    model.schema.add({ uploadedByName: { type: String, default: "" } });
  }
  if (!model.schema.path("uploadedByRole")) {
    model.schema.add({ uploadedByRole: { type: String, default: "" } });
  }
};
[Note, PaidPDF, Paper].forEach(addUploaderFields);

if (!Note.schema.path("filePath")) {
  Note.schema.add({
    filePath: { type: String, default: "" }
  });
}

const DIRECT_UPLOAD_DIR =
  process.env.DIRECT_UPLOAD_DIR ||
  path.join(process.cwd(), "uploads", "direct-files");

fs.mkdirSync(DIRECT_UPLOAD_DIR, { recursive: true });

// Resolve only files inside DIRECT_UPLOAD_DIR. Older records may contain an
// absolute path from a previous deployment directory; in that case retry the
// basename inside the current private upload directory.
const resolveDirectUploadPath = (storedPath) => {
  if (!storedPath) return null;
  const root = path.resolve(DIRECT_UPLOAD_DIR);
  const raw = String(storedPath);
  const candidates = [];
  const resolved = path.resolve(raw);
  if (resolved.startsWith(`${root}${path.sep}`)) candidates.push(resolved);
  const base = path.basename(raw);
  if (base && base !== '.' && base !== '..') {
    const recovered = path.resolve(root, base);
    if (recovered.startsWith(`${root}${path.sep}`) && !candidates.includes(recovered)) candidates.push(recovered);
  }
  return candidates.find((candidate) => {
    try { return fs.existsSync(candidate) && fs.statSync(candidate).isFile(); }
    catch { return false; }
  }) || null;
};

// Interview Material uses the same private disk directory. Chunk staging is
// kept in a hidden subdirectory and is never exposed through /uploads.
const INTERVIEW_UPLOAD_DIR = path.join(DIRECT_UPLOAD_DIR, "interview-materials");
const INTERVIEW_CHUNK_DIR = path.join(DIRECT_UPLOAD_DIR, ".interview-chunks");
const ADMIN_CHUNK_DIR = path.join(DIRECT_UPLOAD_DIR, ".admin-chunks");
const ADMIN_CHUNK_SIZE = 32 * 1024 * 1024; // 32 MB per request; 4 parallel requests on client
const ADMIN_MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5 GB
fs.mkdirSync(ADMIN_CHUNK_DIR, { recursive: true });

const INTERVIEW_MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5 GB
const INTERVIEW_CHUNK_SIZE = 32 * 1024 * 1024; // 32 MB; must match Admin.jsx
fs.mkdirSync(INTERVIEW_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(INTERVIEW_CHUNK_DIR, { recursive: true });

const safeInterviewPath = (filePath) => {
  if (!filePath) return null;
  const resolved = path.resolve(filePath);
  const root = path.resolve(INTERVIEW_UPLOAD_DIR) + path.sep;
  return resolved.startsWith(root) ? resolved : null;
};

const getInterviewFileBuffer = (material) => {
  if (material?.filePath) {
    const safePath = safeInterviewPath(material.filePath);
    if (!safePath || !fs.existsSync(safePath)) return null;
    return fs.readFileSync(safePath);
  }
  const raw = String(material?.fileData || "");
  const match = raw.match(/^data:([^;]+);base64,(.+)$/);
  return match ? Buffer.from(match[2], "base64") : null;
};

const DIRECT_MAX_FILE_SIZE =
  5 * 1024 * 1024 * 1024; // 5 GB

const normalizeDPharmYear = (value) => {
  const raw = String(value ?? "").trim();

  if (raw === "1" || /^1st\s*year$/i.test(raw)) {
    return "1st Year";
  }

  if (raw === "2" || /^2nd\s*year$/i.test(raw)) {
    return "2nd Year";
  }

  return raw;
};

/* =========================================================
   D.PHARM CONTENT PAYMENT PROTECTION
   Protects D.Pharm Notes, Exam Crash Course and PYQs files
   served through the generic preview/download routes.
========================================================= */
/* =========================================================
   COURSE CONTENT PAYMENT PROTECTION
   - Paid course-content purchases expire after 6 calendar months.
   - Applies to B.Pharm semester Notes, Exam Crash Course and PYQs.
   - Keeps the existing D.Pharm year/language scope protection.
   - Free content and unrelated products keep their current behavior.
========================================================= */
const isContentPriceFree = (entry) => {
  if (!entry || entry.isActive === false) return false;

  const accessType = String(entry.accessType || "").trim().toLowerCase();
  if (accessType === "free") return true;

  const price = Number(entry.price);
  const discount = Number(entry.discount ?? 0);

  if (
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(discount) ||
    discount < 0 ||
    discount > 100
  ) {
    return false;
  }

  const finalPrice = Math.round(price * (1 - discount / 100) * 100) / 100;
  return finalPrice === 0;
};

const isCoursePurchaseActive = (purchase, now = new Date()) => {
  if (!purchase || String(purchase.productType || "").toLowerCase() !== "course-content") {
    return false;
  }

  // Prefer the explicit expiry saved at payment verification.
  if (purchase.expiresAt) {
    const expiresAt = new Date(purchase.expiresAt);
    return !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() > now.getTime();
  }




  
  // Backward compatibility for purchases made before expiresAt was added.
  // Missing/invalid purchasedAt fails closed instead of granting lifetime access.
  if (!purchase.purchasedAt) return false;
  const purchasedAt = new Date(purchase.purchasedAt);
  if (Number.isNaN(purchasedAt.getTime())) return false;

  const expiresAt = new Date(purchasedAt);
  expiresAt.setMonth(expiresAt.getMonth() + 6);
  return expiresAt.getTime() > now.getTime();
};

const protectDPharmNotes = async (req, res, next) => {
  try {
    const id = req.params.id;
    const requestedType = String(req.params.type || "note").toLowerCase();
    if (!["note", "notes"].includes(requestedType)) return next();
    if (!mongoose.Types.ObjectId.isValid(id)) return next();

    const note = await Note.findById(id).select(
      "course branch category year language semester mpharmBranch"
    );
    if (!note) return next();

    const normalize = (value) => String(value ?? "").trim().toLowerCase();
    const rawCourse = normalize(note.course || note.branch);
    const courseAliases = {
      "bpharm": "B.Pharm", "b.pharm": "B.Pharm",
      "dpharm": "D.Pharm", "d.pharm": "D.Pharm",
      "mpharm": "M.Pharm", "m.pharm": "M.Pharm",
      "pharmd": "Pharm.D", "pharm.d": "Pharm.D",
      "phd": "PhD"
    };
    const course = courseAliases[rawCourse];
    if (!course) return next();

    const rawCategory = normalize(note.category).replace(/[_]+/g, " ");
    const categoryAliases = {
      "notes": "Notes",
      "exam crash course": "Exam Crash Course",
      "exam-crash-course": "Exam Crash Course",
      "pyqs": "PYQs"
    };
    const category = categoryAliases[rawCategory];
    if (!category) return next();

    const semesterCourse = ["B.Pharm", "M.Pharm", "PhD"].includes(course);
    const semester = semesterCourse ? String(note.semester ?? "").trim() : "";
    const normalizeYearNumber = (value) => {
      const match = String(value ?? "").trim().match(/(?:^|\D)([1-5])(?:\D|$)/);
      return match ? match[1] : "";
    };
    const year = semesterCourse ? "" : normalizeYearNumber(note.year);
    const language = course === "D.Pharm" ? normalize(note.language) : "";
    const specialization = course === "M.Pharm"
      ? String(note.mpharmBranch || note.branch || "").trim()
      : "";

    if ((semesterCourse && (!/^\d+$/.test(semester) || Number(semester) < 1 || Number(semester) > (course === "B.Pharm" ? 8 : course === "M.Pharm" ? 4 : 6))) ||
        (!semesterCourse && !year) ||
        (course === "D.Pharm" && !["hindi", "english"].includes(language)) ||
        (course === "M.Pharm" && !specialization)) {
      return res.status(403).json({ success: false, paymentRequired: true, message: "This file has an invalid course/semester/year/language setup" });
    }

    const scope = { course, category, semester, year, language, specialization };
    const same = (a, b) => normalize(a) === normalize(b);

    return authMiddleware(req, res, () => {
      (async () => {
        if (!req.user || req.user.type !== "user") {
          return res.status(401).json({ success: false, paymentRequired: true, message: "Please login with your student account to access this content", scope });
        }

        const priceDoc = await CoursePrice.findOne({}).lean();
        const contentPrices = Array.isArray(priceDoc?.contentPrices) ? priceDoc.contentPrices : [];
        const matchingPrice = contentPrices.find((entry) => entry &&
          entry.isActive !== false &&
          same(entry.course, scope.course) &&
          same(entry.category, scope.category) &&
          same(entry.semester, scope.semester) &&
          same(entry.year, scope.year) &&
          same(entry.language, scope.language) &&
          same(entry.specialization, scope.specialization)
        );
        const isFree = isContentPriceFree(matchingPrice);

        const matchingPurchase = (req.user.purchasedItems || []).find((purchase) =>
          purchase &&
          isCoursePurchaseActive(purchase) &&
          same(purchase.course, scope.course) &&
          same(purchase.category, scope.category) &&
          same(purchase.semester, scope.semester) &&
          same(purchase.year, scope.year) &&
          same(purchase.language, scope.language) &&
          same(purchase.specialization, scope.specialization)
        );

        if (!isFree && !matchingPurchase) {
          const scopeLabel = semesterCourse ? `Semester ${semester}` : `Year ${year}`;
          return res.status(403).json({
            success: false,
            paymentRequired: true,
            message: `Payment required for ${course} ${category} ${scopeLabel}${language ? ` (${language})` : ""}${specialization ? ` - ${specialization}` : ""}`,
            scope
          });
        }

        req.coursePurchaseId = !isFree && matchingPurchase ? matchingPurchase._id : null;
        req.courseContentKey = String(
          matchingPurchase?.contentKey || matchingPrice?.contentKey ||
          [course, category, semester, year, language, specialization].filter(Boolean).join("|")
        );
        return next();
      })().catch((error) => {
        console.error("Course content access check error:", error);
        if (!res.headersSent) return res.status(500).json({ success: false, message: "Unable to verify course content access" });
      });
    });
  } catch (error) {
    console.error("Course content payment protection error:", error);
    return res.status(500).json({ success: false, message: "Unable to verify course content access" });
  }
};

const normalizePharmDYear = (value) => {
  const raw = String(value ?? "").trim();

  const match = raw.match(/^(?:year\s*)?([1-6])(?:st|nd|rd|th)?(?:\s*year)?$/i);
  if (match) return `${match[1]}${Number(match[1]) === 1 ? "st" : Number(match[1]) === 2 ? "nd" : Number(match[1]) === 3 ? "rd" : "th"} Year`;

  const spaced = raw.match(/^([1-6])\s*year$/i);
  if (spaced) {
    const n = Number(spaced[1]);
    return `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"} Year`;
  }

  return raw;
};

const pharmDYearNumber = (value) => {
  const normalized = normalizePharmDYear(value);
  const match = normalized.match(/^([1-6])/);
  return match ? Number(match[1]) : null;
};

const {
  authMiddleware,
  isAdmin,
  hasCoursePermission
} = require("../middleware/auth");

const router = express.Router();

const JWT_SECRET =
  process.env.JWT_SECRET || "your_super_secret_key";

/* =========================================================
   MULTER - MEMORY STORAGE
========================================================= */

// Disk storage keeps large uploads out of Node.js RAM.
// Notes are still limited to 50MB and are converted to the existing
// Base64 format for backward compatibility. Direct Crash/PYQs files
// are moved to DIRECT_UPLOAD_DIR and are never Base64 encoded.
const tempStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIRECT_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const safeName =
      `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage: tempStorage,
  limits: {
    fileSize: DIRECT_MAX_FILE_SIZE
  }
});

/* =========================================================
   INTERVIEW MATERIAL UPLOAD
   ========================================================= */

const interviewUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, INTERVIEW_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").slice(0, 20);
      cb(null, `${crypto.randomUUID()}${ext}`);
    }
  }),
  limits: {
    fileSize: INTERVIEW_MAX_FILE_SIZE
  }
});

const interviewChunkUpload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const id = String(req.params.uploadId || "");
      if (!/^[a-f0-9-]{36}$/i.test(id)) return cb(new Error("Invalid upload ID"));
      const dir = path.join(INTERVIEW_CHUNK_DIR, id);
      fs.mkdir(dir, { recursive: true }, (error) => cb(error, dir));
    },
    filename: (req, _file, cb) => {
      const index = Number(req.params.index);
      if (!Number.isInteger(index) || index < 0 || index > 1000) {
        return cb(new Error("Invalid chunk index"));
      }
      cb(null, `${String(index).padStart(5, "0")}.part`);
    }
  }),
  limits: { fileSize: INTERVIEW_CHUNK_SIZE }
});

const adminChunkUpload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const id = String(req.params.uploadId || "");
      if (!/^[a-f0-9-]{36}$/i.test(id)) return cb(new Error("Invalid upload ID"));
      const dir = path.join(ADMIN_CHUNK_DIR, id);
      fs.mkdir(dir, { recursive: true }, (error) => cb(error, dir));
    },
    filename: (req, _file, cb) => {
      const index = Number(req.params.index);
      if (!Number.isInteger(index) || index < 0 || index > 600) {
        return cb(new Error("Invalid chunk index"));
      }
      cb(null, `${String(index).padStart(5, "0")}.part`);
    }
  }),
  limits: { fileSize: ADMIN_CHUNK_SIZE }
});

/* =========================================================
   ADMIN AUTH MIDDLEWARE
========================================================= */

const adminAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: "No authorization header"
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No token provided"
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.type === "admin") {
      const admin = await Admin.findById(
        decoded.adminId
      ).select("-password");

      if (!admin) {
        return res.status(401).json({
          success: false,
          message: "Admin not found"
        });
      }

      if (admin.isActive === false) {
        return res.status(403).json({
          success: false,
          message: "Admin account is inactive"
        });
      }

      req.admin = {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions,
        type: "admin"
      };

      return next();
    }

    if (decoded.email) {
      const admin = await Admin.findOne({
        email: decoded.email,
        isActive: true
      }).select("-password");

      if (admin) {
        req.admin = {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          permissions: admin.permissions,
          type: "admin"
        };

        return next();
      }
    }

    if (
      decoded.role === "super_admin" ||
      decoded.role === "admin"
    ) {
      let superAdmin = await Admin.findOne({
        role: "super_admin"
      }).select("-password");

      if (
        !superAdmin &&
        decoded.email === process.env.ADMIN_EMAIL
      ) {
        superAdmin = new Admin({
          name: "Super Admin",
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
          role: "super_admin",
          permissions: {
            courses: [
              "B.Pharm",
              "D.Pharm",
              "M.Pharm",
              "Pharm.D",
              "PhD"
            ]
          },
          isActive: true
        });

        await superAdmin.save();
      }

      if (superAdmin) {
        req.admin = {
          id: superAdmin._id,
          name: superAdmin.name,
          email: superAdmin.email,
          role: "super_admin",
          permissions: superAdmin.permissions,
          type: "admin"
        };

        return next();
      }
    }

    return res.status(401).json({
      success: false,
      message: "Not authorized"
    });

  } catch (error) {
    console.error(
      "❌ Admin Auth Error:",
      error.message
    );

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};

/* =========================================================
   COURSE PERMISSION
========================================================= */

const checkPermission = (
  courseField = "course"
) => {
  return async (req, res, next) => {
    try {
      if (!req.admin) {
        return res.status(401).json({
          success: false,
          message: "Not authenticated"
        });
      }

      if (req.admin.role === "super_admin") {
        return next();
      }

      if (
        req.method === "POST" ||
        req.method === "PUT" ||
        req.method === "PATCH"
      ) {
        const course =
          req.body?.[courseField];

        const allowedCourses =
          req.admin.permissions?.courses || [];

        if (
          allowedCourses.includes(course)
        ) {
          return next();
        }

        return res.status(403).json({
          success: false,
          message:
            `No permission for ${course}`,
          allowedCourses
        });
      }

      next();

    } catch (error) {
      console.error(
        "Permission error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Permission check failed"
      });
    }
  };
};

/* =========================================================
   UPLOAD ROUTE
========================================================= */

const handleAdminUpload = async (req, res) => {
    let tempFilePath = "";

    try {
      console.log("\n=================================");
      console.log("📤 ADMIN UPLOAD REQUEST");
      console.log("=================================");

      const file = req.file;

      if (!file) {
        return res.status(400).json({
          success: false,
          message: "No file uploaded"
        });
      }

      tempFilePath = file.path;

      const {
        course,
        branch,
        category,
        semester,
        year,
        subject,
        unit,
        units,
        title,
        description,
        isPremium,
        type,
        language,
        isDirectFile
      } = req.body;

      const normalizedCategory = String(category || "").trim();
      const cleanTitle = String(title || "").trim();
      const cleanDescription = String(description || "").trim();

      // Every upload category requires manually entered title and description.
      // Remove the multer temp file on validation failure to avoid orphan files.
      if (!cleanTitle || !cleanDescription) {
        try {
          if (tempFilePath && fs.existsSync(tempFilePath)) {
            fs.unlinkSync(tempFilePath);
          }
        } catch (cleanupError) {
          console.error("Upload temp-file cleanup failed:", cleanupError.message);
        }
        return res.status(400).json({
          success: false,
          message: !cleanTitle
            ? "Title is required"
            : "Description is required"
        });
      }

      const directCategory =
        normalizedCategory === "Exam Crash Course" ||
        normalizedCategory === "PYQs";

      const normalizedCourse = String(course || branch || "").trim();
      const courseKey = normalizedCourse.toLowerCase();

      // M.Pharm has two distinct values:
      // branch is the course label ("M.Pharm"), while mpharmBranch is
      // the selected specialization (e.g. "Pharmaceutics").
      // Support older admin forms that send the specialization in branch.
      const rawBranch = String(branch || "").trim();
      const normalizedMPharmBranch =
        courseKey === "m.pharm"
          ? String(
              req.body.mpharmBranch ||
              (rawBranch && rawBranch.toLowerCase() !== "m.pharm" ? rawBranch : "")
            ).trim()
          : "";
      const normalizedBranch =
        courseKey === "m.pharm"
          ? "M.Pharm"
          : String(branch || course || "").trim();

      const isDPharm = courseKey === "d.pharm";
      const isPharmD = courseKey === "pharm.d";

      // Direct upload means ONLY title + description + file.
      // No semester, year, subject, unit, language or specialization
      // is required for Crash Course / PYQs.
      if (directCategory || String(isDirectFile).toLowerCase() === "true") {
        if (!normalizedCourse) {
          return res.status(400).json({
            success: false,
            message: "Course is required"
          });
        }

        if (courseKey === "m.pharm" && !normalizedMPharmBranch) {
          return res.status(400).json({
            success: false,
            message: "M.Pharm specialization/branch is required"
          });
        }

        // Move the uploaded temp file to a permanent, deterministic
        // directory. Never read the whole file into memory.
        const ext = path.extname(file.originalname || "");
        const permanentName =
          `${new mongoose.Types.ObjectId().toString()}-${Date.now()}${ext}`;
        const permanentPath =
          path.join(DIRECT_UPLOAD_DIR, permanentName);

        fs.renameSync(tempFilePath, permanentPath);
        // Keep this path so the catch block can remove the physical file
        // if MongoDB validation/save fails after the move.
        tempFilePath = permanentPath;

        const parsedSemester = Number.parseInt(semester, 10);
        const directData = {
          title: cleanTitle,
          description: cleanDescription,
          course: normalizedCourse,
          branch: normalizedBranch || normalizedCourse,
          mpharmBranch: normalizedMPharmBranch,
          category: normalizedCategory,
          language: isDPharm
            ? String(language || "").trim().toLowerCase()
            : "",
          semester:
            Number.isInteger(parsedSemester) && parsedSemester > 0
              ? parsedSemester
              : 1,
          year: isDPharm
            ? normalizeDPharmYear(year || semester)
            : isPharmD
              ? normalizePharmDYear(year || semester)
              : String(year || "").trim(),
          subject: String(subject || "").trim(),
          // Crash Course / PYQs intentionally do not require a unit.
          unit: 1,
          units: [],
          type: String(type || "note").trim() || "note",
          fileName: file.originalname,
          fileType: file.mimetype || "application/octet-stream",
          fileSize: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
          // The original file is stored at filePath, not as Base64.
          fileData: "",
          filePath: permanentPath,
          isDirectFile: true,
          isPremium:
            isPremium === "true" || isPremium === true,
          thumbnail: req.body.thumbnail || "",
          downloadCount: 0,
          views: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          uploadedBy: req.admin?.id || null,
          uploadedByName: req.admin?.name || "",
          uploadedByRole: req.admin?.role || ""
        };

        const directContent = await Note.create(directData);

        console.log("✅ DIRECT FILE SAVED:", directContent._id);
        console.log("📦 Size:", file.size);
        console.log("📁 Path:", permanentPath);

        return res.status(201).json({
          success: true,
          message: "Direct file uploaded successfully",
          data: {
            id: directContent._id,
            _id: directContent._id,
            title: directContent.title,
            description: directContent.description,
            course: directContent.course,
            category: directContent.category,
            fileName: directContent.fileName,
            fileSize: directContent.fileSize,
            isPremium: directContent.isPremium,
            isDirectFile: true
          }
        });
      }

      // =========================
      // EXISTING NOTES FLOW
      // =========================
      if (courseKey === "m.pharm" && !normalizedMPharmBranch) {
        return res.status(400).json({
          success: false,
          message: "M.Pharm specialization/branch is required"
        });
      }

      const normalizedLanguage = language
        ? String(language).trim().toLowerCase()
        : "";

      const normalizedYear = isDPharm
        ? normalizeDPharmYear(year || semester)
        : isPharmD
        ? normalizePharmDYear(year || semester)
        : "";

      const needsLanguage =
        isDPharm &&
        normalizedCategory === "Notes";

      if (
        needsLanguage &&
        !["hindi", "english"].includes(normalizedLanguage)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Language is required for D.Pharm Notes"
        });
      }

      if (
        isDPharm &&
        !["1st Year", "2nd Year"].includes(normalizedYear)
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid D.Pharm Year is required"
        });
      }

      if (isPharmD && !pharmDYearNumber(normalizedYear)) {
        return res.status(400).json({
          success: false,
          message:
            "Valid Pharm.D Year is required (1st Year to 5th Year)"
        });
      }

      if (!type || type !== "note") {
        return res.status(400).json({
          success: false,
          message:
            "Invalid file type for Notes. Use 'note'."
        });
      }

      const semesterNumber = Number.parseInt(semester, 10);
      const unitNumber = Number(unit);

      if (!isDPharm && !isPharmD) {
        if (!Number.isInteger(semesterNumber) || semesterNumber <= 0) {
          return res.status(400).json({
            success: false,
            message:
              "Invalid semester. Please select a valid semester."
          });
        }
      }

      if (!Number.isInteger(unitNumber) || unitNumber <= 0) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid unit. Enter a positive whole number (e.g. 9)."
        });
      }

      // Store every new Notes file on disk. MongoDB stores metadata only;
      // this avoids BSON's 16MB document limit and supports files up to 5GB.
      const notesExt = path.extname(file.originalname || "").slice(0, 20);
      const notesPermanentPath = path.join(
        DIRECT_UPLOAD_DIR,
        `${new mongoose.Types.ObjectId().toString()}-${Date.now()}${notesExt}`
      );
      fs.renameSync(tempFilePath, notesPermanentPath);
      tempFilePath = notesPermanentPath;
      const fileData = "";

      let parsedUnits = [];

      try {
        parsedUnits = units
          ? JSON.parse(units)
          : [];
      } catch (_e) {
        parsedUnits = [];
      }

      let Model;
      let collectionName;

      if (type === "note") {
        Model = Note;
        collectionName = "notes";
      } else if (type === "video") {
        Model = Video;
        collectionName = "videos";
      } else if (type === "paper") {
        Model = Paper;
        collectionName = "papers";
      } else {
        return res.status(400).json({
          success: false,
          message:
            "Invalid file type. Use 'note', 'video', or 'paper'"
        });
      }

      const contentData = {
        title: cleanTitle,
        description: cleanDescription,

        course:
          normalizedCourse || "B.Pharm",

        branch:
          normalizedBranch || "B.Pharm",

        mpharmBranch: normalizedMPharmBranch,

        category: normalizedCategory,

        language:
          isDPharm && needsLanguage
            ? normalizedLanguage
            : (normalizedLanguage || undefined),

        semester:
          isDPharm ? 1 : semesterNumber,

        year:
          (isDPharm || isPharmD)
            ? normalizedYear
            : "",

        subject,

        unit:
          unitNumber,

        units:
          parsedUnits,

        fileName:
          file.originalname,

        fileType:
          file.mimetype,

        fileSize:
          `${(file.size / 1024 / 1024).toFixed(2)} MB`,

        fileData,

        filePath: notesPermanentPath,

        // IMPORTANT: subject-wise Notes are normal content, not direct files.
        // Only Exam Crash Course and PYQs use isDirectFile: true.
        isDirectFile: false,

        isPremium:
          isPremium === "true" ||
          isPremium === true,

        thumbnail:
          req.body.thumbnail || "",

        downloadCount:
          0,

        viewCount:
          0,

        createdAt:
          new Date(),

        updatedAt:
          new Date(),

        uploadedBy:
          req.admin?.id || null,

        uploadedByName:
          req.admin?.name || "",

        uploadedByRole:
          req.admin?.role || ""
      };

      const newContent =
        new Model(contentData);

      await newContent.save();

      console.log(
        "✅ File uploaded and saved to database"
      );

      console.log(
        "✅ Collection:",
        collectionName
      );

      console.log(
        "✅ Document ID:",
        newContent._id
      );

      return res.status(201).json({
        success: true,

        message:
          "File uploaded successfully",

        data: {
          id:
            newContent._id,

          title:
            newContent.title,

          category:
            newContent.category,

          semester:
            newContent.semester,

          subject:
            newContent.subject,

          unit:
            newContent.unit,

          fileName:
            newContent.fileName,

          fileSize:
            newContent.fileSize,

          isPremium:
            newContent.isPremium
        }
      });

    } catch (error) {
      console.error(
        "❌ UPLOAD ERROR:",
        error
      );

      // If database save failed after a direct file was moved,
      // remove the orphaned physical file.
      if (tempFilePath) {
        try {
          if (fs.existsSync(tempFilePath)) {
            fs.unlinkSync(tempFilePath);
          }
        } catch (_e) {}
      }

      return res.status(500).json({
        success: false,
        message:
          "Upload failed: " +
          error.message
      });
    }
  };

router.post("/upload", adminAuth, upload.single("file"), handleAdminUpload);

/* =========================================================
   GENERIC 5GB CHUNKED UPLOAD (ALL ADMIN CONTENT CATEGORIES)
   Each HTTP request carries at most 32 MB. The completed file is
   passed through the same validation/save handler as legacy uploads.
========================================================= */
router.post("/uploads/chunks/start", adminAuth, async (req, res) => {
  try {
    const fileName = String(req.body.fileName || "").trim();
    const fileType = String(req.body.fileType || "application/octet-stream").trim();
    const fileSize = Number(req.body.fileSize);
    const totalChunks = Number(req.body.totalChunks);
    const fields = req.body.fields && typeof req.body.fields === "object" ? req.body.fields : null;

    if (!fileName || fileName.length > 255 || !Number.isSafeInteger(fileSize) ||
        fileSize <= 0 || fileSize > ADMIN_MAX_FILE_SIZE || !Number.isInteger(totalChunks) ||
        totalChunks !== Math.ceil(fileSize / ADMIN_CHUNK_SIZE) || !fields) {
      return res.status(400).json({ success: false, message: "Invalid upload metadata or file exceeds 5GB" });
    }

    const uploadId = crypto.randomUUID();
    const dir = path.join(ADMIN_CHUNK_DIR, uploadId);
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(path.join(dir, "metadata.json"), JSON.stringify({
      fileName, fileType, fileSize, totalChunks, fields
    }), { flag: "wx" });

    return res.status(201).json({ success: true, uploadId, chunkSize: ADMIN_CHUNK_SIZE, totalChunks });
  } catch (error) {
    console.error("Admin chunk start error:", error);
    return res.status(500).json({ success: false, message: "Could not start upload" });
  }
});

router.put("/uploads/chunks/:uploadId/:index", adminAuth, (req, res, next) => {
  const id = String(req.params.uploadId || "");
  const index = Number(req.params.index);
  if (!/^[a-f0-9-]{36}$/i.test(id) || !Number.isInteger(index) || index < 0 || index > 600) {
    return res.status(400).json({ success: false, message: "Invalid upload ID or chunk index" });
  }
  next();
}, adminChunkUpload.single("chunk"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "Chunk missing" });
    const dir = path.join(ADMIN_CHUNK_DIR, req.params.uploadId);
    const metadata = JSON.parse(await fs.promises.readFile(path.join(dir, "metadata.json"), "utf8"));
    const index = Number(req.params.index);
    if (index >= metadata.totalChunks) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: "Chunk index out of range" });
    }
    const expected = index === metadata.totalChunks - 1
      ? metadata.fileSize - index * ADMIN_CHUNK_SIZE
      : ADMIN_CHUNK_SIZE;
    if (req.file.size !== expected) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: "Chunk size mismatch" });
    }
    return res.json({ success: true, index });
  } catch (error) {
    console.error("Admin chunk save error:", error);
    return res.status(500).json({ success: false, message: "Could not save chunk" });
  }
});

router.post("/uploads/chunks/:uploadId/complete", adminAuth, async (req, res) => {
  const id = String(req.params.uploadId || "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) {
    return res.status(400).json({ success: false, message: "Invalid upload ID" });
  }
  const dir = path.join(ADMIN_CHUNK_DIR, id);
  let mergedPath = "";
  try {
    const metadata = JSON.parse(await fs.promises.readFile(path.join(dir, "metadata.json"), "utf8"));
    mergedPath = path.join(DIRECT_UPLOAD_DIR, `assembled-${id}`);
    const output = fs.createWriteStream(mergedPath, { flags: "wx" });
    for (let i = 0; i < metadata.totalChunks; i += 1) {
      const partPath = path.join(dir, `${String(i).padStart(5, "0")}.part`);
      const stat = await fs.promises.stat(partPath);
      const expected = i === metadata.totalChunks - 1
        ? metadata.fileSize - i * ADMIN_CHUNK_SIZE
        : ADMIN_CHUNK_SIZE;
      if (stat.size !== expected) throw new Error(`Missing or invalid chunk ${i}`);
      await new Promise((resolve, reject) => {
        const input = fs.createReadStream(partPath);
        input.on("error", reject);
        input.on("end", resolve);
        input.pipe(output, { end: false });
      });
    }
    await new Promise((resolve, reject) => {
      output.end();
      output.on("finish", resolve);
      output.on("error", reject);
    });
    const finalStat = await fs.promises.stat(mergedPath);
    if (finalStat.size !== metadata.fileSize) throw new Error("Assembled file size mismatch");

    const fields = metadata.fields || {};
    req.body = fields;
    req.file = {
      fieldname: "file",
      originalname: metadata.fileName,
      encoding: "7bit",
      mimetype: metadata.fileType,
      destination: DIRECT_UPLOAD_DIR,
      filename: path.basename(mergedPath),
      path: mergedPath,
      size: finalStat.size
    };
    await handleAdminUpload(req, res);
  } catch (error) {
    console.error("Admin chunk completion error:", error);
    if (!res.headersSent) res.status(400).json({ success: false, message: error.message || "Could not complete upload" });
    if (mergedPath) await fs.promises.unlink(mergedPath).catch(() => {});
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
});

router.delete("/uploads/chunks/:uploadId", adminAuth, async (req, res) => {
  const id = String(req.params.uploadId || "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: "Invalid upload ID" });
  await fs.promises.rm(path.join(ADMIN_CHUNK_DIR, id), { recursive: true, force: true }).catch(() => {});
  return res.json({ success: true, message: "Upload cancelled" });
});

/* =========================================================
   ADMIN LOGIN ROUTE
========================================================= */

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    let admin = await Admin.findOne({ email }).select("+password");

    if (!admin) {
      if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
        admin = new Admin({
          name: "Super Admin",
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
          role: "super_admin",
          permissions: {
            courses: ["B.Pharm", "D.Pharm", "M.Pharm", "Pharm.D", "PhD"]
          },
          isActive: true
        });
        await admin.save();
      } else {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials"
        });
      }
    }

    if (admin.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Admin account is inactive"
      });
    }

    let isMatch = false;

    if (admin.email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
      isMatch = true;
    } else if (admin.comparePassword) {
      isMatch = await admin.comparePassword(password);
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials"
      });
    }

    admin.lastLogin = new Date();
    await admin.save();

    const token = jwt.sign(
      {
        adminId: admin._id,
        email: admin.email,
        role: admin.role,
        type: "admin"
      },
      JWT_SECRET,
      {
        expiresIn: "7d"
      }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions,
        type: "admin"
      }
    });

  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
});


/* =========================================================
   SUB-ADMIN MANAGEMENT
   Super-admin only. Uses Admin model's existing password
   hashing hook; never returns password hashes to the client.
========================================================= */

const VALID_ADMIN_COURSES = [
  "B.Pharm",
  "D.Pharm",
  "M.Pharm",
  "Pharm.D",
  "PhD"
];

const requireSuperAdmin = (req, res, next) => {
  if (!req.admin || req.admin.role !== "super_admin") {
    return res.status(403).json({
      success: false,
      message: "Only the super admin can manage sub-admins"
    });
  }
  return next();
};

const normalizeAdminCourses = (body = {}) => {
  // Frontend currently sends permissions as an array. Also accept older
  // clients that send courses, selectedCourses, or permissions.courses.
  const rawCourses =
    body.courses ??
    body.selectedCourses ??
    (Array.isArray(body.permissions)
      ? body.permissions
      : body.permissions?.courses) ??
    [];

  if (!Array.isArray(rawCourses)) {
    return { error: "Courses must be an array" };
  }

  // Keep legacy "PharmaD" clients compatible with the canonical "Pharm.D".
  const courses = [...new Set(
    rawCourses
      .map((course) => String(course).trim())
      .filter(Boolean)
      .map((course) => course === "PharmaD" ? "Pharm.D" : course)
  )];

  const invalidCourses = courses.filter(
    (course) => !VALID_ADMIN_COURSES.includes(course)
  );

  if (invalidCourses.length) {
    return {
      error: `Invalid course permission(s): ${invalidCourses.join(", ")}`
    };
  }

  return { courses };
};

const publicSubAdmin = (admin) => ({
  _id: admin._id,
  id: admin._id,
  name: admin.name,
  email: admin.email,
  role: admin.role,
  permissions: {
    courses: admin.permissions?.courses || []
  },
  isActive: admin.isActive !== false,
  createdAt: admin.createdAt,
  lastLogin: admin.lastLogin
});

// GET /api/admin/subadmins
router.get(
  "/subadmins",
  adminAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const admins = await Admin.find({ role: "sub_admin" })
        .select("-password")
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        subAdmins: admins.map(publicSubAdmin),
        count: admins.length
      });
    } catch (error) {
      console.error("Fetch sub-admins error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch sub-admins"
      });
    }
  }
);

// POST /api/admin/register-subadmin
router.post(
  "/register-subadmin",
  adminAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const normalized = normalizeAdminCourses(req.body || {});

      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: "Name, email and password are required"
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address"
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 8 characters long"
        });
      }

      if (normalized.error) {
        return res.status(400).json({
          success: false,
          message: normalized.error
        });
      }

      const existing = await Admin.findOne({ email }).select("_id");
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "An admin with this email already exists"
        });
      }

      const subAdmin = new Admin({
        name,
        email,
        password,
        role: "sub_admin",
        permissions: { courses: normalized.courses },
        createdBy: req.admin.id,
        isActive: req.body?.isActive === undefined
          ? true
          : req.body.isActive !== false && req.body.isActive !== "false"
      });

      // Admin.js hashes the password in its pre-save hook.
      await subAdmin.save();

      return res.status(201).json({
        success: true,
        message: "Sub-admin created successfully",
        subAdmin: publicSubAdmin(subAdmin)
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "An admin with this email already exists"
        });
      }

      console.error("Register sub-admin error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to create sub-admin"
      });
    }
  }
);

// PUT /api/admin/subadmins/:id
router.put(
  "/subadmins/:id",
  adminAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid sub-admin ID"
        });
      }

      const subAdmin = await Admin.findOne({
        _id: id,
        role: "sub_admin"
      }).select("+password");

      if (!subAdmin) {
        return res.status(404).json({
          success: false,
          message: "Sub-admin not found"
        });
      }

      const body = req.body || {};

      if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (!name) {
          return res.status(400).json({
            success: false,
            message: "Name cannot be empty"
          });
        }
        subAdmin.name = name;
      }

      if (body.email !== undefined) {
        const email = String(body.email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid email address"
          });
        }

        const duplicate = await Admin.findOne({
          email,
          _id: { $ne: subAdmin._id }
        }).select("_id");

        if (duplicate) {
          return res.status(409).json({
            success: false,
            message: "An admin with this email already exists"
          });
        }
        subAdmin.email = email;
      }

      if (body.password !== undefined && String(body.password) !== "") {
        const password = String(body.password);
        if (password.length < 8) {
          return res.status(400).json({
            success: false,
            message: "Password must be at least 8 characters long"
          });
        }
        subAdmin.password = password;
      }

      if (
        body.courses !== undefined ||
        body.selectedCourses !== undefined ||
        body.permissions?.courses !== undefined ||
        Array.isArray(body.permissions)
      ) {
        const normalized = normalizeAdminCourses(body);
        if (normalized.error) {
          return res.status(400).json({
            success: false,
            message: normalized.error
          });
        }
        subAdmin.permissions = { courses: normalized.courses };
      }

      if (body.isActive !== undefined) {
        if (typeof body.isActive === "boolean") {
          subAdmin.isActive = body.isActive;
        } else if (body.isActive === "true" || body.isActive === 1) {
          subAdmin.isActive = true;
        } else if (body.isActive === "false" || body.isActive === 0) {
          subAdmin.isActive = false;
        } else {
          return res.status(400).json({
            success: false,
            message: "isActive must be true or false"
          });
        }
      }

      await subAdmin.save();

      return res.json({
        success: true,
        message: "Sub-admin updated successfully",
        subAdmin: publicSubAdmin(subAdmin)
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "An admin with this email already exists"
        });
      }

      console.error("Update sub-admin error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to update sub-admin"
      });
    }
  }
);

// DELETE /api/admin/subadmins/:id
router.delete(
  "/subadmins/:id",
  adminAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid sub-admin ID"
        });
      }

      const subAdmin = await Admin.findOneAndDelete({
        _id: id,
        role: "sub_admin"
      });

      if (!subAdmin) {
        return res.status(404).json({
          success: false,
          message: "Sub-admin not found"
        });
      }

      return res.json({
        success: true,
        message: "Sub-admin deleted successfully",
        id: subAdmin._id
      });
    } catch (error) {
      console.error("Delete sub-admin error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete sub-admin"
      });
    }
  }
);


/* =========================================================
   DASHBOARD STATS
========================================================= */

router.get(
  "/stats",
  adminAuth,
  async (req, res) => {
    try {
      let totalNotes = await Note.countDocuments();
      let totalVideos = await Video.countDocuments();
      let totalUsers = await User.countDocuments();
      let totalPaidPDFs = await PaidPDF.countDocuments();
      let totalPapers = await Paper.countDocuments();
      let totalFreeMaterials = await FreeMaterial.countDocuments();
      let totalInterviewMaterials = await InterviewMaterial.countDocuments();

      // Preserve course-level restrictions for sub-admins across all branch uploads.
      if (req.admin.role !== "super_admin") {
        const allowedCourses = req.admin.permissions?.courses || [];
        const courseFilter = { course: { $in: allowedCourses } };

        [totalNotes, totalVideos, totalPaidPDFs, totalPapers, totalFreeMaterials] = await Promise.all([
          Note.countDocuments(courseFilter),
          Video.countDocuments(courseFilter),
          PaidPDF.countDocuments(courseFilter),
          Paper.countDocuments(courseFilter),
          FreeMaterial.countDocuments(courseFilter)
        ]);
      }

      const [activeSubAdmins] = await Promise.all([
        Admin.countDocuments({ role: "sub_admin", isActive: true })
      ]);

      // Every record uploaded in Branch sections (Notes, Videos, Paid PDFs,
      // Papers and Free Material) plus every Interview Material file type.
      const totalUploadedDocuments =
        totalNotes + totalVideos + totalPaidPDFs + totalPapers +
        totalFreeMaterials + totalInterviewMaterials;

      return res.json({
        success: true,
        totalNotes,
        totalVideos,
        totalUsers,
        totalPaidPDFs,
        totalPapers,
        totalFreeMaterials,
        totalInterviewMaterials,
        totalUploadedDocuments,
        // Backward-compatible alias for existing dashboard clients.
        totalUploadedPDFs: totalUploadedDocuments,
        activeSubAdmins
      });
    } catch (error) {
      console.error("Dashboard stats error:", error);
      return res.status(500).json({
        success: false,
        message: "Server Error"
      });
    }
  }
);

/* =========================================================
   ADMIN DASHBOARD ANALYTICS
========================================================= */

// Latest 50 uploaded PDF records across Notes, Paid PDFs and Papers.
// Older records without uploader metadata are returned with empty uploader fields.
router.get(
  "/latest-uploaded-pdfs",
  adminAuth,
  async (req, res) => {
    try {
      const allowedCourses = req.admin?.role === "super_admin"
        ? null
        : (req.admin?.permissions?.courses || []);

      if (allowedCourses && allowedCourses.length === 0) {
        return res.json({ success: true, data: [], count: 0 });
      }

      const courseFilter = allowedCourses
        ? { course: { $in: allowedCourses } }
        : {};

      const [notes, videos, paidPdfs, papers, freeMaterials, interviewMaterials] = await Promise.all([
        Note.find(courseFilter)
          .select("_id title description course branch mpharmBranch category semester year language subject unit fileName fileType fileSize createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        Video.find(courseFilter)
          .select("_id title description course branch mpharmBranch category semester year language subject unit fileName fileType fileSize videoUrl createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        PaidPDF.find(courseFilter)
          .select("_id title description course branch category semester year language subject fileName fileType fileSize createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        Paper.find(courseFilter)
          .select("_id title description course branch category semester year language subject unit fileName fileType fileSize createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        FreeMaterial.find(courseFilter)
          .select("_id title description course branch category semester year language subject unit fileName fileType fileSize createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        InterviewMaterial.find()
          .select("_id title description fileName fileType fileSize createdAt uploadedBy uploadedByName uploadedByRole")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean()
      ]);

      const data = [
        ...notes.map((item) => ({ ...item, collection: "Notes" })),
        ...videos.map((item) => ({ ...item, collection: "Videos" })),
        ...paidPdfs.map((item) => ({ ...item, collection: "Paid PDFs" })),
        ...papers.map((item) => ({ ...item, collection: "Papers" })),
        ...freeMaterials.map((item) => ({ ...item, collection: "Free Material" })),
        ...interviewMaterials.map((item) => ({ ...item, collection: "Interview Material" }))
      ]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 50)
        .map((item) => ({
          ...item,
          uploadedBy: item.uploadedBy ? String(item.uploadedBy) : "",
          uploadedByName: item.uploadedByName || "",
          uploadedByRole: item.uploadedByRole || ""
        }));

      return res.json({
        success: true,
        data,
        count: data.length,
        limit: 50
      });
    } catch (error) {
      console.error("Latest uploaded PDFs error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch latest uploaded PDFs"
      });
    }
  }
);

router.get(
  "/popular-content",
  adminAuth,
  async (req, res) => {
    try {
      const [
        notes,
        videos,
        paidPDFs,
        papers
      ] = await Promise.all([
        Note.find()
          .select(
            "_id title course viewCount createdAt"
          )
          .sort({
            viewCount: -1
          })
          .limit(10)
          .lean(),

        Video.find()
          .select(
            "_id title course viewCount createdAt"
          )
          .sort({
            viewCount: -1
          })
          .limit(10)
          .lean(),

        PaidPDF.find()
          .select(
            "_id title course viewCount createdAt"
          )
          .sort({
            viewCount: -1
          })
          .limit(10)
          .lean(),

        Paper.find()
          .select(
            "_id title course viewCount createdAt"
          )
          .sort({
            viewCount: -1
          })
          .limit(10)
          .lean()
      ]);

      const combined =
        [
          ...notes,
          ...videos,
          ...paidPDFs,
          ...papers
        ]
          .map(item => ({
            ...item,

            views:
              Number(
                item.viewCount ||
                item.views ||
                0
              )
          }))
          .sort(
            (a, b) =>
              b.views -
              a.views
          )
          .slice(
            0,
            10
          );

      return res.json({
        success:
          true,

        notes:
          combined
      });

    } catch (error) {
      console.error(
        "Popular content error:",
        error
      );

      return res.json({
        success:
          true,

        notes:
          []
      });
    }
  }
);

router.get(
  "/recent-activity",
  adminAuth,
  async (req, res) => {
    try {
      const [
        notes,
        videos,
        paidPDFs,
        papers,
        users
      ] = await Promise.all([
        Note.find()
          .select(
            "title createdAt"
          )
          .sort({
            createdAt: -1
          })
          .limit(10)
          .lean(),

        Video.find()
          .select(
            "title createdAt"
          )
          .sort({
            createdAt: -1
          })
          .limit(10)
          .lean(),

        PaidPDF.find()
          .select(
            "title createdAt"
          )
          .sort({
            createdAt: -1
          })
          .limit(10)
          .lean(),

        Paper.find()
          .select(
            "title createdAt"
          )
          .sort({
            createdAt: -1
          })
          .limit(10)
          .lean(),

        User.find()
          .select(
            "name createdAt"
          )
          .sort({
            createdAt: -1
          })
          .limit(10)
          .lean()
      ]);

      const activities = [
        ...notes.map(
          x => ({
            message:
              `New note: ${
                x.title ||
                "Untitled"
              }`,

            time:
              x.createdAt
          })
        ),

        ...videos.map(
          x => ({
            message:
              `New video: ${
                x.title ||
                "Untitled"
              }`,

            time:
              x.createdAt
          })
        ),

        ...paidPDFs.map(
          x => ({
            message:
              `New paid PDF: ${
                x.title ||
                "Untitled"
              }`,

            time:
              x.createdAt
          })
        ),

        ...papers.map(
          x => ({
            message:
              `New paper: ${
                x.title ||
                "Untitled"
              }`,

            time:
              x.createdAt
          })
        ),

        ...users.map(
          x => ({
            message:
              `New user: ${
                x.name ||
                "User"
              }`,

            time:
              x.createdAt
          })
        )
      ]
        .sort(
          (a, b) =>
            new Date(
              b.time || 0
            ) -
            new Date(
              a.time || 0
            )
        )
        .slice(
          0,
          20
        );

      return res.json({
        success:
          true,

        activities
      });

    } catch (error) {
      console.error(
        "Recent activity error:",
        error
      );

      return res.json({
        success:
          true,

        activities:
          []
      });
    }
  }
);

router.get(
  "/revenue-stats",
  adminAuth,
  async (req, res) => {
    try {
      // Count only payments that have been successfully verified.
      const totalRevenueResult = await Payment.aggregate([
        { $match: { status: "success" } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]);
      const totalRevenue = Number(totalRevenueResult[0]?.total || 0);

      // Determine today's boundaries in India Standard Time, regardless
      // of the EC2 machine's configured timezone.
      const indiaDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
      const startOfDay = new Date(`${indiaDate}T00:00:00+05:30`);
      const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

      // Payment.updatedAt is refreshed by the Payment model's pre-save hook
      // when verification changes a payment's status to success.
      const todayRevenueResult = await Payment.aggregate([
        {
          $match: {
            status: "success",
            updatedAt: { $gte: startOfDay, $lt: endOfDay }
          }
        },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]);
      const todayRevenue = Number(todayRevenueResult[0]?.total || 0);

      const downloadResults = await Promise.all([
        Note.aggregate([
          { $group: { _id: null, total: { $sum: { $ifNull: ["$downloadCount", 0] } } } }
        ]),
        Video.aggregate([
          { $group: { _id: null, total: { $sum: { $ifNull: ["$downloadCount", 0] } } } }
        ]),
        PaidPDF.aggregate([
          { $group: { _id: null, total: { $sum: { $ifNull: ["$downloadCount", 0] } } } }
        ]),
        Paper.aggregate([
          { $group: { _id: null, total: { $sum: { $ifNull: ["$downloadCount", 0] } } } }
        ])
      ]);

      const totalDownloads = downloadResults.reduce(
        (sum, result) => sum + Number(result[0]?.total || 0),
        0
      );
      const activeUsers = await User.countDocuments({ isActive: { $ne: false } });

      return res.json({
        success: true,
        totalRevenue,
        todayRevenue,
        totalDownloads,
        activeUsers,
        revenueGrowth: 0,
        downloadGrowth: 0
      });
    } catch (error) {
      console.error("Revenue stats error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch revenue statistics"
      });
    }
  }
);

router.get(
  "/weekly-performance",
  adminAuth,
  async (req, res) => {
    try {
      const days = [
        "Sun",
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat"
      ];

      const now =
        new Date();

      const data = [];

      for (
        let i = 6;
        i >= 0;
        i--
      ) {
        const date =
          new Date(now);

        date.setHours(
          0,
          0,
          0,
          0
        );

        date.setDate(
          date.getDate() -
          i
        );

        const next =
          new Date(date);

        next.setDate(
          next.getDate() +
          1
        );

        const [
          views,
          downloads
        ] = await Promise.all([
          Promise.all([
            Note.aggregate([
              {
                $match: {
                  createdAt: {
                    $gte:
                      date,

                    $lt:
                      next
                  }
                }
              },

              {
                $group: {
                  _id:
                    null,

                  total: {
                    $sum: {
                      $ifNull: [
                        "$viewCount",
                        0
                      ]
                    }
                  }
                }
              }
            ]),

            Video.aggregate([
              {
                $match: {
                  createdAt: {
                    $gte:
                      date,

                    $lt:
                      next
                  }
                }
              },

              {
                $group: {
                  _id:
                    null,

                  total: {
                    $sum: {
                      $ifNull: [
                        "$viewCount",
                        0
                      ]
                    }
                  }
                }
              }
            ])
          ]),

          Promise.all([
            Note.aggregate([
              {
                $match: {
                  createdAt: {
                    $gte:
                      date,

                    $lt:
                      next
                  }
                }
              },

              {
                $group: {
                  _id:
                    null,

                  total: {
                    $sum: {
                      $ifNull: [
                        "$downloadCount",
                        0
                      ]
                    }
                  }
                }
              }
            ]),

            Video.aggregate([
              {
                $match: {
                  createdAt: {
                    $gte:
                      date,

                    $lt:
                      next
                  }
                }
              },

              {
                $group: {
                  _id:
                    null,

                  total: {
                    $sum: {
                      $ifNull: [
                        "$downloadCount",
                        0
                      ]
                    }
                  }
                }
              }
            ])
          ])
        ]);

        data.push({
          day:
            days[
              date.getDay()
            ],

          views:
            Number(
              views[0]?.[0]
                ?.total || 0
            ) +
            Number(
              views[1]?.[0]
                ?.total || 0
            ),

          downloads:
            Number(
              downloads[0]?.[0]
                ?.total || 0
            ) +
            Number(
              downloads[1]?.[0]
                ?.total || 0
            ),

          revenue:
            0
        });
      }

      return res.json({
        success:
          true,

        data
      });

    } catch (error) {
      console.error(
        "Weekly performance error:",
        error
      );

      return res.json({
        success:
          true,

        data:
          [
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri",
            "Sat",
            "Sun"
          ].map(
            day => ({
              day,
              views: 0,
              downloads: 0,
              revenue: 0
            })
          )
      });
    }
  }
);

/* =========================================================
   ✅ FIXED: PUBLIC NOTES - GET ALL NOTES FOR A SUBJECT
   Now properly returns all documents with unit > 0
   ========================================================= */

router.get("/public/notes", async (req, res) => {
  try {
    const {
      course,
      category,
      semester,
      year,
      subject,
      unit,
      branch,
      mpharmBranch,
      language
    } = req.query;

    const normalizedLanguage = String(language || "").trim().toLowerCase();
    const normalizedYear = normalizeDPharmYear(year);
    const selectedCourse = String(course || branch || "").trim();
    const selectedCourseKey = selectedCourse.toLowerCase();
    const isDPharm = selectedCourseKey === "d.pharm";
    const isPharmD = selectedCourseKey === "pharm.d";
    const isMPharm = selectedCourseKey === "m.pharm";

    if (mongoose.connection.readyState !== 1) {
      return res.status(500).json({ success: false, message: "Database not connected" });
    }

    const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = (value) => ({ $regex: `^${escapeRegex(value)}$`, $options: "i" });
    const query = {};

    if (category && String(category).trim()) query.category = exactRegex(category.trim());

    if (isDPharm) {
      if (!["1st Year", "2nd Year"].includes(normalizedYear)) {
        return res.status(400).json({ success: false, message: "Valid D.Pharm Year is required" });
      }
      const yearNumber = Number(normalizedYear[0]);
      const yearValues = yearNumber === 1 ? ["1st Year", "1", "Year 1", 1] : ["2nd Year", "2", "Year 2", 2];
      query.$and = query.$and || [];
      query.$and.push({ $or: [{ year: { $in: yearValues } }, { semester: yearNumber }] });
    } else if (isPharmD) {
      const normalizedPharmD = normalizePharmDYear(year || semester);
      const pharmDNumber = pharmDYearNumber(normalizedPharmD);
      if (!pharmDNumber) {
        return res.status(400).json({ success: false, message: "Valid Pharm.D Year is required (1st Year to 6th Year)" });
      }
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { year: { $in: [normalizedPharmD, String(pharmDNumber), `${pharmDNumber} Year`, `Year ${pharmDNumber}`, pharmDNumber] } },
          { semester: pharmDNumber }
        ]
      });
    } else if (semester !== undefined && semester !== "") {
      const semesterNumber = Number.parseInt(semester, 10);
      if (!Number.isInteger(semesterNumber) || semesterNumber <= 0) {
        return res.status(400).json({ success: false, message: "Invalid semester" });
      }
      query.semester = semesterNumber;
    }

    if (subject && String(subject).trim()) query.subject = exactRegex(subject.trim());

    if (unit !== undefined && unit !== "") {
      const unitNumber = Number.parseInt(unit, 10);
      if (!Number.isInteger(unitNumber) || unitNumber <= 0) {
        return res.status(400).json({ success: false, message: "Invalid unit" });
      }
      query.unit = unitNumber;
    }

    if (course && String(course).trim()) query.course = exactRegex(course.trim());

    // M.Pharm uploads use course="M.Pharm", branch="M.Pharm" and
    // mpharmBranch=<specialization>. Older records may keep the specialization
    // in branch and have no mpharmBranch. Support both formats without mixing branches.
    if (isMPharm && mpharmBranch && String(mpharmBranch).trim()) {
      const specialization = String(mpharmBranch).trim();
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { mpharmBranch: exactRegex(specialization) },
          {
            $and: [
              { $or: [{ mpharmBranch: "" }, { mpharmBranch: { $exists: false } }, { mpharmBranch: null }] },
              { branch: exactRegex(specialization) }
            ]
          }
        ]
      });
    } else if (branch && String(branch).trim()) {
      query.branch = exactRegex(branch.trim());
    }

    const needsLanguage = isDPharm && ["Notes", "Exam Crash Course"].includes(String(category || "").trim());
    if (needsLanguage) {
      if (!["hindi", "english"].includes(normalizedLanguage)) {
        return res.status(400).json({ success: false, message: "Language is required for D.Pharm Notes and Exam Crash Course" });
      }
      query.language = exactRegex(normalizedLanguage);
    } else if (normalizedLanguage) {
      query.language = exactRegex(normalizedLanguage);
    }

    console.log("📚 PUBLIC NOTES QUERY:", JSON.stringify(query, null, 2));

    const notes = await Note.collection
      .find(query, { projection: { fileData: 0, filePath: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    // Only records with valid positive unit numbers can create unit cards.
    const validNotes = notes.filter((note) => Number.isInteger(Number(note.unit)) && Number(note.unit) > 0);

    console.log(`📄 Public notes found: ${notes.length}; valid unit records: ${validNotes.length}`);
    return res.json({ success: true, data: validNotes, count: validNotes.length, total: notes.length });
  } catch (error) {
    console.error("❌ PUBLIC NOTES ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch notes", error: error.message });
  }
});

/* =========================================================
   PUBLIC NOTES DOWNLOAD
========================================================= */

router.get(
  "/public/notes/:id/download",
  protectDPharmNotes,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid note ID"
        });
      }

      const note =
        await Note.findById(id);

      if (!note) {
        return res.status(404).json({
          success: false,
          message: "Note not found"
        });
      }

      if (note.filePath) {
        const resolvedPath = path.resolve(note.filePath);
        const allowedRoot = path.resolve(DIRECT_UPLOAD_DIR) + path.sep;
        if (!resolvedPath.startsWith(allowedRoot) || !fs.existsSync(resolvedPath)) {
          return res.status(404).json({ success: false, message: "Stored file not found" });
        }
        await Note.findByIdAndUpdate(id, { $inc: { downloadCount: 1 } });
        res.setHeader("Content-Type", note.fileType || "application/octet-stream");
        res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(note.fileName || "download")}`);
        return res.sendFile(resolvedPath);
      }

      if (!note.fileData) {
        return res.status(404).json({
          success: false,
          message: "File data not found"
        });
      }

      const matches =
        note.fileData.match(
          /^data:(.+);base64,(.+)$/
        );

      if (!matches) {
        return res.status(500).json({
          success: false,
          message: "Invalid file data"
        });
      }

      const mimeType =
        matches[1];

      const base64 =
        matches[2];

      const buffer =
        Buffer.from(
          base64,
          "base64"
        );

      const fileName =
        note.fileName ||
        note.title ||
        "download";

      res.setHeader(
        "Content-Type",
        mimeType
      );

      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"`
      );

      res.setHeader(
        "Content-Length",
        buffer.length
      );

      await Note.findByIdAndUpdate(
        id,
        {
          $inc: {
            downloadCount: 1
          }
        }
      );

      return res.send(
        buffer
      );

    } catch (error) {
      console.error(
        "❌ Download error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Download failed"
      });
    }
  }
);

/* =========================================================
   PUBLIC NOTE VIEW COUNT
========================================================= */

router.post(
  "/public/notes/:id/view",
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid note ID"
        });
      }

      await Note.findByIdAndUpdate(
        id,
        {
          $inc: {
            viewCount: 1
          }
        }
      );

      return res.json({
        success: true
      });

    } catch (error) {
      console.error(
        "View count error:",
        error
      );

      return res.status(500).json({
        success: false
      });
    }
  }
);

/* =========================================================
   PUBLIC UNITS
========================================================= */

router.get(
  "/public/units",
  async (req, res) => {
    try {
      console.log("\n=================================");
      console.log("📚 PUBLIC UNITS REQUEST");
      console.log("=================================");

      const {
        category,
        semester,
        subject,
        branch,
        course,
        year,
        language
      } = req.query;

      const normalizedLanguage = language
        ? String(language).trim().toLowerCase()
        : "";

      const normalizedYear = normalizeDPharmYear(year);

      console.log("Category:", category);
      console.log("Semester:", semester);
      console.log("Subject:", subject);
      console.log("Branch:", branch);
      console.log("Course:", course);
      console.log("Language:", normalizedLanguage);

      if (mongoose.connection.readyState !== 1) {
        console.error("❌ MongoDB is not connected");
        return res.status(500).json({
          success: false,
          message: "Database not connected"
        });
      }

      const query = {};

      if (category !== undefined && category !== "") {
        query.category = {
          $regex: `^${String(category).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i"
        };
      }

      const selectedCourse = course || branch;

      const selectedCourseKey =
        String(selectedCourse || "").trim().toLowerCase();

      const isDPharm = selectedCourseKey === "d.pharm";
      const isPharmD = selectedCourseKey === "pharm.d";

      if (isDPharm) {
        if (!["1st Year", "2nd Year"].includes(normalizedYear)) {
          return res.status(400).json({
            success: false,
            message: "Valid D.Pharm Year is required"
          });
        }

        // D.Pharm legacy-safe year matching. Older records may have year
        // as Number/String or may only have semester=1/2.
        const yearValues = normalizedYear === "1st Year"
          ? ["1st Year", "1", "Year 1", 1]
          : ["2nd Year", "2", "Year 2", 2];

        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { year: { $in: yearValues } },
            { semester: Number(normalizedYear[0]) }
          ]
        });
      } else if (isPharmD) {
        const requestedYear = year || semester;
        const normalizedPharmD = normalizePharmDYear(requestedYear);
        const pharmDNumber = pharmDYearNumber(normalizedPharmD);

        if (!pharmDNumber) {
          return res.status(400).json({
            success: false,
            message: "Valid Pharm.D Year is required (1st Year to 6th Year)"
          });
        }

        const yearValues = [
          normalizedPharmD,
          String(pharmDNumber),
          `${pharmDNumber} Year`,
          `Year ${pharmDNumber}`,
          pharmDNumber
        ];

        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { year: { $in: yearValues } },
            { semester: pharmDNumber }
          ]
        });
      } else if (semester !== undefined && semester !== "") {
        const semesterNumber = Number.parseInt(semester, 10);

        if (!Number.isInteger(semesterNumber) || semesterNumber <= 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid semester"
          });
        }

        query.semester = semesterNumber;
      }

      if (subject !== undefined && subject !== "") {
        query.subject = {
          $regex: `^${String(subject).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i"
        };
      }

      // STRICT course + branch separation.
      // Never use course OR branch here: that can mix M.Pharm branches.
      if (course && String(course).trim() !== "") {
        const escapedCourse = String(course).replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        query.course = {
          $regex: `^${escapedCourse}$`,
          $options: "i"
        };
      }

      if (branch && String(branch).trim() !== "") {
        const escapedBranch = String(branch).replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        query.branch = {
          $regex: `^${escapedBranch}$`,
          $options: "i"
        };
      }

      const needsLanguage =
        isDPharm &&
        ["Notes", "Exam Crash Course"].includes(
          String(category || "").trim()
        );

      if (needsLanguage) {
        if (!["hindi", "english"].includes(normalizedLanguage)) {
          return res.status(400).json({
            success: false,
            message:
              "Language is required for D.Pharm Notes and Exam Crash Course"
          });
        }

        // Case-insensitive language match so old "English"/"Hindi"
      // records work exactly like new lowercase records.
      query.language = {
        $regex: `^${normalizedLanguage}$`,
        $options: "i"
      };
      } else if (normalizedLanguage) {
        // Case-insensitive language match so old "English"/"Hindi"
      // records work exactly like new lowercase records.
      query.language = {
        $regex: `^${normalizedLanguage}$`,
        $options: "i"
      };
      }

      console.log(
        "🔎 Mongo Query:",
        JSON.stringify(query, null, 2)
      );

      const notes = await Note.collection
        .find(query, { projection: { _id: 1, unit: 1, units: 1, language: 1 } })
        .toArray();

      console.log("📄 Documents Found:", notes.length);

      const unitsSet = new Set();

      for (const note of notes) {
        const unitNumber = Number(note?.unit);

        if (Number.isInteger(unitNumber) && unitNumber > 0) {
          unitsSet.add(unitNumber);
        }

        if (Array.isArray(note?.units)) {
          note.units.forEach((u) => {
            const id = Number(u?.id);

            if (Number.isInteger(id) && id > 0) {
              unitsSet.add(id);
            }
          });
        }
      }

      const sortedUnits = Array.from(unitsSet)
        .sort((a, b) => a - b)
        .map((unitNumber) => ({
          id: unitNumber,
          unit: unitNumber,
          name: `Unit ${unitNumber}`,
          title: `Unit ${unitNumber}`
        }));

      console.log("📚 Units:", sortedUnits);
      console.log("=================================\n");

      return res.json({
        success: true,
        data: sortedUnits,
        count: sortedUnits.length
      });
    } catch (error) {
      console.error("\n❌ PUBLIC UNITS ERROR:");
      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch units",
        error: error.message
      });
    }
  }
);

/* =========================================================
   PUBLIC VIDEOS
========================================================= */

router.get(
  "/public/videos",
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const videos =
        await Video.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json(
        videos
      );

    } catch (error) {
      console.error(
        "Public videos error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch videos"
      });
    }
  }
);

/* =========================================================
   PUBLIC VIDEO FILE
========================================================= */

router.get(
  "/public/videos/:id/file",
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid video ID"
        });
      }

      const video =
        await Video.findById(
          id
        );

      if (!video) {
        return res.status(404).json({
          success: false,
          message: "Video not found"
        });
      }

      if (!video.fileData) {
        return res.status(404).json({
          success: false,
          message: "Video file not found"
        });
      }

      const matches =
        video.fileData.match(
          /^data:(.+);base64,(.+)$/
        );

      if (!matches) {
        return res.status(500).json({
          success: false,
          message: "Invalid video data"
        });
      }

      const mimeType =
        matches[1];

      const buffer =
        Buffer.from(
          matches[2],
          "base64"
        );

      res.setHeader(
        "Content-Type",
        mimeType
      );

      res.setHeader(
        "Content-Length",
        buffer.length
      );

      return res.send(
        buffer
      );

    } catch (error) {
      console.error(
        "Public video file error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to load video"
      });
    }
  }
);

/* =========================================================
   PUBLIC PAPERS
========================================================= */

router.get(
  "/public/papers",
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const papers =
        await Paper.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json(
        papers
      );

    } catch (error) {
      console.error(
        "Public papers error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch papers"
      });
    }
  }
);

/* =========================================================
   PUBLIC PAID PDFS
========================================================= */

router.get(
  "/public/paid-pdfs",
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const pdfs =
        await PaidPDF.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json(
        pdfs
      );

    } catch (error) {
      console.error(
        "Public paid PDFs error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch paid PDFs"
      });
    }
  }
);

/* =========================================================
   PUBLIC FREE MATERIAL
========================================================= */

router.get(
  "/public/free-material",
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const materials =
        await FreeMaterial.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json(
        materials
      );

    } catch (error) {
      console.error(
        "Public free material error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch free material"
      });
    }
  }
);

/* =========================================================
   ADMIN GET ALL NOTES
========================================================= */

router.get(
  "/notes",
  adminAuth,
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      if (
        req.admin.role !==
        "super_admin"
      ) {
        const allowedCourses =
          req.admin.permissions
            ?.courses || [];

        filter.course = {
          $in:
            allowedCourses
        };
      }

      const notes =
        await Note.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json({
        success: true,

        data:
          notes
      });

    } catch (error) {
      console.error(
        "Admin notes error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch notes"
      });
    }
  }
);

/* =========================================================
   GET SINGLE NOTE
========================================================= */

router.get(
  "/notes/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid note ID"
        });
      }

      const note =
        await Note.findById(
          id
        ).select(
          "-fileData"
        );

      if (!note) {
        return res.status(404).json({
          success: false,
          message: "Note not found"
        });
      }

      return res.json({
        success: true,

        data:
          note
      });

    } catch (error) {
      console.error(
        "Get note error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch note"
      });
    }
  }
);

/* =========================================================
   DELETE NOTE
========================================================= */

router.delete(
  "/notes/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid note ID"
        });
      }

      const note =
        await Note.findById(
          id
        );

      if (!note) {
        return res.status(404).json({
          success: false,
          message: "Note not found"
        });
      }

      if (
        req.admin.role !==
        "super_admin"
      ) {
        const allowedCourses =
          req.admin.permissions
            ?.courses || [];

        if (
          !allowedCourses.includes(
            note.course
          )
        ) {
          return res.status(403).json({
            success: false,

            message:
              "You do not have permission to delete this note"
          });
        }
      }

      // Remove any disk-backed Notes file (including regular Notes).
      if (note.filePath) {
        try {
          const resolvedPath = path.resolve(note.filePath);
          const allowedRoot = path.resolve(DIRECT_UPLOAD_DIR);

          if (
            resolvedPath.startsWith(
              `${allowedRoot}${path.sep}`
            ) &&
            fs.existsSync(resolvedPath)
          ) {
            fs.unlinkSync(resolvedPath);
          }
        } catch (fileDeleteError) {
          console.error(
            "Direct file cleanup error:",
            fileDeleteError
          );
        }
      }

      await Note.findByIdAndDelete(
        id
      );

      return res.json({
        success: true,

        message:
          "Note deleted successfully"
      });

    } catch (error) {
      console.error(
        "Delete note error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to delete note"
      });
    }
  }
);

/* =========================================================
   ADMIN GET VIDEOS
========================================================= */

router.get(
  "/videos",
  adminAuth,
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course =
          course;
      }

      if (category) {
        filter.category =
          category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject =
          subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const videos =
        await Video.find(
          filter
        )
          .select(
            "-fileData"
          )
          .sort({
            createdAt: -1
          });

      return res.json({
        success: true,

        data:
          videos
      });

    } catch (error) {
      console.error(
        "Admin videos error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to fetch videos"
      });
    }
  }
);

/* =========================================================
   DELETE VIDEO
========================================================= */

router.delete(
  "/videos/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid video ID"
        });
      }

      const video =
        await Video.findById(id);

      if (!video) {
        return res.status(404).json({
          success: false,
          message: "Video not found"
        });
      }

      await Video.findByIdAndDelete(id);

      return res.json({
        success: true,
        message:
          "Video deleted successfully"
      });

    } catch (error) {
      console.error(
        "Delete video error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to delete video"
      });
    }
  }
);

/* =========================================================
   ADMIN GET PAPERS
========================================================= */

router.get(
  "/papers",
  adminAuth,
  async (req, res) => {
    try {
      const {
        course,
        category,
        semester,
        subject,
        unit
      } = req.query;

      const filter = {};

      if (course) {
        filter.course = course;
      }

      if (category) {
        filter.category = category;
      }

      if (
        semester !== undefined &&
        semester !== ""
      ) {
        filter.semester =
          Number(semester);
      }

      if (subject) {
        filter.subject = subject;
      }

      if (
        unit !== undefined &&
        unit !== ""
      ) {
        filter.unit =
          Number(unit);
      }

      const papers =
        await Paper.find(filter)
          .select("-fileData")
          .sort({
            createdAt: -1
          });

      return res.json({
        success: true,
        data: papers
      });

    } catch (error) {
      console.error(
        "Admin papers error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to fetch papers"
      });
    }
  }
);

/* =========================================================
   DELETE PAPER
========================================================= */

router.delete(
  "/papers/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid paper ID"
        });
      }

      const paper =
        await Paper.findById(id);

      if (!paper) {
        return res.status(404).json({
          success: false,
          message: "Paper not found"
        });
      }

      await Paper.findByIdAndDelete(id);

      return res.json({
        success: true,
        message:
          "Paper deleted successfully"
      });

    } catch (error) {
      console.error(
        "Delete paper error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to delete paper"
      });
    }
  }
);

/* =========================================================
   ADMIN USERS
========================================================= */

router.get(
  "/users",
  adminAuth,
  async (req, res) => {
    try {
      const users =
        await User.find()
          .select("-password")
          .sort({
            createdAt: -1
          });

      return res.json({
        success: true,
        data: users
      });

    } catch (error) {
      console.error(
        "Users fetch error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to fetch users"
      });
    }
  }
);

/* =========================================================
   UPDATE USER
========================================================= */

router.put(
  "/users/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      const {
        name,
        email,
        isActive
      } = req.body;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID"
        });
      }

      const updateData = {};

      if (
        name !== undefined
      ) {
        updateData.name = name;
      }

      if (
        email !== undefined
      ) {
        updateData.email = email;
      }

      if (
        isActive !== undefined
      ) {
        updateData.isActive =
          isActive;
      }

      const user =
        await User.findByIdAndUpdate(
          id,
          updateData,
          {
            new: true
          }
        ).select("-password");

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }

      return res.json({
        success: true,
        data: user
      });

    } catch (error) {
      console.error(
        "Update user error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to update user"
      });
    }
  }
);

/* =========================================================
   DELETE USER
========================================================= */

router.delete(
  "/users/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID"
        });
      }

      const user =
        await User.findById(id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }

      await User.findByIdAndDelete(id);

      return res.json({
        success: true,
        message:
          "User deleted successfully"
      });

    } catch (error) {
      console.error(
        "Delete user error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to delete user"
      });
    }
  }
);

/* =========================================================
   ADMIN PAID PDFs
========================================================= */

// Dashboard: list paid PDFs without sending large Base64 file data.
router.get("/paid-pdfs", adminAuth, async (req, res) => {
  try {
    const filter = {};
    if (req.admin?.role !== "super_admin") {
      filter.course = { $in: req.admin?.permissions?.courses || [] };
    }

    const paidPDFs = await PaidPDF.find(filter)
      .select("-fileData")
      .sort({ createdAt: -1 })
      .lean();

    return res.json(paidPDFs);
  } catch (error) {
    console.error("Admin paid PDFs GET error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch paid PDFs"
    });
  }
});

/* =========================================================
   ADMIN COURSE PRICES
========================================================= */

const DEFAULT_COURSE_PRICES = {
  BPharm: { price: 99, discount: 0 },
  DPharm: { price: 79, discount: 0 },
  MPharm: { price: 149, discount: 0 },
  PharmD: { price: 129, discount: 0 },
  PhD: { price: 199, discount: 0 }
};

const COURSE_PRICE_ALIASES = {
  BPharm: ["BPharm", "B.Pharm"],
  DPharm: ["DPharm", "D.Pharm"],
  MPharm: ["MPharm", "M.Pharm"],
  PharmD: ["PharmD", "Pharm.D", "PharmaD"],
  PhD: ["PhD"]
};

const VALID_CONTENT_COURSES = new Set([
  "B.Pharm",
  "D.Pharm",
  "M.Pharm",
  "Pharm.D",
  "PharmaD",
  "PhD"
]);

const normalizeCoursePrices = (source = {}) => {
  const result = {};
  for (const [key, aliases] of Object.entries(COURSE_PRICE_ALIASES)) {
    let value;
    for (const alias of aliases) {
      if (source && source[alias] !== undefined) {
        value = source[alias];
        break;
      }
    }

    if (value && typeof value === "object") {
      const price = Number(value.price);
      const discount = Number(value.discount ?? 0);
      result[key] = {
        price: Number.isFinite(price) && price >= 0
          ? price
          : DEFAULT_COURSE_PRICES[key].price,
        discount: Number.isFinite(discount) && discount >= 0 && discount <= 100
          ? discount
          : DEFAULT_COURSE_PRICES[key].discount
      };
    } else {
      result[key] = { ...DEFAULT_COURSE_PRICES[key] };
    }
  }
  return result;
};

const normalizeContentPrice = (raw, index) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: `Content price at position ${index + 1} must be an object` };
  }

  const course = String(raw.course || "").trim();
  const category = String(raw.category || "").trim();
  const semester = String(raw.semester ?? "").trim();
  const year = String(raw.year ?? "").trim();
  const language = String(raw.language || "").trim();
  const specialization = String(raw.specialization || raw.mpharmBranch || "").trim();
  const contentKey = String(raw.contentKey || "").trim();
  const accessType = String(raw.accessType || "paid").trim().toLowerCase();
  const price = Number(raw.price ?? 0);
  const discount = Number(raw.discount ?? 0);
  const isActive = raw.isActive === undefined
    ? true
    : ![false, 0, "false", "0"].includes(raw.isActive);

  if (!VALID_CONTENT_COURSES.has(course)) {
    return { error: `Invalid course in content price at position ${index + 1}` };
  }
  if (!category) {
    return { error: `Category is required in content price at position ${index + 1}` };
  }
  if (!contentKey) {
    return { error: `contentKey is required in content price at position ${index + 1}` };
  }
  if (!["free", "paid"].includes(accessType)) {
    return { error: `accessType must be "free" or "paid" at position ${index + 1}` };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: `Price must be a non-negative number at position ${index + 1}` };
  }
  if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
    return { error: `Discount must be between 0 and 100 at position ${index + 1}` };
  }

  if (course === "D.Pharm" && category.toLowerCase() === "notes") {
    if (!["Hindi", "English", "Both"].includes(language)) {
      return { error: `D.Pharm Notes require language Hindi, English, or Both (position ${index + 1})` };
    }
    if (year && !["1st Year", "2nd Year", "Year 1", "Year 2", "1", "2"].includes(year)) {
      return { error: `Invalid D.Pharm year at position ${index + 1}` };
    }
  }

  return {
    value: {
      course,
      category,
      semester,
      year,
      language,
      specialization,
      contentKey,
      accessType,
      price: accessType === "free" ? 0 : price,
      discount: accessType === "free" ? 0 : discount,
      isActive
    }
  };
};

const normalizeContentPrices = (input) => {
  if (!Array.isArray(input)) {
    return { error: "contentPrices must be an array" };
  }

  const result = [];
  const seenKeys = new Set();

  for (let i = 0; i < input.length; i += 1) {
    const normalized = normalizeContentPrice(input[i], i);
    if (normalized.error) return normalized;

    const item = normalized.value;
    const identity = [
      item.course,
      item.category.toLowerCase(),
      item.semester.toLowerCase(),
      item.year.toLowerCase(),
      item.language.toLowerCase(),
      item.specialization.toLowerCase(),
      item.contentKey.toLowerCase()
    ].join("|");

    if (seenKeys.has(identity)) {
      return { error: `Duplicate content pricing entry at position ${i + 1}` };
    }
    seenKeys.add(identity);
    result.push(item);
  }

  return { value: result };
};

const adminCanManageContentPrice = (admin, contentPrice) => {
  if (!admin || admin.role === "super_admin") return true;
  const allowedCourses = admin.permissions?.courses || [];
  return allowedCourses.includes(contentPrice.course);
};

// =========================================================
// COURSE CONTENT ACCESS DURATION (independent from Manage Price)
// =========================================================
const normalizeContentDurations = (input) => {
  if (!Array.isArray(input)) return { error: "contentDurations must be an array" };
  const allowedCourses = ["B.Pharm", "D.Pharm", "M.Pharm", "Pharm.D", "PhD", "Interview Material"];
  const allowedCategories = ["Notes", "Exam Crash Course", "PYQs", "Interview Material"];
  const fields = ["durationYears", "durationMonths", "durationDays", "durationHours", "durationMinutes"];
  const seen = new Set();
  const value = [];
  for (const raw of input) {
    const item = raw || {};
    const course = String(item.course || "").trim();
    const category = String(item.category || "").trim();
    const semester = String(item.semester || "").trim();
    const year = String(item.year || "").trim();
    const language = String(item.language || "").trim().toLowerCase();
    const specialization = String(item.specialization || "").trim();
    const parts = {};
    fields.forEach((field) => { parts[field] = Number(item[field] ?? 0); });

    // Migrate legacy records only when the client did not send composite fields.
    // Explicit 0/0/0/0/0 is a valid admin setting and must never be overwritten.
    const hasCompositeFields = fields.some((field) => Object.prototype.hasOwnProperty.call(item, field));
    if (!hasCompositeFields && item.durationValue !== undefined && item.durationValue !== null) {
      const legacyUnit = String(item.durationUnit || "").trim().toLowerCase();
      const legacyField = ({ years: "durationYears", months: "durationMonths", days: "durationDays", hours: "durationHours", minutes: "durationMinutes" })[legacyUnit];
      if (legacyField) parts[legacyField] = Number(item.durationValue);
    }

    const numbers = fields.map((field) => parts[field]);
    if (!allowedCourses.includes(course) || !allowedCategories.includes(category) ||
        numbers.some((number) => !Number.isFinite(number) || number < 0)) {
      return { error: "Invalid duration. Enter non-negative numbers in Years, Months, Days, Hours or Minutes. Zero and decimal values are allowed; there is no maximum duration." };
    }
    if ((["B.Pharm", "M.Pharm", "PhD"].includes(course) && (!semester || year)) ||
        (["D.Pharm", "Pharm.D"].includes(course) && (!year || semester)) ||
        (course === "D.Pharm" && !["hindi", "english"].includes(language)) ||
        (course !== "D.Pharm" && language) ||
        (course === "M.Pharm" && !specialization) ||
        (course !== "M.Pharm" && specialization)) {
      return { error: `Invalid semester/year/language/specialization identity for ${course}` };
    }
    const key = [course, category, semester, year, language, specialization].join("::");
    if (seen.has(key)) return { error: "Duplicate duration identity found" };
    seen.add(key);
    value.push({ course, category, semester, year, language, specialization, ...parts, updatedAt: new Date() });
  }
  return { value };
};

router.get("/course-durations", adminAuth, async (req, res) => {
  try {
    const record = await CoursePrice.findOne().lean();
    let contentDurations = Array.isArray(record?.contentDurations) ? record.contentDurations : [];
    if (req.admin?.role !== "super_admin") {
      const allowed = req.admin?.permissions?.courses || [];
      contentDurations = contentDurations.filter((item) => allowed.includes(item.course));
    }
    return res.json({ success: true, contentDurations });
  } catch (error) {
    console.error("Course durations GET error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch course durations" });
  }
});

router.put("/course-durations", adminAuth, async (req, res) => {
  try {
    const normalized = normalizeContentDurations(req.body?.contentDurations);
    if (normalized.error) return res.status(400).json({ success: false, message: normalized.error });
    const allowed = req.admin?.permissions?.courses || [];
    const disallowed = normalized.value.find((item) => req.admin?.role !== "super_admin" && !allowed.includes(item.course));
    if (disallowed) return res.status(403).json({ success: false, message: `No permission to manage durations for ${disallowed.course}` });

    let record = await CoursePrice.findOne();
    if (!record) record = new CoursePrice();
    const existing = Array.isArray(record.contentDurations)
      ? record.contentDurations.map((entry) => typeof entry.toObject === "function" ? entry.toObject() : entry)
      : [];
    if (req.admin?.role === "super_admin") {
      record.contentDurations = normalized.value.map((item) => ({ ...item, updatedBy: req.admin?.id || null }));
    } else {
      const retained = existing.filter((item) => !allowed.includes(item.course));
      record.contentDurations = [...retained, ...normalized.value.map((item) => ({ ...item, updatedBy: req.admin?.id || null }))];
    }
    await record.save();
    const saved = Array.isArray(record.contentDurations) ? record.contentDurations.map((entry) => typeof entry.toObject === "function" ? entry.toObject() : entry) : [];
    return res.json({ success: true, message: "Course access durations updated successfully", contentDurations: req.admin?.role === "super_admin" ? saved : saved.filter((item) => allowed.includes(item.course)) });
  } catch (error) {
    console.error("Course durations PUT error:", error);
    return res.status(500).json({ success: false, message: "Failed to update course durations" });
  }
});

router.get("/course-prices", adminAuth, async (req, res) => {
  try {
    const record = await CoursePrice.findOne().lean();
    const stored = record?.prices;
    const storedObject = stored instanceof Map
      ? Object.fromEntries(stored)
      : (stored || {});
    const normalized = normalizeCoursePrices(storedObject);

    let contentPrices = Array.isArray(record?.contentPrices)
      ? record.contentPrices
      : [];

    if (req.admin?.role !== "super_admin") {
      const allowedCourses = req.admin?.permissions?.courses || [];
      contentPrices = contentPrices.filter((item) => allowedCourses.includes(item.course));
    }

    return res.json({
      success: true,
      prices: normalized,
      data: normalized,
      coursePrices: {
        "B.Pharm": normalized.BPharm,
        "D.Pharm": normalized.DPharm,
        "M.Pharm": normalized.MPharm,
        "Pharm.D": normalized.PharmD,
        PhD: normalized.PhD
      },
      contentPrices,
      interviewMaterial: req.admin?.role === "super_admin"
        ? (record?.interviewMaterial || { price: 99, discount: 0, accessType: "paid", isActive: true })
        : undefined
    });
  } catch (error) {
    console.error("Admin course prices GET error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch course prices"
    });
  }
});

router.put("/course-prices", adminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const legacyInput = body.prices || body.coursePrices || body;
    const legacyKeys = Object.keys(COURSE_PRICE_ALIASES).flatMap(
      (key) => COURSE_PRICE_ALIASES[key]
    );
    const hasLegacyInput = Boolean(body.prices || body.coursePrices) ||
      legacyKeys.some((key) => Object.prototype.hasOwnProperty.call(body, key));
    const normalized = hasLegacyInput ? normalizeCoursePrices(legacyInput) : null;

    let record = await CoursePrice.findOne();
    if (!record) record = new CoursePrice();

    // Preserve legacy course-wide prices when the request only updates the
    // new scoped contentPrices array.
    if (normalized) {
      if (record.prices && typeof record.prices.set === "function") {
        for (const [key, value] of Object.entries(normalized)) {
          record.prices.set(key, value);
        }
      } else {
        record.prices = normalized;
      }
    }
    const responsePrices = normalized || normalizeCoursePrices(
      record.prices instanceof Map
        ? Object.fromEntries(record.prices)
        : (record.prices || {})
    );

    // Interview Material has one global price for complete access. Only a
    // super-admin can change it; omitting the field leaves its current value intact.
    if (Object.prototype.hasOwnProperty.call(body, "interviewMaterial")) {
      if (req.admin?.role !== "super_admin") {
        return res.status(403).json({
          success: false,
          message: "Only super admin can manage Interview Material pricing"
        });
      }

      const input = body.interviewMaterial || {};
      const price = Number(input.price);
      const discount = Number(input.discount);
      const accessType = String(input.accessType || "paid").toLowerCase();
      const isActive = input.isActive !== false;

      if (!Number.isFinite(price) || price < 0 ||
          !Number.isFinite(discount) || discount < 0 || discount > 100 ||
          !["free", "paid"].includes(accessType)) {
        return res.status(400).json({
          success: false,
          message: "Interview Material price, discount or access type is invalid"
        });
      }

      record.interviewMaterial = {
        price: Math.round(price * 100) / 100,
        discount: Math.round(discount * 100) / 100,
        accessType,
        isActive,
        updatedAt: new Date(),
        updatedBy: req.admin?.id || null
      };
    }

    // New scoped prices are optional in legacy updates. If supplied, validate
    // the entire array before saving so a malformed request cannot partially
    // replace existing prices.
    if (Object.prototype.hasOwnProperty.call(body, "contentPrices")) {
      const normalizedContent = normalizeContentPrices(body.contentPrices);
      if (normalizedContent.error) {
        return res.status(400).json({
          success: false,
          message: normalizedContent.error
        });
      }

      const disallowed = normalizedContent.value.find(
        (item) => !adminCanManageContentPrice(req.admin, item)
      );

      if (disallowed) {
        return res.status(403).json({
          success: false,
          message: `No permission to manage prices for ${disallowed.course}`
        });
      }

      // A sub-admin can edit only permitted courses. Merge their submitted
      // items with the existing entries for courses outside their permission.
      if (req.admin?.role !== "super_admin") {
        const allowedCourses = req.admin?.permissions?.courses || [];
        const existing = Array.isArray(record.contentPrices)
          ? record.contentPrices.map((entry) => (
              typeof entry.toObject === "function" ? entry.toObject() : entry
            ))
          : [];
        record.contentPrices = [
          ...existing.filter((item) => !allowedCourses.includes(item.course)),
          ...normalizedContent.value
        ];
      } else {
        record.contentPrices = normalizedContent.value;
      }
    }

    if (req.admin?.id && mongoose.Types.ObjectId.isValid(String(req.admin.id))) {
      record.updatedBy = req.admin.id;
    }

    await record.save();

    const savedContentPrices = Array.isArray(record.contentPrices)
      ? record.contentPrices.map((entry) => (
          typeof entry.toObject === "function" ? entry.toObject() : entry
        ))
      : [];

    return res.json({
      success: true,
      message: "Course prices updated successfully",
      prices: responsePrices,
      data: responsePrices,
      contentPrices: req.admin?.role === "super_admin"
        ? savedContentPrices
        : savedContentPrices.filter((item) =>
            (req.admin?.permissions?.courses || []).includes(item.course)
          ),
      interviewMaterial: req.admin?.role === "super_admin"
        ? record.interviewMaterial
        : undefined
    });
  } catch (error) {
    console.error("Admin course prices PUT error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update course prices"
    });
  }
});

/* =========================================================
   NOTICES
========================================================= */

// Notice images are stored on the EC2 disk, not inside MongoDB.
// The existing server.js /uploads static route serves these files.
const NOTICE_UPLOAD_DIR = path.join(__dirname, "..", "uploads", "notices");
fs.mkdirSync(NOTICE_UPLOAD_DIR, { recursive: true });

const NOTICE_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif"
]);

const noticeImageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, NOTICE_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const extensionByMime = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif",
      "image/avif": ".avif"
    };
    const extension = extensionByMime[file.mimetype] || ".img";
    const uniqueName = `${new mongoose.Types.ObjectId()}-${Date.now()}${extension}`;
    cb(null, uniqueName);
  }
});

const noticeImageUpload = multer({
  storage: noticeImageStorage,
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!NOTICE_IMAGE_MIME_TYPES.has(file.mimetype)) {
      const error = new Error("Only JPG, PNG, WEBP, GIF and AVIF images are allowed");
      error.code = "NOTICE_IMAGE_TYPE";
      return cb(error);
    }
    return cb(null, true);
  }
});

// Notice API uses the existing Notice model fields:
// title, description, type, startDate, endDate, isActive, createdBy, readBy.
// The API accepts legacy AdminNotice fields (message, priority, active) too.

// Upload image separately. MongoDB stores only the resulting URL.
router.post("/notices/upload-image", adminAuth, (req, res) => {
  noticeImageUpload.single("image")(req, res, (uploadError) => {
    if (uploadError) {
      const tooLarge = uploadError.code === "LIMIT_FILE_SIZE";
      const invalidType = uploadError.code === "NOTICE_IMAGE_TYPE";
      return res.status(tooLarge || invalidType ? 400 : 500).json({
        success: false,
        message: tooLarge
          ? "Image must be 3 MB or smaller"
          : invalidType
            ? uploadError.message
            : "Image upload failed"
      });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please select an image" });
    }

    const configuredBaseUrl = String(process.env.API_BASE_URL || "").trim().replace(/\/$/, "");
    const forwardedProto = String(req.get("x-forwarded-proto") || "").split(",")[0].trim();
    const protocol = forwardedProto || req.protocol || "https";
    const baseUrl = configuredBaseUrl || `${protocol}://${req.get("host")}`;
    const imageUrl = `${baseUrl}/uploads/notices/${encodeURIComponent(req.file.filename)}`;

    return res.status(201).json({
      success: true,
      message: "Notice image uploaded successfully",
      imageUrl,
      url: imageUrl
    });
  });
});

router.get(
  "/notices",
  adminAuth,
  async (req, res) => {
    try {
      // Include readBy so the admin UI can show the actual read count.
      const notices = await Notice.find()
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        notices,
        data: notices
      });
    } catch (error) {
      console.error("Admin fetch notices error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch notices"
      });
    }
  }
);

router.post(
  "/notices",
  adminAuth,
  async (req, res) => {
    try {
      const title = String(req.body.title || "").trim();
      const description = String(req.body.description ?? req.body.message ?? "").trim();
      const typeMap = { normal: "info", important: "warning", urgent: "danger" };
      const requestedType = req.body.type || req.body.priority || "info";
      const type = typeMap[requestedType] || requestedType;
      const activeInput = req.body.isActive ?? req.body.active ?? true;
      const startDate = req.body.startDate ? new Date(req.body.startDate) : null;
      const endDate = req.body.endDate ? new Date(req.body.endDate) : null;
      const target = normalizeNoticeTarget(req.body.target);
      const imageUrl = normalizeNoticeImage(req.body.imageUrl);
      const linkUrl = normalizeNoticeLink(req.body.linkUrl);
      const linkText = String(req.body.linkText || "Open link").trim().slice(0, 60) || "Open link";

      if (!title) {
        return res.status(400).json({ success: false, message: "Notice title is required" });
      }
      if (title.length > 120) {
        return res.status(400).json({ success: false, message: "Notice title cannot exceed 120 characters" });
      }
      if (description.length > 5000) {
        return res.status(400).json({ success: false, message: "Notice message cannot exceed 5000 characters" });
      }
      if (!["info", "warning", "success", "danger"].includes(type)) {
        return res.status(400).json({ success: false, message: "Invalid notice type" });
      }
      if (target === null) {
        return res.status(400).json({ success: false, message: "Invalid notice target" });
      }
      if (req.body.imageUrl && imageUrl === null) {
        return res.status(400).json({ success: false, message: "Invalid image. Select a supported image up to 3 MB." });
      }
      if (String(req.body.linkUrl || "").trim() && linkUrl === null) {
        return res.status(400).json({ success: false, message: "Link must be a valid http:// or https:// URL" });
      }
      if (startDate && Number.isNaN(startDate.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid start date" });
      }
      if (endDate && Number.isNaN(endDate.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid end date" });
      }
      if (startDate && endDate && endDate < startDate) {
        return res.status(400).json({ success: false, message: "End date cannot be before start date" });
      }

      const notice = await Notice.create({
        title,
        description,
        type,
        startDate,
        endDate,
        isActive: normalizeNoticeActive(activeInput),
        imageUrl: imageUrl || "",
        linkUrl: linkUrl || "",
        linkText,
        target,
        createdBy: req.admin?.id || req.admin?._id || undefined
      });

      // Push delivery is best-effort: the saved notice remains successful
      // even if one or more browser push services are temporarily unavailable.
      await sendNoticePushNotifications(notice);

      return res.status(201).json({
        success: true,
        message: "Notice published successfully",
        notice,
        data: notice
      });
    } catch (error) {
      console.error("Admin create notice error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to publish notice",
        error: process.env.NODE_ENV === "development" ? error.message : undefined
      });
    }
  }
);

router.put(
  "/notices/:id",
  adminAuth,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ success: false, message: "Invalid notice ID" });
      }

      const title = String(req.body.title || "").trim();
      const description = String(req.body.description ?? req.body.message ?? "").trim();
      const typeMap = { normal: "info", important: "warning", urgent: "danger" };
      const requestedType = req.body.type || req.body.priority || "info";
      const type = typeMap[requestedType] || requestedType;
      const activeInput = req.body.isActive ?? req.body.active ?? true;
      const startDate = req.body.startDate ? new Date(req.body.startDate) : null;
      const endDate = req.body.endDate ? new Date(req.body.endDate) : null;
      const target = normalizeNoticeTarget(req.body.target);
      const imageWasProvided = Object.prototype.hasOwnProperty.call(req.body, "imageUrl");
      const imageUrl = imageWasProvided ? normalizeNoticeImage(req.body.imageUrl) : undefined;
      const linkUrl = normalizeNoticeLink(req.body.linkUrl);
      const linkText = String(req.body.linkText || "Open link").trim().slice(0, 60) || "Open link";

      if (!title) {
        return res.status(400).json({ success: false, message: "Notice title is required" });
      }
      if (title.length > 120) {
        return res.status(400).json({ success: false, message: "Notice title cannot exceed 120 characters" });
      }
      if (description.length > 5000) {
        return res.status(400).json({ success: false, message: "Notice message cannot exceed 5000 characters" });
      }
      if (!["info", "warning", "success", "danger"].includes(type)) {
        return res.status(400).json({ success: false, message: "Invalid notice type" });
      }
      if (target === null) {
        return res.status(400).json({ success: false, message: "Invalid notice target" });
      }
      if (imageWasProvided && String(req.body.imageUrl || "").trim() && imageUrl === null) {
        return res.status(400).json({ success: false, message: "Invalid image. Use a valid HTTP/HTTPS image URL or a supported Base64 image up to 3 MB." });
      }
      if (String(req.body.linkUrl || "").trim() && linkUrl === null) {
        return res.status(400).json({ success: false, message: "Link must be a valid http:// or https:// URL" });
      }
      if (startDate && Number.isNaN(startDate.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid start date" });
      }
      if (endDate && Number.isNaN(endDate.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid end date" });
      }
      if (startDate && endDate && endDate < startDate) {
        return res.status(400).json({ success: false, message: "End date cannot be before start date" });
      }

      // Preserve the existing image when an edit request omits imageUrl or
      // sends an empty string. A new image replaces it only when supplied.
      const updateFields = {
        title,
        description,
        type,
        startDate,
        endDate,
        isActive: normalizeNoticeActive(activeInput),
        linkUrl: linkUrl || "",
        linkText,
        target,
        updatedAt: new Date()
      };

      if (imageWasProvided) {
        updateFields.imageUrl = imageUrl || "";
      }

      const notice = await Notice.findByIdAndUpdate(
        id,
        { $set: updateFields },
        { new: true, runValidators: true }
      );

      if (!notice) {
        return res.status(404).json({ success: false, message: "Notice not found" });
      }

      return res.json({
        success: true,
        message: "Notice updated successfully",
        notice,
        data: notice
      });
    } catch (error) {
      console.error("Admin update notice error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to update notice",
        error: process.env.NODE_ENV === "development" ? error.message : undefined
      });
    }
  }
);

router.delete(
  "/notices/:id",
  adminAuth,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid notice ID"
        });
      }

      const deleted = await Notice.findByIdAndDelete(id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: "Notice not found"
        });
      }

      return res.json({
        success: true,
        message: "Notice deleted successfully"
      });
    } catch (error) {
      console.error("Admin delete notice error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete notice"
      });
    }
  }
);

/* =========================================================
   PAYMENT LIST
========================================================= */

router.get(
  "/payments",
  adminAuth,
  async (req, res) => {
    try {
      const payments =
        await Payment.find()
          .sort({
            createdAt: -1
          });

      return res.json({
        success: true,
        data: payments
      });

    } catch (error) {
      console.error(
        "Payments error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to fetch payments"
      });
    }
  }
);

/* =========================================================
   PAYMENT BY ID
========================================================= */

router.get(
  "/payments/:id",
  adminAuth,
  async (req, res) => {
    try {
      const {
        id
      } = req.params;

      if (
        !mongoose.Types.ObjectId.isValid(
          id
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid payment ID"
        });
      }

      const payment =
        await Payment.findById(id);

      if (!payment) {
        return res.status(404).json({
          success: false,
          message:
            "Payment not found"
        });
      }

      return res.json({
        success: true,
        data: payment
      });

    } catch (error) {
      console.error(
        "Payment error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Failed to fetch payment"
      });
    }
  }
);

/* =========================================================
   HEALTH CHECK
========================================================= */

router.get(
  "/health",
  async (req, res) => {
    try {
      return res.json({
        success: true,

        status: "ok",

        database:
          mongoose.connection.readyState ===
          1
            ? "connected"
            : "disconnected",

        timestamp:
          new Date().toISOString()
      });

    } catch (error) {
      return res.status(500).json({
        success: false,
        status: "error"
      });
    }
  }
);

/* =========================================================
   CONTENT MODEL HELPER
========================================================= */

const getContentModel = (
  type
) => {
  const normalized =
    String(type || "")
      .toLowerCase()
      .trim();

  if (
    normalized === "note" ||
    normalized === "notes"
  ) {
    return Note;
  }

  if (
    normalized === "video" ||
    normalized === "videos"
  ) {
    return Video;
  }

  if (
    normalized === "paper" ||
    normalized === "papers"
  ) {
    return Paper;
  }

  if (
    normalized === "paidpdf" ||
    normalized === "paid-pdf" ||
    normalized === "paid-pdfs" ||
    normalized === "pdf"
  ) {
    return PaidPDF;
  }

  return null;
};

/* =========================================================
   PUBLIC DIRECT FILES
   Exam Crash Course + PYQs
   NO semester / subject / unit / year / language
========================================================= */

router.get(
  "/public/direct-files",
  async (req, res) => {
    try {
      const course = String(req.query.course || "").trim();
      const category = String(req.query.category || "").trim();

      if (!course) {
        return res.status(400).json({
          success: false,
          message: "Course is required"
        });
      }

      if (
        !["Exam Crash Course", "PYQs"].includes(category)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Category must be Exam Crash Course or PYQs"
        });
      }

      const items = await Note.find({
        course: {
          $regex:
            `^${course.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i"
        },
        category: {
          $regex:
            `^${category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i"
        },
        isDirectFile: true
      })
        .select(
          "-fileData -filePath"
        )
        .sort({
          createdAt: -1
        })
        .lean();

      return res.json({
        success: true,
        data: items,
        count: items.length
      });
    } catch (error) {
      console.error(
        "Public direct files error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to fetch direct files"
      });
    }
  }
);

/* =========================================================
   SEND STORED FILE
========================================================= */

const sendStoredFile = async (
  req,
  res,
  disposition
) => {
  try {
    const {
      type,
      id
    } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(
        id
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid document ID"
      });
    }

    const Model =
      getContentModel(type);

    if (!Model) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid content type"
      });
    }

    const item =
      await Model.findById(id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message:
          "File not found"
      });
    }

    const safeFileName =
      String(
        item.fileName ||
        "document.pdf"
      )
        .replace(
          /[\r\n"]/g,
          ""
        )
        .trim() ||
      "document.pdf";

    // Save a download record only for actual downloads, never previews.
    // File delivery should continue even if history persistence fails.
    const recordUserDownload = async () => {
      if (disposition !== "attachment") return;

      try {
        if (typeof item.incrementDownloads === "function") {
          await item.incrementDownloads();
        } else {
          item.downloadCount = Number(item.downloadCount || 0) + 1;
          await item.save();
        }

        if (req.user?.type !== "user") return;

        const userId = req.user.id || req.user._id || req.user.userId;
        if (!userId) {
          console.warn("Download history skipped: authenticated user ID missing");
          return;
        }

        const user = await User.findById(userId);
        if (!user) {
          console.warn("Download history skipped: user not found", userId);
          return;
        }

        if (!Array.isArray(user.downloadHistory)) user.downloadHistory = [];

        // Never guess a purchase from the number of active purchases.
        // The access middleware has already identified the exact purchase.
        const linkedPurchaseId = req.coursePurchaseId || null;
        const linkedContentKey = String(req.courseContentKey || "").trim();

        user.downloadHistory.push({
          productId: item._id,
          purchaseId: linkedPurchaseId,
          contentKey: linkedContentKey,
          productTitle: item.title || safeFileName,
          productType: type,
          downloadedAt: new Date()
        });

        await user.save();
        console.log(`Download history saved for user ${userId}: ${item.title || safeFileName}`);
      } catch (historyError) {
        console.error("Download history/count update failed:", historyError);
      }
    };

    // Disk-backed files are served from the private upload directory.
    // Older deployments may have saved an absolute path using a different
    // process working directory. In that case, safely retry the stored
    // basename inside the current private upload directory.
    if (item.filePath) {
      const allowedRoot = path.resolve(DIRECT_UPLOAD_DIR);
      const allowedPrefix = `${allowedRoot}${path.sep}`;
      const rawStoredPath = String(item.filePath);
      const resolvedStoredPath = path.resolve(rawStoredPath);
      const storedBaseName = path.basename(rawStoredPath);

      const candidates = [];
      if (
        resolvedStoredPath.startsWith(allowedPrefix) &&
        resolvedStoredPath !== allowedRoot
      ) {
        candidates.push(resolvedStoredPath);
      }

      // Basename-only recovery is constrained to DIRECT_UPLOAD_DIR and
      // cannot traverse outside that directory.
      if (
        storedBaseName &&
        storedBaseName !== "." &&
        storedBaseName !== ".." &&
        !storedBaseName.includes(path.sep)
      ) {
        const recoveredPath = path.resolve(allowedRoot, storedBaseName);
        if (
          recoveredPath.startsWith(allowedPrefix) &&
          !candidates.includes(recoveredPath)
        ) {
          candidates.push(recoveredPath);
        }
      }

      let resolvedPath = candidates.find((candidate) => {
        try {
          return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
        } catch (_error) {
          return false;
        }
      });

      if (!resolvedPath) {
        // Preserve legacy Base64 records if a disk copy is unavailable.
        if (!item.fileData) {
          console.error("Preview file missing:", {
            type,
            id: String(item._id),
            storedPath: rawStoredPath,
            uploadDirectory: allowedRoot
          });
          return res.status(404).json({
            success: false,
            code: "PHYSICAL_FILE_NOT_FOUND",
            message: "The database record exists, but its physical file is missing. Please re-upload this file.",
            type,
            id: String(item._id)
          });
        }
      } else {
        let stat;
        try {
          stat = await fs.promises.stat(resolvedPath);
        } catch (statError) {
          console.error("Stored file stat error:", statError);
          return res.status(500).json({
            success: false,
            code: "FILE_STAT_FAILED",
            message: "Unable to read stored file"
          });
        }

        if (!stat.isFile()) {
          return res.status(404).json({
            success: false,
            code: "STORED_PATH_NOT_FILE",
            message: "Stored path is not a file"
          });
        }

        const mimeType = item.fileType || "application/octet-stream";
        res.setHeader("Content-Type", mimeType);
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader(
          "Access-Control-Expose-Headers",
          "Accept-Ranges, Content-Range, Content-Length, Content-Disposition"
        );
        res.setHeader(
          "Content-Disposition",
          `${disposition}; filename*=UTF-8''${encodeURIComponent(safeFileName)}`
        );
        res.setHeader("Cache-Control", "private, no-store");

        let range = null;
        const rangeHeader = req.headers.range;
        if (rangeHeader) {
          const match = String(rangeHeader).match(/^bytes=(\d*)-(\d*)$/);
          if (!match || (!match[1] && !match[2])) {
            res.setHeader("Content-Range", `bytes */${stat.size}`);
            return res.status(416).end();
          }

          let rangeStart = match[1] ? Number(match[1]) : null;
          let rangeEnd = match[2] ? Number(match[2]) : null;

          if (rangeStart === null) {
            const suffixLength = rangeEnd;
            if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
              res.setHeader("Content-Range", `bytes */${stat.size}`);
              return res.status(416).end();
            }
            rangeStart = Math.max(stat.size - suffixLength, 0);
            rangeEnd = stat.size - 1;
          } else {
            if (
              !Number.isSafeInteger(rangeStart) ||
              rangeStart < 0 ||
              rangeStart >= stat.size
            ) {
              res.setHeader("Content-Range", `bytes */${stat.size}`);
              return res.status(416).end();
            }
            if (rangeEnd === null) rangeEnd = stat.size - 1;
            if (
              !Number.isSafeInteger(rangeEnd) ||
              rangeEnd < rangeStart
            ) {
              res.setHeader("Content-Range", `bytes */${stat.size}`);
              return res.status(416).end();
            }
            rangeEnd = Math.min(rangeEnd, stat.size - 1);
          }

          range = { start: rangeStart, end: rangeEnd };
          res.status(206);
          res.setHeader(
            "Content-Range",
            `bytes ${rangeStart}-${rangeEnd}/${stat.size}`
          );
          res.setHeader("Content-Length", rangeEnd - rangeStart + 1);
        } else {
          res.status(200);
          res.setHeader("Content-Length", stat.size);
        }

        await recordUserDownload();

        const fileStream = fs.createReadStream(resolvedPath, range || {});
        fileStream.on("error", (streamError) => {
          console.error("Stored file stream error:", streamError);
          if (!res.headersSent) {
            res.status(500).json({
              success: false,
              code: "FILE_STREAM_FAILED",
              message: "Failed to stream stored file"
            });
          } else {
            res.destroy(streamError);
          }
        });
        return fileStream.pipe(res);
      }
    }

    // Legacy Notes / existing small files remain unchanged.
    if (
      !item.fileData
    ) {
      return res.status(404).json({
        success: false,
        message:
          "File data not found"
      });
    }

    const rawData =
      String(item.fileData);

    const match =
      rawData.match(
        /^data:([^;]+);base64,(.+)$/
      );

    if (!match) {
      return res.status(500).json({
        success: false,
        message:
          "Stored file data is invalid"
      });
    }

    const mimeType =
      match[1] ||
      item.fileType ||
      "application/pdf";

    const buffer =
      Buffer.from(
        match[2],
        "base64"
      );

    res.setHeader(
      "Content-Type",
      mimeType
    );

    res.setHeader(
      "Content-Length",
      buffer.length
    );

    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${safeFileName}"`
    );

    await recordUserDownload();

    return res.end(buffer);

  } catch (error) {
    console.error(
      "Public file error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to load file"
    });
  }
};


/* =========================================================
   B.PHARM SEMESTER SAMPLE PREVIEW
   Public sample endpoint: only the first two original pages are returned.
   All later pages are replaced with locked placeholder pages, so the
   original full PDF is never delivered by this preview endpoint.
   Existing preview/download/payment routes remain unchanged.
========================================================= */

router.get("/public/semester-sample/:semester", async (req, res) => {
  try {
    const selectedNumber = Number(req.params.semester);
    const course = String(req.query.course || "B.Pharm").trim();
    const category = String(req.query.category || "").trim();
    const subject = String(req.query.subject || "").trim();
    const language = String(req.query.language || "").trim();

    const isBPharm = /^B\.Pharm$/i.test(course);
    const isDPharm = /^D\.Pharm$/i.test(course);

    if (!Number.isInteger(selectedNumber) || selectedNumber < 1 || selectedNumber > (isDPharm ? 2 : 8)) {
      return res.status(400).json({ success: false, message: "Invalid semester/year" });
    }
    if (!isBPharm && !isDPharm) {
      return res.status(400).json({ success: false, message: "Unsupported course" });
    }
    if (!["Notes", "Exam Crash Course", "PYQs"].includes(category)) {
      return res.status(400).json({ success: false, message: "Invalid preview category" });
    }

    const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = (value) => ({ $regex: `^${escapeRegex(value)}$`, $options: "i" });

    const query = {
      course: exactRegex(course),
      category: exactRegex(category)
    };

    if (isBPharm) {
      query.semester = selectedNumber;
      if (category === "Notes") {
        if (!subject || subject.length > 200) {
          return res.status(400).json({ success: false, message: "Valid subject is required" });
        }
        query.subject = exactRegex(subject);
        query.unit = 1;
      } else {
        query.isDirectFile = true;
      }
    } else {
      const yearLabel = selectedNumber === 1 ? "1st Year" : "2nd Year";
      const yearValues = selectedNumber === 1
        ? ["1st Year", "1", "Year 1", 1]
        : ["2nd Year", "2", "Year 2", 2];

      query.$and = [{
        $or: [
          { year: { $in: yearValues } },
          { semester: selectedNumber }
        ]
      }];

      if (category === "Notes") {
        if (!subject || subject.length > 200) {
          return res.status(400).json({ success: false, message: "First subject is required for Notes preview" });
        }
        if (!["Hindi", "English"].some((value) => value.toLowerCase() === language.toLowerCase())) {
          return res.status(400).json({ success: false, message: "Language is required" });
        }
        query.subject = exactRegex(subject);
        query.unit = 1;
        query.language = exactRegex(language);
      } else {
        query.isDirectFile = true;
        if (language) query.language = exactRegex(language);
      }
    }

    let note = await Note.findOne(query).sort({ createdAt: 1, _id: 1 });

    // Subject names in older uploads may differ slightly from the frontend
    // subject catalogue. If exact Notes lookup misses, use the first Unit-1
    // Notes file for the same course and semester/year (and D.Pharm language).
    if (!note && category === "Notes") {
      const fallbackQuery = {
        course: exactRegex(course),
        category: exactRegex(category),
        unit: 1,
      };
      if (isBPharm) {
        fallbackQuery.semester = selectedNumber;
      } else {
        fallbackQuery.$and = [{ $or: [
          { year: { $in: selectedNumber === 1 ? ["1st Year", "1", "Year 1", 1] : ["2nd Year", "2", "Year 2", 2] } },
          { semester: selectedNumber }
        ] }];
        if (language) fallbackQuery.language = exactRegex(language);
      }
      note = await Note.findOne(fallbackQuery).sort({ createdAt: 1, _id: 1 });
    }

    if (!note) {
      return res.status(404).json({
        success: false,
        code: "SAMPLE_CONTENT_NOT_FOUND",
        message: `No uploaded ${category} sample was found for ${course} ${isBPharm ? `Semester ${selectedNumber}` : `Year ${selectedNumber}`}. Check that the file is uploaded under this exact branch and category.`
      });
    }

    let originalBuffer;
    let storedMime = String(note.fileType || "").split(";")[0].trim().toLowerCase();
    let fileName = String(note.fileName || `sample-${selectedNumber}`);

    if (note.filePath) {
      const resolvedPath = resolveDirectUploadPath(note.filePath);
      if (!resolvedPath) {
        return res.status(404).json({
          success: false,
          code: "SAMPLE_PHYSICAL_FILE_NOT_FOUND",
          message: "The sample record exists, but its uploaded file is missing from the server. Re-upload this file from Admin."
        });
      }
      originalBuffer = await fs.promises.readFile(resolvedPath);
    } else {
      // Notes uploaded by the admin are stored as a data URL. Older records may
      // contain raw base64, whitespace, or a data URL with extra parameters.
      const rawValue = note.fileData;
      let rawData = "";
      if (typeof rawValue === "string") {
        rawData = rawValue.trim();
      } else if (Buffer.isBuffer(rawValue)) {
        originalBuffer = Buffer.from(rawValue);
      } else if (rawValue && rawValue.buffer) {
        originalBuffer = Buffer.from(rawValue.buffer);
      }

      if (!originalBuffer) {
        const dataUrlMatch = rawData.match(/^data:([^;,]+)(?:;[^,]*)?;base64,([\s\S]*)$/i);
        if (dataUrlMatch) {
          storedMime = dataUrlMatch[1].toLowerCase();
          rawData = dataUrlMatch[2];
        }
        // Base64 is whitespace-insensitive for these stored uploads.
        const compactBase64 = rawData.replace(/[\r\n\t ]/g, "");
        if (compactBase64) {
          originalBuffer = Buffer.from(compactBase64, "base64");
        }
      }
    }

    if (!originalBuffer || !originalBuffer.length) {
      return res.status(404).json({ success: false, message: "Sample file is empty or could not be decoded" });
    }

    const ext = path.extname(fileName).toLowerCase();
    const mimeByExtension = {
      ".pdf": "application/pdf",
      ".txt": "text/plain",
      ".json": "application/json",
      ".js": "text/plain",
      ".jsx": "text/plain",
      ".ts": "text/plain",
      ".tsx": "text/plain",
      ".css": "text/plain",
      ".html": "text/plain",
      ".xml": "text/plain",
      ".csv": "text/csv",
      ".md": "text/markdown",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".svg": "image/svg+xml",
      ".mp3": "audio/mpeg",
      ".wav": "audio/wav",
      ".ogg": "audio/ogg",
      ".m4a": "audio/mp4",
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".mov": "video/quicktime",
      ".doc": "application/msword",
      ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".xls": "application/vnd.ms-excel",
      ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ".ppt": "application/vnd.ms-powerpoint",
      ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ".zip": "application/zip"
    };
    const mime = mimeByExtension[ext] || storedMime || "application/octet-stream";
    const isPdfExpected = mime === "application/pdf" || ext === ".pdf" || storedMime === "application/pdf";
    let safeName = String(fileName || `sample-${selectedNumber}`).replace(/[\r\n"]/g, "_");
    if (isPdfExpected && !/\.pdf$/i.test(safeName)) safeName += ".pdf";

    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Preview-File-Name", encodeURIComponent(safeName));

    // Detect PDF by its real file signature, not only the uploaded MIME type
    // or filename. Some stored PDFs contain a short BOM/whitespace prefix.
    const pdfSignature = Buffer.from("%PDF-");
    const pdfSignatureOffset = originalBuffer.indexOf(pdfSignature, 0, "ascii");
    const isPdfBytes = pdfSignatureOffset >= 0 && pdfSignatureOffset <= 1024;

    if (isPdfExpected && !isPdfBytes) {
      console.error("Invalid stored PDF sample:", {
        noteId: String(note._id), fileName, storedMime, mime,
        byteLength: originalBuffer.length,
        firstBytesHex: originalBuffer.subarray(0, 24).toString("hex")
      });
      return res.status(415).json({
        success: false,
        message: "Stored sample is marked as PDF but its file data is not a valid PDF. Re-upload the original PDF from Admin."
      });
    }

    if (isPdfBytes) {
      // Remove harmless leading bytes before passing the PDF to pdf-lib.
      if (pdfSignatureOffset > 0) originalBuffer = originalBuffer.subarray(pdfSignatureOffset);
      let originalPdf;
      try {
        originalPdf = await PDFDocument.load(originalBuffer, { ignoreEncryption: false, throwOnInvalidObject: true });
      } catch (pdfError) {
        console.error("Could not parse stored sample PDF:", String(note._id), pdfError);
        return res.status(415).json({
          success: false,
          message: "Stored PDF is damaged or incomplete. Please re-upload the original PDF from Admin."
        });
      }
      const totalPages = originalPdf.getPageCount();
      if (totalPages < 1) return res.status(400).json({ success: false, message: "PDF has no pages" });

      const previewPdf = await PDFDocument.create();
      const visiblePageCount = Math.min(2, totalPages);
      const copiedPages = await previewPdf.copyPages(originalPdf, Array.from({ length: visiblePageCount }, (_, index) => index));
      copiedPages.forEach((page) => previewPdf.addPage(page));
      const font = await previewPdf.embedFont(StandardFonts.HelveticaBold);

      for (let pageIndex = visiblePageCount; pageIndex < totalPages; pageIndex += 1) {
        const { width, height } = originalPdf.getPage(pageIndex).getSize();
        const page = previewPdf.addPage([width, height]);
        page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.94, 0.95, 0.98) });
        const heading = "CONTENT LOCKED";
        const subheading = "Unlock Full PDF to view this page";
        page.drawText(heading, {
          x: Math.max(30, (width - font.widthOfTextAtSize(heading, 22)) / 2),
          y: height / 2 + 14, size: 22, font, color: rgb(0.30, 0.34, 0.44)
        });
        page.drawText(subheading, {
          x: Math.max(30, (width - font.widthOfTextAtSize(subheading, 12)) / 2),
          y: height / 2 - 16, size: 12, font, color: rgb(0.43, 0.46, 0.54)
        });
      }

      const previewBytes = await previewPdf.save();
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
      res.setHeader("X-Preview-Pages", String(visiblePageCount));
      res.setHeader("X-Total-Pages", String(totalPages));
      return res.send(Buffer.from(previewBytes));
    }

    if (mime.startsWith("image/")) {
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
      return res.send(originalBuffer);
    }

    if (mime.startsWith("audio/") || mime.startsWith("video/")) {
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
      return res.send(originalBuffer);
    }

    const textExtensions = [".txt", ".json", ".js", ".jsx", ".ts", ".tsx", ".css", ".html", ".xml", ".csv", ".md"];
    if (textExtensions.includes(ext) || mime.startsWith("text/") || mime === "application/json") {
      const textPreview = originalBuffer.toString("utf8").slice(0, 20000);
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", `inline; filename="${safeName}.preview.txt"`);
      return res.send(textPreview);
    }

    // Formats that browsers cannot render consistently (DOCX, XLSX, PPTX, ZIP, etc.)
    // are still returned as the original file. The frontend offers Open File and Download.
    // The device may open the file in an installed compatible application.
    res.setHeader("Content-Type", mime);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("X-Preview-Download-Only", "true");
    return res.send(originalBuffer);
  } catch (error) {
    console.error("Semester/year sample preview error:", error);
    return res.status(500).json({ success: false, message: "Unable to generate sample preview" });
  }
});

/* =========================================================
   PUBLIC M.PHARM SEMESTER SAMPLE PREVIEW
   Uses the selected specialization only; does not grant paid access.
   First two original PDF pages remain visible and later pages are locked.
========================================================= */
router.get("/public/mpharm-semester-sample/:semester", async (req, res) => {
  try {
    const semester = Number(req.params.semester);
    const category = String(req.query.category || "").trim();
    const specialization = String(req.query.specialization || req.query.mpharmBranch || "").trim();
    const subject = String(req.query.subject || "").trim();

    if (!Number.isInteger(semester) || semester < 1 || semester > 4 ||
        !["Notes", "Exam Crash Course", "PYQs"].includes(category) || !specialization) {
      return res.status(400).json({ success: false, message: "Invalid M.Pharm sample request" });
    }

    const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = (value) => ({ $regex: `^${escapeRegex(value)}$`, $options: "i" });
    const filter = {
      course: exactRegex("M.Pharm"),
      category: exactRegex(category),
      semester,
      $or: [
        { mpharmBranch: exactRegex(specialization) },
        { $and: [
          { $or: [{ mpharmBranch: "" }, { mpharmBranch: { $exists: false } }, { mpharmBranch: null }] },
          { branch: exactRegex(specialization) }
        ] }
      ]
    };

    if (category === "Notes") {
      if (!subject) return res.status(400).json({ success: false, message: "Subject is required for M.Pharm Notes sample" });
      filter.subject = exactRegex(subject);
      filter.unit = 1;
    } else {
      filter.isDirectFile = true;
    }

    let material = await Note.findOne(filter).sort({ createdAt: 1, _id: 1 });
    if (!material && category === "Notes") {
      const fallbackFilter = { ...filter };
      delete fallbackFilter.subject;
      material = await Note.findOne(fallbackFilter).sort({ createdAt: 1, _id: 1 });
    }
    if (!material) return res.status(404).json({ success: false, code: "SAMPLE_CONTENT_NOT_FOUND", message: "M.Pharm sample not found. Verify the specialization, semester and uploaded category." });

    let sourceBuffer;
    if (material.filePath) {
      const diskPath = resolveDirectUploadPath(material.filePath);
      if (!diskPath) return res.status(404).json({ success: false, code: "SAMPLE_PHYSICAL_FILE_NOT_FOUND", message: "M.Pharm sample file is missing on server. Re-upload it from Admin." });
      sourceBuffer = await fs.promises.readFile(diskPath);
    } else if (material.fileData) {
      const raw = Buffer.isBuffer(material.fileData) ? material.fileData.toString("utf8") : String(material.fileData);
      const match = raw.trim().match(/^data:([^;,]+)(?:;[^,]*)?;base64,([\s\S]*)$/i);
      const encoded = match ? match[2] : raw.trim();
      sourceBuffer = Buffer.from(encoded.replace(/[\r\n\t ]/g, ""), "base64");
    }

    if (!sourceBuffer?.length) return res.status(404).json({ success: false, message: "M.Pharm sample file data is empty" });
    const signatureOffset = sourceBuffer.indexOf(Buffer.from("%PDF-"), 0, "ascii");
    if (signatureOffset < 0 || signatureOffset > 1024) {
      return res.status(415).json({ success: false, message: "M.Pharm sample preview currently requires a valid PDF. Use the protected file preview for other formats." });
    }
    if (signatureOffset) sourceBuffer = sourceBuffer.subarray(signatureOffset);

    const sourcePdf = await PDFDocument.load(sourceBuffer);
    const sourcePages = sourcePdf.getPages();
    if (!sourcePages.length) return res.status(400).json({ success: false, message: "M.Pharm PDF has no pages" });

    const outputPdf = await PDFDocument.create();
    const visibleCount = Math.min(2, sourcePages.length);
    const copied = await outputPdf.copyPages(sourcePdf, sourcePages.slice(0, visibleCount));
    copied.forEach((page) => outputPdf.addPage(page));
    const regular = await outputPdf.embedFont(StandardFonts.Helvetica);
    const bold = await outputPdf.embedFont(StandardFonts.HelveticaBold);
    for (let i = visibleCount; i < sourcePages.length; i += 1) {
      const { width, height } = sourcePages[i].getSize();
      const page = outputPdf.addPage([width, height]);
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.94, 0.95, 0.98) });
      const heading = "CONTENT LOCKED";
      const subheading = "Unlock this semester to view the full PDF";
      page.drawText(heading, { x: Math.max(24, (width - bold.widthOfTextAtSize(heading, 22)) / 2), y: height / 2 + 12, size: 22, font: bold, color: rgb(0.30, 0.34, 0.44) });
      page.drawText(subheading, { x: Math.max(24, (width - regular.widthOfTextAtSize(subheading, 11)) / 2), y: height / 2 - 14, size: 11, font: regular, color: rgb(0.43, 0.46, 0.54) });
    }

    const output = Buffer.from(await outputPdf.save());
    const safeName = String(material.fileName || `MPharm-${semester}-Sample.pdf`).replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", output.length);
    res.setHeader("Content-Disposition", `inline; filename="${safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`}"`);
    res.setHeader("X-Preview-File-Name", encodeURIComponent(safeName));
    res.setHeader("Access-Control-Expose-Headers", "X-Preview-File-Name");
    res.setHeader("Cache-Control", "no-store");
    return res.end(output);
  } catch (error) {
    console.error("M.Pharm semester sample preview error:", error);
    return res.status(500).json({ success: false, message: "Failed to create M.Pharm sample preview" });
  }
});

/* =========================================================
   PUBLIC PhD SEMESTER SAMPLE PREVIEW
   Public sample only; full preview/download remain protected.
========================================================= */
router.get("/public/phd-semester-sample/:semester", async (req, res) => {
  try {
    const semester = Number(req.params.semester);
    const category = String(req.query.category || "").trim();
    const subject = String(req.query.subject || "").trim();
    if (!Number.isInteger(semester) || semester < 1 || semester > 6 ||
        !["Notes", "Exam Crash Course", "PYQs"].includes(category)) {
      return res.status(400).json({ success: false, message: "Invalid PhD sample request" });
    }
    const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = (value) => ({ $regex: `^${escapeRegex(value)}$`, $options: "i" });
    const filter = { course: exactRegex("PhD"), category: exactRegex(category), semester };
    if (category === "Notes") {
      if (!subject) return res.status(400).json({ success: false, message: "Subject is required for PhD Notes sample" });
      filter.subject = exactRegex(subject);
      filter.unit = 1;
    } else {
      filter.isDirectFile = true;
    }
    let material = await Note.findOne(filter).sort({ createdAt: 1, _id: 1 });
    if (!material && category === "Notes") {
      const fallbackFilter = { ...filter };
      delete fallbackFilter.subject;
      material = await Note.findOne(fallbackFilter).sort({ createdAt: 1, _id: 1 });
    }
    if (!material) return res.status(404).json({ success: false, code: "SAMPLE_CONTENT_NOT_FOUND", message: "PhD sample file not found. Verify the semester and uploaded category." });
    let sourceBuffer;
    if (material.filePath) {
      const diskPath = resolveDirectUploadPath(material.filePath);
      if (!diskPath) return res.status(404).json({ success: false, code: "SAMPLE_PHYSICAL_FILE_NOT_FOUND", message: "PhD sample file is missing on server. Re-upload it from Admin." });
      sourceBuffer = await fs.promises.readFile(diskPath);
    } else if (material.fileData) {
      const raw = Buffer.isBuffer(material.fileData) ? material.fileData.toString("utf8") : String(material.fileData);
      const match = raw.trim().match(/^data:([^;,]+)(?:;[^,]*)?;base64,([\s\S]*)$/i);
      sourceBuffer = Buffer.from((match ? match[2] : raw).replace(/[\r\n\t ]/g, ""), "base64");
    }
    if (!sourceBuffer?.length) return res.status(404).json({ success: false, message: "PhD sample file data is empty" });
    const signatureOffset = sourceBuffer.indexOf(Buffer.from("%PDF-"), 0, "ascii");
    if (signatureOffset < 0 || signatureOffset > 1024) return res.status(415).json({ success: false, message: "PhD sample preview currently requires a valid PDF" });
    if (signatureOffset) sourceBuffer = sourceBuffer.subarray(signatureOffset);
    const sourcePdf = await PDFDocument.load(sourceBuffer);
    const sourcePages = sourcePdf.getPages();
    if (!sourcePages.length) return res.status(400).json({ success: false, message: "PhD PDF has no pages" });
    const outputPdf = await PDFDocument.create();
    const visibleCount = Math.min(2, sourcePages.length);
    const copied = await outputPdf.copyPages(sourcePdf, sourcePages.slice(0, visibleCount));
    copied.forEach((page) => outputPdf.addPage(page));
    const regular = await outputPdf.embedFont(StandardFonts.Helvetica);
    const bold = await outputPdf.embedFont(StandardFonts.HelveticaBold);
    for (let i = visibleCount; i < sourcePages.length; i += 1) {
      const { width, height } = sourcePages[i].getSize();
      const page = outputPdf.addPage([width, height]);
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.94, 0.95, 0.98) });
      const heading = "CONTENT LOCKED";
      const subheading = "Unlock this semester to view the full PDF";
      page.drawText(heading, { x: Math.max(24, (width - bold.widthOfTextAtSize(heading, 22)) / 2), y: height / 2 + 12, size: 22, font: bold, color: rgb(0.30, 0.34, 0.44) });
      page.drawText(subheading, { x: Math.max(24, (width - regular.widthOfTextAtSize(subheading, 11)) / 2), y: height / 2 - 14, size: 11, font: regular, color: rgb(0.43, 0.46, 0.54) });
    }
    const output = Buffer.from(await outputPdf.save());
    const safeName = String(material.fileName || `PhD-${semester}-Sample.pdf`).replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", output.length);
    res.setHeader("Content-Disposition", `inline; filename="${safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`}"`);
    res.setHeader("X-Preview-File-Name", encodeURIComponent(safeName));
    res.setHeader("Access-Control-Expose-Headers", "X-Preview-File-Name");
    res.setHeader("Cache-Control", "no-store");
    return res.end(output);
  } catch (error) {
    console.error("PhD semester sample preview error:", error);
    return res.status(500).json({ success: false, message: "Failed to create PhD sample preview" });
  }
});

/* =========================================================
   PUBLIC PHARM.D YEAR SAMPLE PREVIEW
   First 2 PDF pages are visible; remaining pages are locked placeholders.
   Public sample only: does not grant paid content access.
========================================================= */
router.get("/public/pharmd-year-sample/:year", async (req, res) => {
  try {
    const year = Number(req.params.year);
    const category = String(req.query.category || "").trim();
    const subject = String(req.query.subject || "").trim();
    if (!Number.isInteger(year) || year < 1 || year > 6 ||
        !["Notes", "Exam Crash Course", "PYQs"].includes(category)) {
      return res.status(400).json({ success: false, message: "Invalid Pharm.D sample request" });
    }

    const yearValues = [String(year), year, `${year} Year`, `Year ${year}`,
      year === 1 ? "1st Year" : year === 2 ? "2nd Year" : year === 3 ? "3rd Year" : `${year}th Year`];
    const filter = {
      course: { $regex: /^Pharm\.D$/i },
      category: { $regex: `^${category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      $or: [{ year: { $in: yearValues } }, { semester: year }]
    };
    if (category === "Notes") {
      if (!subject) return res.status(400).json({ success: false, message: "Subject is required for Notes sample" });
      filter.subject = { $regex: `^${subject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" };
      filter.unit = 1;
    } else {
      filter.isDirectFile = true;
    }

    let material = await Note.findOne(filter).sort({ createdAt: 1, _id: 1 });
    if (!material && category === "Notes") {
      const fallbackFilter = { ...filter };
      delete fallbackFilter.subject;
      material = await Note.findOne(fallbackFilter).sort({ createdAt: 1, _id: 1 });
    }
    if (!material) return res.status(404).json({ success: false, code: "SAMPLE_CONTENT_NOT_FOUND", message: "Pharm.D sample not found. Verify the year and uploaded category." });

    let sourceBuffer;
    if (material.filePath) {
      const resolved = resolveDirectUploadPath(material.filePath);
      if (!resolved) return res.status(404).json({ success: false, code: "SAMPLE_PHYSICAL_FILE_NOT_FOUND", message: "Pharm.D sample file is missing on server. Re-upload it from Admin." });
      sourceBuffer = await fs.promises.readFile(resolved);
    } else if (material.fileData) {
      const match = String(material.fileData).match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return res.status(415).json({ success: false, message: "Sample file format unsupported" });
      sourceBuffer = Buffer.from(match[2], "base64");
    } else {
      return res.status(404).json({ success: false, message: "Sample file data missing" });
    }

    const mime = String(material.fileType || "").toLowerCase();
    const name = String(material.fileName || "").toLowerCase();
    if (!mime.includes("pdf") && !name.endsWith(".pdf")) {
      return res.status(415).json({ success: false, message: "Sample preview currently supports PDF files only" });
    }

    const sourcePdf = await PDFDocument.load(sourceBuffer);
    const outputPdf = await PDFDocument.create();
    const pages = sourcePdf.getPages();
    const visibleCount = Math.min(2, pages.length);
    const copied = await outputPdf.copyPages(sourcePdf, pages.slice(0, visibleCount));
    copied.forEach((page) => outputPdf.addPage(page));
    const regularFont = await outputPdf.embedFont(StandardFonts.Helvetica);
    const boldFont = await outputPdf.embedFont(StandardFonts.HelveticaBold);
    for (let index = visibleCount; index < pages.length; index += 1) {
      const page = outputPdf.addPage([595.28, 841.89]);
      const label = "CONTENT LOCKED";
      const size = 24;
      const width = boldFont.widthOfTextAtSize(label, size);
      page.drawText(label, { x: (595.28 - width) / 2, y: 430, size, font: boldFont, color: rgb(0.45, 0.48, 0.54) });
      const sub = "Unlock this year to view the full PDF";
      const subWidth = regularFont.widthOfTextAtSize(sub, 11);
      page.drawText(sub, { x: (595.28 - subWidth) / 2, y: 395, size: 11, font: regularFont, color: rgb(0.55, 0.58, 0.63) });
    }
    const outputBytes = await outputPdf.save();
    const safeName = String(material.fileName || `PharmD-Year-${year}-Sample.pdf`).replace(/[\r\n\"]/g, "").trim();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", outputBytes.length);
    res.setHeader("X-Preview-File-Name", safeName);
    res.setHeader("Access-Control-Expose-Headers", "X-Preview-File-Name");
    res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
    return res.end(Buffer.from(outputBytes));
  } catch (error) {
    console.error("Pharm.D year sample preview error:", error);
    return res.status(500).json({ success: false, message: "Failed to create Pharm.D sample preview" });
  }
});

/* =========================================================
   PUBLIC PREVIEW
========================================================= */

router.get(
  "/public/preview/:type/:id",
  protectDPharmNotes,
  async (req, res, next) => {
    // IMPORTANT:
    // interview-pdf has its own dedicated route below.
    // Skip the generic route so it does not return
    // "Invalid content type".
    if (req.params.type === "interview-pdf") {
      return next();
    }

    return sendStoredFile(
      req,
      res,
      "inline"
    );
  }
);

/* =========================================================
   PUBLIC DOWNLOAD
========================================================= */

router.get(
  "/public/download/:type/:id",
  protectDPharmNotes,
  authMiddleware,
  async (req, res, next) => {
    // IMPORTANT:
    // interview-pdf has its own dedicated route below.
    // Skip the generic route so it does not return
    // "Invalid content type".
    if (req.params.type === "interview-pdf") {
      return next();
    }

    return sendStoredFile(
      req,
      res,
      "attachment"
    );
  }
);

/* =========================================================
   PUBLIC PRICE
   Returns legacy course prices and admin-managed content prices
========================================================= */

router.get("/public-price", async (req, res) => {
  try {
    const coursePrices = await CoursePrice.findOne().lean();

    const storedPrices = coursePrices?.prices;
    const pricesObject =
      storedPrices instanceof Map
        ? Object.fromEntries(storedPrices)
        : (storedPrices || {});

    // Keep existing course-wide prices and their defaults.
    const normalizedPrices = normalizeCoursePrices(pricesObject);

    // Interview Material has a separate global price for complete access.
    const interview = coursePrices?.interviewMaterial || {};
    const interviewPrice = Number(interview.price ?? 99);
    const interviewDiscount = Number(interview.discount ?? 0);
    const interviewMaterial = {
      price: Number.isFinite(interviewPrice) && interviewPrice >= 0 ? interviewPrice : 99,
      discount: Number.isFinite(interviewDiscount) && interviewDiscount >= 0 && interviewDiscount <= 100 ? interviewDiscount : 0,
      finalPrice: Math.round(
        (Number.isFinite(interviewPrice) && interviewPrice >= 0 ? interviewPrice : 99) *
        (1 - (Number.isFinite(interviewDiscount) && interviewDiscount >= 0 && interviewDiscount <= 100 ? interviewDiscount : 0) / 100) * 100
      ) / 100,
      accessType: String(interview.accessType || "paid").toLowerCase(),
      isActive: interview.isActive !== false,
    };

    // Include semester/year/language/specialization-specific prices.
    const contentPrices = Array.isArray(coursePrices?.contentPrices)
      ? coursePrices.contentPrices.map((item) => ({
          course: String(item.course || "").trim(),
          category: String(item.category || "").trim(),
          semester: item.semester ?? "",
          year: item.year ?? "",
          language: String(item.language || "").trim(),
          specialization: String(item.specialization || "").trim(),
          contentKey: String(item.contentKey || "").trim(),
          accessType: String(item.accessType || "paid").trim(),
          price: Number(item.price ?? 0),
          discount: Number(item.discount ?? 0),
          finalPrice: (() => {
            const price = Number(item.price ?? 0);
            const discount = Number(item.discount ?? 0);
            if (
              !Number.isFinite(price) ||
              price < 0 ||
              !Number.isFinite(discount) ||
              discount < 0 ||
              discount > 100
            ) return null;
            return Math.round(price * (1 - discount / 100) * 100) / 100;
          })(),
          isActive: item.isActive !== false,
        }))
      : [];

    return res.status(200).json({
      success: true,
      "B.Pharm": normalizedPrices.BPharm,
      "D.Pharm": normalizedPrices.DPharm,
      "M.Pharm": normalizedPrices.MPharm,
      "Pharm.D": normalizedPrices.PharmD,
      PhD: normalizedPrices.PhD,
      contentPrices,
      // Public, read-only duration data is needed to show the exact admin-set
      // expiry in the student purchase confirmation.
      contentDurations: Array.isArray(coursePrices?.contentDurations)
        ? coursePrices.contentDurations.map((item) => ({
            course: String(item.course || "").trim(),
            category: String(item.category || "").trim(),
            semester: item.semester ?? "",
            year: item.year ?? "",
            language: String(item.language || "").trim(),
            specialization: String(item.specialization || "").trim(),
            durationYears: Number(item.durationYears || 0),
            durationMonths: Number(item.durationMonths || 0),
            durationDays: Number(item.durationDays || 0),
            durationHours: Number(item.durationHours || 0),
            durationMinutes: Number(item.durationMinutes || 0),
          }))
        : [],
      interviewMaterial,
    });
  } catch (error) {
    console.error("Public course prices error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch course prices",
    });
  }
});

/* =========================================================
   ADMIN PROFILE
========================================================= */

router.get(
  "/profile",
  adminAuth,
  async (req, res) => {
    try {
      const admin =
        await Admin.findById(
          req.admin.id
        ).select(
          "-password"
        );

      if (!admin) {
        return res.status(404).json({
          success: false,
          message:
            "Admin not found"
        });
      }

      return res.json({
        success: true,
        admin
      });

    } catch (error) {
      console.error(error);

      return res.status(500).json({
        success: false,
        message:
          "Server Error"
      });
    }
  }
);

/* =========================================================
   UPDATE ADMIN PROFILE
========================================================= */

router.put(
  "/update-profile",
  adminAuth,
  async (req, res) => {
    try {
      const {
        name,
        email,
        currentPassword,
        newPassword
      } = req.body;

      const admin =
        await Admin.findById(
          req.admin.id
        );

      if (!admin) {
        return res.status(404).json({
          success: false,
          message:
            "Admin not found"
        });
      }

      if (name) {
        admin.name = name;
      }

      if (email) {
        admin.email = email;
      }

      if (
        currentPassword &&
        newPassword
      ) {
        const isMatch =
          await admin.comparePassword(
            currentPassword
          );

        if (!isMatch) {
          return res.status(401).json({
            success: false,
            message:
              "Current password is incorrect"
          });
        }

        admin.password =
          newPassword;
      }

      await admin.save();

      return res.json({
        success: true,

        message:
          "Profile updated successfully",

        user: {
          id:
            admin._id,

          name:
            admin.name,

          email:
            admin.email,

          role:
            admin.role
        }
      });

    } catch (error) {
      console.error(
        "Update profile error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          error.message
      });
    }
  }
);

/* =========================================================
   INTERVIEW MATERIALS
   ========================================================= */

// Admin: list uploaded interview materials
router.get(
  "/interview-materials",
  adminAuth,
  async (req, res) => {
    try {
      const materials = await InterviewMaterial.find()
        .select("-fileData")
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: materials,
        count: materials.length
      });
    } catch (error) {
      console.error("Interview materials GET error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview materials",
        error: error.message
      });
    }
  }
);

// Admin: upload interview material (legacy single-request clients remain supported).
router.post(
  "/interview-materials",
  adminAuth,
  interviewUpload.single("file"),
  async (req, res) => {
    let savedPath = req.file?.path || "";
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: "No file uploaded" });
      }
      const title = String(req.body?.title || req.file.originalname || "Interview Material").trim();
      const description = String(req.body?.description || "").trim();
      if (!title) {
        fs.unlink(savedPath, () => {});
        return res.status(400).json({ success: false, message: "Title is required" });
      }
      const material = await InterviewMaterial.create({
        title,
        description,
        fileName: req.file.originalname,
        fileType: req.file.mimetype || "application/octet-stream",
        fileSize: `${(req.file.size / 1024 / 1024).toFixed(2)} MB`,
        fileData: "",
        filePath: savedPath,
        uploadedBy: req.admin?.id || null,
        uploadedByName: req.admin?.name || "",
        uploadedByRole: req.admin?.role || "",
        downloadCount: 0,
        viewCount: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      savedPath = "";
      return res.status(201).json({
        success: true,
        message: "Interview material uploaded successfully",
        data: {
          _id: material._id, id: material._id, title: material.title,
          description: material.description, fileName: material.fileName,
          fileType: material.fileType, fileSize: material.fileSize,
          createdAt: material.createdAt,
          uploadedBy: material.uploadedBy ? String(material.uploadedBy) : "",
          uploadedByName: material.uploadedByName || "",
          uploadedByRole: material.uploadedByRole || ""
        }
      });
    } catch (error) {
      if (savedPath) fs.unlink(savedPath, () => {});
      console.error("Interview material upload error:", error);
      return res.status(500).json({ success: false, message: "Interview material upload failed", error: error.message });
    }
  }
);

// Chunked upload protocol: start -> PUT chunks -> complete. Each request is 32 MB max.
router.post("/interview-materials/chunks/start", adminAuth, async (req, res) => {
  try {
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim();
    const fileName = path.basename(String(req.body?.fileName || "")).slice(0, 255);
    const fileType = String(req.body?.fileType || "application/octet-stream").slice(0, 150);
    const fileSize = Number(req.body?.fileSize);
    const totalChunks = Number(req.body?.totalChunks);
    if (!title || !fileName || !Number.isSafeInteger(fileSize) || fileSize <= 0 || fileSize > INTERVIEW_MAX_FILE_SIZE || !Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 513) {
      return res.status(400).json({ success: false, message: "Invalid upload metadata or file exceeds 5 GB" });
    }
    if (Math.ceil(fileSize / INTERVIEW_CHUNK_SIZE) !== totalChunks) {
      return res.status(400).json({ success: false, message: "Chunk count does not match file size" });
    }
    const uploadId = crypto.randomUUID();
    const dir = path.join(INTERVIEW_CHUNK_DIR, uploadId);
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(path.join(dir, "metadata.json"), JSON.stringify({
      title, description, fileName, fileType, fileSize, totalChunks,
      adminId: String(req.admin?.id || ""), adminName: req.admin?.name || "",
      adminRole: req.admin?.role || "", createdAt: Date.now()
    }), { flag: "wx" });
    return res.status(201).json({ success: true, uploadId, chunkSize: INTERVIEW_CHUNK_SIZE, totalChunks });
  } catch (error) {
    console.error("Interview chunk start error:", error);
    return res.status(500).json({ success: false, message: "Could not start upload" });
  }
});

router.put("/interview-materials/chunks/:uploadId/:index", adminAuth, (req, res, next) => {
  const id = String(req.params.uploadId || "");
  const index = Number(req.params.index);
  if (!/^[a-f0-9-]{36}$/i.test(id) || !Number.isInteger(index) || index < 0 || index > 512) {
    return res.status(400).json({ success: false, message: "Invalid upload ID or chunk index" });
  }
  next();
}, interviewChunkUpload.single("chunk"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "Chunk file is required" });
    const dir = path.join(INTERVIEW_CHUNK_DIR, req.params.uploadId);
    const metadataPath = path.join(dir, "metadata.json");
    if (!fs.existsSync(metadataPath)) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ success: false, message: "Upload session not found" });
    }
    const metadata = JSON.parse(await fs.promises.readFile(metadataPath, "utf8"));
    if (metadata.adminId !== String(req.admin?.id || "")) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ success: false, message: "Upload session owner mismatch" });
    }
    const expectedSize = Number(req.params.index) === metadata.totalChunks - 1
      ? metadata.fileSize - (metadata.totalChunks - 1) * INTERVIEW_CHUNK_SIZE
      : INTERVIEW_CHUNK_SIZE;
    if (req.file.size !== expectedSize) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: "Chunk size mismatch" });
    }
    return res.json({ success: true, index: Number(req.params.index), size: req.file.size });
  } catch (error) {
    console.error("Interview chunk save error:", error);
    return res.status(500).json({ success: false, message: "Could not save chunk" });
  }
});

router.post("/interview-materials/chunks/:uploadId/complete", adminAuth, async (req, res) => {
  const id = String(req.params.uploadId || "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: "Invalid upload ID" });
  const dir = path.join(INTERVIEW_CHUNK_DIR, id);
  let finalPath = "";
  try {
    const metadata = JSON.parse(await fs.promises.readFile(path.join(dir, "metadata.json"), "utf8"));
    if (metadata.adminId !== String(req.admin?.id || "")) return res.status(403).json({ success: false, message: "Upload session owner mismatch" });
    const parts = [];
    for (let i = 0; i < metadata.totalChunks; i += 1) {
      const part = path.join(dir, `${String(i).padStart(5, "0")}.part`);
      const stat = await fs.promises.stat(part).catch(() => null);
      const expected = i === metadata.totalChunks - 1 ? metadata.fileSize - i * INTERVIEW_CHUNK_SIZE : INTERVIEW_CHUNK_SIZE;
      if (!stat || stat.size !== expected) return res.status(400).json({ success: false, message: `Chunk ${i} is missing or has an invalid size` });
      parts.push(part);
    }
    finalPath = path.join(INTERVIEW_UPLOAD_DIR, `${crypto.randomUUID()}${path.extname(metadata.fileName).slice(0, 20)}`);
    const outputHandle = await fs.promises.open(finalPath, "wx");
    try {
      for (const part of parts) {
        for await (const chunk of fs.createReadStream(part)) {
          await outputHandle.writeFile(chunk);
        }
      }
      await outputHandle.sync();
    } finally {
      await outputHandle.close();
    }
    const finalStat = await fs.promises.stat(finalPath);
    if (finalStat.size !== metadata.fileSize) throw new Error("Assembled file size mismatch");
    const material = await InterviewMaterial.create({
      title: metadata.title, description: metadata.description,
      fileName: metadata.fileName, fileType: metadata.fileType,
      fileSize: `${(metadata.fileSize / 1024 / 1024).toFixed(2)} MB`,
      fileData: "", filePath: finalPath,
      uploadedBy: req.admin?.id || null,
      uploadedByName: req.admin?.name || "", uploadedByRole: req.admin?.role || "",
      downloadCount: 0, viewCount: 0, createdAt: new Date(), updatedAt: new Date()
    });
    finalPath = "";
    await fs.promises.rm(dir, { recursive: true, force: true });
    return res.status(201).json({ success: true, message: "Interview material uploaded successfully", data: {
      _id: material._id, id: material._id, title: material.title,
      description: material.description, fileName: material.fileName,
      fileType: material.fileType, fileSize: material.fileSize, createdAt: material.createdAt,
      uploadedBy: material.uploadedBy ? String(material.uploadedBy) : "",
      uploadedByName: material.uploadedByName || "", uploadedByRole: material.uploadedByRole || ""
    }});
  } catch (error) {
    if (finalPath) await fs.promises.unlink(finalPath).catch(() => {});
    console.error("Interview chunk complete error:", error);
    return res.status(500).json({ success: false, message: "Could not complete Interview Material upload", error: error.message });
  }
});

router.delete("/interview-materials/chunks/:uploadId", adminAuth, async (req, res) => {
  const id = String(req.params.uploadId || "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: "Invalid upload ID" });
  const dir = path.join(INTERVIEW_CHUNK_DIR, id);
  try {
    const metadata = JSON.parse(await fs.promises.readFile(path.join(dir, "metadata.json"), "utf8"));
    if (metadata.adminId !== String(req.admin?.id || "")) return res.status(403).json({ success: false, message: "Upload session owner mismatch" });
    await fs.promises.rm(dir, { recursive: true, force: true });
    return res.json({ success: true, message: "Upload cancelled" });
  } catch (error) {
    if (error.code === "ENOENT") return res.json({ success: true, message: "Upload session already removed" });
    return res.status(500).json({ success: false, message: "Could not cancel upload" });
  }
});

// Admin: delete interview material
router.delete(
  "/interview-materials/:id",
  adminAuth,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid interview material ID"
        });
      }

      const deleted = await InterviewMaterial.findByIdAndDelete(id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: "Interview material not found"
        });
      }

      // Remove only files inside the dedicated Interview Material directory.
      const storedPath = safeInterviewPath(deleted.filePath);
      if (storedPath) await fs.promises.unlink(storedPath).catch((error) => {
        if (error.code !== "ENOENT") console.error("Interview file cleanup error:", error);
      });

      return res.json({
        success: true,
        message: "Interview material deleted successfully"
      });
    } catch (error) {
      console.error("Interview material delete error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete interview material",
        error: error.message
      });
    }
  }
);

// Public: list interview materials
router.get(
  "/public/interview-pdfs",
  async (req, res) => {
    try {
      const materials = await InterviewMaterial.find()
        .select("-fileData")
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: materials,
        count: materials.length
      });
    } catch (error) {
      console.error("Public interview materials error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview materials",
        error: error.message
      });
    }
  }
);

// Public: free Interview Material sample preview.
// Returns only the first two original pages; every later page is replaced
// with a locked placeholder. This route intentionally does not require login
// or payment and does not change the protected full preview/download routes.
router.get("/public/sample/interview-pdf/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid interview PDF ID" });
    }

    const material = await InterviewMaterial.findById(id).select("fileData filePath fileType fileName");
    if (!material || (!material.fileData && !material.filePath)) {
      return res.status(404).json({ success: false, message: "Interview PDF not found" });
    }

    const rawData = String(material.fileData || "");
    const match = rawData.match(/^data:([^;]+);base64,(.+)$/);
    if (!match && !material.filePath) {
      return res.status(415).json({ success: false, message: "Stored Interview PDF format is invalid" });
    }

    const mimeType = String(match?.[1] || material.fileType || "").toLowerCase();
    const fileName = String(material.fileName || "interview-sample.pdf");
    if (!mimeType.includes("pdf") && !fileName.toLowerCase().endsWith(".pdf")) {
      return res.status(415).json({ success: false, message: "Sample preview supports PDF files only" });
    }

    const sourceBuffer = match
      ? Buffer.from(match[2], "base64")
      : getInterviewFileBuffer(material);
    if (!sourceBuffer || !sourceBuffer.length) {
      return res.status(404).json({ success: false, message: "Interview PDF is empty" });
    }

    const sourcePdf = await PDFDocument.load(sourceBuffer);
    const sourcePages = sourcePdf.getPages();
    if (!sourcePages.length) {
      return res.status(400).json({ success: false, message: "Interview PDF has no pages" });
    }

    const samplePdf = await PDFDocument.create();
    const visiblePageCount = Math.min(2, sourcePages.length);
    const visiblePages = await samplePdf.copyPages(
      sourcePdf,
      Array.from({ length: visiblePageCount }, (_, index) => index)
    );
    visiblePages.forEach((page) => samplePdf.addPage(page));

    const regularFont = await samplePdf.embedFont(StandardFonts.Helvetica);
    const boldFont = await samplePdf.embedFont(StandardFonts.HelveticaBold);

    for (let index = visiblePageCount; index < sourcePages.length; index += 1) {
      const { width, height } = sourcePages[index].getSize();
      const page = samplePdf.addPage([width, height]);
      page.drawRectangle({
        x: 0, y: 0, width, height,
        color: rgb(0.95, 0.96, 0.98)
      });

      const heading = "CONTENT LOCKED";
      const headingSize = 22;
      const headingWidth = boldFont.widthOfTextAtSize(heading, headingSize);
      page.drawText(heading, {
        x: Math.max(24, (width - headingWidth) / 2),
        y: height / 2 + 12,
        size: headingSize,
        font: boldFont,
        color: rgb(0.30, 0.34, 0.44)
      });

      const subheading = "Unlock Interview Material to view this page";
      const subheadingSize = 11;
      const subheadingWidth = regularFont.widthOfTextAtSize(subheading, subheadingSize);
      page.drawText(subheading, {
        x: Math.max(24, (width - subheadingWidth) / 2),
        y: height / 2 - 16,
        size: subheadingSize,
        font: regularFont,
        color: rgb(0.43, 0.46, 0.54)
      });
    }

    const outputBytes = await samplePdf.save();
    const safeFileName = fileName.replace(/[\r\n"]/g, "_").trim() || "interview-sample.pdf";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", outputBytes.length);
    res.setHeader("Content-Disposition", `inline; filename="${safeFileName}"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Preview-Pages", String(visiblePageCount));
    res.setHeader("X-Total-Pages", String(sourcePages.length));
    return res.end(Buffer.from(outputBytes));
  } catch (error) {
    console.error("Interview sample preview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create Interview Material sample preview"
    });
  }
});

// Interview Material is a single one-time purchase covering every PDF.
const INTERVIEW_MATERIAL_PRODUCT_TYPE = "interview-material";
const INTERVIEW_MATERIAL_PRODUCT_ID = "all-interview-material";

const hasInterviewMaterialAccess = async (user) => {
  if (!user) return false;

  const purchased = Array.isArray(user.purchasedItems) &&
    user.purchasedItems.some((item) =>
      item.productType === INTERVIEW_MATERIAL_PRODUCT_TYPE &&
      String(item.productId) === INTERVIEW_MATERIAL_PRODUCT_ID
    );
  if (purchased) return true;

  // Admin may explicitly make all Interview Material free.
  const pricingRecord = await CoursePrice.findOne().select("interviewMaterial").lean();
  const pricing = pricingRecord?.interviewMaterial || {};
  const basePrice = Number(pricing.price ?? 99);
  const discount = Number(pricing.discount ?? 0);
  const finalPrice = Math.round(basePrice * (1 - discount / 100) * 100) / 100;
  return pricing.isActive !== false &&
    (pricing.accessType === "free" || finalPrice <= 0);
};

// Preview requires login and verified complete Interview Material access.
router.get(
  "/public/preview/interview-pdf/:id",
  authMiddleware,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid interview material ID"
        });
      }

      const material = await InterviewMaterial.findById(id);

      if (!material || (!material.fileData && !material.filePath)) {
        return res.status(404).json({ success: false, message: "Interview material file not found" });
      }

      if (!(await hasInterviewMaterialAccess(req.user))) {
        return res.status(403).json({
          success: false,
          code: "INTERVIEW_MATERIAL_PAYMENT_REQUIRED",
          message: "Purchase Interview Material to preview this PDF"
        });
      }

      const match = String(material.fileData || "").match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = match?.[1] || material.fileType || "application/octet-stream";
      const diskPath = safeInterviewPath(material.filePath);
      if (material.filePath && (!diskPath || !fs.existsSync(diskPath))) {
        return res.status(404).json({ success: false, message: "Stored interview file is missing" });
      }
      if (!match && !diskPath) {
        return res.status(500).json({ success: false, message: "Invalid stored interview material" });
      }
      const buffer = match ? Buffer.from(match[2], "base64") : null;

      const safeFileName =
        String(material.fileName || "interview-material")
          .replace(/[\r\n"]/g, "")
          .trim() || "interview-material";

      res.setHeader("Content-Type", mimeType);
      if (buffer) res.setHeader("Content-Length", buffer.length);
      else res.setHeader("Content-Length", (await fs.promises.stat(diskPath)).size);
      res.setHeader("Content-Disposition", `inline; filename="${safeFileName}"`);

      await InterviewMaterial.findByIdAndUpdate(
        id,
        { $inc: { viewCount: 1 } }
      );

      if (buffer) return res.end(buffer);
      return fs.createReadStream(diskPath).pipe(res);
    } catch (error) {
      console.error("Interview material preview error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to preview interview material",
        error: error.message
      });
    }
  }
);

// Public: download interview material
router.get(
  "/public/download/interview-pdf/:id",
  authMiddleware,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid interview material ID"
        });
      }

      const material = await InterviewMaterial.findById(id);

      if (!material || (!material.fileData && !material.filePath)) {
        return res.status(404).json({ success: false, message: "Interview material file not found" });
      }

      if (!(await hasInterviewMaterialAccess(req.user))) {
        return res.status(403).json({
          success: false,
          code: "INTERVIEW_MATERIAL_PAYMENT_REQUIRED",
          message: "Purchase Interview Material to preview this PDF"
        });
      }

      const match = String(material.fileData || "").match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = match?.[1] || material.fileType || "application/octet-stream";
      const diskPath = safeInterviewPath(material.filePath);
      if (material.filePath && (!diskPath || !fs.existsSync(diskPath))) {
        return res.status(404).json({ success: false, message: "Stored interview file is missing" });
      }
      if (!match && !diskPath) {
        return res.status(500).json({ success: false, message: "Invalid stored interview material" });
      }
      const buffer = match ? Buffer.from(match[2], "base64") : null;

      const safeFileName =
        String(material.fileName || "interview-material")
          .replace(/[\r\n"]/g, "")
          .trim() || "interview-material";

      res.setHeader("Content-Type", mimeType);
      if (buffer) res.setHeader("Content-Length", buffer.length);
      else res.setHeader("Content-Length", (await fs.promises.stat(diskPath)).size);
      res.setHeader("Content-Disposition", `attachment; filename="${safeFileName}"`);

      await InterviewMaterial.findByIdAndUpdate(
        id,
        { $inc: { downloadCount: 1 } }
      );

      if (buffer) return res.end(buffer);
      return fs.createReadStream(diskPath).pipe(res);
    } catch (error) {
      console.error("Interview material download error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to download interview material",
        error: error.message
      });
    }
  }
);

/* =========================================================
   TEST ROUTE
========================================================= */

router.get(
  "/test",
  (req, res) => {
    return res.json({
      success: true,

      message:
        "Admin router is working",

      uploadRoute:
        "/api/admin/upload",

      publicNotesRoute:
        "/api/admin/public/notes",

      publicUnitsRoute:
        "/api/admin/public/units",

      publicContentRoute:
        "/api/admin/public/content",

      publicPreviewRoute:
        "/api/admin/public/preview/:type/:id",

      publicDownloadRoute:
        "/api/admin/public/download/:type/:id",

      interviewMaterialsRoute:
        "/api/admin/interview-materials",

      publicInterviewMaterialsRoute:
        "/api/admin/public/interview-pdfs",

      publicInterviewSampleRoute:
        "/api/admin/public/sample/interview-pdf/:id",

      publicInterviewPreviewRoute:
        "/api/admin/public/preview/interview-pdf/:id",

      publicInterviewDownloadRoute:
        "/api/admin/public/download/interview-pdf/:id",


      routes: [
        "POST /upload",
        "POST /login",
        "GET /stats",
        "GET /course-prices",
        "PUT /course-prices",
        "GET /notes",
        "POST /notes",
        "DELETE /notes/:id",
        "GET /videos",
        "POST /videos",
        "DELETE /videos/:id",
        "GET /papers",
        "POST /papers",
        "DELETE /papers/:id",
        "GET /users",
        "DELETE /users/:id",
        "GET /profile",
        "PUT /update-profile",
        "GET /public/notes",
        "GET /public/units",
        "GET /public/content",
        "GET /public/videos",
        "GET /public/free-videos",
        "GET /public/paid-pdfs",
        "GET /public/papers",
        "GET /public/direct-files",
        "GET /public/semester-sample/:semester",
        "GET /public/mpharm-semester-sample/:semester",
        "GET /public/phd-semester-sample/:semester",
        "GET /public/pharmd-year-sample/:year",
        "GET /public/preview/:type/:id",
        "GET /public/download/:type/:id",
        "GET /interview-materials",
        "POST /interview-materials",
        "DELETE /interview-materials/:id",
        "GET /public/interview-pdfs",
        "GET /public/sample/interview-pdf/:id",
        "GET /public/preview/interview-pdf/:id",
        "GET /public/download/interview-pdf/:id",

        "GET /public-price"
      ]
    });
  }
);


/* =========================================================
   STUDENT PURCHASE SUMMARY
   Uses verified Payment records as the source of truth.
========================================================= */
router.get("/student-purchase-summary", adminAuth, async (req, res) => {
  try {
    const successfulPayments = await Payment.find({ status: "success" })
      .select("userId orderId paymentId amount productType productId productTitle course category semester year language specialization contentKey createdAt updatedAt")
      .populate({ path: "userId", select: "name email mobile" })
      .sort({ createdAt: 1 })
      .lean();

    const studentsById = new Map();

    for (const payment of successfulPayments) {
      const student = payment.userId;
      if (!student || !student._id) continue;

      const userId = String(student._id);
      if (!studentsById.has(userId)) {
        studentsById.set(userId, {
          userId,
          name: student.name || "",
          email: student.email || "",
          mobile: student.mobile || "",
          courses: [],
          paymentAmounts: [],
          totalPaid: 0,
          purchases: []
        });
      }

      const summary = studentsById.get(userId);
      const courseLabel = [
        payment.course || "",
        payment.category || "",
        payment.semester ? `Semester ${payment.semester}` : "",
        payment.year ? `Year ${payment.year}` : "",
        payment.language || "",
        payment.specialization || "",
        (!payment.course && !payment.category) ? (payment.productTitle || payment.productType || "Purchase") : ""
      ].filter(Boolean).join(" • ");

      if (courseLabel && !summary.courses.includes(courseLabel)) {
        summary.courses.push(courseLabel);
      }

      const amount = Number(payment.amount || 0);
      summary.paymentAmounts.push(amount);
      summary.totalPaid += amount;
      summary.purchases.push({
        paymentRecordId: String(payment._id),
        orderId: payment.orderId || "",
        paymentId: payment.paymentId || "",
        amount,
        status: payment.status,
        productType: payment.productType || "",
        productId: payment.productId == null ? "" : String(payment.productId),
        productTitle: payment.productTitle || "",
        course: payment.course || "",
        category: payment.category || "",
        semester: payment.semester || null,
        year: payment.year || null,
        language: payment.language || "",
        specialization: payment.specialization || "",
        contentKey: payment.contentKey || "",
        purchasedAt: payment.updatedAt || payment.createdAt || null
      });
    }

    const students = Array.from(studentsById.values())
      .map((student) => ({ ...student, totalPaid: Number(student.totalPaid.toFixed(2)) }))
      .sort((a, b) => b.totalPaid - a.totalPaid);

    return res.json({ success: true, students });
  } catch (error) {
    console.error("Student purchase summary error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load student purchase summary"
    });
  }
});

/* =========================================================
   LAST FOUR MONTHS REVENUE + PAYMENT HISTORY
   India Standard Time month boundaries; successful payments only.
========================================================= */
router.get("/monthly-revenue-history", adminAuth, async (req, res) => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit"
    }).formatToParts(new Date());
    const currentYear = Number(parts.find((part) => part.type === "year")?.value);
    const currentMonth = Number(parts.find((part) => part.type === "month")?.value);

    const months = [];
    for (let offset = 0; offset < 4; offset += 1) {
      const absoluteMonth = currentYear * 12 + (currentMonth - 1) - offset;
      const year = Math.floor(absoluteMonth / 12);
      const month = (absoluteMonth % 12) + 1;
      const monthText = String(month).padStart(2, "0");
      const nextAbsoluteMonth = absoluteMonth + 1;
      const nextYear = Math.floor(nextAbsoluteMonth / 12);
      const nextMonth = (nextAbsoluteMonth % 12) + 1;
      months.push({
        key: `${year}-${monthText}`,
        label: new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
          .format(new Date(`${year}-${monthText}-01T00:00:00+05:30`)),
        start: new Date(`${year}-${monthText}-01T00:00:00+05:30`),
        end: new Date(`${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+05:30`)
      });
    }

    const earliestStart = months[months.length - 1].start;
    const payments = await Payment.find({
      status: "success",
      updatedAt: { $gte: earliestStart, $lt: months[0].end }
    })
      .select("userId orderId paymentId amount productType productId productTitle course category semester year language specialization contentKey createdAt updatedAt status")
      .populate({ path: "userId", select: "name email mobile" })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    const result = months.map((month) => {
      const monthPayments = payments.filter((payment) => {
        const paidAt = payment.updatedAt || payment.createdAt;
        return paidAt && paidAt >= month.start && paidAt < month.end;
      }).map((payment) => {
        const student = payment.userId || {};
        return {
          paymentRecordId: String(payment._id),
          studentId: student._id ? String(student._id) : "",
          studentName: student.name || "Unknown Student",
          email: student.email || "",
          mobile: student.mobile || "",
          amount: Number(payment.amount || 0),
          status: payment.status,
          productType: payment.productType || "",
          productTitle: payment.productTitle || "",
          course: payment.course || "",
          category: payment.category || "",
          semester: payment.semester || null,
          year: payment.year || null,
          language: payment.language || "",
          specialization: payment.specialization || "",
          paymentId: payment.paymentId || "",
          orderId: payment.orderId || "",
          paidAt: payment.updatedAt || payment.createdAt || null
        };
      });
      return {
        key: month.key,
        label: month.label,
        totalRevenue: Number(monthPayments.reduce((sum, payment) => sum + payment.amount, 0).toFixed(2)),
        transactionCount: monthPayments.length,
        payments: monthPayments
      };
    });

    return res.json({ success: true, months: result });
  } catch (error) {
    console.error("Monthly revenue history error:", error);
    return res.status(500).json({ success: false, message: "Unable to load monthly revenue history" });
  }
});

/* =========================================================
   FINAL EXPORT
========================================================= */

























module.exports = router;









