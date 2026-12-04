const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Payment = require('../models/Payment');
const User = require('../models/User');
const CoursePrice = require('../models/CoursePrice');

// Keep duration settings readable even if this router is loaded before admin.js.
if (!CoursePrice.schema.path('contentDurations')) {
  CoursePrice.schema.add({ contentDurations: [{
    course: { type: String, required: true }, category: { type: String, required: true },
    semester: { type: String, default: '' }, year: { type: String, default: '' },
    language: { type: String, default: '' }, specialization: { type: String, default: '' },
    durationValue: { type: Number, required: true, min: 0.001 },
    durationUnit: { type: String, enum: ['minutes', 'hours', 'days', 'months', 'years'], required: true },
    updatedAt: { type: Date, default: Date.now }, updatedBy: { type: require('mongoose').Schema.Types.ObjectId, ref: 'Admin', default: null }
  }] });
}
// Add optional duration snapshot fields without disturbing older Payment records.
Payment.schema.add({
  accessDurationYears: { type: Number, min: 0, default: null },
  accessDurationMonths: { type: Number, min: 0, default: null },
  accessDurationDays: { type: Number, min: 0, default: null },
  accessDurationHours: { type: Number, min: 0, default: null },
  accessDurationMinutes: { type: Number, min: 0, default: null },
  // Legacy single-unit snapshot fields remain for orders already created.
  accessDurationValue: { type: Number, min: 0.001, default: null },
  accessDurationUnit: { type: String, enum: ['minutes', 'hours', 'days', 'months', 'years'], default: null }
});

const router = express.Router();

const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

const razorpay = new Razorpay({
  key_id: razorpayKeyId,
  key_secret: razorpayKeySecret
});

// Fields used to identify a specific course-content purchase.
// These fields are intentionally stored with the purchase so that access to
// one semester/year/language/category does not unlock unrelated content.
const COURSE_CONTENT_TYPE = 'course-content';
const INTERVIEW_MATERIAL_TYPE = 'interview-material';
const INTERVIEW_MATERIAL_ID = 'all-interview-material';

const COURSE_VALUES = new Set([
  'B.Pharm',
  'D.Pharm',
  'M.Pharm',
  'Pharm.D',
  'PharmaD',
  'PhD'
]);

const CATEGORY_VALUES = new Set([
  'notes',
  'exam-crash-course',
  'exam crash course',
  'pyqs',
  'practical',
  'other'
]);

const LANGUAGE_VALUES = new Set([
  'hindi',
  'english',
  'both',
  'other'
]);

const normalizeText = (value) =>
  typeof value === 'string' ? value.trim() : '';

const normalizeComparable = (value) =>
  normalizeText(String(value ?? '')).toLowerCase();

// User.purchasedItems.language enum stores title-case values.
// Payment metadata/content keys remain case-insensitive, but save canonical values.
const normalizeUserLanguage = (value) => {
  const language = normalizeComparable(value);
  if (language === 'hindi') return 'Hindi';
  if (language === 'english') return 'English';
  if (language === 'both') return 'Both';
  if (language === 'other') return 'Other';
   return undefined;


};

const COURSE_ACCESS_MONTHS = 6;

// Years/months are calendar additions with end-of-month clamping.
// Days/hours/minutes are then added as exact elapsed time.
const addCalendarMonths = (date, monthsToAdd) => {
  if (!monthsToAdd) return date;
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + monthsToAdd);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(originalDay, lastDay));
  return date;
};

const getConfiguredCourseAccessExpiry = (purchasedAt, duration = {}) => {
  const result = new Date(purchasedAt);
  if (!Number.isFinite(result.getTime())) throw new Error('Invalid course access purchase date');
  const years = Number(duration.years || 0);
  const months = Number(duration.months || 0);
  const days = Number(duration.days || 0);
  const hours = Number(duration.hours || 0);
  const minutes = Number(duration.minutes || 0);
  const values = [years, months, days, hours, minutes];
  if (values.some((value) => !Number.isFinite(value) || value < 0) || !values.some((value) => value > 0)) {
    throw new Error('Invalid course access duration snapshot');
  }
  // Whole calendar months retain calendar behavior. Fractional years/months
  // are converted using the average Gregorian month length (365.2425 / 12 days).
  const totalMonths = years * 12 + months;
  const wholeMonths = Math.trunc(totalMonths);
  const fractionalMonths = totalMonths - wholeMonths;
  addCalendarMonths(result, wholeMonths);
  const fractionalMonthMs = fractionalMonths * (365.2425 / 12) * 86400000;
  result.setTime(result.getTime() + fractionalMonthMs + days * 86400000 + hours * 3600000 + minutes * 60000);
  return result;
};

