import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import toast, { Toaster } from "react-hot-toast";

import bannerImg from "../assets/dpharma.webp";

import {
  BookOpen,
  FileText,
  Video,
  Brain,
  Download,
  GraduationCap,
  PlayCircle,
  Lock,
  Eye,
  X,
  Crown,
  Sparkles,
  Rocket,
  ArrowLeft,
  CheckCircle,
  Book,
  Layers,
  FolderOpen,
  Zap,
  Award,
  Target,
  Gem,
  Shield,
  Trophy,
  ArrowRight,
  HeartPulse,
  Microscope,
  Pill,
  FlaskRound,
  Users,
  Stethoscope,
  ChevronRight,
  Code2,
  MessageSquare,
  Atom,
  Leaf,
  Beaker,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in";

// ========== CATEGORIES ==========
const categories = [
  {
    id: "Notes",
    label: "Notes",
    icon: BookOpen,
    gradient: "from-blue-600 via-indigo-600 to-purple-600",
    bgGradient: "from-blue-50 via-indigo-50 to-purple-50",
    glowColor: "rgba(99, 102, 241, 0.3)",
    description: "Click below to view Notes by Imperfect Pharmacy",
    stats: "500+ PDFs",
    badge: "Most Popular",
  },
  {
    id: "Exam Crash Course",
    label: "Exam Crash Course",
    icon: Rocket,
    gradient: "from-orange-500 via-amber-500 to-yellow-500",
    bgGradient: "from-orange-50 via-amber-50 to-yellow-50",
    glowColor: "rgba(251, 146, 60, 0.3)",
    description: "Click below to view Exam Crash Course by Imperfect Pharmacy",
    stats: "8 Semesters",
    badge: "🔥 Crash",
  },
  {
    id: "PYQs",
    label: "PYQs",
    icon: Brain,
    gradient: "from-rose-500 via-pink-500 to-purple-500",
    bgGradient: "from-rose-50 via-pink-50 to-purple-50",
    glowColor: "rgba(244, 63, 94, 0.3)",
    description: "Click below to view PYQs by Imperfect Pharmacy",
    stats: "1000+ Questions",
    badge: "📝 Exam",
  },
];

// ========== LANGUAGE OPTIONS ==========
const languages = [
  { id: "Hindi", label: "हिंदी", icon: Book, gradient: "from-orange-500 to-amber-500" },
  { id: "English", label: "English", icon: Book, gradient: "from-blue-500 to-cyan-500" },
];

// ========== YEAR COLORS ==========
const yearColors = [
  { gradient: "from-rose-500 to-pink-500", glow: "rgba(244,63,94,0.5)", bg: "from-rose-50 to-pink-50", border: "border-rose-200" },
  { gradient: "from-blue-500 to-cyan-500", glow: "rgba(59,130,246,0.5)", bg: "from-blue-50 to-cyan-50", border: "border-blue-200" },
];

// ========== SUBJECT COLORS ==========
const subjectColors = [
  { gradient: "from-violet-500 to-purple-500", glow: "rgba(139,92,246,0.2)", bg: "from-violet-50 to-purple-50" },
  { gradient: "from-blue-500 to-cyan-500", glow: "rgba(59,130,246,0.2)", bg: "from-blue-50 to-cyan-50" },
  { gradient: "from-emerald-500 to-teal-500", glow: "rgba(16,185,129,0.2)", bg: "from-emerald-50 to-teal-50" },
  { gradient: "from-rose-500 to-pink-500", glow: "rgba(244,63,94,0.2)", bg: "from-rose-50 to-pink-50" },
  { gradient: "from-amber-500 to-orange-500", glow: "rgba(251,146,60,0.2)", bg: "from-amber-50 to-orange-50" },
  { gradient: "from-cyan-500 to-sky-500", glow: "rgba(6,182,212,0.2)", bg: "from-cyan-50 to-sky-50" },
];

// ========== SUBJECT ICONS ==========
const subjectIcons = [
  { icon: Pill, color: "from-blue-100 to-cyan-100", textColor: "text-blue-600" },
  { icon: FlaskRound, color: "from-emerald-100 to-teal-100", textColor: "text-emerald-600" },
  { icon: Leaf, color: "from-green-100 to-emerald-100", textColor: "text-green-600" },
  { icon: HeartPulse, color: "from-rose-100 to-pink-100", textColor: "text-rose-600" },
  { icon: Users, color: "from-purple-100 to-indigo-100", textColor: "text-purple-600" },
  { icon: Brain, color: "from-amber-100 to-orange-100", textColor: "text-amber-600" },
  { icon: Stethoscope, color: "from-sky-100 to-blue-100", textColor: "text-sky-600" },
  { icon: Microscope, color: "from-violet-100 to-purple-100", textColor: "text-violet-600" },
];

// ========== UNIT COLORS ==========
const unitColors = [
  { gradient: "from-rose-500 to-pink-500", glow: "rgba(244,63,94,0.25)", bg: "from-rose-50 to-pink-50" },
  { gradient: "from-blue-500 to-cyan-500", glow: "rgba(59,130,246,0.25)", bg: "from-blue-50 to-cyan-50" },
  { gradient: "from-emerald-500 to-teal-500", glow: "rgba(16,185,129,0.25)", bg: "from-emerald-50 to-teal-50" },
  { gradient: "from-purple-500 to-indigo-500", glow: "rgba(139,92,246,0.25)", bg: "from-purple-50 to-indigo-50" },
  { gradient: "from-orange-500 to-amber-500", glow: "rgba(251,146,60,0.25)", bg: "from-orange-50 to-amber-50" },
  { gradient: "from-pink-500 to-rose-500", glow: "rgba(236,72,153,0.25)", bg: "from-pink-50 to-rose-50" },
];

// ========== D.PHARM SUBJECTS BY YEAR ==========
const DPHARM_SUBJECTS = {
  1: ["Pharmaceutics", "Pharmaceutical Chemistry", "Pharmacognosy", "Human Anatomy & Physiology", "Social Pharmacy"],
  2: ["Pharmacology", "Community Pharmacy & Management", "Biochemistry & Clinical Pathology", "Pharmacotherapeutics", "Hospital & Clinical Pharmacy", "Pharmacy Law & Ethics"],
};

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

// High-resolution in-page PDF renderer for desktop and mobile browsers.
const PdfCanvasPreview = ({ url, httpHeaders = {} }) => {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let loadingTask = null;
    let pdfDocument = null;
    const renderTasks = [];
    const container = containerRef.current;

    const renderPdf = async () => {
      if (!container || !url) return;
      container.replaceChildren();
      setLoading(true);
      setError("");

      try {
        loadingTask = pdfjsLib.getDocument({
          url,
          httpHeaders,
          rangeChunkSize: 1024 * 1024,
          disableAutoFetch: true,
          disableStream: true,
          withCredentials: false,
        });
        pdfDocument = await loadingTask.promise;
        if (cancelled) return;

        for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
          if (cancelled) return;
          const page = await pdfDocument.getPage(pageNumber);
          const baseViewport = page.getViewport({ scale: 1 });
          const availableWidth = Math.max(280, (container.clientWidth || window.innerWidth) - 20);
          const scale = Math.min(1.6, availableWidth / baseViewport.width);
          const viewport = page.getViewport({ scale });
          const pixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);

          const wrapper = document.createElement("div");
          wrapper.style.width = "100%";
          wrapper.style.display = "flex";
          wrapper.style.justifyContent = "center";
          wrapper.style.padding = "10px 0";
          wrapper.style.marginBottom = "12px";
          wrapper.style.background = "#e5e7eb";

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { alpha: false });
          if (!context) throw new Error("PDF canvas render nahi ho paaya.");
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = "auto";
          canvas.style.maxWidth = "100%";
          canvas.style.display = "block";
          canvas.style.background = "#fff";
          canvas.style.boxShadow = "0 2px 12px rgba(0,0,0,.12)";
          wrapper.appendChild(canvas);
          container.appendChild(wrapper);

          const task = page.render({
            canvasContext: context,
            viewport,
            transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0],
          });
          renderTasks.push(task);
          await task.promise;
        }

        if (!cancelled) setLoading(false);
      } catch (err) {
        if (!cancelled) {
          console.error("D.Pharm PDF preview error:", err);
          setError(err?.message || "PDF preview load nahi ho paayi.");
          setLoading(false);
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => {
        try { task.cancel(); } catch { /* ignore */ }
      });
      try { loadingTask?.destroy(); } catch { /* ignore */ }
      try { pdfDocument?.destroy(); } catch { /* ignore */ }
      if (container) container.replaceChildren();
    };
  }, [url]);

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto bg-slate-200 p-2 sm:p-4">
      {loading && (
        <div className="sticky top-2 z-10 mx-auto mb-3 w-fit rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow">
          Loading PDF preview...
        </div>
      )}
      {error && (
        <div className="mx-auto mt-6 max-w-xl rounded-xl bg-white p-5 text-center text-sm font-medium text-red-600">
          {error}
        </div>
      )}
      <div ref={containerRef} className="mx-auto w-full max-w-4xl" />
    </div>
  );
};

