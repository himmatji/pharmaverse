import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { renderAsync } from "docx-preview";

import bannerImg from "../assets/pharmaD.webp";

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
  ChevronRight,
  Pill,
  FlaskRound,
  HeartPulse,
  Microscope,
  Stethoscope,
  Beaker,
  Activity,
} from "lucide-react";

import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const API_BASE = import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in";

// ========== CATEGORIES ==========
const categories = [
  { id: "Notes", label: "Notes", icon: BookOpen, gradient: "from-blue-600 via-indigo-600 to-purple-600", bgGradient: "from-blue-50 via-indigo-50 to-purple-50", glowColor: "rgba(99, 102, 241, 0.3)", description: "Click below to view notes", stats: "500+ PDFs", badge: "Most Popular" },
  { id: "Exam Crash Course", label: "Exam Crash Course", icon: Rocket, gradient: "from-orange-500 via-amber-500 to-yellow-500", bgGradient: "from-orange-50 via-amber-50 to-yellow-50", glowColor: "rgba(251, 146, 60, 0.3)", description: "Click below to view Exam Crash Course", stats: "5 Years", badge: "🔥 Crash" },
  { id: "PYQs", label: "PYQs", icon: Brain, gradient: "from-rose-500 via-pink-500 to-purple-500", bgGradient: "from-rose-50 via-pink-50 to-purple-50", glowColor: "rgba(244, 63, 94, 0.3)", description: "Click below to view PYQs", stats: "1000+ Questions", badge: "📝 Exam" },
];

// ========== PHARM.D SUBJECTS (YEAR-WISE) — 5 YEARS ONLY ==========
const PHARMD_SUBJECTS = {
  1: ["Human Anatomy & Physiology", "Pharmaceutics-I", "Medicinal Biochemistry", "Pharmaceutical Organic Chemistry", "Pharmaceutical Inorganic Chemistry", "Remedial Mathematics / Biology"],
  2: ["Pathophysiology", "Pharmaceutical Microbiology", "Pharmacognosy & Phytopharmaceuticals", "Pharmacology-I", "Community Pharmacy", "Pharmacotherapeutics-I"],
  3: ["Pharmacology-II", "Pharmaceutical Analysis", "Pharmacotherapeutics-II", "Pharmaceutical Jurisprudence", "Medicinal Chemistry", "Pharmaceutical Formulations"],
  4: ["Pharmacotherapeutics-III", "Hospital Pharmacy", "Clinical Pharmacy", "Biostatistics & Research Methodology", "Biopharmaceutics & Pharmacokinetics", "Clinical Toxicology"],
  5: ["Clinical Research", "Pharmacoepidemiology", "Pharmacoeconomics", "Clinical Pharmacokinetics", "Clerkship", "Project Work"],
};