const getCourseAccessExpiry = (purchasedAt = new Date()) => {
  const expiry = new Date(purchasedAt);
  expiry.setMonth(expiry.getMonth() + COURSE_ACCESS_MONTHS);
  return expiry;
};

const getExpiryFromPaymentRecord = (paymentRecord, purchasedAt) => {
  const get = (field) => Number(paymentRecord?.get?.(field) ?? paymentRecord?.[field] ?? 0);
  const composite = {
    years: get('accessDurationYears'), months: get('accessDurationMonths'),
    days: get('accessDurationDays'), hours: get('accessDurationHours'),
    minutes: get('accessDurationMinutes')
  };
  if (Object.values(composite).some((value) => value > 0)) {
    return getConfiguredCourseAccessExpiry(purchasedAt, composite);
  }

  // Compatibility for orders created with the previous single-value format.
  const durationValue = Number(paymentRecord?.get?.('accessDurationValue') ?? paymentRecord?.accessDurationValue);
  const durationUnit = String(paymentRecord?.get?.('accessDurationUnit') ?? paymentRecord?.accessDurationUnit ?? '').toLowerCase();
  if (Number.isFinite(durationValue) && durationValue > 0 && durationUnit) {
    const legacy = { years: 0, months: 0, days: 0, hours: 0, minutes: 0 };
    legacy[durationUnit] = durationValue;
    return getConfiguredCourseAccessExpiry(purchasedAt, legacy);
  }
  // Compatibility for already-created orders that predate duration snapshots.
  return getCourseAccessExpiry(purchasedAt);
};

const isPurchaseActive = (item, now = new Date()) => {
  // Only scoped course-content purchases use the six-month expiry.
  if (item.productType !== COURSE_CONTENT_TYPE) return true;

  // Backward compatibility: older records without expiresAt expire six
  // months after their original purchasedAt date.
  const expiry = item.expiresAt
    ? new Date(item.expiresAt)
    : getCourseAccessExpiry(item.purchasedAt || now);

  return Number.isFinite(expiry.getTime()) && expiry > now;
};

const getCourseContentDetails = (body = {}) => {
  const course = normalizeText(body.course);
  const category = normalizeComparable(body.category);
  const semester = normalizeText(body.semester);
  const year = normalizeText(body.year);
  const language = normalizeComparable(body.language);
  const specialization = normalizeText(body.specialization);

  return {
    course,
    category,
    semester,
    year,
    language,
    specialization,
    contentKey: normalizeText(body.contentKey)
  };
};

const isCourseContentRequest = (body = {}) =>
  body.productType === COURSE_CONTENT_TYPE ||
  Boolean(body.contentKey) ||
  Boolean(body.course && body.category);

const validateCourseContentDetails = (details) => {
  if (!details.course || !COURSE_VALUES.has(details.course)) {
    return 'A valid course is required for course-content purchases';
  }

  if (!details.category || !CATEGORY_VALUES.has(details.category)) {
    return 'A valid category is required (notes, exam-crash-course, pyqs, practical, or other)';
  }

  if (!details.contentKey) {
    return 'contentKey is required for course-content purchases';
  }

  // Semester/year/language/specialization are allowed to be blank when not
  // applicable to a particular course. The client should send the exact
  // values that identify the selected content.
  return null;
};

const makePurchaseMatchKey = (item) => ({
  productType: normalizeComparable(item.productType),
  productId: normalizeComparable(item.productId),
  contentKey: normalizeComparable(item.contentKey),
  course: normalizeComparable(item.course),
  category: normalizeComparable(item.category),
  semester: normalizeComparable(item.semester),
  year: normalizeComparable(item.year),
  language: normalizeComparable(item.language),
  specialization: normalizeComparable(item.specialization)
});

const isSamePurchase = (left, right) => {
  const a = makePurchaseMatchKey(left);
  const b = makePurchaseMatchKey(right);

  return Object.keys(a).every((key) => a[key] === b[key]);
};

const getOrderAmountInPaise = (amount) => {
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return null;
  }

  return Math.round(numericAmount * 100);
};