const DPharm = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState(null);
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [loading, setLoading] = useState(false);
  const [contentLoading, setContentLoading] = useState(false);
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [mousePositions, setMousePositions] = useState({});

  const [units, setUnits] = useState([]);
  const [unitContent, setUnitContent] = useState([]);
  const [isPremium, setIsPremium] = useState(false);
  const [user, setUser] = useState(null);
  const [premiumPrice, setPremiumPrice] = useState(999);
  const [unlockedYears, setUnlockedYears] = useState([]);
  const [yearAccessLoading, setYearAccessLoading] = useState(false);
  const [yearPricing, setYearPricing] = useState([]);
  const [yearDurations, setYearDurations] = useState([]);
  const [purchaseConfirmation, setPurchaseConfirmation] = useState(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingReadyKey, setPricingReadyKey] = useState("");
  const [pendingNavbarYear, setPendingNavbarYear] = useState(null);

  const [directFiles, setDirectFiles] = useState([]);
  const [isDirectLoading, setIsDirectLoading] = useState(false);
  const [directError, setDirectError] = useState("");
  const [yearSamplePreview, setYearSamplePreview] = useState(null);
  const [protectedPdfPreview, setProtectedPdfPreview] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const downloadControllerRef = useRef(null);
  const downloadHideTimerRef = useRef(null);
  const [yearSampleLoading, setYearSampleLoading] = useState(false);

  const contentRequestIdRef = useRef(0);
  const contentAbortControllerRef = useRef(null);
  const contentCacheRef = useRef(new Map());

  // ✅ HISTORY SYNC REFS
  const isPopStateRef = useRef(false);
  const currentStepRef = useRef(1);
  const isDirectFilesCategoryRef = useRef(false);

  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);

  useEffect(() => {
    isDirectFilesCategoryRef.current =
      selectedCategory === "Exam Crash Course" || selectedCategory === "PYQs";
  }, [selectedCategory]);

  const isDirectFilesCategory = () =>
    selectedCategory === "Exam Crash Course" || selectedCategory === "PYQs";

  const getAvailableSubjects = () => {
    const year = Number(selectedYear);
    return Array.isArray(DPHARM_SUBJECTS[year]) ? DPHARM_SUBJECTS[year] : [];
  };

  // ========== FETCH NOTES ==========
  const fetchUnitContent = async ({
    force = false,
    category = selectedCategory,
    language = selectedLanguage,
    year = selectedYear,
    subject = selectedSubject,
  } = {}) => {
    if (!category || !year || !subject) {
      setUnitContent([]);
      setUnits([]);
      setContentLoading(false);
      return;
    }

    const cacheKey = ["D.Pharm", String(category), String(language || ""), String(year), String(subject)].join("::");

    if (!force && contentCacheRef.current.has(cacheKey)) {
      const cached = contentCacheRef.current.get(cacheKey);
      setUnitContent(cached.content);
      setUnits(cached.units);
      setContentLoading(false);
      return;
    }

    const requestId = ++contentRequestIdRef.current;

    if (contentAbortControllerRef.current) {
      contentAbortControllerRef.current.abort();
    }

    const controller = new AbortController();
    contentAbortControllerRef.current = controller;
    setContentLoading(true);

    const languageCandidates =
      category !== "PYQs" && language
        ? String(language).toLowerCase() === "hindi"
          ? ["Hindi", "हिंदी", "हिन्दी"]
          : [language]
        : [null];

    const baseParams = { course: "D.Pharm", category, year, subject };

    const getRawContent = (data) => {
      const candidates = [data, data?.data, data?.notes, data?.documents, data?.results, data?.items];
      for (const value of candidates) {
        if (Array.isArray(value)) return value;
      }
      return [];
    };

    const getUnitNumber = (value) => {
      if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
      const text = String(value ?? "").trim();
      if (!text) return null;
      const match = text.match(/\b(?:unit\s*[-:#]?\s*)?(\d+)\b/i);
      if (!match) return null;
      const number = Number(match[1]);
      return Number.isInteger(number) && number > 0 ? number : null;
    };

    const buildUnits = (content) => {
      const unitMap = new Map();
      content.forEach((item) => {
        const unitValue = getUnitNumber(item?.unit ?? item?.unitNumber ?? item?.unitNo);
        if (!unitValue) return;

        if (!unitMap.has(unitValue)) {
          unitMap.set(unitValue, { id: unitValue, name: `Unit ${unitValue}`, topics: [] });
        }

        const unit = unitMap.get(unitValue);
        const topicValues = [...(Array.isArray(item?.topics) ? item.topics : []), ...(item?.topic ? [item.topic] : [])];

        topicValues.forEach((topic) => {
          const cleanTopic = String(topic ?? "").trim();
          if (cleanTopic && !unit.topics.includes(cleanTopic)) {
            unit.topics.push(cleanTopic);
          }
        });
      });
      return Array.from(unitMap.values()).sort((a, b) => a.id - b.id);
    };

    let lastError = null;

    for (const languageValue of languageCandidates) {
      const params = { ...baseParams };
      if (languageValue) params.language = languageValue;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const res = await axios.get(`${API_BASE}/api/admin/public/notes`, {
            params,
            signal: controller.signal,
            timeout: 15000,
            headers: { Accept: "application/json" },
          });

          if (controller.signal.aborted || requestId !== contentRequestIdRef.current) return;

          const rawContent = getRawContent(res.data);

          if (rawContent.length === 0 && languageCandidates.length > 1) break;

          const derivedUnits = buildUnits(rawContent);
          const cachedData = { content: rawContent, units: derivedUnits };
          contentCacheRef.current.set(cacheKey, cachedData);

          setUnitContent(rawContent);
          setUnits(derivedUnits);
          setContentLoading(false);
          return;
        } catch (error) {
          if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || controller.signal.aborted) return;

          lastError = error;
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
    }

    if (controller.signal.aborted || requestId !== contentRequestIdRef.current) return;

    console.error("Failed to fetch D.Pharm subject content:", lastError);
    setContentLoading(false);

    const cached = contentCacheRef.current.get(cacheKey);
    if (cached) {
      setUnitContent(cached.content);
      setUnits(cached.units);
    }
    toast.error("Content load nahi ho paaya. Retry karein.");
  };

  // FETCH DIRECT FILES
  const fetchDirectFiles = async () => {
    if (!selectedCategory || !selectedLanguage || !selectedYear || !selectedSubject) return;

    const cacheKey = [
      "D.Pharm",
      selectedCategory,
      String(selectedLanguage),
      String(selectedYear),
      String(selectedSubject),
      "direct",
    ].join("||");
    const requestId = ++contentRequestIdRef.current;

    if (contentAbortControllerRef.current) {
      contentAbortControllerRef.current.abort();
      contentAbortControllerRef.current = null;
    }

    const cached = contentCacheRef.current.get(cacheKey);
    if (cached) {
      setDirectFiles(cached.files);
    } else {
      setDirectFiles([]);
    }

    setIsDirectLoading(true);
    setDirectError("");

    const controller = new AbortController();
    contentAbortControllerRef.current = controller;

    const getRawFiles = (data) => {
      if (Array.isArray(data)) return data;
      const candidates = [data?.data, data?.files, data?.documents, data?.results, data?.items];
      for (const v of candidates) if (Array.isArray(v)) return v;
      return [];
    };

    try {
      const res = await axios.get(`${API_BASE}/api/admin/public/direct-files`, {
        params: {
          course: "D.Pharm",
          category: selectedCategory,
          language: selectedLanguage,
          year: selectedYear,
          subject: selectedSubject,
        },
        signal: controller.signal,
        timeout: 15000,
        headers: { Accept: "application/json", "Cache-Control": "no-cache" },
      });

      if (requestId !== contentRequestIdRef.current) return;

      const files = getRawFiles(res?.data)
        .filter(Boolean)
        .filter((item) => {
          const catMatch =
            item?.category == null ||
            String(item.category).trim() === String(selectedCategory).trim();

          const languageMatch =
            item?.language == null ||
            String(item.language).trim().toLowerCase() ===
              String(selectedLanguage).trim().toLowerCase();

          const normalizeYear = (value) => {
            if (value == null || String(value).trim() === "") return null;
            const raw = String(value).trim().toLowerCase();
            if (/\b(first|1st)\b/.test(raw) || /^1$/.test(raw) || /\byear\s*1\b/.test(raw) || /^1\s*st\s*year$/.test(raw)) return "1";
            if (/\b(second|2nd)\b/.test(raw) || /^2$/.test(raw) || /\byear\s*2\b/.test(raw) || /^2\s*nd\s*year$/.test(raw)) return "2";
            const match = raw.match(/^\s*([12])\s*(st|nd|rd|th)?(?:\s*year)?\s*$/) || raw.match(/^\s*year\s*([12])\s*$/);
            return match ? String(match[1]) : raw.replace(/\s+/g, " ");
          };
          const itemYear = normalizeYear(item?.year);
          const selectedYearNormalized = normalizeYear(selectedYear);
          const yearMatch =
            itemYear == null ||
            selectedYearNormalized == null ||
            itemYear === selectedYearNormalized;

          const subjectMatch =
            item?.subject == null ||
            String(item.subject).trim().toLowerCase() ===
              String(selectedSubject).trim().toLowerCase();

          return catMatch && languageMatch && yearMatch && subjectMatch;
        });

      contentCacheRef.current.set(cacheKey, { files, timestamp: Date.now() });
      setDirectFiles(files);
      setDirectError("");
    } catch (error) {
      if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || controller.signal.aborted) return;
      if (requestId !== contentRequestIdRef.current) return;
      console.error("Direct files fetch error:", error);
      setDirectError(error?.response?.data?.message || "Files load nahi ho paayi.");
      if (!cached) setDirectFiles([]);
    } finally {
      if (requestId === contentRequestIdRef.current) {
        setIsDirectLoading(false);
        contentAbortControllerRef.current = null;
      }
    }
  };

  // ========== EFFECT ==========
  useEffect(() => {
    if (
      isDirectFilesCategory() &&
      selectedLanguage &&
      selectedYear &&
      selectedSubject
    ) {
      fetchDirectFiles();
    } else if (selectedCategory && selectedYear && selectedSubject) {
      fetchUnitContent({
        category: selectedCategory,
        language: selectedLanguage,
        year: selectedYear,
        subject: selectedSubject,
      });
    } else {
      setUnits([]);
      setUnitContent([]);
      setContentLoading(false);
    }
  }, [selectedCategory, selectedLanguage, selectedYear, selectedSubject]);

  // ========== BROWSER HISTORY: one entry per D.Pharm step ==========
  const lastHistoryStepRef = useRef(1);

  useEffect(() => {
    // Mark the current D.Pharm page as step 1 without adding a new entry.
    // This gives steps 2-5 a stable base entry to return to.
    window.history.replaceState(
      { ...(window.history.state || {}), dpharmStep: 1 },
      "",
      window.location.href
    );

    const handlePopState = (event) => {
      const current = currentStepRef.current;
      if (current <= 1) return;

      // The browser has ALREADY moved to the previous history entry.
      // Do not push another entry here, otherwise Back gets trapped.
      const stateStep = Number(event.state?.dpharmStep);
      const targetStep =
        Number.isInteger(stateStep) && stateStep >= 1 && stateStep < current
          ? stateStep
          : current - 1;

      isPopStateRef.current = true;
      currentStepRef.current = targetStep;
      lastHistoryStepRef.current = targetStep;
      setCurrentStep(targetStep);

      if (targetStep <= 4) {
        setSelectedSubject(null);
        setUnits([]);
        setUnitContent([]);
        setDirectFiles([]);
        setContentLoading(false);
      }
      if (targetStep <= 3) {
        setSelectedYear(null);
      }
      if (targetStep <= 2) {
        setSelectedLanguage(null);
      }
      if (targetStep <= 1) {
        setSelectedCategory(null);
        setSelectedLanguage(null);
        setSelectedYear(null);
        setSelectedSubject(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      lastHistoryStepRef.current = currentStep;
      return;
    }

    const previousStep = lastHistoryStepRef.current;

    // Add exactly one browser-history entry for every forward step.
    // If a deep link opens directly at step 3/4/5, create the
    // intermediate entries too, so Back still walks through each step.
    if (currentStep > previousStep) {
      for (let step = previousStep + 1; step <= currentStep; step += 1) {
        window.history.pushState(
          { ...(window.history.state || {}), dpharmStep: step },
          "",
          window.location.href
        );
      }
    }

    lastHistoryStepRef.current = currentStep;
  }, [currentStep]);

  // ========== HANDLERS ==========
  const handleCategoryClick = (categoryId) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedCategory(categoryId);
    setSelectedLanguage(null);
    setSelectedYear(null);
    setPendingNavbarYear(null);
    setPricingReadyKey("");
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setContentLoading(false);

    setCurrentStep(2);
  };

  const handleLanguageClick = (languageId) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedLanguage(languageId);
    setCurrentStep(3);
    setSelectedYear(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setContentLoading(false);
  };

  const handleYearClick = async (year) => {
    if (loading || pricingLoading) return;

    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedYear(year);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setContentLoading(false);

    const scope = getScopeDetails({ year });
    const pricing = getYearPricing(year);
    const isFree = pricing?.accessType === "free" || (pricing && Number(pricing.price || 0) <= 0);

    if (isFree) {
      setUnlockedYears((previous) => previous.includes(Number(year)) ? previous : [...previous, Number(year)]);
      setCurrentStep(4);
      return;
    }

    try {
      setLoading(true);
      const hasAccess = await checkDPharmAccess(scope);
      if (hasAccess) {
        setCurrentStep(4);
        return;
      }

      const recovered = await tryRecoverDPharmPayment(scope);
      if (recovered) {
        toast.success("Previous successful payment recovered. Year unlocked!");
        setCurrentStep(4);
        return;
      }

      handlePremiumPurchase(() => setCurrentStep(4), scope);
    } catch (error) {
      console.error("D.Pharm year access check error:", error);
      toast.error(
        error.response?.data?.message ||
        "Year access check nahi ho paaya. Please dobara try karo."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const state = location.state;
    if (state?.course !== "D.Pharm" || !state.category) return;

    const validCategory = categories.some((item) => item.id === state.category);
    const validLanguage = ["Hindi", "English"].includes(state.language);
    if (!validCategory) return;

    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    const requestedYear = Number(state.year);
    const hasRequestedYear = validLanguage && [1, 2].includes(requestedYear);

    setPendingNavbarYear(null);
    setPricingReadyKey("");
    setYearPricing([]);
    setSelectedCategory(state.category);
    setSelectedLanguage(validLanguage ? state.language : null);
    setSelectedYear(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setContentLoading(false);
    setCurrentStep(validLanguage ? 3 : 2);

    if (hasRequestedYear) {
      setPendingNavbarYear(requestedYear);
    }

    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]);

  const handleSubjectClick = (subject) => {
    const category = selectedCategory;
    const language = selectedLanguage;
    const year = selectedYear;

    if (!category || !year || !subject) {
      toast.error("Please select category, language/year and subject first.");
      return;
    }

    setSelectedSubject(subject);

    if (isDirectFilesCategory()) {
      setCurrentStep(5);
      setContentLoading(false);
      return;
    }

    setCurrentStep(5);
    setContentLoading(true);

    const cacheKey = ["D.Pharm", String(category), String(language || ""), String(year), String(subject)].join("::");
    const cached = contentCacheRef.current.get(cacheKey);

    if (cached) {
      setUnitContent(cached.content);
      setUnits(cached.units);
      setContentLoading(false);
      return;
    }

    setUnits([]);
    setUnitContent([]);

    fetchUnitContent({ category, language, year, subject, force: false });
  };

  const goBack = () => {
    if (currentStep > 1) {
      // Let the browser pop the matching step entry. The popstate
      // handler updates React state and clears selections for that step.
      window.history.back();
    }
  };

  const resetNavigation = () => {
    if (currentStep > 1) {
      window.history.go(1 - currentStep);
      return;
    }

    setCurrentStep(1);
    setSelectedCategory(null);
    setSelectedLanguage(null);
    setSelectedYear(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
  };

  // ========== STYLES ==========
  useEffect(() => {
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes floatMedium { 0%, 100% { transform: translateY(0px) scale(1); } 50% { transform: translateY(-12px) scale(1.02); } }
      @keyframes shimmerSlide { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
      @keyframes pulseGlow { 0%, 100% { box-shadow: 0 0 20px rgba(99, 102, 241, 0.15); } 50% { box-shadow: 0 0 60px rgba(99, 102, 241, 0.35); } }
      @keyframes slideUp { from { opacity: 0; transform: translateY(60px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes slideDown { from { opacity: 0; transform: translateY(-40px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes scaleIn { from { opacity: 0; transform: scale(0.7) rotate(-5deg); } to { opacity: 1; transform: scale(1) rotate(0deg); } }
      @keyframes rotateGlow { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      @keyframes borderPulse { 0%, 100% { border-color: rgba(99,102,241,0.2); } 50% { border-color: rgba(99,102,241,0.6); } }
      @keyframes pop { 0% { transform: scale(0.8); opacity: 0; } 50% { transform: scale(1.05); opacity: 0.8; } 100% { transform: scale(1); opacity: 1; } }
      @keyframes premiumFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
      @keyframes premiumShine { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
      @keyframes premiumPulse { 0%, 100% { opacity: 0.6; transform: scale(1); } 50% { opacity: 1; transform: scale(1.05); } }
      @keyframes premiumBorderFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
      @keyframes premiumSparkle { 0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.8; } 50% { transform: scale(1.2) rotate(180deg); opacity: 1; } }
      @keyframes premiumNumberPop { 0% { transform: scale(1); } 50% { transform: scale(1.1) rotate(-3deg); } 100% { transform: scale(1) rotate(0deg); } }
      @keyframes floatText { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
      @keyframes gradientMove { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }

      .premium-card { animation: premiumFloat 4s ease-in-out infinite; transition: all 0.3s cubic-bezier(0.23, 1, 0.32, 1); }
      .premium-card::before {
        content: ''; position: absolute; inset: -2px; border-radius: 16px; padding: 2px;
        background: linear-gradient(90deg, rgba(99,102,241,0.3), rgba(168,85,247,0.3), rgba(236,72,153,0.3), rgba(99,102,241,0.3));
        background-size: 300% 100%;
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor; mask-composite: exclude;
        animation: premiumBorderFlow 6s ease-in-out infinite; opacity: 0.7; pointer-events: none;
      }
      .premium-card .glow-ring { position: absolute; inset: -4px; border-radius: 18px; background: radial-gradient(circle at var(--x, 50%) var(--y, 50%), rgba(255,255,255,0.15) 0%, transparent 60%); opacity: 0.6; pointer-events: none; transition: opacity 0.3s ease; }
      .premium-card .shine-overlay { position: absolute; inset: 0; border-radius: 14px; background: linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 40%, rgba(255,255,255,0) 60%, rgba(255,255,255,0.2) 100%); background-size: 300% 100%; animation: premiumShine 8s ease-in-out infinite; pointer-events: none; }
      .premium-card .sparkle-dot { animation: premiumSparkle 3s ease-in-out infinite; }
      .premium-card .number-glow { animation: premiumNumberPop 3s ease-in-out infinite; }
      .premium-card .status-pulse { animation: premiumPulse 2s ease-in-out infinite; }
      .premium-card:hover { transform: translateY(-12px) scale(1.02); box-shadow: 0 20px 60px rgba(0,0,0,0.15); }
      .premium-card:hover .glow-ring { opacity: 1; }
      .premium-card .gradient-text { background-size: 200% auto; animation: premiumShine 4s ease-in-out infinite; }

      .category-card-1 { animation-delay: 0.1s; } .category-card-2 { animation-delay: 0.2s; } .category-card-3 { animation-delay: 0.3s; }
      .language-card-1 { animation-delay: 0.1s; } .language-card-2 { animation-delay: 0.2s; }
      .year-card-1 { animation-delay: 0.1s; } .year-card-2 { animation-delay: 0.2s; }
      .subject-card-1 { animation-delay: 0.06s; } .subject-card-2 { animation-delay: 0.12s; }
      .subject-card-3 { animation-delay: 0.18s; } .subject-card-4 { animation-delay: 0.24s; }
      .subject-card-5 { animation-delay: 0.3s; } .subject-card-6 { animation-delay: 0.36s; }
      .unit-card-1 { animation-delay: 0.05s; } .unit-card-2 { animation-delay: 0.1s; }
      .unit-card-3 { animation-delay: 0.15s; } .unit-card-4 { animation-delay: 0.2s; }

      .animate-float-medium { animation: floatMedium 3.5s ease-in-out infinite; }
      .animate-slide-up { animation: slideUp 0.7s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-slide-down { animation: slideDown 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-scale-in { animation: scaleIn 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-pulse-glow { animation: pulseGlow 2.5s ease-in-out infinite; }
      .animate-border-pulse { animation: borderPulse 2s ease-in-out infinite; }
      .animate-pop { animation: pop 0.5s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-float-text { animation: floatText 3s ease-in-out infinite; }
      .animate-gradient { animation: gradientMove 8s ease-in-out infinite; background-size: 200% 200%; }

      .glass-effect { background: rgba(255,255,255,0.7); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }

      /* ✅ MOBILE VIEW FIX: 3 CARDS PER ROW */
      @media (max-width: 768px) {
        .subject-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .unit-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
      }
      @media (max-width: 480px) {
        .subject-grid { grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
        .unit-grid { grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
      }
    `;
    document.head.appendChild(styleSheet);
    return () => document.head.removeChild(styleSheet);
  }, []);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Space+Grotesk:wght@300;400;500;600;700;800&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    return () => {
      contentRequestIdRef.current += 1;
      if (contentAbortControllerRef.current) {
        contentAbortControllerRef.current.abort();
        contentAbortControllerRef.current = null;
      }
      if (downloadControllerRef.current) {
        downloadControllerRef.current.abort();
        downloadControllerRef.current = null;
      }
      if (downloadHideTimerRef.current) {
        window.clearTimeout(downloadHideTimerRef.current);
        downloadHideTimerRef.current = null;
      }
    };
  }, []);

  const handleCardMouseMove = (cardId, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePositions((prev) => ({ ...prev, [cardId]: { x, y } }));
  };

  const handleCardMouseLeave = (cardId) => {
    setHoveredCard(null);
    setMousePositions((prev) => {
      const n = { ...prev };
      delete n[cardId];
      return n;
    });
  };

  // ========== D.PHARM SCOPED PAYMENT + VIEW/DOWNLOAD ==========
  const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("userToken") ||
    localStorage.getItem("authToken");

  const getDPharmContentKey = (overrides = {}) => {
    const category = overrides.category ?? selectedCategory;
    const year = overrides.year ?? selectedYear;
    const language = overrides.language ?? selectedLanguage;
    const parts = ["D.Pharm", category, String(year || ""), String(language || "")].filter(Boolean);
    return parts.join("|").toLowerCase().replace(/\s+/g, "-");
  };

  const getScopeDetails = (overrides = {}) => ({
    course: "D.Pharm",
    category: String(overrides.category ?? selectedCategory ?? ""),
    semester: "",
    year: String(overrides.year ?? selectedYear ?? ""),
    language: String(overrides.language ?? selectedLanguage ?? ""),
    specialization: "",
    contentKey: getDPharmContentKey(overrides),
  });

  useEffect(() => {
    let cancelled = false;

    const loadYearPricing = async () => {
      if (!selectedCategory || !selectedLanguage) {
        setYearPricing([]);
        setPricingLoading(false);
        return;
      }

      setPricingLoading(true);
      setPricingReadyKey("");
      try {
        const response = await axios.get(`${API_BASE}/api/admin/public-price`, {
          headers: { Accept: "application/json", "Cache-Control": "no-cache" },
        });
        const entries = Array.isArray(response.data?.contentPrices)
          ? response.data.contentPrices
          : [];
        const durationEntries = Array.isArray(response.data?.contentDurations)
          ? response.data.contentDurations
          : [];

        const matchingDurations = durationEntries.filter((entry) =>
          String(entry?.course || "").trim().toLowerCase() === "d.pharm" &&
          String(entry?.category || "").trim().toLowerCase() === String(selectedCategory).trim().toLowerCase() &&
          (!String(entry?.language || "").trim() ||
            String(entry.language).trim().toLowerCase() === String(selectedLanguage).trim().toLowerCase()) &&
          String(entry?.year || "").trim() !== ""
        );

        const matching = entries.filter((entry) => {
          const entryKey = String(entry?.contentKey || "").trim().toLowerCase();
          const entryCourse = String(entry?.course || "").trim().toLowerCase();
          const entryCategory = String(entry?.category || "").trim().toLowerCase();

          return (
            entry?.isActive !== false &&
            entryCourse === "d.pharm" &&
            entryCategory === String(selectedCategory).trim().toLowerCase() &&
            [1, 2].some((year) => entryKey === getDPharmContentKey({ year }).toLowerCase())
          );
        });

        if (!cancelled) {
          setYearPricing(matching);
          setYearDurations(matchingDurations);
        }
      } catch (error) {
        console.error("D.Pharm year pricing load failed:", error);
        if (!cancelled) {
          setYearPricing([]);
          setYearDurations([]);
        }
      } finally {
        if (!cancelled) {
          setPricingLoading(false);
          setPricingReadyKey(`${selectedCategory}|${selectedLanguage}`);
        }
      }
    };

    loadYearPricing();
    return () => { cancelled = true; };
  }, [selectedCategory, selectedLanguage]);

  const getYearPricing = (year) => {
    const key = getDPharmContentKey({ year }).toLowerCase();
    return yearPricing.find((entry) => String(entry?.contentKey || "").trim().toLowerCase() === key);
  };

  const getYearDuration = (year) => {
    const duration = yearDurations.find((entry) =>
      String(entry?.course || "").trim().toLowerCase() === "d.pharm" &&
      String(entry?.category || "").trim().toLowerCase() === String(selectedCategory || "").trim().toLowerCase() &&
      (!String(entry?.language || "").trim() ||
        String(entry.language).trim().toLowerCase() === String(selectedLanguage || "").trim().toLowerCase()) &&
      String(entry?.year || "").trim() === String(year)
    );
    if (!duration) return "";

    const parts = [
      [Number(duration.durationYears || 0), "Year", "Years"],
      [Number(duration.durationMonths || 0), "Month", "Months"],
      [Number(duration.durationDays || 0), "Day", "Days"],
      [Number(duration.durationHours || 0), "Hour", "Hours"],
      [Number(duration.durationMinutes || 0), "Minute", "Minutes"],
    ];

    return parts
      .filter(([value]) => Number.isFinite(value) && value > 0)
      .map(([value, singular, plural]) => `${value} ${value === 1 ? singular : plural}`)
      .join(" + ");
  };

  useEffect(() => {
    if (
      !pendingNavbarYear ||
      pricingLoading ||
      !selectedCategory ||
      !selectedLanguage ||
      pricingReadyKey !== `${selectedCategory}|${selectedLanguage}`
    ) return;

    const year = pendingNavbarYear;
    setPendingNavbarYear(null);
    handleYearClick(year);
  }, [pendingNavbarYear, pricingLoading, pricingReadyKey, selectedCategory, selectedLanguage]);

  useEffect(() => {
    let cancelled = false;
    const loadYearAccess = async () => {
      if (!selectedCategory || !selectedLanguage) {
        setUnlockedYears([]);
        setYearAccessLoading(false);
        return;
      }

      const token = getToken();
      setUnlockedYears([]);
      if (!token) {
        setYearAccessLoading(false);
        return;
      }

      setYearAccessLoading(true);
      try {
        const results = await Promise.all([1, 2].map(async (year) => {
          const scope = getScopeDetails({ year });
          const params = new URLSearchParams({
            contentKey: scope.contentKey,
            course: scope.course,
            category: scope.category,
            semester: "",
            year: scope.year,
            language: scope.language,
            specialization: "",
          });
          const response = await axios.get(
            `${API_BASE}/api/payment/check-access/course-content/${encodeURIComponent(scope.contentKey)}?${params.toString()}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          return response.data?.hasAccess ? year : null;
        }));
        if (!cancelled) setUnlockedYears(results.filter((year) => year !== null));
      } catch (error) {
        if (!cancelled) {
          console.error("D.Pharm year access check failed:", error);
          setUnlockedYears([]);
        }
      } finally {
        if (!cancelled) setYearAccessLoading(false);
      }
    };

    loadYearAccess();
    return () => { cancelled = true; };
  }, [selectedCategory, selectedLanguage]);

  const checkDPharmAccess = async (scopeOverride = null) => {
    const token = getToken();
    if (!token) {
      toast.error("Payment/content access se pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return false;
    }
    const scope = scopeOverride || getScopeDetails();
    if (!scope.category || !scope.year || !scope.language) {
      toast.error("Pehle category, language aur year select karo.");
      return false;
    }

    const params = new URLSearchParams({
      contentKey: scope.contentKey,
      course: scope.course,
      category: scope.category,
      semester: scope.semester,
      year: scope.year,
      language: scope.language,
      specialization: scope.specialization,
    });

    const response = await axios.get(
      `${API_BASE}/api/payment/check-access/course-content/${encodeURIComponent(scope.contentKey)}?${params.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return Boolean(response.data?.hasAccess);
  };

  const tryRecoverDPharmPayment = async (scope) => {
    const token = getToken();
    try {
      const response = await axios.post(
        `${API_BASE}/api/payment/recover-course-content`,
        { contentKey: scope.contentKey },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return Boolean(response.data?.hasAccess);
    } catch (error) {
      if ([404, 409].includes(error.response?.status)) return false;
      throw error;
    }
  };

  const handlePremiumPurchase = (afterSuccess = null, scopeOverride = null) => {
    const scope = scopeOverride || getScopeDetails();
    const pricing = getYearPricing(scope.year);

    if (!pricing || pricing.isActive === false) {
      toast.error("Is year ki admin pricing nahi mili. Payment start nahi ki gayi.");
      return;
    }

    if (pricing.accessType === "free" || Number(pricing.price || 0) <= 0) {
      toast.success("Yeh year free hai.");
      setUnlockedYears((current) =>
        current.includes(Number(scope.year)) ? current : [...current, Number(scope.year)]
      );
      if (typeof afterSuccess === "function") afterSuccess();
      return;
    }

    const basePrice = Number(pricing.price);
    const discount = Number(pricing.discount ?? 0);
    const finalPrice = Math.round(basePrice * (1 - discount / 100) * 100) / 100;

    if (
      !Number.isFinite(basePrice) || basePrice <= 0 ||
      !Number.isFinite(discount) || discount < 0 || discount > 100 ||
      !Number.isFinite(finalPrice) || finalPrice <= 0
    ) {
      toast.error("Admin pricing invalid hai. Payment start nahi ki gayi.");
      return;
    }

    const accessDuration = getYearDuration(scope.year);
    if (!accessDuration) {
      toast.error("Is year ki admin access duration nahi mili. Payment start nahi ki gayi.");
      return;
    }

    setPurchaseConfirmation({
      scope,
      basePrice,
      discount,
      finalPrice,
      accessDuration,
      title: `D.Pharm ${scope.category} - ${scope.language} - Year ${scope.year}`,
      afterSuccess,
    });
  };

  const startDPharmCheckout = async (afterSuccess = null, scopeOverride = null) => {
    const token = getToken();
    if (!token) {
      toast.error("Payment se pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    const scope = scopeOverride || getScopeDetails();
    if (!scope.category || !scope.year || !scope.language) {
      toast.error("Pehle category, language aur year select karo.");
      return;
    }

    const productTitle = `D.Pharm ${scope.category} - ${scope.language} - Year ${scope.year}`;
    let checkoutWindow = null;

    try {
      setLoading(true);
      const scriptLoaded = await new Promise((resolve) => {
        if (window.Razorpay) return resolve(true);
        const existing = document.querySelector('script[data-razorpay-checkout="true"]');
        if (existing) {
          existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
          existing.addEventListener("error", () => resolve(false), { once: true });
          return;
        }
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.async = true;
        script.dataset.razorpayCheckout = "true";
        script.onload = () => resolve(Boolean(window.Razorpay));
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
      });
      if (!scriptLoaded) throw new Error("Razorpay checkout load nahi hua. Dobara try karo.");

      const orderResponse = await axios.post(
        `${API_BASE}/api/payment/create-order`,
        {
          productType: "course-content",
          productId: scope.contentKey,
          productTitle,
          ...scope,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const order = orderResponse.data;
      if (!order?.success || !order?.orderId || !order?.key) {
        throw new Error(order?.message || "Payment order create nahi hua.");
      }

      const options = {
        key: order.key,
        amount: Math.round(Number(order.amount) * 100),
        currency: order.currency || "INR",
        name: "PharmaVerse",
        description: productTitle,
        order_id: order.orderId,
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await axios.post(
              `${API_BASE}/api/payment/verify-payment`,
              {
                orderId: paymentResponse.razorpay_order_id,
                paymentId: paymentResponse.razorpay_payment_id,
                signature: paymentResponse.razorpay_signature,
                productType: "course-content",
                productId: scope.contentKey,
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );

            if (verifyResponse.data?.success && verifyResponse.data?.hasAccess) {
              toast.success(`${productTitle} unlock ho gaya!`);
              window.dispatchEvent(new CustomEvent("pharmaverse:purchase-verified", { detail: scope }));
              if (typeof afterSuccess === "function") await afterSuccess();
            } else {
              toast.error(verifyResponse.data?.message || "Payment verify nahi hua. Support se contact karo.");
            }
          } catch (verifyError) {
            console.error("D.Pharm payment verification error:", verifyError);
            toast.error(verifyError.response?.data?.message || "Payment ho gaya, lekin verification pending hai. Dobara login karke status check karo.");
          }
        },
        modal: {
          ondismiss: () => toast("Payment cancel/close kar diya gaya.", { icon: "ℹ️" }),
        },
        prefill: {},
        theme: { color: "#6d28d9" },
      };

      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", (event) => {
        toast.error(event?.error?.description || "Payment fail ho gaya. Dobara try karo.");
      });
      checkout.open();
    } catch (error) {
      if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.close();
      console.error("D.Pharm purchase error:", error);
      toast.error(error.response?.data?.message || error.message || "Payment start nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  const closeProtectedPdfPreview = () => {
    setProtectedPdfPreview((current) => {
      if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
      return null;
    });
  };

  const handleView = async (item) => {
    if (!item?._id || !/^[a-fA-F0-9]{24}$/.test(String(item._id))) {
      toast.error("Invalid document ID");
      return;
    }

    const token = getToken();
    if (!token) {
      toast.error("Please login first.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    try {
      const hasAccess = await checkDPharmAccess();
      if (!hasAccess) {
        toast.error("Pehle Select Year par payment complete karo.");
        return;
      }

      const fileName = item.fileName || item.title || `DPharm-${item._id}`;
      const extension = fileName.split(".").pop()?.toLowerCase() || "";
      const declaredType = String(
        item.mimeType || item.mimetype || item.fileType || item.contentType || ""
      ).toLowerCase();

      if (extension === "pdf" || declaredType.includes("pdf")) {
        setProtectedPdfPreview({
          id: item._id,
          title: fileName,
          kind: "pdf",
          url: `${API_BASE}/api/admin/public/preview/note/${item._id}`,
          httpHeaders: { Authorization: `Bearer ${token}` },
        });
        return;
      }

      setProtectedPdfPreview({ id: item._id, title: fileName, kind: "loading" });

      const response = await axios.get(
        `${API_BASE}/api/admin/public/download/note/${item._id}`,
        {
          responseType: "blob",
          timeout: 0,
          headers: { Authorization: `Bearer ${token}`, Accept: "*/*" },
        }
      );

      const responseType = String(
        response.headers?.["content-type"] || declaredType || "application/octet-stream"
      ).split(";")[0].trim().toLowerCase();
      const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: responseType });

      if (!blob.size) throw new Error("File empty hai ya server se receive nahi hui.");

      const textExtensions = [
        "txt", "json", "csv", "tsv", "xml", "html", "htm", "css", "js",
        "jsx", "ts", "tsx", "md", "markdown", "log", "yaml", "yml",
        "py", "java", "c", "cpp", "h", "sql", "sh", "env", "ini",
      ];
      const isText =
        responseType.startsWith("text/") ||
        responseType.includes("json") ||
        responseType.includes("xml") ||
        responseType.includes("javascript") ||
        textExtensions.includes(extension);

      const inferredTypes = {
        png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
        webp: "image/webp", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm",
        mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", pdf: "application/pdf",
      };
      const finalType = responseType === "application/octet-stream"
        ? (declaredType || inferredTypes[extension] || responseType)
        : responseType;
      const previewBlob = finalType !== blob.type ? new Blob([blob], { type: finalType }) : blob;
      const objectUrl = URL.createObjectURL(previewBlob);
      const textContent = isText ? await blob.text() : null;

      setProtectedPdfPreview({
        id: item._id,
        title: fileName,
        kind: isText ? "text" :
          finalType.startsWith("image/") ? "image" :
          finalType.startsWith("video/") ? "video" :
          finalType.startsWith("audio/") ? "audio" : "unsupported",
        contentType: finalType,
        textContent,
        url: objectUrl,
        objectUrl,
      });
    } catch (error) {
      console.error("D.Pharm preview error:", error);
      setProtectedPdfPreview(null);
      toast.error(
        error.response?.status === 401
          ? "Session expired. Please login again."
          : error.response?.status === 403
            ? "Payment required for this content."
            : error.response?.data?.message || error.message || "File preview failed."
      );
    }
  };

  const handleDownload = async (item) => {
    if (!item?._id || !/^[a-fA-F0-9]{24}$/.test(String(item._id))) {
      toast.error("Invalid document ID");
      return;
    }

    const token = getToken();
    if (!token) {
      toast.error("Please login first.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    if (downloadControllerRef.current) {
      toast.error("Ek download already chal raha hai.");
      return;
    }

    let activeController = null;
    try {
      const hasAccess = await checkDPharmAccess();
      if (!hasAccess) {
        toast.error("Pehle Select Year par payment complete karo.");
        return;
      }

      if (downloadHideTimerRef.current) {
        window.clearTimeout(downloadHideTimerRef.current);
        downloadHideTimerRef.current = null;
      }

      const controller = new AbortController();
      activeController = controller;
      downloadControllerRef.current = controller;
      setDownloadProgress({ id: item._id, active: true, percent: 0, loaded: 0, total: 0 });

      const response = await axios.get(
        `${API_BASE}/api/admin/public/download/note/${item._id}`,
        {
          headers: { Authorization: `Bearer ${token}`, Accept: "*/*" },
          responseType: "blob",
          signal: controller.signal,
          timeout: 0,
          onDownloadProgress: (event) => {
            const loaded = event.loaded || 0;
            const total = event.total || 0;
            const percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null;
            setDownloadProgress((current) =>
              current?.id === item._id && current.active
                ? { ...current, percent, loaded, total }
                : current
            );
          },
        }
      );

      if (controller.signal.aborted) return;

      const contentType = response.headers?.["content-type"] || "application/octet-stream";
      const fileBlob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: contentType });

      if (contentType.includes("application/json") && !String(item.fileName || "").toLowerCase().endsWith(".json")) {
        const errorText = await fileBlob.text();
        try {
          const payload = JSON.parse(errorText);
          if (payload?.success === false || payload?.error) {
            throw new Error(payload?.message || payload?.error || "File access denied.");
          }
        } catch (parseError) {
          if (parseError instanceof Error && !/Unexpected token|JSON/.test(parseError.message)) {
            throw parseError;
          }
        }
      }

      if (!fileBlob.size) throw new Error("Downloaded file empty hai. Dobara try karo.");

      const fileUrl = URL.createObjectURL(fileBlob);
      const anchor = document.createElement("a");
      anchor.href = fileUrl;
      anchor.download = item.fileName || item.title || `DPharm-${item._id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      setDownloadProgress({
        id: item._id,
        active: false,
        percent: 100,
        loaded: fileBlob.size,
        total: fileBlob.size,
      });
      toast.success("Download started!");

      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
      downloadHideTimerRef.current = window.setTimeout(() => {
        setDownloadProgress((current) => current?.id === item._id ? null : current);
        downloadHideTimerRef.current = null;
      }, 3000);
    } catch (error) {
      const wasCancelled =
        error?.code === "ERR_CANCELED" ||
        error?.name === "CanceledError" ||
        axios.isCancel?.(error) ||
        downloadControllerRef.current?.signal?.aborted;

      if (wasCancelled) {
        setDownloadProgress((current) => current?.id === item._id ? null : current);
        toast("Download cancelled.");
      } else {
        console.error("D.Pharm download error:", error);
        setDownloadProgress((current) => current?.id === item._id ? null : current);
        toast.error(
          error.response?.status === 401
            ? "Session expired. Please login again."
            : error.response?.status === 403
              ? "Payment required for this content."
              : error.response?.data?.message || error.message || "Download failed. Please try again."
        );
      }
    } finally {
      if (downloadControllerRef.current === activeController) {
        downloadControllerRef.current = null;
      }
    }
  };

  const cancelDownload = (event, itemId) => {
    event?.stopPropagation?.();
    const controller = downloadControllerRef.current;
    if (!controller) return;

    controller.abort();
    downloadControllerRef.current = null;
    if (downloadHideTimerRef.current) {
      window.clearTimeout(downloadHideTimerRef.current);
      downloadHideTimerRef.current = null;
    }
    setDownloadProgress((current) => current?.id === itemId ? null : current);
  };

  const renderDownloadIndicator = (item, size = 14) => {
    const isCurrent = downloadProgress?.id === item._id;
    if (!isCurrent) return <Download size={size} />;
    const percent = downloadProgress.percent;
    return (
      <span
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        style={{
          background: `conic-gradient(#10b981 ${percent ?? 0}%, #d1fae5 0)`,
        }}
        title={downloadProgress.active ? "Cancel download" : "Download complete"}
      >
        {downloadProgress.active ? (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-red-600" aria-label="Cancel download">
            <X size={size} strokeWidth={3} />
          </span>
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[8px] font-extrabold text-emerald-700">
            100%
          </span>
        )}
      </span>
    );
  };

  // ========== YEAR-WISE SAMPLE PREVIEW ==========
  const closeYearSamplePreview = () => {
    setYearSamplePreview((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  };

  const handleYearSamplePreview = async (year) => {
    if (!selectedCategory || !selectedLanguage || !year) return;
    setYearSampleLoading(true);
    try {
      const params = { course: "D.Pharm", category: selectedCategory, language: selectedLanguage };
      if (selectedCategory === "Notes") {
        const firstSubject = DPHARM_SUBJECTS[Number(year)]?.[0];
        if (!firstSubject) throw new Error("First subject is not configured for this year.");
        params.subject = firstSubject;
        params.unit = 1;
      }
      const response = await axios.get(
        `${API_BASE}/api/admin/public/semester-sample/${year}`,
        { params, responseType: "blob", timeout: 60000, headers: { Accept: "*/*" } }
      );
      const rawBlob = response.data instanceof Blob ? response.data : new Blob([response.data]);
      const responseContentType = String(response.headers?.["content-type"] || rawBlob.type || "application/octet-stream")
        .split(";")[0].trim().toLowerCase();
      const signatureBuffer = await rawBlob.slice(0, 1024).arrayBuffer();
      const signatureText = new TextDecoder("utf-8", { fatal: false }).decode(signatureBuffer);
      const isPdf = /^\s*%PDF-/.test(signatureText);
      if (!isPdf && responseContentType === "application/pdf") {
        throw new Error("Server ne PDF header bheja hai, lekin actual PDF data nahi mila.");
      }
      let fileName = response.headers?.["x-preview-file-name"] || `DPharm-${selectedCategory}-Year-${year}`;
      try { fileName = decodeURIComponent(fileName); } catch { /* keep original */ }
      if (isPdf && !/\.pdf$/i.test(fileName)) fileName += ".pdf";

      const extension = fileName.split(".").pop()?.toLowerCase() || "";
      const inferredTypes = {
        txt: "text/plain", json: "application/json", csv: "text/csv", xml: "application/xml",
        html: "text/html", htm: "text/html", md: "text/markdown", js: "text/javascript",
        png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
        webp: "image/webp", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm",
        mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg",
      };
      const contentType = isPdf ? "application/pdf" :
        (responseContentType === "application/octet-stream"
          ? (inferredTypes[extension] || responseContentType)
          : responseContentType);
      const blob = new Blob([rawBlob], { type: contentType });
      const text = contentType.startsWith("text/") ||
        contentType.includes("json") || contentType.includes("xml") ||
        ["txt", "json", "csv", "tsv", "xml", "html", "htm", "css", "js", "md", "log", "yaml", "yml"].includes(extension);
      const textContent = text ? await blob.text() : null;
      const url = URL.createObjectURL(blob);
      setYearSamplePreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url);
        return {
          url, contentType, fileName, year,
          category: selectedCategory,
          language: selectedLanguage,
          text,
          textContent,
          isPdf,
        };
      });
    } catch (error) {
      let message = error.response?.data?.message;
      if (!message && error.response?.data instanceof Blob) {
        try { message = JSON.parse(await error.response.data.text())?.message; } catch { /* ignore */ }
      }
      toast.error(message || error.message || "Sample preview load nahi ho paaya.");
    } finally {
      setYearSampleLoading(false);
    }
  };

  // ========== RENDER CATEGORY STEP ==========
  const renderCategoryStep = () => {
    return (
      <div className="animate-slide-up">
        <div className="text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-wider uppercase">D.Pharm</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Category</span>
          </h1>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium">Choose what you want to study</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 max-w-5xl mx-auto">
          {categories.map((category, index) => {
            const Icon = category.icon;
            const delay = index === 0 ? "category-card-1" : index === 1 ? "category-card-2" : "category-card-3";

            return (
              <div
                key={category.id}
                onClick={() => handleCategoryClick(category.id)}
                className={`group relative cursor-pointer animate-slide-up ${delay}`}
                onMouseEnter={() => setHoveredCard(category.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onMouseMove={(e) => handleCardMouseMove(category.id, e)}
              >
                <div
                  className="absolute -inset-1 rounded-3xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[category.id]?.x || 50}% ${mousePositions[category.id]?.y || 50}%, ${category.glowColor}, transparent 70%)`,
                  }}
                ></div>

                <div className={`relative bg-gradient-to-br ${category.bgGradient} rounded-3xl p-7 sm:p-9 transition-all duration-500 group-hover:-translate-y-4 group-hover:shadow-2xl border-2 border-white/50 backdrop-blur-sm overflow-hidden`}>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                  <div className="absolute -inset-0.5 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                    <div
                      className="absolute inset-0 rounded-3xl"
                      style={{
                        background: `conic-gradient(from 0deg, ${category.glowColor}, transparent, ${category.glowColor}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}
                    ></div>
                  </div>

                  <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-r ${category.gradient} flex items-center justify-center mb-5 shadow-2xl group-hover:scale-110 transition-all duration-500 animate-float-medium relative z-10`}>
                    <Icon className="text-white" size={34} />
                  </div>

                  <div className="absolute top-4 right-4 z-10">
                    <span className={`text-[10px] font-['Inter'] font-bold px-3 py-1 rounded-full bg-gradient-to-r ${category.gradient} text-white shadow-lg animate-pulse`}>
                      {category.badge}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <h3 className="text-2xl font-['Space_Grotesk'] font-extrabold text-gray-800 mb-2">{category.label}</h3>
                    <p className="text-sm font-['Inter'] text-gray-600 leading-relaxed mb-3">{category.description}</p>
                    <div className="flex items-center gap-3 text-xs font-['Inter']">
                      <span className="flex items-center gap-1 text-gray-500">
                        <Award size={14} className="text-amber-500" />
                        {category.stats}
                      </span>
                      <span className="w-px h-4 bg-gray-300"></span>
                      <span className="flex items-center gap-1 text-emerald-600 font-medium group-hover:gap-2 transition-all duration-300">
                        <Zap size={14} />
                        Click to Explore
                      </span>
                    </div>
                  </div>

                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${category.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-700 origin-left rounded-b-3xl`}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ========== RENDER LANGUAGE STEP ==========
  const renderLanguageStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryIcon = categories.find((c) => c.id === selectedCategory)?.icon || BookOpen;
    const Icon = categoryIcon;

    return (
      <div className="animate-slide-up">
        <div className="flex items-center gap-4 mb-8 flex-wrap">
          <button
            onClick={goBack}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-300 text-gray-700 font-['Inter'] font-semibold text-sm group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform duration-300" />
            Back
          </button>
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${categories.find((c) => c.id === selectedCategory)?.gradient} flex items-center justify-center shadow-md animate-pulse`}>
              <Icon className="text-white" size={18} />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 text-lg">{categoryLabel}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 shadow-inner animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-widest uppercase">Select Language</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Choose <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-blue-500 bg-clip-text text-transparent animate-gradient">Language</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-blue-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium">Select your preferred language</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {languages.map((language, index) => {
            const Icon = language.icon;
            const delay = `language-card-${index + 1}`;

            return (
              <div
                key={language.id}
                onClick={() => handleLanguageClick(language.id)}
                className={`group relative cursor-pointer animate-slide-up ${delay}`}
                onMouseEnter={() => setHoveredCard(language.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onMouseMove={(e) => handleCardMouseMove(language.id, e)}
              >
                <div
                  className="absolute -inset-1 rounded-3xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[language.id]?.x || 50}% ${mousePositions[language.id]?.y || 50}%, rgba(139,92,246,0.3), transparent 70%)`,
                  }}
                ></div>

                <div className="relative bg-gradient-to-br from-white to-gray-50 rounded-3xl p-8 transition-all duration-500 group-hover:-translate-y-4 group-hover:shadow-2xl border-2 border-white/50 backdrop-blur-sm overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                  <div className={`w-20 h-20 rounded-2xl bg-gradient-to-r ${language.gradient} flex items-center justify-center mb-5 shadow-2xl group-hover:scale-110 transition-all duration-500 animate-float-medium relative z-10 mx-auto`}>
                    <Icon className="text-white" size={34} />
                  </div>

                  <div className="relative z-10 text-center">
                    <h3 className="text-3xl font-['Space_Grotesk'] font-extrabold text-gray-800 mb-2">{language.label}</h3>
                    <div className="flex items-center justify-center gap-1 text-emerald-600 font-medium group-hover:gap-2 transition-all duration-300">
                      <Zap size={14} />
                      Click to Select
                    </div>
                  </div>

                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${language.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-700 origin-left rounded-b-3xl`}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ========== RENDER YEAR STEP ==========
  const renderYearStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryIcon = categories.find((c) => c.id === selectedCategory)?.icon || BookOpen;
    const Icon = categoryIcon;
    const years = [1, 2];

    return (
      <div className="animate-scale-in">
        <div className="flex items-center gap-4 mb-8 flex-wrap">
          <button
            onClick={goBack}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-300 text-gray-700 font-['Inter'] font-semibold text-sm group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform duration-300" />
            Back
          </button>
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${categories.find((c) => c.id === selectedCategory)?.gradient} flex items-center justify-center shadow-md animate-pulse`}>
              <Icon className="text-white" size={18} />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 text-lg">{categoryLabel}</span>
            {selectedLanguage && (
              <>
                <span className="text-gray-300">|</span>
                <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedLanguage}</span>
              </>
            )}
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 shadow-inner animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-widest uppercase">Select Year</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Year</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            {yearAccessLoading ? "Checking your access..." : "Each category, language and year has separate access."}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-2xl mx-auto">
          {years.map((year, index) => {
            const colors = yearColors[index];
            const cardId = `year-${year}`;
            const delay = `year-card-${index + 1}`;

            const pricing = getYearPricing(year);
            const basePrice = Number(pricing?.price ?? 0);
            const discount = Number(pricing?.discount ?? 0);
            const finalPrice = Math.round(basePrice * (1 - discount / 100) * 100) / 100;
            const isFree = pricing?.accessType === "free" || (pricing && Number.isFinite(finalPrice) && finalPrice <= 0);
            const isUnlocked = isFree || unlockedYears.includes(year);
            const hasPaidPrice = pricing?.accessType === "paid" && basePrice > 0;
            return (
              <div key={year} onClick={() => !loading && !yearAccessLoading && !pricingLoading && handleYearClick(year)} className={`group relative ${loading || yearAccessLoading || pricingLoading ? "cursor-wait opacity-70" : "cursor-pointer"}`}>
                <div
                  className="absolute -inset-2 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 68%)`,
                  }}
                ></div>

                <div
                  className={`relative rounded-2xl p-3 sm:p-8 text-center transition-all duration-500 overflow-hidden premium-card ${delay} bg-gradient-to-br ${colors.bg} border-2 ${colors.border} shadow-xl`}
                  style={{ boxShadow: `0 8px 32px ${colors.glow}, inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.05)` }}
                >
                  <div
                    className="glow-ring"
                    style={{
                      "--x": `${mousePositions[cardId]?.x || 50}%`,
                      "--y": `${mousePositions[cardId]?.y || 50}%`,
                    }}
                  ></div>
                  <div className="shine-overlay"></div>
                  <div className="absolute -inset-0.5 rounded-2xl opacity-30 group-hover:opacity-80 transition-opacity duration-700">
                    <div
                      className="absolute inset-0 rounded-2xl"
                      style={{
                        background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}
                    ></div>
                  </div>

                  <div className="absolute top-2 right-2 sparkle-dot">
                    <Sparkles size={12} className="text-white opacity-70" />
                  </div>
                  <div className="absolute bottom-2 left-2 sparkle-dot" style={{ animationDelay: "1.5s" }}>
                    <Sparkles size={8} className="text-white opacity-50" />
                  </div>

                  <div className="relative z-10">
                    <div className={`text-4xl sm:text-7xl font-['Space_Grotesk'] font-extrabold gradient-text bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent leading-none number-glow`}>
                      {year}
                    </div>
                    <div className="text-[10px] sm:text-sm font-['Inter'] font-semibold uppercase tracking-widest mt-1 sm:mt-2 text-gray-500 group-hover:text-gray-700">
                      {year === 1 ? "1st Year" : "2nd Year"}
                    </div>

                    <div className={`mt-2 sm:mt-3 inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full ${isUnlocked ? "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-200/50" : "bg-gradient-to-r from-slate-600 to-gray-700 shadow-gray-300/50"} text-white text-[9px] sm:text-xs font-['Inter'] font-bold shadow-lg status-pulse`}>
                      {isUnlocked ? <><CheckCircle size={10} className="sm:size-3" />Open</> : <><Lock size={10} className="sm:size-3" />Locked</>}
                    </div>

                    <div className="mt-2 sm:mt-3 min-h-[32px] sm:min-h-[42px] flex flex-col items-center justify-center gap-0.5">
                      {pricingLoading ? (
                        <span className="text-[9px] sm:text-xs font-semibold text-gray-500">Loading...</span>
                      ) : isFree ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] sm:text-sm font-bold text-emerald-700">FREE</span>
                      ) : hasPaidPrice ? (
                        <>
                          {discount > 0 && <span className="text-[9px] sm:text-xs text-gray-400 line-through">₹{basePrice.toLocaleString("en-IN")}</span>}
                          <span className="text-sm sm:text-xl font-extrabold text-gray-800">₹{finalPrice.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                          {discount > 0 && <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] sm:text-[10px] font-bold text-emerald-700">{discount}% OFF</span>}
                          {isUnlocked && <span className="text-[8px] sm:text-[10px] font-bold text-emerald-700">Unlocked</span>}
                        </>
                      ) : (
                        <span className="text-[9px] sm:text-xs font-semibold text-amber-700">Not set</span>
                      )}
                    </div>

                    <div className={`mt-2 sm:mt-3 h-0.5 w-8 sm:w-16 bg-gradient-to-r ${colors.gradient} mx-auto rounded-full transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-center`}></div>
                    <div className="mt-1 sm:mt-3 text-[9px] sm:text-sm font-['Inter'] font-medium text-gray-400">{DPHARM_SUBJECTS[year]?.length || 0} Sub</div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleYearSamplePreview(year);
                      }}
                      disabled={yearSampleLoading}
                      className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-blue-200 bg-white/90 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 disabled:opacity-50"
                    >
                      <Eye size={13} />
                      {yearSampleLoading ? "Loading..." : "Preview Sample"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ========== RENDER SUBJECT STEP ==========
  const renderSubjectStep = () => {
    const subjects = getAvailableSubjects();
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryGradient = categories.find((c) => c.id === selectedCategory)?.gradient || "from-purple-500 to-pink-500";

    return (
      <div className="animate-slide-down">
        <div className="flex items-center gap-4 mb-8 flex-wrap">
          <button
            onClick={goBack}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-300 text-gray-700 font-['Inter'] font-semibold text-sm group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform duration-300" />
            Back
          </button>
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50 flex-wrap">
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Category:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{categoryLabel}</span>
            {selectedLanguage && (
              <>
                <span className="text-gray-300">|</span>
                <span className="text-gray-500 text-sm font-['Inter'] font-medium">Language:</span>
                <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedLanguage}</span>
              </>
            )}
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Year:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedYear}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-100 to-pink-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-purple-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-purple-700 tracking-widest uppercase">Select Subject</span>
            <Trophy className="text-purple-600" size={18} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className={`bg-gradient-to-r ${categoryGradient} bg-clip-text text-transparent animate-gradient`}>Subject</span>
          </h2>
          <div className={`w-24 h-1.5 bg-gradient-to-r ${categoryGradient} mx-auto rounded-full mt-4 animate-gradient`}></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-purple-500 animate-pulse"></span>
            Choose a subject to continue
          </p>
        </div>

        {/* ✅ FIXED GRID FOR MOBILE: 3 CARDS */}
        <div className="grid grid-cols-3 gap-2 sm:gap-6 max-w-5xl mx-auto">
          {subjects.map((subject, index) => {
            const colors = subjectColors[index % subjectColors.length];
            const iconData = subjectIcons[index % subjectIcons.length];
            const Icon = iconData.icon;
            const cardId = `subject-${index}`;

            return (
              <div
                key={subject}
                onClick={() => handleSubjectClick(subject)}
                className="group relative cursor-pointer animate-pop"
                style={{ animationDelay: `${index * 0.06}s` }}
                onMouseEnter={() => setHoveredCard(cardId)}
                onMouseLeave={() => handleCardMouseLeave(cardId)}
                onMouseMove={(e) => handleCardMouseMove(cardId, e)}
              >
                <div
                  className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 70%)`,
                  }}
                ></div>

                <div className={`relative bg-gradient-to-br ${colors.bg} rounded-xl sm:rounded-2xl p-3 sm:p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden flex flex-col h-full group`}>
                  <div className="absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                    <div
                      className="absolute inset-0 rounded-2xl"
                      style={{
                        background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}
                    ></div>
                  </div>

                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                  <div className="relative z-10 flex flex-col flex-grow">
                    <div className="flex flex-col items-start gap-2 mb-2">
                      <div className={`w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br ${iconData.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-all duration-300 shadow-md`}>
                        <Icon className={`${iconData.textColor}`} size={16} />
                      </div>
                      <div className="text-[10px] sm:text-lg font-['Space_Grotesk'] font-extrabold bg-gradient-to-r from-gray-800 to-gray-900 bg-clip-text text-transparent leading-tight line-clamp-4">
                        {subject}
                      </div>
                    </div>

                    <div className="mt-auto pt-2 flex items-center justify-between w-full">
                      <span className="text-[8px] sm:text-xs font-['Inter'] font-medium text-gray-400 group-hover:text-purple-600 transition-colors duration-300 flex items-center gap-1">
                        View <ChevronRight className="group-hover:translate-x-1 transition-transform duration-300" size={10} />
                      </span>
                      <div className={`w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-r ${colors.gradient} flex items-center justify-center text-white text-[9px] sm:text-xs font-['Inter'] font-bold shadow-lg`}>
                        {index + 1}
                      </div>
                    </div>
                  </div>

                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${colors.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 rounded-b-2xl`}></div>
                </div>
              </div>
            );
          })}
        </div>

        {subjects.length === 0 && (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mx-auto mb-4 shadow-inner animate-pulse">
              <FolderOpen className="text-gray-400" size={48} />
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">No Subjects Available</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Subjects for this year are coming soon!</p>
          </div>
        )}
      </div>
    );
  };

  // ========== RENDER DIRECT FILES ==========
  const renderDirectFilesStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryData = categories.find((c) => c.id === selectedCategory);
    const Icon = categoryData?.icon || FileText;

    return (
      <div className="animate-slide-up">
        <div className="flex items-center gap-4 mb-8 flex-wrap">
          <button
            onClick={goBack}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-300 text-gray-700 font-['Inter'] font-semibold text-sm group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform duration-300" />
            Back
          </button>
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${categoryData?.gradient} flex items-center justify-center shadow-md animate-pulse`}>
              <Icon className="text-white" size={18} />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 text-lg">{categoryLabel}</span>
            <span className="text-gray-300">|</span>
            <span className="font-['Inter'] text-sm text-gray-500">{selectedLanguage}</span>
            <span className="text-gray-300">|</span>
            <span className="font-['Inter'] text-sm text-gray-500">
              {selectedYear === 1 ? "1st Year" : "2nd Year"}
            </span>
            <span className="text-gray-300">|</span>
            <span className="font-['Inter'] text-sm text-gray-500">{selectedSubject}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-amber-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-amber-700 tracking-widest uppercase">Direct Files</span>
            <Trophy className="text-amber-600" size={18} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            <span className={`bg-gradient-to-r ${categoryData?.gradient} bg-clip-text text-transparent animate-gradient`}>
              {categoryLabel}
            </span>
          </h2>
          <div className={`w-24 h-1.5 bg-gradient-to-r ${categoryData?.gradient} mx-auto rounded-full mt-4 animate-gradient`}></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
            {directFiles.length > 0 ? `${directFiles.length} Files Available` : "No files available yet"}
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
          </p>
        </div>

        {isDirectLoading && directFiles.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center mx-auto mb-5 shadow-lg">
              <div className="w-10 h-10 border-4 border-amber-200 border-t-amber-600 rounded-full animate-spin"></div>
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">Loading Files...</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Fetching content from database...</p>
          </div>
        ) : directError ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-rose-100 to-pink-100 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <FolderOpen className="text-rose-400" size={48} />
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">Load Failed</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">{directError}</p>
            <button
              onClick={fetchDirectFiles}
              className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-['Inter'] font-semibold text-sm shadow-lg hover:scale-105 transition-all"
            >
              Retry
            </button>
          </div>
        ) : directFiles.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <FolderOpen className="text-gray-400" size={48} />
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">No Files Available</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Admin hasn't uploaded any files for this section yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
            {directFiles.map((item, index) => {
              const colors = unitColors[index % unitColors.length];
              const cardId = `direct-${item._id || index}`;
              return (
                <div
                  key={item._id || index}
                  className="group relative cursor-pointer animate-pop"
                  style={{ animationDelay: `${index * 0.06}s` }}
                  onMouseEnter={() => setHoveredCard(cardId)}
                  onMouseLeave={() => handleCardMouseLeave(cardId)}
                  onMouseMove={(e) => handleCardMouseMove(cardId, e)}
                >
                  <div
                    className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                    style={{
                      background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 70%)`,
                    }}
                  ></div>

                  <div className={`relative bg-gradient-to-br ${colors.bg} rounded-2xl p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden`}>
                    <div className="absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                      <div
                        className="absolute inset-0 rounded-2xl"
                        style={{
                          background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                          animation: "rotateGlow 4s linear infinite",
                        }}
                      ></div>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                    <div className="relative z-10">
                      <div className={`w-14 h-14 rounded-2xl bg-gradient-to-r ${colors.gradient} flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                        <FileText className="text-white" size={26} />
                      </div>

                      <h3 className="text-base sm:text-lg font-['Space_Grotesk'] font-extrabold text-gray-800 mb-2 line-clamp-2 leading-tight">
                        {item.title || item.fileName || "Untitled File"}
                      </h3>

                      {item.description && (
                        <p className="text-xs font-['Inter'] text-gray-500 leading-relaxed mb-4 line-clamp-3">{item.description}</p>
                      )}

                      {item.fileSize && (
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-xs font-['Inter'] font-medium text-gray-400 bg-white/70 px-2.5 py-1 rounded-full border border-white/60">
                            📄 {item.fileSize}
                          </span>
                        </div>
                      )}

                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(item);
                          }}
                          className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-3 py-2 rounded-lg font-['Inter'] font-semibold text-xs flex items-center justify-center gap-1.5 hover:shadow-lg hover:scale-105 transition-all"
                        >
                          <Eye size={14} />Preview
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (downloadProgress?.id === item._id && downloadProgress.active) {
                              cancelDownload(e, item._id);
                            } else {
                              handleDownload(item);
                            }
                          }}
                          className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-3 py-2 rounded-lg font-['Inter'] font-semibold text-xs flex items-center justify-center gap-1.5 hover:shadow-lg hover:scale-105 transition-all"
                        >
                          {renderDownloadIndicator(item, 14)}Download
                        </button>
                      </div>
                    </div>

                    <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${colors.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 rounded-b-2xl`}></div>

                    <div className="absolute top-4 right-4">
                      <div className={`w-2 h-2 rounded-full bg-gray-300 group-hover:bg-gradient-to-r ${colors.gradient} transition-all duration-300 group-hover:scale-150 animate-pulse`}></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // ========== RENDER UNIT STEP ==========
  const renderUnitStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";

    return (
      <div className="animate-slide-up">
        <div className="flex items-center gap-4 mb-8 flex-wrap">
          <button
            onClick={goBack}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-300 text-gray-700 font-['Inter'] font-semibold text-sm group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform duration-300" />
            Back
          </button>
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50 flex-wrap">
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Category:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{categoryLabel}</span>
            {selectedLanguage && (
              <>
                <span className="text-gray-300">|</span>
                <span className="text-gray-500 text-sm font-['Inter'] font-medium">Language:</span>
                <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedLanguage}</span>
              </>
            )}
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Year:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedYear}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Subject:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 truncate max-w-[120px]">{selectedSubject}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-emerald-100 to-teal-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-emerald-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-emerald-700 tracking-widest uppercase">Select Unit</span>
            <Trophy className="text-emerald-600" size={18} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent animate-gradient">Unit</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            {units.length > 0 ? `${units.length} Units Available` : "No units available yet"}
          </p>
        </div>

        {contentLoading ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-sky-100 to-blue-100 flex items-center justify-center mx-auto mb-5 shadow-inner">
              <div className="w-11 h-11 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">Loading Units...</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Database se latest content fetch ho raha hai.</p>
          </div>
        ) : units.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <FolderOpen className="text-gray-400" size={48} />
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">No Units Available</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Admin hasn't uploaded any content for this subject yet.</p>
            <p className="font-['Inter'] text-gray-400 text-sm mt-1">Units will appear here once content is uploaded.</p>
            <button
              onClick={() => fetchUnitContent({ force: true })}
              className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 text-white font-['Inter'] font-semibold text-sm hover:scale-105 transition-all shadow-lg"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
            {units.map((unit, index) => {
              const colors = unitColors[index % unitColors.length];
              const cardId = `unit-${unit.id}`;

              const content = unitContent.filter((item) => {
                const itemUnit = Number(item?.unit);
                const unitId = Number(unit?.id);
                return Number.isInteger(itemUnit) && itemUnit > 0 && Number.isInteger(unitId) && itemUnit === unitId;
              });

              return (
                <div
                  key={unit.id}
                  className="group relative cursor-pointer animate-pop"
                  style={{ animationDelay: `${index * 0.06}s` }}
                  onMouseEnter={() => setHoveredCard(cardId)}
                  onMouseLeave={() => handleCardMouseLeave(cardId)}
                  onMouseMove={(e) => handleCardMouseMove(cardId, e)}
                >
                  <div
                    className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                    style={{
                      background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 70%)`,
                    }}
                  ></div>

                  <div className={`relative bg-gradient-to-br ${colors.bg} rounded-2xl p-4 sm:p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden group`}>
                    <div className="absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                      <div
                        className="absolute inset-0 rounded-2xl"
                        style={{
                          background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                          animation: "rotateGlow 4s linear infinite",
                        }}
                      ></div>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-3">
                        <div className={`text-2xl sm:text-5xl font-['Space_Grotesk'] font-extrabold bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent`}>
                          {unit.name}
                        </div>
                        <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-r ${colors.gradient} flex items-center justify-center text-white text-[10px] sm:text-xs font-['Inter'] font-bold shadow-lg animate-pulse`}>
                          {unit.id || index + 1}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mb-3">
                        <div className={`w-1 h-1 rounded-full bg-gradient-to-r ${colors.gradient}`}></div>
                        <span className="text-[10px] sm:text-xs font-['Inter'] font-medium text-gray-500">
                          {unit.topics?.length || 0} Topics • {content.length} Docs
                        </span>
                        <div className={`w-1 h-1 rounded-full bg-gradient-to-r ${colors.gradient}`}></div>
                      </div>

                      {unit.topics && unit.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {unit.topics.slice(0, 2).map((topic, i) => (
                            <span
                              key={i}
                              className="text-[9px] sm:text-xs font-['Inter'] font-medium px-2 py-1 rounded-full bg-white/70 backdrop-blur-sm text-gray-700 shadow-sm border border-white/50"
                              style={{ animation: `pop 0.3s ease ${i * 0.05}s both` }}
                            >
                              {topic}
                            </span>
                          ))}
                          {unit.topics.length > 2 && (
                            <span className="text-[9px] sm:text-xs font-['Inter'] font-medium px-2 py-1 rounded-full bg-gray-200/70 text-gray-500">
                              +{unit.topics.length - 2}
                            </span>
                          )}
                        </div>
                      )}

                      {content.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-gray-200/50">
                          <p className="text-[10px] sm:text-xs font-['Inter'] font-medium text-gray-500 mb-2 animate-float-text">
                            📄 {content.length} Docs Available
                          </p>

                          <div className="space-y-2">
                            {content.map((item) => (
                              <div key={item._id} className="rounded-xl bg-white/80 border border-gray-200 p-2 sm:p-3 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                                <div className="flex items-center gap-2 mb-2">
                                  <FileText size={14} className="text-blue-600 shrink-0 animate-pulse" />
                                  <span className="text-[10px] sm:text-sm font-['Inter'] font-semibold text-gray-800 truncate">
                                    {item.title || item.fileName || "Document"}
                                  </span>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleView(item);
                                    }}
                                    className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-2 py-1.5 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 hover:shadow-lg transition-all duration-300"
                                  >
                                    <Eye size={12} />
                                    Preview
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (downloadProgress?.id === item._id && downloadProgress.active) {
                                        cancelDownload(e, item._id);
                                      } else {
                                        handleDownload(item);
                                      }
                                    }}
                                    className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-2 py-1.5 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 hover:shadow-lg transition-all duration-300"
                                  >
                                    {renderDownloadIndicator(item, 12)}
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {content.length === 0 && (
                        <div className="mt-3 pt-3 border-t border-gray-200/50">
                          <p className="text-[10px] font-['Inter'] text-gray-400">No documents uploaded yet</p>
                        </div>
                      )}
                    </div>

                    <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${colors.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 rounded-b-2xl`}></div>

                    <div className="absolute top-4 right-4">
                      <div className="w-2 h-2 rounded-full bg-gray-300 group-hover:bg-emerald-500 transition-all duration-300 group-hover:scale-150 animate-pulse"></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // ========== PROGRESS INDICATOR ==========
  const renderProgress = () => {
    const steps = isDirectFilesCategory()
      ? [
          { number: 1, label: "Category", icon: BookOpen },
          { number: 2, label: "Language", icon: Book },
          { number: 3, label: "Year", icon: GraduationCap },
          { number: 4, label: "Subject", icon: Book },
          { number: 5, label: "Files", icon: FileText },
        ]
      : [
          { number: 1, label: "Category", icon: BookOpen },
          { number: 2, label: "Language", icon: Book },
          { number: 3, label: "Year", icon: GraduationCap },
          { number: 4, label: "Subject", icon: Book },
          { number: 5, label: "Unit", icon: Layers },
        ];

    return (
      <div className="flex items-center justify-center gap-2 sm:gap-4 mb-8 sm:mb-12">
        {steps.map((step, index) => {
          const isCompleted =
            currentStep > step.number ||
            (isDirectFilesCategory() && currentStep === 5 && step.number === 1);
          const isActive = currentStep === step.number;
          const StepIcon = step.icon;

          return (
            <div key={step.number} className="flex items-center">
              <div className="flex items-center gap-2">
                <div
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-['Inter'] font-bold text-sm transition-all duration-500 ${
                    isCompleted
                      ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-200"
                      : isActive
                      ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-200 scale-110 animate-pulse-glow"
                      : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {isCompleted ? <CheckCircle size={20} /> : <StepIcon size={18} />}
                  {isActive && <div className="absolute -inset-1 rounded-full border-2 border-blue-400/50 animate-pulse"></div>}
                </div>
                <span
                  className={`text-xs sm:text-sm font-['Inter'] font-medium hidden sm:inline ${
                    isActive ? "text-blue-600 font-bold animate-pulse" : isCompleted ? "text-emerald-600" : "text-gray-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`w-8 sm:w-12 h-0.5 mx-1 sm:mx-2 transition-all duration-500 ${
                    isCompleted ? "bg-gradient-to-r from-emerald-400 to-teal-400 animate-gradient" : "bg-gray-200"
                  }`}
                ></div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // ============================================================
  // MAIN RENDER
  // ============================================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-purple-50 to-white">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { background: "#363636", color: "#fff" },
          success: { duration: 3000, style: { background: "#10b981", color: "#fff" } },
          error: { duration: 4000, style: { background: "#ef4444", color: "#fff" } },
        }}
      />

      {protectedPdfPreview && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-2 sm:p-5">
          <div className="flex h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-gray-900 sm:text-base">
                  {protectedPdfPreview.kind === "pdf" ? "PDF Preview" : "File Preview"}
                </h3>
                <p className="truncate text-xs text-gray-500">{protectedPdfPreview.title}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {protectedPdfPreview.objectUrl && (
                  <a href={protectedPdfPreview.objectUrl} download={protectedPdfPreview.title}
                    className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Download</a>
                )}
                <button type="button" onClick={closeProtectedPdfPreview}
                  className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700">Close</button>
              </div>
            </div>
            {protectedPdfPreview.kind === "loading" ? (
              <div className="flex min-h-0 flex-1 items-center justify-center bg-gray-50">
                <div className="text-center">
                  <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
                  <p className="text-sm font-semibold text-gray-600">Loading file preview...</p>
                </div>
              </div>
            ) : protectedPdfPreview.kind === "pdf" ? (
              <PdfCanvasPreview url={protectedPdfPreview.url} httpHeaders={protectedPdfPreview.httpHeaders} />
            ) : protectedPdfPreview.kind === "text" ? (
              <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 sm:p-6">
                <pre className="mx-auto min-h-full max-w-5xl whitespace-pre-wrap break-words rounded-xl bg-white p-4 text-left font-mono text-xs leading-6 text-gray-800 shadow sm:p-6 sm:text-sm">
                  {protectedPdfPreview.textContent}
                </pre>
              </div>
            ) : protectedPdfPreview.kind === "image" ? (
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-3">
                <img src={protectedPdfPreview.url} alt={protectedPdfPreview.title} className="max-h-full max-w-full object-contain" />
              </div>
            ) : protectedPdfPreview.kind === "video" ? (
              <div className="flex min-h-0 flex-1 items-center justify-center bg-black p-2">
                <video src={protectedPdfPreview.url} controls playsInline className="max-h-full max-w-full" />
              </div>
            ) : protectedPdfPreview.kind === "audio" ? (
              <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-100 p-6">
                <audio src={protectedPdfPreview.url} controls className="w-full max-w-xl" />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-gray-50 p-6 text-center">
                <FileText className="h-14 w-14 text-blue-500" />
                <p className="text-base font-bold text-gray-800">Preview is not supported for this file format.</p>
                <p className="max-w-lg text-sm text-gray-500">Download this file and open it with a compatible application.</p>
                {protectedPdfPreview.objectUrl && (
                  <a href={protectedPdfPreview.objectUrl} download={protectedPdfPreview.title}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">Download and Open</a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {yearSamplePreview && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-3 sm:p-6">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-gray-900 sm:text-lg">D.Pharm Year {yearSamplePreview.year} - {yearSamplePreview.category}</h3>
                <p className="text-xs text-gray-500">{yearSamplePreview.language} · Sample Preview · {yearSamplePreview.fileName}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a href={yearSamplePreview.url} download={yearSamplePreview.fileName}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Download</a>
                <button type="button" onClick={closeYearSamplePreview} className="rounded-full px-3 py-1 text-2xl text-gray-500 hover:bg-gray-100" aria-label="Close preview">×</button>
              </div>
            </div>
            <div className="min-h-[55vh] flex-1 overflow-auto bg-gray-100">
              {yearSamplePreview.isPdf || yearSamplePreview.contentType.includes("pdf") ? (
                <PdfCanvasPreview url={yearSamplePreview.url} />
              ) : yearSamplePreview.contentType.startsWith("image/") ? (
                <div className="flex min-h-[55vh] items-center justify-center p-4"><img src={yearSamplePreview.url} alt="Sample preview" className="max-h-[68vh] max-w-full object-contain" /></div>
              ) : yearSamplePreview.text ? (
                <pre className="m-3 min-h-[55vh] whitespace-pre-wrap break-words rounded-xl bg-white p-4 text-left font-mono text-xs leading-6 text-gray-800 shadow sm:m-6 sm:p-6 sm:text-sm">{yearSamplePreview.textContent}</pre>
              ) : yearSamplePreview.contentType.startsWith("video/") ? (
                <div className="flex min-h-[55vh] items-center justify-center bg-black p-3"><video src={yearSamplePreview.url} controls playsInline className="max-h-[68vh] max-w-full" /></div>
              ) : yearSamplePreview.contentType.startsWith("audio/") ? (
                <div className="flex min-h-[55vh] items-center justify-center p-6"><audio src={yearSamplePreview.url} controls className="w-full max-w-xl" /></div>
              ) : (
                <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 p-6 text-center">
                  <FileText size={42} className="text-gray-400" />
                  <p className="font-semibold text-gray-700">Browser preview is not supported for this file format.</p>
                  <p className="text-sm text-gray-500">Download the file and open it with a compatible application.</p>
                  <a href={yearSamplePreview.url} download={yearSamplePreview.fileName} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">Download and Open</a>
                </div>
              )}
            </div>
            <div className="flex justify-end border-t border-gray-200 px-4 py-3">
              <button type="button" onClick={closeYearSamplePreview} className="rounded-xl bg-gray-900 px-5 py-2 text-sm font-semibold text-white hover:bg-gray-700">Close</button>
            </div>
          </div>
        </div>
      )}

      {purchaseConfirmation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-600">Payment Summary</p>
                <h3 className="mt-1 text-xl font-extrabold text-gray-900">Confirm Purchase</h3>
                <p className="mt-1 text-sm text-gray-500">{purchaseConfirmation.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setPurchaseConfirmation(null)}
                className="rounded-full px-3 py-1 text-xl text-gray-500 hover:bg-gray-100"
                aria-label="Close payment summary"
              >
                ×
              </button>
            </div>

            <div className="space-y-3 rounded-xl bg-gray-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Original Price</span>
                <span className={purchaseConfirmation.discount > 0 ? "font-semibold text-gray-500 line-through" : "font-semibold text-gray-800"}>
                  ₹{purchaseConfirmation.basePrice.toFixed(2)}
                </span>
              </div>
              {purchaseConfirmation.discount > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-green-700">Discount ({purchaseConfirmation.discount}%)</span>
                  <span className="font-semibold text-green-700">
                    -₹{(purchaseConfirmation.basePrice - purchaseConfirmation.finalPrice).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-gray-200 pt-3">
                <span className="font-bold text-gray-800">Final Payable</span>
                <span className="text-2xl font-extrabold text-purple-700">
                  ₹{purchaseConfirmation.finalPrice.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-gray-500">Access duration: {purchaseConfirmation.accessDuration} after successful payment verification.</p>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setPurchaseConfirmation(null)}
                className="flex-1 rounded-xl border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const purchase = purchaseConfirmation;
                  setPurchaseConfirmation(null);
                  startDPharmCheckout(purchase.afterSuccess, purchase.scope);
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 font-bold text-white shadow-lg hover:from-purple-700 hover:to-indigo-700"
              >
                Continue to Pay
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white rounded-2xl p-6 flex items-center gap-3 shadow-2xl">
            <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="font-['Inter'] text-gray-700 font-medium">Loading...</span>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="w-screen bg-gradient-to-br from-[#0a1628] via-[#1a0a2e] to-[#0f2847] overflow-hidden relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] mt-16 sm:mt-20">
        <div className="relative h-[320px] sm:h-[390px] md:h-[470px] w-full">
          <div
            className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url(${bannerImg})`,
              backgroundPosition: "center 8%",
              backgroundSize: "cover",
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#071426]/90 via-[#071426]/38 to-transparent"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#071426]/70 via-transparent to-transparent"></div>
          </div>

          <div className="absolute left-0 top-0 h-full w-[48%] bg-gradient-to-r from-[#071426]/78 via-[#0f2847]/38 to-transparent pointer-events-none"></div>

          <div className="absolute top-20 right-10 w-2 h-2 rounded-full bg-purple-400/30 animate-pulse" style={{ animationDelay: "0.5s" }}></div>
          <div className="absolute top-40 right-20 w-3 h-3 rounded-full bg-pink-400/20 animate-pulse" style={{ animationDelay: "1.2s" }}></div>
          <div className="absolute bottom-20 right-30 w-1.5 h-1.5 rounded-full bg-blue-400/20 animate-pulse" style={{ animationDelay: "2s" }}></div>

          <div className="relative z-20 flex items-end h-full px-4 sm:px-8 md:px-16 lg:px-24 pb-10 sm:pb-12 md:pb-14 lg:pb-16">
            <div className="max-w-2xl animate-slide-up">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-purple-500/20 to-pink-500/20 backdrop-blur-sm border border-white/10 mb-4 animate-float-text">
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
                <span className="text-xs font-['Inter'] font-semibold text-purple-300 tracking-widest uppercase">D.Pharm Program</span>
                <span className="w-2 h-2 rounded-full bg-pink-400 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
              </div>

              <h1 className="text-white font-['Space_Grotesk'] font-extrabold leading-[1.1]">
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl block animate-float-text" style={{ animationDelay: "0.3s" }}>Diploma of</span>
                <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl block bg-gradient-to-r from-purple-400 via-pink-400 to-amber-400 bg-clip-text text-transparent animate-gradient">Pharmacy</span>
              </h1>

              <div className="flex items-center gap-4 mt-4 mb-4">
                <div className="h-1 w-16 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full animate-gradient"></div>
                <div className="h-1 w-8 bg-gradient-to-r from-pink-400 to-amber-400 rounded-full opacity-60 animate-gradient" style={{ animationDelay: "0.5s" }}></div>
                <div className="h-1 w-4 bg-gradient-to-r from-amber-400 to-purple-400 rounded-full opacity-30 animate-gradient" style={{ animationDelay: "1s" }}></div>
              </div>

              <p className="text-gray-300 text-sm sm:text-base md:text-lg font-['Inter'] font-light leading-relaxed max-w-xl animate-float-text" style={{ animationDelay: "0.6s" }}>
                Complete Notes, Year-wise PDFs, Practical Videos & Predictive Papers for D.Pharm Students.
              </p>

              <button
                onClick={() => document.getElementById("content-start")?.scrollIntoView({ behavior: "smooth" })}
                className="mt-6 group inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-500 to-pink-600 text-white font-['Inter'] font-semibold text-sm hover:shadow-2xl hover:shadow-purple-500/30 transition-all duration-300 hover:scale-105 animate-float-text"
                style={{ animationDelay: "0.9s" }}
              >
                <span>Explore Content</span>
                <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform duration-300" />
              </button>
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-[#faf5ff] via-[#faf5ff]/45 to-transparent pointer-events-none"></div>
        </div>
      </div>

      <div id="content-start"></div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-8 sm:py-14">
        {currentStep > 1 && renderProgress()}

        <div className="step-container">
          {currentStep === 1 && renderCategoryStep()}
          {currentStep === 2 && renderLanguageStep()}
          {currentStep === 3 && renderYearStep()}
          {currentStep === 4 && renderSubjectStep()}
          {currentStep === 5 && (isDirectFilesCategory() ? renderDirectFilesStep() : renderUnitStep())}
        </div>

        {currentStep > 1 && (
          <div className="text-center mt-10">
            <button
              onClick={resetNavigation}
              className="text-gray-400 hover:text-gray-600 text-sm font-['Inter'] transition-colors duration-300 group flex items-center gap-2 mx-auto"
            >
              <span className="w-6 h-0.5 bg-gray-300 group-hover:bg-gray-500 transition-colors"></span>
              Start Over
              <span className="w-6 h-0.5 bg-gray-300 group-hover:bg-gray-500 transition-colors"></span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
  
};

export default DPharm;