// ========== YEAR COLORS ==========
const yearColors = [
  { gradient: "from-rose-500 to-pink-500", glow: "rgba(244, 63, 94, 0.5)", bg: "from-rose-50 to-pink-50", border: "border-rose-200", shadow: "shadow-rose-200/50" },
  { gradient: "from-blue-500 to-cyan-500", glow: "rgba(59, 130, 246, 0.5)", bg: "from-blue-50 to-cyan-50", border: "border-blue-200", shadow: "shadow-blue-200/50" },
  { gradient: "from-emerald-500 to-teal-500", glow: "rgba(16, 185, 129, 0.5)", bg: "from-emerald-50 to-teal-50", border: "border-emerald-200", shadow: "shadow-emerald-200/50" },
  { gradient: "from-purple-500 to-indigo-500", glow: "rgba(139, 92, 246, 0.5)", bg: "from-purple-50 to-indigo-50", border: "border-purple-200", shadow: "shadow-purple-200/50" },
  { gradient: "from-orange-500 to-amber-500", glow: "rgba(251, 146, 60, 0.5)", bg: "from-orange-50 to-amber-50", border: "border-orange-200", shadow: "shadow-orange-200/50" },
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
  { icon: BookOpen, color: "from-violet-100 to-purple-100", textColor: "text-violet-600" },
  { icon: Pill, color: "from-blue-100 to-cyan-100", textColor: "text-blue-600" },
  { icon: Microscope, color: "from-emerald-100 to-teal-100", textColor: "text-emerald-600" },
  { icon: HeartPulse, color: "from-rose-100 to-pink-100", textColor: "text-rose-600" },
  { icon: FlaskRound, color: "from-amber-100 to-orange-100", textColor: "text-amber-600" },
  { icon: Beaker, color: "from-cyan-100 to-sky-100", textColor: "text-cyan-600" },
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


// Responsive in-page PDF renderer (works on desktop and mobile without browser PDF plugins).
const PdfCanvasPreview = ({ url, httpHeaders = undefined }) => {
  const containerRef = useRef(null);
  const [status, setStatus] = useState("Loading PDF...");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let pdf = null;
    const renderTasks = [];

    const renderPdf = async () => {
      setStatus("Loading PDF...");
      setError("");
      try {
        const loadingTask = pdfjsLib.getDocument({
          url,
          httpHeaders,
          rangeChunkSize: 1024 * 1024,
          disableAutoFetch: true,
          disableStream: true,
          withCredentials: false,
          isEvalSupported: false,
        });
        pdf = await loadingTask.promise;
        if (cancelled) {
          await pdf.destroy();
          return;
        }

        const container = containerRef.current;
        if (!container) return;
        container.replaceChildren();

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNumber);
          const baseViewport = page.getViewport({ scale: 1 });
          const availableWidth = Math.max(280, (container.clientWidth || 800) - 24);
          const fitScale = Math.min(1.5, availableWidth / baseViewport.width);
          const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
          const renderScale = fitScale * pixelRatio;
          const viewport = page.getViewport({ scale: renderScale });
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { alpha: false });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${Math.floor(baseViewport.width * fitScale)}px`;
          canvas.style.height = `${Math.floor(baseViewport.height * fitScale)}px`;
          canvas.style.maxWidth = "100%";
          canvas.style.display = "block";
          canvas.style.margin = "0 auto 16px";
          canvas.style.background = "#fff";
          canvas.style.boxShadow = "0 2px 12px rgba(0,0,0,.12)";
          container.appendChild(canvas);

          const task = page.render({ canvasContext: context, viewport });
          renderTasks.push(task);
          await task.promise;
        }
        if (!cancelled) setStatus("");
      } catch (err) {
        if (!cancelled) {
          console.error("PDF preview render failed:", err);
          setError("PDF preview load nahi ho paaya. File valid PDF honi chahiye.");
          setStatus("");
        }
      }
    };

    renderPdf();
    return () => {
      cancelled = true;
      renderTasks.forEach((task) => {
        try { task.cancel(); } catch {}
      });
      if (pdf) pdf.destroy().catch(() => {});
    };
  }, [url, httpHeaders]);

  return (
    <div className="relative min-h-[55vh] max-h-[75vh] overflow-auto bg-slate-200 p-3 sm:p-5">
      {status && <p className="py-4 text-center text-sm font-medium text-slate-600">{status}</p>}
      {error && <p className="py-8 text-center text-sm font-medium text-red-600">{error}</p>}
      <div ref={containerRef} className="mx-auto w-full max-w-4xl" />
    </div>
  );
};


const getFileExtension = (fileName = "") => {
  const cleanName = String(fileName).split("?")[0].split("#")[0];
  return cleanName.includes(".") ? cleanName.split(".").pop().toLowerCase() : "";
};
const getPreviewKind = (fileName = "", mimeType = "") => {
  const ext = getFileExtension(fileName);
  const mime = String(mimeType || "").toLowerCase();
  if (ext === "pdf" || mime.includes("application/pdf")) return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"].includes(ext) || mime.startsWith("image/")) return "image";
  if (["mp4", "webm", "ogg", "mov", "m4v"].includes(ext) || mime.startsWith("video/")) return "video";
  if (["mp3", "wav", "m4a", "aac", "flac", "oga"].includes(ext) || mime.startsWith("audio/")) return "audio";
  if (ext === "docx" || mime.includes("wordprocessingml")) return "docx";
  if (["txt", "json", "csv", "xml", "html", "css", "js", "jsx", "ts", "tsx", "md", "log", "yaml", "yml"].includes(ext) ||
      mime.startsWith("text/") || mime.includes("json") || mime.includes("xml")) return "text";
  return "unsupported";
};
const DocxFilePreview = ({ blobUrl }) => {
  const hostRef = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setError("");
        const response = await fetch(blobUrl);
        if (!response.ok) throw new Error("DOCX file read nahi ho paayi.");
        const buffer = await response.arrayBuffer();
        if (cancelled || !hostRef.current) return;
        hostRef.current.replaceChildren();
        await renderAsync(buffer, hostRef.current, null, { className: "docx-preview", inWrapper: true, breakPages: true });
      } catch (err) {
        if (!cancelled) setError(err?.message || "DOCX preview load nahi ho paaya.");
      }
    })();
    return () => { cancelled = true; };
  }, [blobUrl]);
  return <div className="min-h-0 flex-1 overflow-auto bg-slate-200 p-3 sm:p-5">
    {error && <p className="rounded-xl bg-white p-5 text-center text-sm text-red-600">{error}</p>}
    <div ref={hostRef} className="mx-auto max-w-4xl" />
  </div>;
};
const TextFilePreview = ({ preview }) => {
  const [content, setContent] = useState("Loading file...");
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetch(preview.url).then((r) => { if (!r.ok) throw new Error("File read nahi ho paayi."); return r.text(); })
      .then((value) => {
        if (cancelled) return;
        if (getFileExtension(preview.fileName) === "json") {
          try { setContent(JSON.stringify(JSON.parse(value), null, 2)); } catch { setContent(value); }
        } else setContent(value);
      }).catch((err) => { if (!cancelled) setError(err.message || "Preview failed."); });
    return () => { cancelled = true; };
  }, [preview.url, preview.fileName]);
  return <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 sm:p-5">
    {error ? <p className="text-center text-red-600">{error}</p> : <pre className="mx-auto max-w-5xl whitespace-pre-wrap break-words rounded-xl bg-white p-4 text-xs text-slate-800 shadow sm:p-6 sm:text-sm">{content}</pre>}
  </div>;
};
const UniversalFilePreview = ({ preview }) => {
  const kind = preview.kind || getPreviewKind(preview.fileName, preview.mimeType);
  const url = preview.url;
  if (kind === "pdf") return <PdfCanvasPreview url={url} httpHeaders={preview.httpHeaders} />;
  if (kind === "image") return <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center"><img src={url} alt={preview.title || "File preview"} className="max-h-full max-w-full object-contain" /></div>;
  if (kind === "video") return <div className="min-h-0 flex-1 bg-black flex items-center justify-center p-3"><video src={url} controls playsInline className="max-h-full max-w-full" /></div>;
  if (kind === "audio") return <div className="min-h-0 flex-1 flex items-center justify-center bg-slate-100 p-6"><audio src={url} controls className="w-full max-w-xl" /></div>;
  if (kind === "docx") return <DocxFilePreview blobUrl={url} />;
  if (kind === "text") return <TextFilePreview preview={preview} />;
  return <div className="min-h-0 flex-1 flex flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
    <FileText size={42} className="text-slate-400" />
    <p className="font-semibold text-slate-700">Is file type ka browser preview available nahi hai.</p>
    <a href={url} download={preview.fileName || "download"} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Download file</a>
  </div>;
};

const PharmD = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [loading, setLoading] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [mousePositions, setMousePositions] = useState({});

  const [units, setUnits] = useState([]);
  const [unitContent, setUnitContent] = useState([]);
  const [isContentLoading, setIsContentLoading] = useState(false);
  const [contentError, setContentError] = useState("");
  const [isPremium, setIsPremium] = useState(false);
  const [user, setUser] = useState(null);
  const [premiumPrice, setPremiumPrice] = useState(999);
  const [unlockedYears, setUnlockedYears] = useState([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [yearPricing, setYearPricing] = useState([]);
  const [yearDurations, setYearDurations] = useState([]);
  const [purchaseConfirmation, setPurchaseConfirmation] = useState(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingLoadedForCategory, setPricingLoadedForCategory] = useState(null);
  const [pendingNavbarYear, setPendingNavbarYear] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [downloadState, setDownloadState] = useState(null);
  const downloadAbortControllerRef = useRef(null);

  // Direct files for Crash Course / PYQs
  const [directFiles, setDirectFiles] = useState([]);
  const [isDirectLoading, setIsDirectLoading] = useState(false);
  const [directError, setDirectError] = useState("");

  const contentRequestIdRef = useRef(0);
  const contentAbortControllerRef = useRef(null);
  const contentCacheRef = useRef(new Map());

  // Browser and mobile back-navigation state.
  const isPopStateRef = useRef(false);
  const currentStepRef = useRef(1);
  const lastHistoryStepRef = useRef(1);

  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);

  const isPYQ = () => String(selectedCategory || "").trim().toLowerCase() === "pyqs";

  const isDirectFilesCategory = () =>
    selectedCategory === "Exam Crash Course" || selectedCategory === "PYQs";

  const getAvailableSubjects = () => {
    const year = Number(selectedYear);
    return Array.isArray(PHARMD_SUBJECTS[year]) ? PHARMD_SUBJECTS[year] : [];
  };

  // ========== FETCH NOTES (year → subject → units) ==========
  const fetchUnitContent = async () => {
    if (!selectedCategory || !selectedYear || !selectedSubject) {
      setUnitContent([]);
      setUnits([]);
      setIsContentLoading(false);
      setContentError("");
      return;
    }

    const cacheKey = ["Pharm.D", selectedCategory, selectedYear, selectedSubject].join("||");
    const requestId = ++contentRequestIdRef.current;

    if (contentAbortControllerRef.current) {
      contentAbortControllerRef.current.abort();
      contentAbortControllerRef.current = null;
    }

    const cached = contentCacheRef.current.get(cacheKey);
    if (cached) {
      setUnitContent(cached.content);
      setUnits(cached.units);
    } else {
      setUnitContent([]);
      setUnits([]);
    }

    setIsContentLoading(true);
    setContentError("");

    const controller = new AbortController();
    contentAbortControllerRef.current = controller;

    const buildUnits = (rawContent) => {
      const unitMap = new Map();
      rawContent.forEach((item) => {
        const unitValue = Number(item?.unit ?? item?.chapter);
        if (!Number.isInteger(unitValue) || unitValue <= 0) return;
        if (!unitMap.has(unitValue)) {
          unitMap.set(unitValue, { id: unitValue, name: `Unit ${unitValue}`, topics: [] });
        }
        const topic = item?.topic ?? item?.topicName ?? item?.chapterName;
        if (topic && !unitMap.get(unitValue).topics.includes(String(topic))) {
          unitMap.get(unitValue).topics.push(String(topic));
        }
      });
      return Array.from(unitMap.values()).sort((a, b) => a.id - b.id);
    };

    const getRawContent = (data) => {
      if (Array.isArray(data)) return data;
      const candidates = [data?.data, data?.notes, data?.documents, data?.results, data?.items];
      for (const value of candidates) {
        if (Array.isArray(value)) return value;
      }
      return [];
    };

    try {
      let res;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          res = await axios.get(`${API_BASE}/api/admin/public/notes`, {
            params: {
              course: "Pharm.D",
              category: selectedCategory,
              year: selectedYear,
              semester: selectedYear,
              subject: selectedSubject,
            },
            signal: controller.signal,
            timeout: 12000,
            headers: { Accept: "application/json", "Cache-Control": "no-cache" },
          });
          break;
        } catch (error) {
          if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || controller.signal.aborted) return;
          if (attempt === 2) throw error;
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }

      if (requestId !== contentRequestIdRef.current) return;

      const rawContent = getRawContent(res?.data)
        .filter(Boolean)
        .filter((item) => {
          const itemYear = item?.year ?? item?.semester;
          const itemSubject = item?.subject;
          const itemCategory = item?.category;

          const normalizeYear = (value) => {
            const raw = String(value ?? "").trim().toLowerCase();
            const match = raw.match(/(?:year\s*)?([1-5])(?:st|nd|rd|th)?(?:\s*year)?/i);
            return match ? Number(match[1]) : null;
          };

          const itemYearNumber = normalizeYear(itemYear);
          const selectedYearNumber = normalizeYear(selectedYear);

          const yearMatches =
            itemYear == null ||
            (itemYearNumber != null && selectedYearNumber != null && itemYearNumber === selectedYearNumber) ||
            String(itemYear).trim() === String(selectedYear).trim();

          const subjectMatches = itemSubject == null || String(itemSubject).trim() === String(selectedSubject).trim();
          const categoryMatches = itemCategory == null || String(itemCategory).trim() === String(selectedCategory).trim();

          return yearMatches && subjectMatches && categoryMatches;
        });

      const derivedUnits = buildUnits(rawContent);

      contentCacheRef.current.set(cacheKey, { content: rawContent, units: derivedUnits, timestamp: Date.now() });
      setUnitContent(rawContent);
      setUnits(derivedUnits);
      setContentError("");
    } catch (error) {
      if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || controller.signal.aborted) return;
      if (requestId !== contentRequestIdRef.current) return;
      console.error("Failed to fetch subject content:", error);
      setContentError(error?.response?.data?.message || "Content load nahi ho paaya. Please try again.");
      if (!cached) {
        setUnitContent([]);
        setUnits([]);
      }
    } finally {
      if (requestId === contentRequestIdRef.current) {
        setIsContentLoading(false);
        contentAbortControllerRef.current = null;
      }
    }
  };

  // ✅ FETCH DIRECT FILES (Crash Course / PYQs)
  const fetchDirectFiles = async () => {
    if (!selectedCategory || !selectedYear || !selectedSubject) return;

    const cacheKey = ["Pharm.D", selectedCategory, String(selectedYear), String(selectedSubject), "direct"].join("||");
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
          course: "Pharm.D",
          category: selectedCategory,
          year: selectedYear,
          semester: selectedYear,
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
          const catMatch = item?.category == null || String(item.category).trim() === String(selectedCategory).trim();

          const itemYear = item?.year ?? item?.semester;
          const yearMatch =
            itemYear == null ||
            String(itemYear).trim() === String(selectedYear).trim() ||
            String(itemYear).trim().replace(/\D/g, "") === String(selectedYear).trim();

          const subMatch =
            item?.subject == null ||
            String(item.subject).trim().toLowerCase() === String(selectedSubject).trim().toLowerCase();

          return catMatch && yearMatch && subMatch;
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
    if (isDirectFilesCategory() && selectedYear && selectedSubject) {
      fetchDirectFiles();
    } else if (selectedCategory === "Notes" && selectedYear && selectedSubject) {
      fetchUnitContent();
    }

    return () => {
      if (contentAbortControllerRef.current) {
        contentAbortControllerRef.current.abort();
        contentAbortControllerRef.current = null;
      }
    };
  }, [selectedCategory, selectedYear, selectedSubject]);

  // ========== BROWSER + MOBILE BACK NAVIGATION ==========
  // Keep one history entry for the page's first step.
  useEffect(() => {
    window.history.replaceState(
      { ...window.history.state, pharmdStep: 1 },
      "",
      window.location.href
    );

    const handlePopState = (event) => {
      const step = currentStepRef.current;
      if (step <= 1) return;

      const stateStep = Number(event.state?.pharmdStep);
      const targetStep =
        Number.isInteger(stateStep) && stateStep >= 1 && stateStep < step
          ? stateStep
          : step - 1;

      isPopStateRef.current = true;
      currentStepRef.current = targetStep;
      lastHistoryStepRef.current = targetStep;
      setCurrentStep(targetStep);

      if (targetStep <= 3) {
        setSelectedSubject(null);
        setUnits([]);
        setUnitContent([]);
        setDirectFiles([]);
        setIsContentLoading(false);
        setIsDirectLoading(false);
      }
      if (targetStep <= 2) {
        setSelectedYear(null);
      }
      if (targetStep <= 1) {
        setSelectedCategory(null);
        setPendingNavbarYear(null);
        setSelectedYear(null);
        setSelectedSubject(null);
        setUnits([]);
        setUnitContent([]);
        setDirectFiles([]);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Add one browser-history entry for every forward navigation step.
  useEffect(() => {
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }

    const previousStep = lastHistoryStepRef.current;
    if (currentStep > previousStep) {
      for (let step = previousStep + 1; step <= currentStep; step += 1) {
        window.history.pushState(
          { ...window.history.state, pharmdStep: step },
          "",
          window.location.href
        );
      }
    }
    lastHistoryStepRef.current = currentStep;
  }, [currentStep]);

  // ========== PHARM.D YEAR-WISE CONTENT PAYMENT ==========
  const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("userToken") ||
    localStorage.getItem("authToken");

  const getPharmDContentScope = (category = selectedCategory, year = selectedYear) => {
    const categorySlug = String(category || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const yearNumber = Number(year);
    const contentKey = `pharm.d|${categorySlug}|${yearNumber}`;
    return {
      course: "Pharm.D",
      category: String(category || ""),
      semester: "",
      year: String(yearNumber),
      language: "",
      specialization: "",
      contentKey,
    };
  };

  // Navbar deep-link: category -> year. Keep the same year payment gate as page clicks.
  useEffect(() => {
    const state = location.state;
    if (state?.course !== "Pharm.D" || !state?.category) return;

    const validCategories = ["Notes", "Exam Crash Course", "PYQs"];
    const category = validCategories.includes(state.category) ? state.category : null;
    const year = Number(state.year);

    if (!category) return;

    setSelectedCategory(category);
    setSelectedYear(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setCurrentStep(2);
    setPendingNavbarYear(Number.isInteger(year) && year >= 1 && year <= 5 ? year : null);

    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]);

  // Load Admin > Manage Prices values for each Pharm.D category/year.
  useEffect(() => {
    let cancelled = false;
    const loadYearPricing = async () => {
      if (!selectedCategory) {
        setYearPricing([]);
        setYearDurations([]);
        setPricingLoading(false);
        setPricingLoadedForCategory(null);
        return;
      }
      setPricingLoading(true);
      setPricingLoadedForCategory(null);
      try {
        const response = await axios.get(`${API_BASE}/api/admin/public-price`, {
          headers: { Accept: "application/json", "Cache-Control": "no-cache" },
        });
        const records = Array.isArray(response.data?.contentPrices)
          ? response.data.contentPrices
          : Array.isArray(response.data?.data?.contentPrices)
            ? response.data.data.contentPrices
            : [];
        const durationRecords = Array.isArray(response.data?.contentDurations)
          ? response.data.contentDurations
          : Array.isArray(response.data?.data?.contentDurations)
            ? response.data.data.contentDurations
            : [];
        const expectedKeys = [1, 2, 3, 4, 5].map(
          (year) => getPharmDContentScope(selectedCategory, year).contentKey
        );
        const filtered = records.filter((item) =>
          item &&
          item.isActive !== false &&
          expectedKeys.includes(String(item.contentKey || "").trim().toLowerCase())
        );
        const expectedCategory = String(selectedCategory || "").trim().toLowerCase();
        const matchingDurations = durationRecords.filter((item) =>
          String(item?.course || "").trim().toLowerCase() === "pharm.d" &&
          String(item?.category || "").trim().toLowerCase() === expectedCategory &&
          item?.isActive !== false
        );
        if (!cancelled) {
          setYearPricing(filtered);
          setYearDurations(matchingDurations);
        }
      } catch (error) {
        console.error("Pharm.D pricing load failed:", error);
        if (!cancelled) {
          setYearPricing([]);
          setYearDurations([]);
        }
      } finally {
        if (!cancelled) {
          setPricingLoading(false);
          setPricingLoadedForCategory(selectedCategory);
        }
      }
    };
    loadYearPricing();
    return () => { cancelled = true; };
  }, [selectedCategory]);

  const getYearPricing = (year) => {
    const contentKey = getPharmDContentScope(selectedCategory, year).contentKey.toLowerCase();
    return yearPricing.find(
      (item) => String(item.contentKey || "").trim().toLowerCase() === contentKey
    ) || null;
  };

  const getYearDuration = (year) => {
    const duration = yearDurations.find((entry) =>
      String(entry?.course || "").trim().toLowerCase() === "pharm.d" &&
      String(entry?.category || "").trim().toLowerCase() === String(selectedCategory || "").trim().toLowerCase() &&
      String(entry?.year ?? entry?.semester ?? "").trim() === String(year)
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

  const isYearFree = (year) => {
    const price = getYearPricing(year);
    return Boolean(
      price &&
      (String(price.accessType || "").toLowerCase() === "free" ||
        Number(price.finalPrice ?? price.discountedPrice ?? price.price ?? 0) <= 0)
    );
  };

  const checkPharmDAccess = async (scope) => {
    const token = getToken();
    if (!token) return false;
    const params = new URLSearchParams(scope);
    const response = await axios.get(
      `${API_BASE}/api/payment/check-access/course-content/${encodeURIComponent(scope.contentKey)}?${params.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return Boolean(response.data?.success && response.data?.hasAccess);
  };

  const recoverPharmDPayment = async (scope) => {
    const token = getToken();
    try {
      const response = await axios.post(
        `${API_BASE}/api/payment/recover-course-content`,
        { contentKey: scope.contentKey },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return Boolean(response.data?.success && response.data?.hasAccess);
    } catch (error) {
      if ([404, 409].includes(error.response?.status)) return false;
      throw error;
    }
  };

  // Refresh year-wise access for the selected category.
  useEffect(() => {
    let cancelled = false;
    const loadYearAccess = async () => {
      if (!selectedCategory) {
        setUnlockedYears([]);
        setAccessLoading(false);
        return;
      }
      setUnlockedYears([]);
      setAccessLoading(true);
      try {
        const results = await Promise.all([1, 2, 3, 4, 5].map(async (year) => {
          const scope = getPharmDContentScope(selectedCategory, year);
          let hasAccess = await checkPharmDAccess(scope);
          if (!hasAccess) hasAccess = await recoverPharmDPayment(scope);
          return hasAccess ? year : null;
        }));
        if (!cancelled) setUnlockedYears(results.filter((year) => year !== null));
      } catch (error) {
        console.error("Pharm.D year access check failed:", error);
        if (!cancelled) setUnlockedYears([]);
      } finally {
        if (!cancelled) setAccessLoading(false);
      }
    };
    loadYearAccess();
    return () => { cancelled = true; };
  }, [selectedCategory]);

  const startPharmDCheckout = async (scope, onSuccess) => {
    const token = getToken();
    if (!token) {
      toast.error("Payment se pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    const productTitle = `Pharm.D ${scope.category} - Year ${scope.year}`;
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
            const verified = await axios.post(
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
            if (verified.data?.success && verified.data?.hasAccess) {
              toast.success(`${productTitle} unlock ho gaya!`);
              window.dispatchEvent(new CustomEvent("pharmaverse:purchase-verified", {
                detail: { course: "Pharm.D", category: scope.category, year: Number(scope.year), contentKey: scope.contentKey }
              }));
              onSuccess?.();
            } else {
              toast.error(verified.data?.message || "Payment verification pending hai.");
            }
          } catch (verifyError) {
            console.error("Pharm.D payment verification error:", verifyError);
            toast.error(verifyError.response?.data?.message || "Payment ho gaya ho sakta hai. Dobara payment mat karna; access recovery try karo.");
            try {
              if (await recoverPharmDPayment(scope)) {
                toast.success("Payment recover ho gaya. Content unlock hai.");
                onSuccess?.();
              }
            } catch (recoveryError) {
              console.error("Pharm.D payment recovery error:", recoveryError);
            }
          }
        },
        modal: {
          ondismiss: () => toast("Payment close kar diya gaya.", { icon: "ℹ️" }),
        },
        theme: { color: "#6d28d9" },
      };
      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", (event) => {
        toast.error(event?.error?.description || "Payment fail ho gaya. Dobara try karo.");
      });
      checkout.open();
    } catch (error) {
      console.error("Pharm.D purchase error:", error);
      toast.error(error.response?.data?.message || error.message || "Payment start nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  const handlePharmDPurchase = (year) => {
    const pricing = getYearPricing(year);
    if (!pricing || pricing.isActive === false) {
      toast.error("Is year ki admin pricing nahi mili. Payment start nahi ki gayi.");
      return;
    }

    if (String(pricing.accessType || "").toLowerCase() === "free" || Number(pricing.price || 0) <= 0) {
      toast.success("Yeh year free hai.");
      setUnlockedYears((current) => current.includes(Number(year)) ? current : [...current, Number(year)]);
      return;
    }

    const basePrice = Number(pricing.price);
    const discount = Number(pricing.discount ?? 0);
    const finalPrice = Math.round(basePrice * (1 - discount / 100) * 100) / 100;
    if (!Number.isFinite(basePrice) || basePrice <= 0 ||
        !Number.isFinite(discount) || discount < 0 || discount > 100 ||
        !Number.isFinite(finalPrice) || finalPrice <= 0) {
      toast.error("Admin pricing invalid hai. Payment start nahi ki gayi.");
      return;
    }

    const accessDuration = getYearDuration(year);
    if (!accessDuration) {
      toast.error("Is year ki admin access duration nahi mili. Payment start nahi ki gayi.");
      return;
    }

    const yearLabel = Number(year) === 1 ? "1st" : Number(year) === 2 ? "2nd" : Number(year) === 3 ? "3rd" : `${year}th`;
    setPurchaseConfirmation({
      year: Number(year),
      basePrice,
      discount,
      finalPrice,
      accessDuration,
      title: `Pharm.D ${selectedCategory} - ${yearLabel} Year`,
    });
  };

  const ensureSelectedPharmDAccess = async () => {
    const scope = getPharmDContentScope();
    const token = getToken();
    if (!token) {
      toast.error("Content dekhne ke liye login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return false;
    }
    try {
      if (await checkPharmDAccess(scope)) return true;
      if (await recoverPharmDPayment(scope)) {
        toast.success("Aapka pehle ka payment recover ho gaya.");
        return true;
      }
      toast.error("Is content ko access karne ke liye pehle payment karo.");
      return false;
    } catch (error) {
      toast.error(error.response?.data?.message || "Access check nahi ho paaya.");
      return false;
    }
  };

  // Public sample preview opens inside the page so mobile browsers do not depend on popups.
  const handlePharmDSamplePreview = async (year) => {
    if (!selectedCategory) return;
    const subject = selectedCategory === "Notes"
      ? (PHARMD_SUBJECTS[Number(year)] || [])[0] || ""
      : "";
    try {
      toast.loading("Loading sample preview...", { id: "pharmd-sample-preview" });
      const response = await axios.get(
        `${API_BASE}/api/admin/public/pharmd-year-sample/${year}`,
        { params: { category: selectedCategory, subject }, responseType: "blob" }
      );
      if (!response.data || !response.data.size) throw new Error("Sample file empty hai.");
      const header = await response.data.slice(0, 5).text();
      if (header !== "%PDF-") throw new Error("Uploaded sample file valid PDF nahi hai.");
      const blobUrl = URL.createObjectURL(response.data);
      setPdfPreview((current) => {
        if (current?.isBlobUrl && current?.url) URL.revokeObjectURL(current.url);
        return { url: blobUrl, isBlobUrl: true, title: `Pharm.D ${selectedCategory} - Year ${year} Sample` };
      });
      toast.success("Sample preview ready.", { id: "pharmd-sample-preview" });
    } catch (error) {
      console.error("Pharm.D sample preview failed:", error);
      toast.error(error.response?.status === 404
        ? "Is year ka sample upload nahi mila."
        : error.message || "Sample preview load nahi ho paaya.", { id: "pharmd-sample-preview" });
    }
  };

  // ========== HANDLERS ==========
  const handleCategoryClick = (categoryId) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedCategory(categoryId);
    setSelectedYear(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);

    setCurrentStep(2);
  };

  const handleYearClick = async (year) => {
    const scope = getPharmDContentScope(selectedCategory, year);
    const openYear = () => {
      setUnlockedYears((current) => current.includes(Number(year)) ? current : [...current, Number(year)]);
      contentRequestIdRef.current += 1;
      if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();
      setSelectedYear(year);
      setCurrentStep(3);
      setSelectedSubject(null);
      setUnits([]);
      setUnitContent([]);
      setDirectFiles([]);
    };

    if (pricingLoading) {
      toast("Price load ho rahi hai, ek moment wait karo.", { icon: "ℹ️" });
      return;
    }
    if (isYearFree(year)) {
      openYear();
      return;
    }

    const token = getToken();
    if (!token) {
      toast.error("Payment se pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    try {
      setLoading(true);
      let hasAccess = await checkPharmDAccess(scope);
      if (!hasAccess) hasAccess = await recoverPharmDPayment(scope);
      if (!hasAccess) {
        handlePharmDPurchase(year);
        return;
      }
      openYear();
    } catch (error) {
      toast.error(error.response?.data?.message || "Payment access check failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (
      pendingNavbarYear == null ||
      !selectedCategory ||
      pricingLoading ||
      pricingLoadedForCategory !== selectedCategory
    ) return;

    const year = pendingNavbarYear;
    setPendingNavbarYear(null);
    handleYearClick(year);
  }, [pendingNavbarYear, selectedCategory, pricingLoading, pricingLoadedForCategory, yearPricing]);

  const handleSubjectClick = (subject) => {
    setSelectedSubject(subject);
    setCurrentStep(4);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
  };

  const goBack = () => {
    if (currentStepRef.current > 1) {
      window.history.back();
    }
  };

  const resetNavigation = () => {
    if (currentStepRef.current > 1) {
      window.history.go(1 - currentStepRef.current);
      return;
    }

    setCurrentStep(1);
    setSelectedCategory(null);
    setSelectedYear(null);
    setSelectedSubject(null);
    setPendingNavbarYear(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
  };

  // ========== STYLES ==========
  useEffect(() => {
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes floatMedium { 0%, 100% { transform: translateY(0px) scale(1); } 50% { transform: translateY(-12px) scale(1.02); } }
      @keyframes pulseGlow { 0%, 100% { box-shadow: 0 0 20px rgba(99, 102, 241, 0.15); } 50% { box-shadow: 0 0 60px rgba(99, 102, 241, 0.35); } }
      @keyframes slideUp { from { opacity: 0; transform: translateY(60px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes slideDown { from { opacity: 0; transform: translateY(-40px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes scaleIn { from { opacity: 0; transform: scale(0.7) rotate(-5deg); } to { opacity: 1; transform: scale(1) rotate(0deg); } }
      @keyframes rotateGlow { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      @keyframes pop { 0% { transform: scale(0.8); opacity: 0; } 50% { transform: scale(1.05); opacity: 0.8; } 100% { transform: scale(1); opacity: 1; } }
      @keyframes premiumFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
      @keyframes premiumShine { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
      @keyframes premiumPulse { 0%, 100% { opacity: 0.6; transform: scale(1); } 50% { opacity: 1; transform: scale(1.05); } }
      @keyframes premiumBorderFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
      @keyframes premiumSparkle { 0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.8; } 50% { transform: scale(1.2) rotate(180deg); opacity: 1; } }
      @keyframes premiumNumberPop { 0% { transform: scale(1); } 50% { transform: scale(1.1) rotate(-3deg); } 100% { transform: scale(1) rotate(0deg); } }
      @keyframes floatText { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
      @keyframes gradientMove { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
      @keyframes heroFadeIn { 0% { opacity: 0; transform: translateY(30px); } 100% { opacity: 1; transform: translateY(0); } }
      @keyframes heroParticleFloat { 0%, 100% { transform: translateY(0px) translateX(0px); opacity: 0.4; } 50% { transform: translateY(-20px) translateX(10px); opacity: 0.8; } }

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
      .year-card-1 { animation-delay: 0s; } .year-card-2 { animation-delay: 0.15s; } .year-card-3 { animation-delay: 0.3s; }
      .year-card-4 { animation-delay: 0.45s; } .year-card-5 { animation-delay: 0.6s; }

      .animate-float-medium { animation: floatMedium 3.5s ease-in-out infinite; }
      .animate-slide-up { animation: slideUp 0.7s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-slide-down { animation: slideDown 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-scale-in { animation: scaleIn 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-pop { animation: pop 0.5s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-float-text { animation: floatText 3s ease-in-out infinite; }
      .animate-gradient { animation: gradientMove 8s ease-in-out infinite; background-size: 200% 200%; }
      .animate-hero-fade { animation: heroFadeIn 1s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-hero-particle { animation: heroParticleFloat 6s ease-in-out infinite; }

      .glass-effect { background: rgba(255,255,255,0.7); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }

      /* ✅ MOBILE VIEW: 3 CARDS PER ROW for Year & Subject */
      @media (max-width: 768px) {
        .year-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 0.5rem !important; }
        .subject-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 0.5rem !important; }
        .unit-grid { grid-template-columns: 1fr !important; }
      }
      @media (max-width: 480px) {
        .year-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 0.4rem !important; }
        .subject-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 0.4rem !important; }
        .unit-grid { grid-template-columns: 1fr !important; }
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
      const newState = { ...prev };
      delete newState[cardId];
      return newState;
    });
  };

  const closeFilePreview = () => {
    setPdfPreview((current) => {
      if (current?.isBlobUrl && current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  };

  const cancelFileDownload = () => {
    if (downloadAbortControllerRef.current) {
      downloadAbortControllerRef.current.abort();
      downloadAbortControllerRef.current = null;
    }
    setDownloadState(null);
    toast("Download cancelled.", { icon: "ℹ️" });
  };

  const handleView = async (item) => {
    if (!item?._id || !/^[a-fA-F0-9]{24}$/.test(String(item._id))) {
      toast.error("Invalid document ID");
      return;
    }
    if (!(await ensureSelectedPharmDAccess())) return;
    const token = getToken();
    if (!token) {
      toast.error("Session expire ho gaya. Dobara login karo.");
      return;
    }
    const fileName = item.fileName || item.title || "PharmD-content";
    const kind = getPreviewKind(fileName, item.mimeType || item.mimetype || item.contentType);
    if (kind === "pdf") {
      closeFilePreview();
      setPdfPreview({
        url: `${API_BASE}/api/admin/public/preview/note/${item._id}`,
        httpHeaders: { Authorization: `Bearer ${token}` },
        isBlobUrl: false,
        kind: "pdf",
        fileName,
        title: item.title || fileName,
      });
      return;
    }
    try {
      const response = await axios.get(
        `${API_BASE}/api/admin/public/download/note/${item._id}`,
        { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" }
      );
      const blob = response.data;
      const disposition = response.headers?.["content-disposition"] || "";
      const match = disposition.match(/filename\\*?=(?:UTF-8''|")?([^";]+)/i);
      const resolvedName = decodeURIComponent(match?.[1]?.replace(/"/g, "") || fileName);
      const mimeType = blob.type || item.mimeType || item.mimetype || item.contentType || "";
      const blobUrl = URL.createObjectURL(blob);
      closeFilePreview();
      setPdfPreview({
        url: blobUrl,
        isBlobUrl: true,
        kind: getPreviewKind(resolvedName, mimeType),
        mimeType,
        fileName: resolvedName,
        title: item.title || resolvedName,
      });
    } catch (error) {
      toast.error(error.response?.status === 403
        ? "Is file ke liye payment required hai."
        : error.response?.data?.message || "File preview nahi ho paaya.");
    }
  };

  const handleDownload = async (item) => {
    if (!item?._id || !/^[a-fA-F0-9]{24}$/.test(String(item._id))) {
      toast.error("Invalid document ID");
      return;
    }
    if (!(await ensureSelectedPharmDAccess())) return;
    if (downloadAbortControllerRef.current) downloadAbortControllerRef.current.abort();
    const controller = new AbortController();
    downloadAbortControllerRef.current = controller;
    setDownloadState({ name: item.fileName || item.title || "File", percent: 0, loaded: 0, total: 0 });
    try {
      const token = getToken();
      if (!token) throw new Error("Session expire ho gaya. Dobara login karo.");
      const response = await axios.get(
        `${API_BASE}/api/admin/public/download/note/${item._id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
          signal: controller.signal,
          timeout: 0,
          onDownloadProgress: (event) => {
            const total = Number(event.total || 0);
            const loaded = Number(event.loaded || 0);
            setDownloadState({
              name: item.fileName || item.title || "File",
              loaded,
              total,
              percent: total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null,
            });
          },
        }
      );
      if (controller.signal.aborted) return;
      const blobUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = item.fileName || item.title || "PharmD-content";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
      toast.success("Download started!");
    } catch (error) {
      if (axios.isCancel(error) || error?.code === "ERR_CANCELED" || controller.signal.aborted) {
        toast("Download cancelled.", { icon: "ℹ️" });
      } else {
        toast.error(error.response?.status === 403
          ? "Is file ke liye payment required hai."
          : error.response?.data?.message || error.message || "Download nahi ho paaya.");
      }
    } finally {
      if (downloadAbortControllerRef.current === controller) downloadAbortControllerRef.current = null;
      setDownloadState(null);
    }
  };

  // ========== RENDER CATEGORY STEP ==========
  const renderCategoryStep = () => {
    return (
      <div className="animate-slide-up">
        <div className="text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-wider uppercase">Pharm.D</span>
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
            const delay = `category-card-${index + 1}`;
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
                    <div className="absolute inset-0 rounded-3xl" style={{
                      background: `conic-gradient(from 0deg, ${category.glowColor}, transparent, ${category.glowColor}, transparent)`,
                      animation: "rotateGlow 4s linear infinite",
                    }}></div>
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

  // ========== RENDER YEAR STEP ==========
  const renderYearStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryIcon = categories.find((c) => c.id === selectedCategory)?.icon || BookOpen;
    const Icon = categoryIcon;
    const years = [1, 2, 3, 4, 5];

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
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 shadow-inner animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-widest uppercase">Step 2 of 4</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Year</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Select a year to unlock its Notes, Exam Crash Course or PYQs.
          </p>
        </div>

        {/* ✅ Mobile: 3 cards per row | Desktop: 3 cols */}
        <div className="year-grid grid grid-cols-3 gap-2 sm:gap-6 max-w-4xl mx-auto">
          {years.map((yr, index) => {
            const colors = yearColors[index % yearColors.length];
            const cardId = `year-${yr}`;
            const delayClass = `year-card-${index + 1}`;
            const subjectCount = PHARMD_SUBJECTS[yr]?.length || 0;
            const isUnlocked = unlockedYears.includes(Number(yr));

            return (
              <div
                key={yr}
                onClick={() => handleYearClick(yr)}
                className="group relative cursor-pointer"
                onMouseEnter={() => setHoveredCard(cardId)}
                onMouseLeave={() => handleCardMouseLeave(cardId)}
                onMouseMove={(e) => handleCardMouseMove(cardId, e)}
              >
                <div
                  className="absolute -inset-2 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 68%)`,
                  }}
                ></div>

                <div
                  className={`relative rounded-2xl p-3 sm:p-6 text-center transition-all duration-500 overflow-hidden premium-card ${delayClass} bg-gradient-to-br ${colors.bg} border-2 ${colors.border} shadow-xl ${colors.shadow}`}
                  style={{
                    boxShadow: `0 8px 32px ${colors.glow}, inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.05)`,
                  }}
                >
                  <div className="glow-ring" style={{ "--x": `${mousePositions[cardId]?.x || 50}%`, "--y": `${mousePositions[cardId]?.y || 50}%` }}></div>
                  <div className="shine-overlay"></div>
                  <div className="absolute -inset-0.5 rounded-2xl opacity-30 group-hover:opacity-80 transition-opacity duration-700">
                    <div className="absolute inset-0 rounded-2xl" style={{
                      background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                      animation: "rotateGlow 4s linear infinite",
                    }}></div>
                  </div>
                  <div className="absolute top-2 right-2 sparkle-dot"><Sparkles size={12} className="text-white opacity-70" /></div>
                  <div className="absolute bottom-2 left-2 sparkle-dot" style={{ animationDelay: "1.5s" }}><Sparkles size={8} className="text-white opacity-50" /></div>
                  <div className="absolute inset-[2px] rounded-[14px] bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>

                  <div className="relative z-10">
                    {/* ✅ Blur REMOVED — content always visible */}
                    <div className={`text-3xl sm:text-5xl font-['Space_Grotesk'] font-extrabold gradient-text bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent leading-none number-glow`}>
                      {yr}
                    </div>
                    <div className="text-[9px] sm:text-xs font-['Inter'] font-semibold uppercase tracking-widest mt-1 sm:mt-1.5 text-gray-500 group-hover:text-gray-700">
                      {yr === 1 ? "1st Year" : yr === 2 ? "2nd Year" : yr === 3 ? "3rd Year" : yr === 4 ? "4th Year" : "5th Year"}
                    </div>
                    <div className={`mt-2 h-0.5 w-8 sm:w-12 bg-gradient-to-r ${colors.gradient} mx-auto rounded-full transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-center`}></div>
                    <div className="mt-1.5 sm:mt-2 text-[9px] sm:text-xs font-['Inter'] font-medium text-gray-400">{subjectCount} Subjects</div>

                    <div className={`mt-2 inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-[8px] sm:text-[10px] font-['Inter'] font-bold shadow-lg ${
                      isUnlocked
                        ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-200/50"
                        : "bg-gradient-to-r from-amber-500 to-orange-500 text-white"
                    }`}>
                      {isUnlocked ? <CheckCircle size={10} className="sm:size-3" /> : <Lock size={10} className="sm:size-3" />}
                      {isUnlocked || isYearFree(yr)
                        ? "Unlocked"
                        : accessLoading ? "..." : "Unlock"}
                    </div>

                    <div className="mt-2 sm:mt-3 min-h-[30px] sm:min-h-[34px] flex flex-col items-center justify-center gap-0.5">
                      {pricingLoading ? (
                        <span className="text-[8px] sm:text-xs text-gray-500 font-semibold">Loading...</span>
                      ) : isYearFree(yr) ? (
                        <span className="text-xs sm:text-base font-extrabold text-emerald-600">FREE</span>
                      ) : getYearPricing(yr) ? (
                        <>
                          {Number(getYearPricing(yr).discount || 0) > 0 && (
                            <span className="text-[8px] sm:text-xs text-gray-400 line-through">
                              ₹{Number(getYearPricing(yr).price || 0).toLocaleString("en-IN")}
                            </span>
                          )}
                          <span className="text-xs sm:text-base font-extrabold text-gray-800">
                            ₹{Number(
                              getYearPricing(yr).finalPrice ??
                              getYearPricing(yr).discountedPrice ??
                              (Number(getYearPricing(yr).price || 0) * (1 - Number(getYearPricing(yr).discount || 0) / 100))
                            ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                          </span>
                          {Number(getYearPricing(yr).discount || 0) > 0 && (
                            <span className="text-[8px] sm:text-[10px] font-bold text-emerald-700">
                              {Number(getYearPricing(yr).discount)}% OFF
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[8px] sm:text-xs text-gray-400">Price not set</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handlePharmDSamplePreview(yr);
                      }}
                      className="relative z-30 mt-2 sm:mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 px-2.5 py-1.5 text-[8px] sm:text-xs font-bold text-white shadow-md hover:from-sky-600 hover:to-indigo-700"
                    >
                      <Eye size={12} /> Preview Sample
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
    const yearName = selectedYear === 1 ? "1st Year" : selectedYear === 2 ? "2nd Year" : selectedYear === 3 ? "3rd Year" : selectedYear === 4 ? "4th Year" : "5th Year";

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
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Year:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{yearName}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-100 to-pink-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-purple-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-purple-700 tracking-widest uppercase">Step 3 of 4</span>
            <Trophy className="text-purple-600" size={18} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className={`bg-gradient-to-r ${categoryGradient} bg-clip-text text-transparent animate-gradient`}>Subject</span>
          </h2>
          <div className={`w-24 h-1.5 bg-gradient-to-r ${categoryGradient} mx-auto rounded-full mt-4 animate-gradient`}></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-purple-500 animate-pulse"></span>
            Choose a subject to continue
            <span className="inline-block w-2 h-2 rounded-full bg-purple-500 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
          </p>
        </div>

        {/* ✅ Mobile: 3 cards per row | Desktop: 3 cols */}
        <div className="subject-grid grid grid-cols-3 gap-2 sm:gap-6 max-w-5xl mx-auto">
          {subjects.map((subject, index) => {
            const colors = subjectColors[index % subjectColors.length];
            const iconData = subjectIcons[index % subjectIcons.length];
            const SIcon = iconData.icon;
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

                <div className={`relative bg-gradient-to-br ${colors.bg} rounded-xl sm:rounded-2xl p-3 sm:p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden flex flex-col h-full`}>
                  <div className="absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                    <div className="absolute inset-0 rounded-2xl" style={{
                      background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                      animation: "rotateGlow 4s linear infinite",
                    }}></div>
                  </div>

                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                  <div className="relative z-10 flex flex-col flex-grow">
                    <div className="flex flex-col items-start gap-2 mb-2">
                      <div className={`w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br ${iconData.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-all duration-300 shadow-md`}>
                        <SIcon className={`${iconData.textColor}`} size={16} />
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

  // ========== RENDER DIRECT FILES (Crash Course / PYQs) ==========
  const renderDirectFilesStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const categoryData = categories.find((c) => c.id === selectedCategory);
    const Icon = categoryData?.icon || FileText;
    const yearName = selectedYear === 1 ? "1st Year" : selectedYear === 2 ? "2nd Year" : selectedYear === 3 ? "3rd Year" : selectedYear === 4 ? "4th Year" : "5th Year";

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
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${categoryData?.gradient} flex items-center justify-center shadow-md animate-pulse`}>
              <Icon className="text-white" size={18} />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 text-lg">{categoryLabel}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Year:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{yearName}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Subject:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 truncate max-w-[160px]">{selectedSubject}</span>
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
                      <div className="absolute inset-0 rounded-2xl" style={{
                        background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}></div>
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
                            handleDownload(item);
                          }}
                          className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-3 py-2 rounded-lg font-['Inter'] font-semibold text-xs flex items-center justify-center gap-1.5 hover:shadow-lg hover:scale-105 transition-all"
                        >
                          <Download size={14} />Download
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

  // ========== RENDER CONTENT STEP (Units for Notes) ==========
  const renderContentStep = () => {
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const yearName = selectedYear === 1 ? "1st Year" : selectedYear === 2 ? "2nd Year" : selectedYear === 3 ? "3rd Year" : selectedYear === 4 ? "4th Year" : "5th Year";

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
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Year:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{yearName}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Subject:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 truncate max-w-[140px]">{selectedSubject}</span>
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
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
          </p>
        </div>

        {isContentLoading && unitContent.length === 0 && units.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-50 to-cyan-50 flex items-center justify-center mx-auto mb-5 shadow-lg">
              <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">Loading Units...</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Content database se fetch ho raha hai...</p>
          </div>
        ) : units.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mx-auto mb-4 shadow-inner animate-pulse">
              <FolderOpen className="text-gray-400" size={48} />
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">
              {contentError ? "Content Load Failed" : "No Units Available"}
            </h3>
            <p className="font-['Inter'] text-gray-400 mt-2">
              {contentError || "Admin hasn't uploaded any content for this subject yet."}
            </p>
            {contentError && (
              <button
                type="button"
                onClick={fetchUnitContent}
                className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-['Inter'] font-semibold text-sm shadow-lg hover:scale-105 transition-all"
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          <div className="unit-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
            {units.map((unit, index) => {
              const colors = unitColors[index % unitColors.length];
              const cardId = `unit-${unit.id}`;

              const content = unitContent.filter((item) => {
                const itemUnit = Number(item?.unit ?? item?.chapter);
                const unitId = Number(unit?.id);
                return Number.isInteger(itemUnit) && itemUnit > 0 && Number.isInteger(unitId) && itemUnit === unitId;
              });

              return (
                <div
                  key={unit.id}
                  className="group relative animate-pop"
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
                      <div className="absolute inset-0 rounded-2xl" style={{
                        background: `conic-gradient(from 0deg, ${colors.glow}, transparent, ${colors.glow}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}></div>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-3">
                        <div className={`text-4xl sm:text-5xl font-['Space_Grotesk'] font-extrabold bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent`}>
                          {unit.name}
                        </div>
                        <div className={`w-8 h-8 rounded-full bg-gradient-to-r ${colors.gradient} flex items-center justify-center text-white text-xs font-['Inter'] font-bold shadow-lg animate-pulse`}>
                          {unit.id || index + 1}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mb-3">
                        <div className={`w-1 h-1 rounded-full bg-gradient-to-r ${colors.gradient}`}></div>
                        <span className="text-xs font-['Inter'] font-medium text-gray-500">
                          {unit.topics?.length || 0} {unit.topics?.length === 1 ? "Topic" : "Topics"} • {content.length} {content.length === 1 ? "Document" : "Documents"}
                        </span>
                        <div className={`w-1 h-1 rounded-full bg-gradient-to-r ${colors.gradient}`}></div>
                      </div>

                      {unit.topics && unit.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {unit.topics.slice(0, 3).map((topic, i) => (
                            <span key={i} className="text-xs font-['Inter'] font-medium px-3 py-1.5 rounded-full bg-white/70 backdrop-blur-sm text-gray-700 shadow-sm border border-white/50">
                              {topic}
                            </span>
                          ))}
                          {unit.topics.length > 3 && (
                            <span className="text-xs font-['Inter'] font-medium px-3 py-1.5 rounded-full bg-gray-200/70 text-gray-500">
                              +{unit.topics.length - 3} more
                            </span>
                          )}
                        </div>
                      )}

                      {content.length > 0 && (
                        <div className="mt-5 pt-4 border-t border-gray-200/50">
                          <p className="text-xs font-['Inter'] font-medium text-gray-500 mb-3">
                            📄 {content.length} {content.length === 1 ? "Document" : "Documents"} Available
                          </p>

                          <div className="space-y-3">
                            {content.map((item) => (
                              <div key={item._id} className="rounded-xl bg-white/80 border border-gray-200 p-3 shadow-sm hover:shadow-lg transition-all duration-300">
                                <div className="flex items-center gap-2 mb-2">
                                  <FileText size={16} className="text-blue-600 shrink-0" />
                                  <span className="text-sm font-['Inter'] font-semibold text-gray-800 truncate">
                                    {item.title || item.fileName || "Document"}
                                  </span>
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleView(item);
                                    }}
                                    className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-3 py-2 rounded-lg font-['Inter'] font-semibold text-xs flex items-center justify-center gap-1.5 hover:shadow-lg hover:scale-105 transition-all duration-300"
                                  >
                                    <Eye size={14} />
                                    Preview
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownload(item);
                                    }}
                                    className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-3 py-2 rounded-lg font-['Inter'] font-semibold text-xs flex items-center justify-center gap-1.5 hover:shadow-lg hover:scale-105 transition-all duration-300"
                                  >
                                    <Download size={14} />
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {content.length === 0 && (
                        <div className="mt-5 pt-4 border-t border-gray-200/50">
                          <p className="text-xs font-['Inter'] text-gray-400">No documents uploaded yet for this unit</p>
                        </div>
                      )}
                    </div>

                    <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${colors.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 rounded-b-2xl`}></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    return () => {
      if (pdfPreview?.isBlobUrl && pdfPreview?.url) URL.revokeObjectURL(pdfPreview.url);
    };
  }, [pdfPreview]);

  useEffect(() => {
    return () => {
      if (downloadAbortControllerRef.current) downloadAbortControllerRef.current.abort();
    };
  }, []);

  // ========== PROGRESS INDICATOR ==========
  const renderProgress = () => {
    const steps = isDirectFilesCategory()
      ? [
          { number: 1, label: "Category", icon: BookOpen },
          { number: 2, label: "Year", icon: GraduationCap },
          { number: 3, label: "Subject", icon: Book },
          { number: 4, label: "Files", icon: FileText },
        ]
      : [
          { number: 1, label: "Category", icon: BookOpen },
          { number: 2, label: "Year", icon: GraduationCap },
          { number: 3, label: "Subject", icon: Book },
          { number: 4, label: "Unit", icon: Layers },
        ];

    return (
      <div className="flex items-center justify-center gap-2 sm:gap-4 mb-8 sm:mb-12">
        {steps.map((step, index) => {
          const isCompleted = currentStep > step.number;
          const isActive = currentStep === step.number;
          const PIcon = step.icon;

          return (
            <div key={step.number} className="flex items-center">
              <div className="flex items-center gap-2">
                <div className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-['Inter'] font-bold text-sm transition-all duration-500 ${
                  isCompleted
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-200"
                    : isActive
                    ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-200 scale-110 animate-pulse-glow"
                    : "bg-gray-200 text-gray-500"
                }`}>
                  {isCompleted ? <CheckCircle size={20} /> : <PIcon size={18} />}
                  {isActive && <div className="absolute -inset-1 rounded-full border-2 border-blue-400/50 animate-pulse"></div>}
                </div>
                <span className={`text-xs sm:text-sm font-['Inter'] font-medium hidden sm:inline ${
                  isActive ? "text-blue-600 font-bold animate-pulse" : isCompleted ? "text-emerald-600" : "text-gray-400"
                }`}>
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div className={`w-8 sm:w-12 h-0.5 mx-1 sm:mx-2 transition-all duration-500 ${
                  isCompleted ? "bg-gradient-to-r from-emerald-400 to-teal-400 animate-gradient" : "bg-gray-200"
                }`}></div>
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
    <div className="min-h-screen bg-gradient-to-br from-white via-sky-50 to-white">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { background: "#363636", color: "#fff" },
          success: { duration: 3000, style: { background: "#10b981", color: "#fff" } },
          error: { duration: 4000, style: { background: "#ef4444", color: "#fff" } },
        }}
      />

      {pdfPreview && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-2 sm:p-5">
          <div className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h3 className="min-w-0 truncate text-sm font-bold text-slate-800 sm:text-base">{pdfPreview.title}</h3>
              <button
                type="button"
                onClick={() => {
                  closeFilePreview();
                }}
                className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                Close ✕
              </button>
            </div>
            <UniversalFilePreview preview={pdfPreview} />
          </div>
        </div>
      )}

      {downloadState && (
        <div className="fixed bottom-4 right-4 z-[150] w-[min(92vw,360px)] rounded-xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800">Downloading {downloadState.name}</p>
              <p className="text-xs text-slate-500">
                {(downloadState.loaded / (1024 * 1024)).toFixed(1)} MB
                {downloadState.total ? ` / ${(downloadState.total / (1024 * 1024)).toFixed(1)} MB` : ""}
                {downloadState.percent != null ? ` · ${downloadState.percent}%` : ""}
              </p>
            </div>
            <button type="button" onClick={cancelFileDownload} className="shrink-0 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100">Cancel</button>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all" style={{ width: `${downloadState.percent ?? 8}%` }} />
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
                  startPharmDCheckout(
                    getPharmDContentScope(selectedCategory, purchase.year),
                    () => {
                      setUnlockedYears((current) => current.includes(purchase.year) ? current : [...current, purchase.year]);
                      contentRequestIdRef.current += 1;
                      if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();
                      setSelectedYear(purchase.year);
                      setCurrentStep(3);
                      setSelectedSubject(null);
                      setUnits([]);
                      setUnitContent([]);
                      setDirectFiles([]);
                    }
                  );
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 font-bold text-white shadow-lg hover:shadow-xl"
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
            <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="font-['Inter'] text-gray-700 font-medium">Loading...</span>
          </div>
        </div>
      )}

      {/* HERO */}
     <div className="w-screen mt-[80px] md:mt-[110px] bg-gradient-to-br from-[#0a1628] via-[#0f2847] to-[#1a3a5c] overflow-hidden relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw]">
        <div className="relative h-[320px] sm:h-[390px] md:h-[470px] w-full">
          <div
            className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url(${bannerImg})`,
              backgroundPosition: "center 30%",
              backgroundSize: "cover",
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#071426]/95 via-[#071426]/45 to-transparent"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#071426]/80 via-transparent to-transparent"></div>
          </div>

          <div className="absolute left-0 top-0 h-full w-[55%] bg-gradient-to-r from-[#071426]/90 via-[#0f2847]/45 to-transparent pointer-events-none"></div>

          <div className="absolute top-16 right-10 w-2 h-2 rounded-full bg-blue-400/40 animate-hero-particle"></div>
          <div className="absolute top-32 right-24 w-3 h-3 rounded-full bg-purple-400/30 animate-hero-particle" style={{ animationDelay: "1s" }}></div>
          <div className="absolute bottom-24 right-16 w-1.5 h-1.5 rounded-full bg-cyan-400/40 animate-hero-particle" style={{ animationDelay: "2s" }}></div>
          <div className="absolute top-1/2 right-40 w-2.5 h-2.5 rounded-full bg-sky-400/30 animate-hero-particle" style={{ animationDelay: "3s" }}></div>
          <div className="absolute bottom-32 right-32 w-2 h-2 rounded-full bg-pink-400/30 animate-hero-particle" style={{ animationDelay: "4s" }}></div>

          <div className="relative z-20 flex items-end h-full px-4 sm:px-8 md:px-16 lg:px-24 pb-10 sm:pb-12 md:pb-14 lg:pb-16">
            <div className="max-w-2xl animate-hero-fade">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-500/20 to-purple-500/20 backdrop-blur-sm border border-white/10 mb-4 animate-float-text">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span>
                <span className="text-xs font-['Inter'] font-semibold text-sky-300 tracking-widest uppercase">Pharm.D Program</span>
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
              </div>

              <h1 className="text-white font-['Space_Grotesk'] font-extrabold leading-[1.1]">
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl block animate-float-text" style={{ animationDelay: "0.3s" }}>Doctor of</span>
                <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl block bg-gradient-to-r from-sky-400 via-cyan-400 to-purple-400 bg-clip-text text-transparent animate-gradient">Pharmacy</span>
              </h1>

              <div className="flex items-center gap-4 mt-4 mb-4">
                <div className="h-1 w-16 bg-gradient-to-r from-sky-400 to-purple-400 rounded-full animate-gradient"></div>
                <div className="h-1 w-8 bg-gradient-to-r from-purple-400 to-cyan-400 rounded-full opacity-60 animate-gradient" style={{ animationDelay: "0.5s" }}></div>
                <div className="h-1 w-4 bg-gradient-to-r from-cyan-400 to-sky-400 rounded-full opacity-30 animate-gradient" style={{ animationDelay: "1s" }}></div>
              </div>

              <p className="text-gray-300 text-sm sm:text-base md:text-lg font-['Inter'] font-light leading-relaxed max-w-xl animate-float-text" style={{ animationDelay: "0.6s" }}>
                Complete Notes, Year-wise PDFs, Clinical Videos & Predictive Papers for Pharm.D Students.
              </p>

              <button
                onClick={() => document.getElementById("content-start")?.scrollIntoView({ behavior: "smooth" })}
                className="mt-6 group inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-sky-500 to-purple-600 text-white font-['Inter'] font-semibold text-sm hover:shadow-2xl hover:shadow-sky-500/30 transition-all duration-300 hover:scale-105 animate-float-text"
                style={{ animationDelay: "0.9s" }}
              >
                <span>Explore Content</span>
                <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform duration-300" />
              </button>
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-[#f0f7ff] via-[#f0f7ff]/45 to-transparent pointer-events-none"></div>
        </div>
      </div>

      <div id="content-start"></div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-8 sm:py-14">
        {currentStep > 1 && renderProgress()}

        <div className="step-container">
          {currentStep === 1 && renderCategoryStep()}
          {currentStep === 2 && renderYearStep()}
          {currentStep === 3 && renderSubjectStep()}
          {currentStep === 4 && (isDirectFilesCategory() ? renderDirectFilesStep() : renderContentStep())}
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

export default PharmD;