// ================= AUTH MIDDLEWARE =================
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'No token provided'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded.userId || decoded._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token payload'
      });
    }

    const user = await User.findById(userId);

    if (!user || user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    // If the JWT contains a sessionToken, enforce the latest-login session.
    // Legacy tokens without this claim continue to work.
    if (
      decoded.sessionToken &&
      user.sessionToken &&
      decoded.sessionToken !== user.sessionToken
    ) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Payment Auth Error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// ================= CREATE ORDER =================
router.post('/create-order', authenticateToken, async (req, res) => {
  try {
    if (!razorpayKeyId || !razorpayKeySecret) {
      return res.status(500).json({
        success: false,
        message: 'Payment gateway is not configured'
      });
    }

    const {
      productType,
      productId,
      productTitle
    } = req.body;

    if (
      typeof productType !== 'string' ||
      !productType.trim() ||
      productId === undefined ||
      productId === null ||
      String(productId).trim() === ''
    ) {
      return res.status(400).json({
        success: false,
        message: 'productType and productId are required'
      });
    }

    const interviewMaterial = productType.trim() === INTERVIEW_MATERIAL_TYPE;

    if (interviewMaterial && String(productId).trim() !== INTERVIEW_MATERIAL_ID) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Interview Material product ID'
      });
    }

    const courseContent = isCourseContentRequest(req.body);
    const courseDetails = getCourseContentDetails(req.body);

    if (courseContent) {
      const validationError = validateCourseContentDetails(courseDetails);
      if (validationError) {
        return res.status(400).json({
          success: false,
          message: validationError
        });
      }
    }

    // Never trust the browser's amount for course-content purchases.
    // The admin-managed CoursePrice.contentPrices entry is the price source.
    // Legacy product types retain the previous amount-based contract.
    let amount;
    let accessDurationSnapshot = null;

    if (interviewMaterial) {
      const pricingDoc = await CoursePrice.findOne({});
      const pricing = pricingDoc?.interviewMaterial;

      if (!pricing || pricing.isActive === false) {
        return res.status(404).json({ success: false, message: 'Interview Material is currently unavailable' });
      }

      const basePrice = Number(pricing.price);
      const discount = Number(pricing.discount || 0);
      if (!Number.isFinite(basePrice) || basePrice < 0 || !Number.isFinite(discount) || discount < 0 || discount > 100) {
        return res.status(400).json({ success: false, message: 'Configured Interview Material price is invalid' });
      }

      const finalPrice = Math.round(basePrice * (1 - discount / 100) * 100) / 100;
      if (pricing.accessType === 'free' || finalPrice <= 0) {
        return res.status(400).json({ success: false, message: 'Interview Material is free; no payment order is required', accessType: 'free' });
      }
      amount = finalPrice;
    } else if (courseContent) {
      const pricingDoc = await CoursePrice.findOne({});

      const matchingPrice = pricingDoc?.contentPrices?.find((entry) => {
        return (
          entry.isActive !== false &&
          normalizeComparable(entry.course) === normalizeComparable(courseDetails.course) &&
          normalizeComparable(entry.category) === normalizeComparable(courseDetails.category) &&
          normalizeComparable(entry.semester) === normalizeComparable(courseDetails.semester) &&
          normalizeComparable(entry.year) === normalizeComparable(courseDetails.year) &&
          normalizeComparable(entry.language) === normalizeComparable(courseDetails.language) &&
          normalizeComparable(entry.specialization) === normalizeComparable(courseDetails.specialization) &&
          normalizeComparable(entry.contentKey) === normalizeComparable(courseDetails.contentKey)
        );
      });

      if (!matchingPrice) {
        return res.status(404).json({
          success: false,
          message: 'Pricing was not found for this exact content'
        });
      }

      if (matchingPrice.accessType === 'free' || Number(matchingPrice.price) <= 0) {
        return res.status(400).json({
          success: false,
          message: 'This content is free; no payment order is required'
        });
      }

      const matchingDuration = pricingDoc?.contentDurations?.find((entry) =>
        normalizeComparable(entry.course) === normalizeComparable(courseDetails.course) &&
        normalizeComparable(entry.category) === normalizeComparable(courseDetails.category) &&
        normalizeComparable(entry.semester) === normalizeComparable(courseDetails.semester) &&
        normalizeComparable(entry.year) === normalizeComparable(courseDetails.year) &&
        normalizeComparable(entry.language) === normalizeComparable(courseDetails.language) &&
        normalizeComparable(entry.specialization) === normalizeComparable(courseDetails.specialization)
      );
      const durationParts = {
        years: Number(matchingDuration?.durationYears || 0),
        months: Number(matchingDuration?.durationMonths || 0),
        days: Number(matchingDuration?.durationDays || 0),
        hours: Number(matchingDuration?.durationHours || 0),
        minutes: Number(matchingDuration?.durationMinutes || 0)
      };
      // Convert legacy saved duration records when the composite fields are empty.
      if (!Object.values(durationParts).some((value) => value > 0) && matchingDuration?.durationValue != null) {
        const legacyUnit = String(matchingDuration.durationUnit || '').toLowerCase();
        if (Object.prototype.hasOwnProperty.call(durationParts, legacyUnit)) durationParts[legacyUnit] = Number(matchingDuration.durationValue);
      }
      const durationValues = Object.values(durationParts);
      if (!matchingDuration || durationValues.some((value) => !Number.isFinite(value) || value < 0) ||
          !durationValues.some((value) => value > 0)) {
        return res.status(400).json({
          success: false,
          message: 'Access duration is not configured correctly for this exact content. Please contact the admin.'
        });
      }
      accessDurationSnapshot = durationParts;

      const basePrice = Number(matchingPrice.price);
      const discount = Number(matchingPrice.discount || 0);

      if (
        !Number.isFinite(basePrice) ||
        basePrice <= 0 ||
        !Number.isFinite(discount) ||
        discount < 0 ||
        discount > 100
      ) {
        return res.status(400).json({
          success: false,
          message: 'Configured content price is invalid'
        });
      }

      amount = Math.round(basePrice * (1 - discount / 100) * 100) / 100;

      if (amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Final content price must be greater than zero'
        });
      }
    } else {
      const numericAmount = Number(req.body.amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'A valid positive amount is required'
        });
      }
      amount = Math.round(numericAmount * 100) / 100;
    }

    const options = {
      amount: getOrderAmountInPaise(amount),
      currency: 'INR',
      receipt: `receipt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      notes: {
        productType: productType.trim(),
        productId: String(productId),
        userId: req.user._id.toString(),
        ...(interviewMaterial ? { productTitle: 'All Interview Material PDFs' } : {}),
        ...(courseContent ? {
          contentKey: courseDetails.contentKey,
          course: courseDetails.course,
          category: courseDetails.category,
          semester: courseDetails.semester,
          year: courseDetails.year,
          language: courseDetails.language,
          specialization: courseDetails.specialization
        } : {})
      }
    };

    const order = await razorpay.orders.create(options);

    const payment = new Payment({
      userId: req.user._id,
      orderId: order.id,
      amount,
      productType: productType.trim(),
      productId,
      productTitle: normalizeText(productTitle) || 'Premium Content',
      status: 'created'
    });

    // Extra details are added only when the existing Payment schema supports
    // them; strict:false schemas can persist them automatically. For strict
    // schemas, extend Payment schema separately before relying on these fields.
    if (courseContent) {
      payment.set('course', courseDetails.course);
      payment.set('category', courseDetails.category);
      payment.set('semester', courseDetails.semester);
      payment.set('year', courseDetails.year);
      payment.set('language', courseDetails.language);
      payment.set('specialization', courseDetails.specialization);
      payment.set('contentKey', courseDetails.contentKey);
      payment.set('accessDurationYears', accessDurationSnapshot?.years ?? 0);
      payment.set('accessDurationMonths', accessDurationSnapshot?.months ?? 0);
      payment.set('accessDurationDays', accessDurationSnapshot?.days ?? 0);
      payment.set('accessDurationHours', accessDurationSnapshot?.hours ?? 0);
      payment.set('accessDurationMinutes', accessDurationSnapshot?.minutes ?? 0);
    }

    await payment.save();

    return res.json({
      success: true,
      orderId: order.id,
      amount,
      currency: 'INR',
      key: razorpayKeyId,
      productType: productType.trim(),
      productId: String(productId),
      ...(courseContent ? courseDetails : {}),
      ...(interviewMaterial ? { accessType: 'paid' } : {})
    });
  } catch (error) {
    console.error('Create Order Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create order'
    });
  }
});

// ================= VERIFY PAYMENT =================
router.post('/verify-payment', authenticateToken, async (req, res) => {
  try {
    if (!razorpayKeySecret) {
      return res.status(500).json({
        success: false,
        message: 'Payment gateway is not configured'
      });
    }

    const {
      orderId,
      paymentId,
      signature,
      productType,
      productId
    } = req.body;

    if (
      typeof orderId !== 'string' ||
      typeof paymentId !== 'string' ||
      typeof signature !== 'string' ||
      !orderId ||
      !paymentId ||
      !signature
    ) {
      return res.status(400).json({
        success: false,
        message: 'orderId, paymentId and signature are required'
      });
    }

    const paymentRecord = await Payment.findOne({
      orderId,
      userId: req.user._id
    });

    if (!paymentRecord) {
      return res.status(404).json({
        success: false,
        message: 'Payment order was not found for this user'
      });
    }

    // A retry for the same verified payment is allowed so a previously failed
    // user-purchase save can be repaired. A different payment ID cannot replace
    // the payment already recorded for this order.
    if (
      paymentRecord.status === 'success' &&
      paymentRecord.paymentId &&
      paymentRecord.paymentId !== paymentId
    ) {
      return res.status(409).json({
        success: false,
        message: 'This order has already been verified with another payment'
      });
    }

    // Verify Razorpay signature using the order stored for this user.
    const expectedSignature = crypto
      .createHmac('sha256', razorpayKeySecret)
      .update(`${paymentRecord.orderId}|${paymentId}`)
      .digest('hex');

    const supplied = Buffer.from(signature, 'utf8');
    const expected = Buffer.from(expectedSignature, 'utf8');

    if (
      supplied.length !== expected.length ||
      !crypto.timingSafeEqual(supplied, expected)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature'
      });
    }

    // Ensure the submitted product identity agrees with the saved order.
    if (
      productType &&
      String(productType) !== String(paymentRecord.productType)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Product type does not match the payment order'
      });
    }

    if (
      productId !== undefined &&
      String(productId) !== String(paymentRecord.productId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Product ID does not match the payment order'
      });
    }

    if (paymentRecord.productType === INTERVIEW_MATERIAL_TYPE && String(paymentRecord.productId) !== INTERVIEW_MATERIAL_ID) {
      return res.status(400).json({ success: false, message: 'Invalid Interview Material payment record' });
    }

    const courseContent = paymentRecord.productType === COURSE_CONTENT_TYPE ||
      Boolean(paymentRecord.get('contentKey'));

    if (paymentRecord.productType === 'premium_course') {
      req.user.isPremium = true;

      if (!Array.isArray(req.user.purchasedItems)) {
        req.user.purchasedItems = [];
      }

      const alreadyPremiumPurchase = req.user.purchasedItems.some(
        (item) => item.productType === 'premium_course' &&
          String(item.productId) === String(paymentRecord.productId)
      );

      if (!alreadyPremiumPurchase) {
        req.user.purchasedItems.push({
          productType: 'premium_course',
          productId: String(paymentRecord.productId),
          productTitle: paymentRecord.productTitle || 'B.Pharm Premium Course - Complete Access',
          amount: paymentRecord.amount,
          purchasedAt: new Date(),
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId
        });
      }

      // Save access first. If this fails, the order remains retryable.
      await req.user.save();

      paymentRecord.paymentId = paymentId;
      paymentRecord.signature = signature;
      paymentRecord.status = 'success';
      await paymentRecord.save();

      return res.json({
        success: true,
        message: 'Premium course activated successfully',
        hasAccess: true,
        alreadyVerified: false
      });
    }

    const successfulPurchaseAt = new Date();
    const purchase = {
      productType: courseContent ? COURSE_CONTENT_TYPE : paymentRecord.productType,
      productId: paymentRecord.productId,
      productTitle: paymentRecord.productTitle || 'Premium Content',
      amount: paymentRecord.amount,
      purchasedAt: successfulPurchaseAt,
      ...(courseContent ? { expiresAt: getExpiryFromPaymentRecord(paymentRecord, successfulPurchaseAt) } : {}),
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId
    };

    if (courseContent) {
      purchase.course = paymentRecord.get('course') || '';
      purchase.category = paymentRecord.get('category') || '';
      purchase.semester = paymentRecord.get('semester') || '';
      purchase.year = paymentRecord.get('year') || '';
      purchase.language = normalizeUserLanguage(paymentRecord.get('language'));
      purchase.specialization = paymentRecord.get('specialization') || '';
      purchase.contentKey = paymentRecord.get('contentKey') || '';
    }

    const alreadyPurchased = req.user.purchasedItems?.some((item) => {
      if (courseContent) {
        return isSamePurchase(item, purchase);
      }

      return (
        item.productType === purchase.productType &&
        String(item.productId) === String(purchase.productId)
      );
    });

    if (!Array.isArray(req.user.purchasedItems)) {
      req.user.purchasedItems = [];
    }

    if (courseContent) {
      const existingPurchase = req.user.purchasedItems?.find((item) => isSamePurchase(item, purchase));
      if (existingPurchase) {
        // A repeat purchase renews the six-month access window.
        Object.assign(existingPurchase, purchase);
      } else {
        req.user.purchasedItems.unshift(purchase);
      }
      // Save access before marking the payment order successful.
      await req.user.save();
    } else if (!alreadyPurchased) {
      req.user.purchasedItems.unshift(purchase);
      await req.user.save();
    }

    paymentRecord.paymentId = paymentId;
    paymentRecord.signature = signature;
    paymentRecord.status = 'success';
    await paymentRecord.save();

    return res.json({
      success: true,
      message: 'Payment verified successfully',
      hasAccess: true,
      productType: purchase.productType,
      productId: String(purchase.productId),
      ...(courseContent ? {
        contentKey: purchase.contentKey,
        course: purchase.course,
        category: purchase.category,
        semester: purchase.semester,
        year: purchase.year,
        language: purchase.language,
        specialization: purchase.specialization
      } : {})
    });
  } catch (error) {
    console.error('Verify Payment Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Verification failed'
    });
  }
});

// ================= RECOVER A CAPTURED PAYMENT =================
// Repairs access when Razorpay captured the payment but the browser's
// verify-payment request failed (for example, a Mongoose enum validation).
// The order must belong to the logged-in user and Razorpay must report a
// captured payment with the exact expected amount.
router.post('/recover-payment/:orderId', authenticateToken, async (req, res) => {
  try {
    if (!razorpayKeyId || !razorpayKeySecret) {
      return res.status(500).json({ success: false, message: 'Payment gateway is not configured' });
    }

    const { orderId } = req.params;
    const paymentRecord = await Payment.findOne({ orderId, userId: req.user._id });

    if (!paymentRecord) {
      return res.status(404).json({ success: false, message: 'Payment order was not found for this user' });
    }

    const courseContent = paymentRecord.productType === COURSE_CONTENT_TYPE ||
      Boolean(paymentRecord.get('contentKey'));
    if (!courseContent) {
      return res.status(400).json({ success: false, message: 'Recovery is only enabled for course-content orders' });
    }

    const response = await razorpay.orders.fetchPayments(orderId);
    const payments = Array.isArray(response?.items) ? response.items : [];
    const expectedPaise = Math.round(Number(paymentRecord.amount) * 100);
    const captured = payments.find((item) =>
      item && item.status === 'captured' &&
      String(item.order_id) === String(orderId) &&
      Number(item.amount) === expectedPaise &&
      String(item.currency || 'INR').toUpperCase() === 'INR'
    );

    if (!captured) {
      return res.status(409).json({
        success: false,
        message: 'Razorpay does not show a captured payment for this order yet. Do not pay again; contact support if your bank was charged.'
      });
    }

    const successfulPurchaseAt = captured.created_at ? new Date(Number(captured.created_at) * 1000) : new Date();
    const purchase = {
      productType: COURSE_CONTENT_TYPE,
      productId: String(paymentRecord.productId),
      productTitle: paymentRecord.productTitle || 'Premium Content',
      amount: paymentRecord.amount,
      purchasedAt: successfulPurchaseAt,
      expiresAt: getExpiryFromPaymentRecord(paymentRecord, successfulPurchaseAt),
      razorpayOrderId: orderId,
      razorpayPaymentId: captured.id,
      course: paymentRecord.get('course') || '',
      category: paymentRecord.get('category') || '',
      semester: paymentRecord.get('semester') || '',
      year: paymentRecord.get('year') || '',
      language: normalizeUserLanguage(paymentRecord.get('language')),
      specialization: paymentRecord.get('specialization') || '',
      contentKey: paymentRecord.get('contentKey') || ''
    };

    const isBPharm = normalizeComparable(purchase.course) === 'b.pharm';
    const missingRequiredDetails =
      !purchase.contentKey ||
      !purchase.course ||
      !purchase.category ||
      (!isBPharm && (!purchase.year || !purchase.language));

    if (missingRequiredDetails) {
      return res.status(500).json({
        success: false,
        message: 'Saved order is missing course access details. Contact support with this order ID.'
      });
    }

    if (!Array.isArray(req.user.purchasedItems)) req.user.purchasedItems = [];
    const existingPurchase = req.user.purchasedItems.find((item) => isSamePurchase(item, purchase));
    if (existingPurchase) {
      Object.assign(existingPurchase, purchase);
    } else {
      req.user.purchasedItems.unshift(purchase);
    }
    await req.user.save();

    paymentRecord.paymentId = captured.id;
    paymentRecord.signature = crypto.createHmac('sha256', razorpayKeySecret)
      .update(`${orderId}|${captured.id}`).digest('hex');
    paymentRecord.status = 'success';
    await paymentRecord.save();

    return res.json({
      success: true,
      hasAccess: true,
      recovered: true,
      message: 'Payment recovered and course access activated',
      contentKey: purchase.contentKey,
      year: purchase.year,
      language: purchase.language
    });
  } catch (error) {
    console.error('Recover Payment Error:', error);
    return res.status(500).json({ success: false, message: 'Could not recover payment access' });
  }
});

// Recover the latest captured D.Pharm/course-content payment for this user
// and exact contentKey. This avoids charging again when Razorpay succeeded
// but the first verification request failed.
router.post('/recover-course-content', authenticateToken, async (req, res) => {
  try {
    const contentKey = normalizeText(req.body?.contentKey);
    if (!contentKey) {
      return res.status(400).json({ success: false, message: 'contentKey is required' });
    }

    const paymentRecord = await Payment.findOne({
      userId: req.user._id,
      productType: COURSE_CONTENT_TYPE,
      productId: contentKey,
      status: { $ne: 'success' }
    }).sort({ createdAt: -1 });

    if (!paymentRecord) {
      return res.status(404).json({ success: false, hasAccess: false, message: 'No pending payment order found' });
    }

    const paymentList = await razorpay.orders.fetchPayments(paymentRecord.orderId);
    const capturedPayments = Array.isArray(paymentList?.items) ? paymentList.items : [];
    const expectedAmount = Math.round(Number(paymentRecord.amount) * 100);
    const captured = capturedPayments.find((item) =>
      item && item.status === 'captured' &&
      String(item.order_id) === String(paymentRecord.orderId) &&
      Number(item.amount) === expectedAmount &&
      String(item.currency || 'INR').toUpperCase() === 'INR'
    );

    if (!captured) {
      return res.status(409).json({ success: false, hasAccess: false, message: 'No captured payment found for this order' });
    }

    const successfulPurchaseAt = captured.created_at ? new Date(Number(captured.created_at) * 1000) : new Date();
    const purchase = {
      productType: COURSE_CONTENT_TYPE,
      productId: String(paymentRecord.productId),
      productTitle: paymentRecord.productTitle || 'Premium Content',
      amount: paymentRecord.amount,
      purchasedAt: successfulPurchaseAt,
      expiresAt: getExpiryFromPaymentRecord(paymentRecord, successfulPurchaseAt),
      razorpayOrderId: paymentRecord.orderId,
      razorpayPaymentId: captured.id,
      course: paymentRecord.get('course') || '',
      category: paymentRecord.get('category') || '',
      semester: paymentRecord.get('semester') || '',
      year: paymentRecord.get('year') || '',
      language: normalizeUserLanguage(paymentRecord.get('language')),
      specialization: paymentRecord.get('specialization') || '',
      contentKey: paymentRecord.get('contentKey') || contentKey
    };

    const isBPharm = normalizeComparable(purchase.course) === 'b.pharm';
    const missingRequiredDetails =
      !purchase.course ||
      !purchase.category ||
      !purchase.contentKey ||
      (!isBPharm && (!purchase.year || !purchase.language));

    if (missingRequiredDetails) {
      return res.status(500).json({
        success: false,
        message: 'Saved payment is missing access details. Contact support; do not pay again.'
      });
    }

    if (!Array.isArray(req.user.purchasedItems)) req.user.purchasedItems = [];
    const existingPurchase = req.user.purchasedItems.find((item) => isSamePurchase(item, purchase));
    if (existingPurchase) {
      Object.assign(existingPurchase, purchase);
    } else {
      req.user.purchasedItems.unshift(purchase);
    }
    await req.user.save();

    paymentRecord.paymentId = captured.id;
    paymentRecord.signature = crypto.createHmac('sha256', razorpayKeySecret)
      .update(`${paymentRecord.orderId}|${captured.id}`).digest('hex');
    paymentRecord.status = 'success';
    await paymentRecord.save();

    return res.json({
      success: true,
      hasAccess: true,
      recovered: true,
      message: 'Payment recovered and access activated',
      contentKey: purchase.contentKey,
      year: purchase.year,
      language: purchase.language
    });
  } catch (error) {
    console.error('Recover Course Content Payment Error:', error);
    return res.status(500).json({ success: false, hasAccess: false, message: 'Payment recovery failed' });
  }
});

// ================= CHECK ACCESS =================
// Legacy item checks remain compatible. Scoped course-content purchases do NOT
// grant access through the global isPremium flag; they require an exact match.
router.get('/check-access/:type/:id', authenticateToken, async (req, res) => {
  try {
    const { type, id } = req.params;

    if (type === INTERVIEW_MATERIAL_TYPE && id === INTERVIEW_MATERIAL_ID) {
      const alreadyPurchased = req.user.purchasedItems?.some((item) =>
        item.productType === INTERVIEW_MATERIAL_TYPE && String(item.productId) === INTERVIEW_MATERIAL_ID
      );

      if (alreadyPurchased) {
        return res.json({ success: true, hasAccess: true, accessType: 'purchased', isPremium: false });
      }

      const CoursePrice = require('../models/CoursePrice');
      const pricingDoc = await CoursePrice.findOne({});
      const pricing = pricingDoc?.interviewMaterial;
      if (pricing && pricing.isActive !== false) {
        const basePrice = Number(pricing.price);
        const discount = Number(pricing.discount || 0);
        const validPricing = Number.isFinite(basePrice) && basePrice >= 0 && Number.isFinite(discount) && discount >= 0 && discount <= 100;
        const finalPrice = validPricing ? Math.round(basePrice * (1 - discount / 100) * 100) / 100 : null;
        if (validPricing && (pricing.accessType === 'free' || finalPrice <= 0)) {
          return res.json({ success: true, hasAccess: true, accessType: 'free', isPremium: false, price: basePrice, discount });
        }
        if (validPricing) {
          return res.json({ success: true, hasAccess: false, accessType: 'paid', isPremium: false, price: basePrice, discount, finalPrice });
        }
      }
      return res.json({ success: true, hasAccess: false, accessType: 'locked', isPremium: false });
    }

    const contentKey = normalizeText(req.query.contentKey);
    const course = normalizeText(req.query.course);
    const category = normalizeComparable(req.query.category);
    const semester = normalizeText(req.query.semester);
    const year = normalizeText(req.query.year);
    const language = normalizeComparable(req.query.language);
    const specialization = normalizeText(req.query.specialization);

    const isScopedCourseContent =
      type === COURSE_CONTENT_TYPE ||
      Boolean(contentKey) ||
      Boolean(course && category);

    // Keep the old premium shortcut for non-scoped legacy items only.
    if (!isScopedCourseContent && req.user.isPremium === true) {
      return res.json({
        success: true,
        hasAccess: true,
        isPremium: true
      });
    }

    // Check if exact content is configured as free in admin pricing.
    if (isScopedCourseContent) {
      const CoursePrice = require('../models/CoursePrice');
      const pricingDoc = await CoursePrice.findOne({});

      const freeEntry = pricingDoc?.contentPrices?.find((entry) => {
        const basePrice = Number(entry.price);
        const discount = Number(entry.discount ?? 0);

        const validPricing =
          Number.isFinite(basePrice) &&
          basePrice >= 0 &&
          Number.isFinite(discount) &&
          discount >= 0 &&
          discount <= 100;

        const finalPrice = validPricing
          ? Math.round(basePrice * (1 - discount / 100) * 100) / 100
          : null;

        const isFree =
          entry.accessType === 'free' ||
          (validPricing && finalPrice === 0);

        return (
          entry.isActive !== false &&
          isFree &&
          normalizeComparable(entry.course) === normalizeComparable(course) &&
          normalizeComparable(entry.category) === category &&
          normalizeComparable(entry.semester) === normalizeComparable(semester) &&
          normalizeComparable(entry.year) === normalizeComparable(year) &&
          normalizeComparable(entry.language) === normalizeComparable(language) &&
          normalizeComparable(entry.specialization) === normalizeComparable(specialization) &&
          normalizeComparable(entry.contentKey) === normalizeComparable(contentKey)
        );
      });

      if (freeEntry) {
        return res.json({
          success: true,
          hasAccess: true,
          isPremium: false,
          accessType: 'free'
        });
      }
    }

    const hasAccess = req.user.purchasedItems?.some((item) => {
      if (isScopedCourseContent) {
        return (
          isPurchaseActive(item) &&
          item.productType === COURSE_CONTENT_TYPE &&
          normalizeComparable(item.productId) === normalizeComparable(id) &&
          normalizeComparable(item.contentKey) === normalizeComparable(contentKey) &&
          normalizeComparable(item.course) === normalizeComparable(course) &&
          normalizeComparable(item.category) === category &&
          normalizeComparable(item.semester) === normalizeComparable(semester) &&
          normalizeComparable(item.year) === normalizeComparable(year) &&
          normalizeComparable(item.language) === normalizeComparable(language) &&
          normalizeComparable(item.specialization) === normalizeComparable(specialization)
        );
      }

      return (
        item.productType === type &&
        String(item.productId) === String(id)
      );
    });

    return res.json({
      success: true,
      hasAccess: Boolean(hasAccess),
      isPremium: !isScopedCourseContent && Boolean(req.user.isPremium),
      accessType: hasAccess ? 'purchased' : 'locked'
    });
  } catch (error) {
    console.error('Check Access Error:', error);
    return res.status(500).json({
      success: false,
      hasAccess: false,
      isPremium: false,
      message: 'Failed to check content access'
    });
  }
});

// ================= GET USER STATUS =================
router.get('/user-status', authenticateToken, async (req, res) => {
  try {
    return res.json({
      success: true,
      isPremium: req.user.isPremium || false,
      purchasedItems: req.user.purchasedItems || [],
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        isPremium: req.user.isPremium || false
      }
    });
  } catch (error) {
    console.error('User status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get user status'
    });
  }
});

module.exports = router;




