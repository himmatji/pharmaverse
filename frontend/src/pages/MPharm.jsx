import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import toast, { Toaster } from "react-hot-toast";
import { renderAsync } from "docx-preview";

import bannerImg from "../assets/pharmacy-lab student.jpeg";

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
  Mail,
  Send,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in";
const SUPPORT_EMAIL = "pharmaversehelpline@gmail.com";

// ========== BRANCHES (M.Pharm specializations) ==========
const branches = [
  { id: "Pharmaceutics", label: "Pharmaceutics", icon: FlaskRound, gradient: "from-blue-600 via-indigo-600 to-purple-600", bgGradient: "from-blue-50 via-indigo-50 to-purple-50", glowColor: "rgba(99, 102, 241, 0.3)", description: "Drug delivery, formulation & modern pharmaceutics", stats: "4 Semesters", badge: "💊 Core" },
  { id: "Pharmacology", label: "Pharmacology", icon: HeartPulse, gradient: "from-rose-500 via-pink-500 to-purple-500", bgGradient: "from-rose-50 via-pink-50 to-purple-50", glowColor: "rgba(244, 63, 94, 0.3)", description: "Drug action, screening & molecular pharmacology", stats: "4 Semesters", badge: "🔬 Research" },
  { id: "Pharmaceutical Chemistry", label: "Pharmaceutical Chemistry", icon: Beaker, gradient: "from-emerald-500 via-teal-500 to-cyan-500", bgGradient: "from-emerald-50 via-teal-50 to-cyan-50", glowColor: "rgba(16, 185, 129, 0.3)", description: "Organic, medicinal & analytical chemistry", stats: "4 Semesters", badge: "⚗️ Chemistry" },
  { id: "Pharmacognosy", label: "Pharmacognosy", icon: Leaf, gradient: "from-amber-500 via-orange-500 to-yellow-500", bgGradient: "from-amber-50 via-orange-50 to-yellow-50", glowColor: "rgba(251, 146, 60, 0.3)", description: "Natural products, phytochemistry & herbal drugs", stats: "4 Semesters", badge: "🌿 Herbal" },
  { id: "Regulatory Affairs", label: "Regulatory Affairs", icon: Shield, gradient: "from-violet-500 via-purple-500 to-fuchsia-500", bgGradient: "from-violet-50 via-purple-50 to-fuchsia-50", glowColor: "rgba(139, 92, 246, 0.3)", description: "Drug regulations, documentation & compliance", stats: "4 Semesters", badge: "📋 Regulatory" },
];

// ========== CATEGORIES ==========
const categories = [
  { id: "Notes", label: "Notes", icon: BookOpen, gradient: "from-blue-600 via-indigo-600 to-purple-600", bgGradient: "from-blue-50 via-indigo-50 to-purple-50", glowColor: "rgba(99, 102, 241, 0.3)", description: "Click below to view notes", stats: "500+ PDFs", badge: "Most Popular" },
  { id: "Exam Crash Course", label: "Exam Crash Course", icon: Rocket, gradient: "from-orange-500 via-amber-500 to-yellow-500", bgGradient: "from-orange-50 via-amber-50 to-yellow-50", glowColor: "rgba(251, 146, 60, 0.3)", description: "Click below to view Exam Crash Course", stats: "4 Semesters", badge: "🔥 Crash" },
  { id: "PYQs", label: "PYQs", icon: Brain, gradient: "from-rose-500 via-pink-500 to-purple-500", bgGradient: "from-rose-50 via-pink-50 to-purple-50", glowColor: "rgba(244, 63, 94, 0.3)", description: "Click below to view PYQs", stats: "1000+ Questions", badge: "📝 Exam" },
];

// ========== M.PHARM SUBJECTS BY BRANCH + SEMESTER ==========
const MPHARM_SUBJECTS = {
  "Pharmaceutical Chemistry": {
    1: ["Modern Pharmaceutical Analytical Techniques", "Advanced Organic Chemistry-I", "Advanced Medicinal Chemistry", "Chemistry of Natural Products"],
    2: ["Advanced Spectral Analysis", "Advanced Organic Chemistry-II", "Computer Aided Drug Design", "Pharmaceutical Process Chemistry"],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"],
  },
  Pharmacognosy: {
    1: ["Modern Pharmaceutical Analytical Techniques", "Advanced Pharmacognosy-I", "Phytochemistry", "Industrial Pharmacognostical Technology"],
    2: ["Medicinal Biotechnology", "Advanced Pharmacognosy-II", "Indian System of Medicine", "Herbal Cosmetics"],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"],
  },
  Pharmaceutics: {
    1: ["Modern Pharmaceutical Analytical Techniques", "Drug Delivery System", "Modern Pharmaceutics", "Regulatory Affair"],
    2: ["Molecular Pharmaceutics (Nano Tech and Targeted DDS)", "Advanced Biopharmaceutics & Pharmacokinetics", "Computer Aided Drug Delivery System", "Cosmetic and Cosmeceuticals"],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"],
  },
  Pharmacology: {
    1: ["Modern Pharmaceutical Analytical Techniques", "Advanced Pharmacology-I", "Pharmacological and Toxicological Screening Methods-I", "Cellular and Molecular Pharmacology"],
    2: ["Advanced Pharmacology-II", "Pharmacological and Toxicological Screening Methods-II", "Principles of Drug Discovery", "Experimental Pharmacology Practical-II"],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"],
  },
  "Regulatory Affairs": {
    1: ["Good Regulatory Practices", "Documentation and Regulatory Writing", "Clinical Research Regulations", "Regulations and Legislation for Drugs & Cosmetics, Medical Devices, Biologicals & Herbals, and Food & Nutraceuticals in India and Intellectual Property Rights"],
    2: ["Regulatory Aspects of Drugs & Cosmetics", "Regulatory Aspects of Herbal & Biologicals", "Regulatory Aspects of Medical Devices", "Regulatory Aspects of Food & Nutraceuticals"],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"],
  },
};

// ========== SEMESTER COLORS ==========
const semesterColors = [
  { gradient: "from-rose-500 to-pink-500", glow: "rgba(244, 63, 94, 0.5)", bg: "from-rose-50 to-pink-50", border: "border-rose-200", shadow: "shadow-rose-200/50" },
  { gradient: "from-blue-500 to-cyan-500", glow: "rgba(59, 130, 246, 0.5)", bg: "from-blue-50 to-cyan-50", border: "border-blue-200", shadow: "shadow-blue-200/50" },
  { gradient: "from-emerald-500 to-teal-500", glow: "rgba(16, 185, 129, 0.5)", bg: "from-emerald-50 to-teal-50", border: "border-emerald-200", shadow: "shadow-emerald-200/50" },
  { gradient: "from-purple-500 to-indigo-500", glow: "rgba(139, 92, 246, 0.5)", bg: "from-purple-50 to-indigo-50", border: "border-purple-200", shadow: "shadow-purple-200/50" },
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
  { icon: Code2, color: "from-violet-100 to-purple-100", textColor: "text-violet-600" },
  { icon: Pill, color: "from-blue-100 to-cyan-100", textColor: "text-blue-600" },
  { icon: MessageSquare, color: "from-emerald-100 to-teal-100", textColor: "text-emerald-600" },
  { icon: HeartPulse, color: "from-rose-100 to-pink-100", textColor: "text-rose-600" },
  { icon: Leaf, color: "from-amber-100 to-orange-100", textColor: "text-amber-600" },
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

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

// Renders PDF pages inside the page instead of relying on the device's
// built-in PDF handler (which is inconsistent on mobile browsers).
const PdfCanvasPreview = ({ url, httpHeaders }) => {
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
          httpHeaders: httpHeaders || undefined,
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

          const pageWrapper = document.createElement("div");
          pageWrapper.style.width = "100%";
          pageWrapper.style.display = "flex";
          pageWrapper.style.justifyContent = "center";
          pageWrapper.style.padding = "10px 0";
          pageWrapper.style.marginBottom = "12px";
          pageWrapper.style.background = "#e5e7eb";

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { alpha: false });
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = "auto";
          canvas.style.maxWidth = "100%";
          canvas.style.display = "block";
          canvas.style.background = "#ffffff";
          canvas.style.boxShadow = "0 2px 12px rgba(0,0,0,.12)";
          pageWrapper.appendChild(canvas);
          container.appendChild(pageWrapper);

          const renderTask = page.render({
            canvasContext: context,
            viewport,
            transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0],
          });
          renderTasks.push(renderTask);
          await renderTask.promise;
        }

        if (!cancelled) setLoading(false);
      } catch (renderError) {
        if (!cancelled) {
          console.error("M.Pharm PDF preview error:", renderError);
          setError(renderError?.message || "PDF preview load nahi ho paayi.");
          setLoading(false);
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => {
        try { task.cancel(); } catch { /* render may already be complete */ }
      });
      try { loadingTask?.destroy(); } catch { /* ignore cleanup errors */ }
      try { pdfDocument?.destroy(); } catch { /* ignore cleanup errors */ }
      if (container) container.replaceChildren();
    };
  }, [url, httpHeaders?.Authorization]);

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto bg-slate-200 p-2 sm:p-4">
      {loading && (
        <div className="sticky top-2 z-10 mx-auto mb-3 w-fit rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow">
          Loading PDF preview...
        </div>
      )}
      {error ? (
        <div className="mx-auto mt-6 max-w-xl rounded-xl bg-white p-5 text-center text-sm font-medium text-red-600">
          {error}
        </div>
      ) : null}
      <div ref={containerRef} className="mx-auto w-full max-w-4xl" />
    </div>
  );
};


const getFileExtension = (name = "") =>
  String(name).split("?")[0].split("#")[0].split(".").pop().toLowerCase();

const getMPharmPreviewType = (name = "", mime = "") => {
  const ext = getFileExtension(name);
  const contentType = String(mime || "").toLowerCase();
  if (ext === "pdf" || contentType.includes("pdf")) return "pdf";
  if (ext === "docx" || contentType.includes("wordprocessingml")) return "docx";
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "avif"].includes(ext) || contentType.startsWith("image/")) return "image";
  if (["mp4", "webm", "ogv", "mov", "m4v"].includes(ext) || contentType.startsWith("video/")) return "video";
  if (["mp3", "wav", "ogg", "m4a", "aac", "flac"].includes(ext) || contentType.startsWith("audio/")) return "audio";
  if (["txt", "json", "csv", "xml", "html", "css", "js", "jsx", "ts", "tsx", "md", "log", "yaml", "yml"].includes(ext) ||
      ["text/", "application/json", "application/xml", "application/javascript"].some((type) => contentType.includes(type))) return "text";
  return "unsupported";
};

const UniversalMPharmPreview = ({ file, docxPreviewRef }) => {
  const [textContent, setTextContent] = useState("");
  const [textError, setTextError] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (file?.type !== "text" || !file?.url) return undefined;
    setTextContent("");
    setTextError("");
    fetch(file.url)
      .then((response) => {
        if (!response.ok) throw new Error("Text file load nahi ho paayi.");
        return response.text();
      })
      .then((value) => {
        if (!cancelled) {
          if (getFileExtension(file.name) === "json") {
            try { setTextContent(JSON.stringify(JSON.parse(value), null, 2)); }
            catch { setTextContent(value); }
          } else setTextContent(value);
        }
      })
      .catch((error) => { if (!cancelled) setTextError(error.message); });
    return () => { cancelled = true; };
  }, [file]);

  if (!file) return null;
  if (file.type === "pdf") return <PdfCanvasPreview url={file.url} httpHeaders={file.httpHeaders} />;
  if (file.type === "docx") return <div ref={docxPreviewRef} className="h-full overflow-auto p-2 sm:p-6 [&_.docx-wrapper]:!bg-slate-100 [&_.docx-wrapper]:!p-2 sm:[&_.docx-wrapper]:!p-6 [&_.docx]:!shadow-xl" />;
  if (file.type === "image") return <div className="h-full flex items-center justify-center p-4"><img src={file.url} alt={file.name} className="max-w-full max-h-full object-contain" /></div>;
  if (file.type === "video") return <div className="h-full flex items-center justify-center p-3"><video src={file.url} controls playsInline className="max-w-full max-h-full" /></div>;
  if (file.type === "audio") return <div className="h-full flex items-center justify-center p-5"><audio src={file.url} controls className="w-full max-w-2xl" /></div>;
  if (file.type === "text") return <div className="h-full overflow-auto p-4"><p className="text-sm text-red-600 mb-2">{textError}</p><pre className="whitespace-pre-wrap break-words rounded-xl bg-white p-4 text-xs sm:text-sm text-slate-800 shadow">{textContent || (textError ? "" : "Loading file...")}</pre></div>;
  return <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center text-gray-600"><FileText size={42} /><p>Is file format ka browser preview available nahi hai. Download karke compatible app mein open karein.</p><a href={file.url} download={file.name} className="rounded-lg bg-blue-600 px-4 py-2 text-white font-semibold">Download file</a></div>;
};

const MPharm = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [loading, setLoading] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [mousePositions, setMousePositions] = useState({});

  const [units, setUnits] = useState([]);
  const [unitContent, setUnitContent] = useState([]);
  const [isContentLoading, setIsContentLoading] = useState(false);
  const [contentError, setContentError] = useState("");
  const [isPremium, setIsPremium] = useState(false);
  const [premiumPrice, setPremiumPrice] = useState(999);
  const [semesterPricing, setSemesterPricing] = useState([]);
  const [semesterDurations, setSemesterDurations] = useState([]);
  const [purchaseConfirmation, setPurchaseConfirmation] = useState(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [unlockedSemesters, setUnlockedSemesters] = useState([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [downloadState, setDownloadState] = useState(null);
  const downloadAbortControllerRef = useRef(null);
  const docxPreviewRef = useRef(null);

  // ✅ Direct files for Crash Course / PYQs
  const [directFiles, setDirectFiles] = useState([]);
  const [isDirectLoading, setIsDirectLoading] = useState(false);
  const [directError, setDirectError] = useState("");

  const contentRequestIdRef = useRef(0);
  const contentAbortControllerRef = useRef(null);
  const contentCacheRef = useRef(new Map());

  // Browser Back / mobile swipe navigation for the internal M.Pharm steps.
  const currentStepRef = useRef(currentStep);
  const lastHistoryStepRef = useRef(1);
  const isPopStateRef = useRef(false);

  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);

  // Navbar deep-link: M.Pharm > Branch > specialization > category.
  useEffect(() => {
    const state = location.state || {};
    if (state.course !== "M.Pharm" || !state.branch || !state.category) return;

    const validBranch = branches.some((branch) => branch.id === state.branch);
    const validCategory = categories.some((category) => category.id === state.category);
    if (!validBranch || !validCategory) return;

    if (contentAbortControllerRef.current) {
      contentAbortControllerRef.current.abort();
      contentAbortControllerRef.current = null;
    }
    contentRequestIdRef.current += 1;
    setSelectedBranch(state.branch);
    setSelectedCategory(state.category);
    setSelectedSemester(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setCurrentStep(3);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]);

  // Seed the current route as the first step, then keep one browser-history
  // entry for each in-page step so browser Back and mobile swipe behave alike.
  useEffect(() => {
    window.history.replaceState(
      { ...(window.history.state || {}), mpharmStep: 1 },
      "",
      window.location.href
    );

    const handlePopState = (event) => {
      const current = currentStepRef.current;
      if (current <= 1) return;

      const requestedStep = Number(event.state?.mpharmStep);
      const targetStep =
        Number.isInteger(requestedStep) && requestedStep >= 1 && requestedStep < current
          ? requestedStep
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
        setIsContentLoading(false);
        setIsDirectLoading(false);
        setContentError("");
        setDirectError("");
      }
      if (targetStep <= 3) setSelectedSemester(null);
      if (targetStep <= 2) setSelectedCategory(null);
      if (targetStep <= 1) {
        setSelectedBranch(null);
        setSelectedCategory(null);
        setSelectedSemester(null);
        setSelectedSubject(null);
      }

      if (contentAbortControllerRef.current) {
        contentAbortControllerRef.current.abort();
        contentAbortControllerRef.current = null;
      }
      contentRequestIdRef.current += 1;
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }

    const previousStep = lastHistoryStepRef.current;
    if (currentStep > previousStep) {
      for (let step = previousStep + 1; step <= currentStep; step += 1) {
        window.history.pushState(
          { ...(window.history.state || {}), mpharmStep: step },
          "",
          window.location.href
        );
      }
    }
    lastHistoryStepRef.current = currentStep;
    currentStepRef.current = currentStep;
  }, [currentStep]);

  // ========== HELPERS ==========
  const isResearchWork = (subject) =>
    String(subject || "").trim().toLowerCase() === "research work";

  const isDirectFilesCategory = () =>
    selectedCategory === "Exam Crash Course" || selectedCategory === "PYQs";

  const getAvailableSubjects = () => {
    const branchData = MPHARM_SUBJECTS[selectedBranch];
    if (!branchData) return [];
    const semester = Number(selectedSemester);
    return Array.isArray(branchData[semester]) ? branchData[semester] : [];
  };

  // ========== FETCH UNIT CONTENT (Notes) ==========
  const fetchUnitContent = async () => {
    if (!selectedBranch || !selectedCategory || !selectedSemester || !selectedSubject) {
      setUnitContent([]);
      setUnits([]);
      setIsContentLoading(false);
      setContentError("");
      return;
    }

    const cacheKey = ["M.Pharm", selectedBranch, selectedCategory, selectedSemester, selectedSubject].join("||");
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
        const unitValue = Number(item?.unit);
        if (!Number.isInteger(unitValue) || unitValue <= 0) return;
        if (!unitMap.has(unitValue)) {
          unitMap.set(unitValue, { id: unitValue, name: `Unit ${unitValue}`, topics: [] });
        }
        const topic = item?.topic ?? item?.topicName ?? item?.chapter ?? item?.chapterName;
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
              course: "M.Pharm",
              branch: "M.Pharm",
              mpharmBranch: selectedBranch,
              category: selectedCategory,
              semester: selectedSemester,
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
          const itemSemester = item?.semester;
          const itemSubject = item?.subject;
          const itemCategory = item?.category;
          const itemBranch = item?.branch;
          const itemMPharmBranch = item?.mpharmBranch;

          const semesterMatches = itemSemester == null || String(itemSemester).trim() === String(selectedSemester).trim();
          const subjectMatches = itemSubject == null || String(itemSubject).trim().toLowerCase() === String(selectedSubject).trim().toLowerCase();
          const categoryMatches = itemCategory == null || String(itemCategory).trim().toLowerCase() === String(selectedCategory).trim().toLowerCase();
          const courseMatches = item?.course == null || String(item.course).trim().toLowerCase() === "m.pharm";

          const branchMatches =
            itemMPharmBranch != null && String(itemMPharmBranch).trim() !== ""
              ? String(itemMPharmBranch).trim().toLowerCase() === String(selectedBranch).trim().toLowerCase()
              : itemBranch == null ||
                String(itemBranch).trim().toLowerCase() === String(selectedBranch).trim().toLowerCase() ||
                String(itemBranch).trim().toLowerCase() === "m.pharm";

          return courseMatches && semesterMatches && subjectMatches && categoryMatches && branchMatches;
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
    if (!selectedBranch || !selectedCategory) return;

    const cacheKey = ["M.Pharm", selectedBranch, selectedCategory, String(selectedSemester || ""), String(selectedSubject || ""), "direct"].join("||");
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
          course: "M.Pharm",
          branch: "M.Pharm",
          mpharmBranch: selectedBranch,
          category: selectedCategory,
          semester: selectedSemester,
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
          const itemBranch = item?.branch;
          const itemMPharmBranch = item?.mpharmBranch;
          const branchMatch =
            itemMPharmBranch != null && String(itemMPharmBranch).trim() !== ""
              ? String(itemMPharmBranch).trim().toLowerCase() === String(selectedBranch).trim().toLowerCase()
              : itemBranch == null ||
                String(itemBranch).trim().toLowerCase() === String(selectedBranch).trim().toLowerCase() ||
                String(itemBranch).trim().toLowerCase() === "m.pharm";
          const semMatch = item?.semester == null || String(item.semester).trim() === String(selectedSemester).trim();
          const subMatch = item?.subject == null || String(item.subject).trim().toLowerCase() === String(selectedSubject).trim().toLowerCase();
          return catMatch && branchMatch && semMatch && subMatch;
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
    if (isDirectFilesCategory() && selectedSemester && selectedSubject) {
      fetchDirectFiles();
    } else if (selectedCategory === "Notes" && selectedSemester && selectedSubject) {
      fetchUnitContent();
    }

    return () => {
      if (contentAbortControllerRef.current) {
        contentAbortControllerRef.current.abort();
        contentAbortControllerRef.current = null;
      }
    };
  }, [selectedBranch, selectedCategory, selectedSemester, selectedSubject]);

  // ========== M.PHARM CATEGORY + BRANCH + SEMESTER PAYMENT ==========
  const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("userToken") ||
    localStorage.getItem("authToken");

  const getMPharmContentKey = (category = selectedCategory, semester = selectedSemester, branch = selectedBranch) => {
    const slug = (value) => String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return ["m.pharm", slug(category), String(semester || ""), slug(branch)].join("|");
  };

  const getMPharmScope = (category = selectedCategory, semester = selectedSemester, branch = selectedBranch) => ({
    course: "M.Pharm",
    category: String(category || ""),
    semester: String(semester || ""),
    year: "",
    language: "",
    specialization: String(branch || ""),
    contentKey: getMPharmContentKey(category, semester, branch),
  });

  useEffect(() => {
    let cancelled = false;

    const fetchSemesterPricing = async () => {
      if (!selectedBranch || !selectedCategory) {
        setSemesterPricing([]);
        setPricingLoading(false);
        return;
      }

      setPricingLoading(true);
      try {
        const response = await axios.get(`${API_BASE}/api/admin/public-price`, {
          timeout: 12000,
          headers: { Accept: "application/json", "Cache-Control": "no-cache" },
        });

        const records = Array.isArray(response?.data?.contentPrices)
          ? response.data.contentPrices
          : [];
        const durationRecords = Array.isArray(response?.data?.contentDurations)
          ? response.data.contentDurations
          : [];

        const expectedBranch = String(selectedBranch).trim().toLowerCase();
        const expectedCategory = String(selectedCategory).trim().toLowerCase();

        const matchingPrices = records.filter((item) => {
          const itemCourse = String(item?.course || "").trim().toLowerCase();
          const itemCategory = String(item?.category || "").trim().toLowerCase();
          const itemBranch = String(item?.specialization || "").trim().toLowerCase();
          return itemCourse === "m.pharm" &&
            itemCategory === expectedCategory &&
            itemBranch === expectedBranch &&
            item?.isActive !== false;
        });

        const matchingDurations = durationRecords.filter((item) =>
          String(item?.course || "").trim().toLowerCase() === "m.pharm" &&
          String(item?.category || "").trim().toLowerCase() === expectedCategory &&
          String(item?.specialization || "").trim().toLowerCase() === expectedBranch &&
          item?.isActive !== false
        );

        if (!cancelled) {
          setSemesterPricing(matchingPrices);
          setSemesterDurations(matchingDurations);
        }
      } catch (error) {
        console.error("M.Pharm semester pricing fetch error:", error);
        if (!cancelled) {
          setSemesterPricing([]);
          setSemesterDurations([]);
        }
      } finally {
        if (!cancelled) setPricingLoading(false);
      }
    };

    fetchSemesterPricing();
    return () => { cancelled = true; };
  }, [selectedBranch, selectedCategory]);

  const getSemesterPricing = (semester) => {
    const expectedKey = getMPharmContentKey(selectedCategory, semester, selectedBranch);
    return semesterPricing.find((item) =>
      String(item?.contentKey || "").trim().toLowerCase() === expectedKey.toLowerCase() &&
      String(item?.semester || "").trim() === String(semester)
    ) || null;
  };

  const getSemesterPriceDetails = (semester) => {
    const pricing = getSemesterPricing(semester);
    if (!pricing || pricing.isActive === false) return null;
    if (pricing.accessType === "free") {
      return { isFree: true, basePrice: 0, discount: 0, finalPrice: 0 };
    }

    const basePrice = Number(pricing.price);
    const discount = Number(pricing.discount ?? 0);
    if (!Number.isFinite(basePrice) || basePrice < 0 ||
        !Number.isFinite(discount) || discount < 0 || discount > 100) {
      return null;
    }

    return {
      isFree: basePrice === 0,
      basePrice,
      discount,
      finalPrice: Math.round(basePrice * (1 - discount / 100) * 100) / 100,
    };
  };

  const getSemesterDuration = (semester) => {
    const duration = semesterDurations.find((entry) =>
      String(entry?.course || "").trim().toLowerCase() === "m.pharm" &&
      String(entry?.category || "").trim().toLowerCase() === String(selectedCategory || "").trim().toLowerCase() &&
      String(entry?.specialization || "").trim().toLowerCase() === String(selectedBranch || "").trim().toLowerCase() &&
      String(entry?.semester || "").trim() === String(semester)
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

  const formatPrice = (value) =>
    `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

  const checkMPharmAccess = async (category, semester, branch) => {
    const token = getToken();
    if (!token) return false;
    const scope = getMPharmScope(category, semester, branch);
    const params = new URLSearchParams(scope);
    const response = await axios.get(
      `${API_BASE}/api/payment/check-access/course-content/${encodeURIComponent(scope.contentKey)}?${params.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return Boolean(response.data?.success && response.data?.hasAccess);
  };

  useEffect(() => {
    let cancelled = false;
    const loadAccess = async () => {
      if (!selectedBranch || !selectedCategory) {
        setUnlockedSemesters([]);
        setAccessLoading(false);
        return;
      }
      const token = getToken();
      setUnlockedSemesters([]);
      if (!token) {
        setAccessLoading(false);
        return;
      }
      setAccessLoading(true);
      try {
        const results = await Promise.all([1, 2, 3, 4].map(async (semester) => {
          const hasAccess = await checkMPharmAccess(selectedCategory, semester, selectedBranch);
          return hasAccess ? semester : null;
        }));
        if (!cancelled) setUnlockedSemesters(results.filter((item) => item !== null));
      } catch (error) {
        console.error("M.Pharm access check failed:", error);
        if (!cancelled) setUnlockedSemesters([]);
      } finally {
        if (!cancelled) setAccessLoading(false);
      }
    };
    loadAccess();
    return () => { cancelled = true; };
  }, [selectedBranch, selectedCategory]);

  useEffect(() => {
    const onPurchaseVerified = (event) => {
      const detail = event.detail || {};
      if (detail.course !== "M.Pharm") return;
      if (String(detail.category).toLowerCase() !== String(selectedCategory).toLowerCase()) return;
      if (String(detail.specialization).toLowerCase() !== String(selectedBranch).toLowerCase()) return;
      const semester = Number(detail.semester);
      if (Number.isInteger(semester) && semester >= 1 && semester <= 4) {
        setUnlockedSemesters((current) => current.includes(semester) ? current : [...current, semester]);
      }
    };
    window.addEventListener("pharmaverse:purchase-verified", onPurchaseVerified);
    return () => window.removeEventListener("pharmaverse:purchase-verified", onPurchaseVerified);
  }, [selectedCategory, selectedBranch]);

  const startMPharmCheckout = async (semesterOverride = null) => {
    const purchaseSemester = Number(semesterOverride ?? selectedSemester);
    if (!selectedBranch || !selectedCategory || !Number.isInteger(purchaseSemester) || purchaseSemester < 1 || purchaseSemester > 4) {
      toast.error("Pehle branch, category aur valid semester select karo.");
      return;
    }

    const token = getToken();
    if (!token) {
      toast.error("Payment se pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    const scope = getMPharmScope(selectedCategory, purchaseSemester, selectedBranch);
    const productTitle = `M.Pharm ${selectedBranch} - ${selectedCategory} - Semester ${purchaseSemester}`;
    let checkoutWindow = null;

    try {
      setLoading(true);
      checkoutWindow = window.open("about:blank", "_blank");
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

      const orderResponse = await axios.post(`${API_BASE}/api/payment/create-order`, {
        productType: "course-content",
        productId: scope.contentKey,
        productTitle,
        ...scope,
      }, { headers: { Authorization: `Bearer ${token}` } });

      const order = orderResponse.data;
      if (!order?.success || !order?.orderId || !order?.key) {
        throw new Error(order?.message || "Payment order create nahi hua.");
      }
      if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.close();

      const checkout = new window.Razorpay({
        key: order.key,
        amount: Math.round(Number(order.amount) * 100),
        currency: order.currency || "INR",
        name: "PharmaVerse",
        description: productTitle,
        order_id: order.orderId,
        handler: async (response) => {
          try {
            const verifyResponse = await axios.post(`${API_BASE}/api/payment/verify-payment`, {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              productType: "course-content",
              productId: scope.contentKey,
            }, { headers: { Authorization: `Bearer ${token}` } });

            if (verifyResponse.data?.success && verifyResponse.data?.hasAccess) {
              toast.success("Payment verified! Selected M.Pharm content unlock ho gaya.");
              window.dispatchEvent(new CustomEvent("pharmaverse:purchase-verified", {
                detail: { ...scope },
              }));
              setUnlockedSemesters((current) => current.includes(purchaseSemester) ? current : [...current, purchaseSemester]);
              handleSemesterClick(purchaseSemester);
            } else {
              toast.error(verifyResponse.data?.message || "Payment verification complete nahi hua.");
            }
          } catch (verifyError) {
            console.error("M.Pharm payment verification error:", verifyError);
            toast.error(verifyError.response?.data?.message || "Payment ho gaya, verification pending hai. Support se contact karo.");
          }
        },
        modal: { ondismiss: () => toast("Payment cancel/close kar diya gaya.", { icon: "ℹ️" }) },
        prefill: {},
        theme: { color: "#6d28d9" },
      });
      checkout.on("payment.failed", (event) => {
        toast.error(event?.error?.description || "Payment fail ho gaya. Dobara try karo.");
      });
      checkout.open();
    } catch (error) {
      if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.close();
      console.error("M.Pharm purchase error:", error);
      toast.error(error.response?.data?.message || error.message || "Payment start nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  const handlePremiumPurchase = (semesterOverride = null) => {
    const purchaseSemester = Number(semesterOverride ?? selectedSemester);
    if (!selectedBranch || !selectedCategory || !Number.isInteger(purchaseSemester) || purchaseSemester < 1 || purchaseSemester > 4) {
      toast.error("Pehle branch, category aur valid semester select karo.");
      return;
    }

    const pricing = getSemesterPricing(purchaseSemester);
    if (!pricing || pricing.isActive === false) {
      toast.error("Is semester ki admin pricing nahi mili. Payment start nahi ki gayi.");
      return;
    }

    if (pricing.accessType === "free" || Number(pricing.price || 0) <= 0) {
      toast.success("Yeh semester free hai.");
      setUnlockedSemesters((current) => current.includes(purchaseSemester) ? current : [...current, purchaseSemester]);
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

    const accessDuration = getSemesterDuration(purchaseSemester);
    if (!accessDuration) {
      toast.error("Is semester ki admin access duration nahi mili. Payment start nahi ki gayi.");
      return;
    }

    setPurchaseConfirmation({
      semester: purchaseSemester,
      basePrice,
      discount,
      finalPrice,
      accessDuration,
      title: `M.Pharm ${selectedBranch} - ${selectedCategory} - Semester ${purchaseSemester}`,
    });
  };

  // ========== HANDLERS ==========
  const handleBranchClick = (branchId) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedBranch(branchId);
    setCurrentStep(2);
    setSelectedCategory(null);
    setSelectedSemester(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
  };

  const handleCategoryClick = (categoryId) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedCategory(categoryId);
    setSelectedSemester(null);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
    setCurrentStep(3);
  };

  const handleSemesterClick = (semester) => {
    contentRequestIdRef.current += 1;
    if (contentAbortControllerRef.current) contentAbortControllerRef.current.abort();

    setSelectedSemester(semester);
    setCurrentStep(4);
    setSelectedSubject(null);
    setUnits([]);
    setUnitContent([]);
    setDirectFiles([]);
  };

  const handleSubjectClick = (subject) => {
    if (isResearchWork(subject)) {
      const mailSubject = `M.Pharm ${selectedBranch} – Research Work Guidance (Semester ${selectedSemester})`;
      const mailBody =
        `Respected Pharmaverse Team,\n\n` +
        `I am an M.Pharm (${selectedBranch}) student from Semester ${selectedSemester}.\n` +
        `I need guidance and support for my Research Work.\n\n` +
        `Please share the required details, guidelines and next steps.\n\n` +
        `Course: M.Pharm\n` +
        `Branch: ${selectedBranch}\n` +
        `Semester: ${selectedSemester}\n` +
        `Subject: ${subject}\n\n` +
        `Thank you.\n`;

      const gmailUrl =
        `https://mail.google.com/mail/?view=cm&fs=1` +
        `&to=${encodeURIComponent(SUPPORT_EMAIL)}` +
        `&su=${encodeURIComponent(mailSubject)}` +
        `&body=${encodeURIComponent(mailBody)}`;

      const win = window.open(gmailUrl, "_blank", "noopener,noreferrer");
      if (!win) toast.error("Please allow popups to open Gmail");
      else toast.success("Gmail opened — get guidance & support!");
      return;
    }

    setSelectedSubject(subject);
    setCurrentStep(5);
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
    const step = currentStepRef.current;
    if (step > 1) {
      window.history.go(1 - step);
      return;
    }

    setCurrentStep(1);
    setSelectedBranch(null);
    setSelectedCategory(null);
    setSelectedSemester(null);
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

      .branch-card-1 { animation-delay: 0.1s; } .branch-card-2 { animation-delay: 0.2s; } .branch-card-3 { animation-delay: 0.3s; }
      .branch-card-4 { animation-delay: 0.4s; } .branch-card-5 { animation-delay: 0.5s; }
      .category-card-1 { animation-delay: 0.1s; } .category-card-2 { animation-delay: 0.2s; } .category-card-3 { animation-delay: 0.3s; }
      .semester-card-1 { animation-delay: 0s; } .semester-card-2 { animation-delay: 0.3s; } .semester-card-3 { animation-delay: 0.6s; } .semester-card-4 { animation-delay: 0.9s; }
      .subject-card-1 { animation-delay: 0.06s; } .subject-card-2 { animation-delay: 0.12s; } .subject-card-3 { animation-delay: 0.18s; }
      .subject-card-4 { animation-delay: 0.24s; } .subject-card-5 { animation-delay: 0.3s; } .subject-card-6 { animation-delay: 0.36s; }
      .unit-card-1 { animation-delay: 0.05s; } .unit-card-2 { animation-delay: 0.1s; } .unit-card-3 { animation-delay: 0.15s; }
      .unit-card-4 { animation-delay: 0.2s; } .unit-card-5 { animation-delay: 0.25s; }

      .animate-float-medium { animation: floatMedium 3.5s ease-in-out infinite; }
      .animate-slide-up { animation: slideUp 0.7s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-slide-down { animation: slideDown 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-scale-in { animation: scaleIn 0.6s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-pulse-glow { animation: pulseGlow 2.5s ease-in-out infinite; }
      .animate-border-pulse { animation: borderPulse 2s ease-in-out infinite; }
      .animate-pop { animation: pop 0.5s cubic-bezier(0.23, 1, 0.32, 1) both; }
      .animate-float-text { animation: floatText 3s ease-in-out infinite; }
      .animate-gradient { animation: gradientMove 8s ease-in-out infinite; background-size: 200% 200%; }
      .glass-effect { background: rgba(255,255,255,0.7); backdrop-filter: blur(12px); }

      /* ✅ MOBILE VIEW FIX: 3 CARDS PER ROW */
      @media (max-width: 768px) {
        .branch-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .category-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .semester-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .subject-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .unit-grid { grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
      }
      @media (max-width: 480px) {
        .branch-grid { grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
        .category-grid { grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
        .semester-grid { grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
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

  useEffect(() => () => {
    if (downloadAbortControllerRef.current) downloadAbortControllerRef.current.abort();
  }, []);

  // ========== AUTHENTICATED VIEW & DOWNLOAD ==========
  const cancelFileDownload = () => {
    if (downloadAbortControllerRef.current) {
      downloadAbortControllerRef.current.abort();
      downloadAbortControllerRef.current = null;
    }
  };

  const fetchProtectedFile = async (item, mode) => {
    if (!item?._id || !/^[a-fA-F0-9]{24}$/.test(String(item._id))) {
      toast.error("Invalid document ID");
      return;
    }
    const token = getToken();
    if (!token) {
      toast.error("Content dekhne ke liye pehle login karo.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }

    let controller = null;
    try {
      if (mode === "view") setPreviewLoading(true);
      const endpoint = mode === "view" ? "preview" : "download";
      const url = `${API_BASE}/api/admin/public/${endpoint}/note/${item._id}`;
      const fileName = item.fileName || item.title || "MPharm-document";
      const mimeHint = String(item.mimeType || item.mimetype || item.contentType || "").toLowerCase();
      const previewType = getMPharmPreviewType(fileName, mimeHint);

      // PDF.js uses authenticated range requests to avoid downloading the whole PDF first.
      if (mode === "view" && previewType === "pdf") {
        setPreviewFile((current) => {
          if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
          return { url, type: "pdf", name: fileName, httpHeaders: { Authorization: `Bearer ${token}` } };
        });
        return;
      }

      if (mode === "download") {
        cancelFileDownload();
        controller = new AbortController();
        downloadAbortControllerRef.current = controller;
        setDownloadState({ name: fileName, loaded: 0, total: Number(item.fileSizeBytes || 0), percent: 0 });
      }

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob",
        signal: controller?.signal,
        timeout: 0,
        onDownloadProgress: mode === "download" ? (event) => {
          const total = event.total || Number(item.fileSizeBytes || 0);
          const loaded = event.loaded || 0;
          setDownloadState({ name: fileName, loaded, total, percent: total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null });
        } : undefined,
      });

      const blob = response.data;
      const mime = String(blob.type || response.headers?.["content-type"] || mimeHint).toLowerCase();
      const resolvedType = getMPharmPreviewType(fileName, mime);

      if (mode === "view") {
        const blobUrl = URL.createObjectURL(blob);
        setPreviewFile((current) => {
          if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
          return { url: blobUrl, type: resolvedType, name: fileName };
        });
      } else {
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        toast.success("Download complete");
      }
    } catch (error) {
      if (axios.isCancel(error) || error?.code === "ERR_CANCELED" || error?.name === "CanceledError") {
        toast("Download cancelled.", { icon: "ℹ️" });
      } else {
        console.error("M.Pharm protected file request failed:", error);
        toast.error(error.response?.status === 403
          ? "Is semester ke content ke liye pehle payment karo."
          : error.response?.data?.message || "File open/download nahi ho paayi.");
      }
    } finally {
      if (mode === "view") setPreviewLoading(false);
      if (mode === "download") {
        if (downloadAbortControllerRef.current === controller) downloadAbortControllerRef.current = null;
        setDownloadState(null);
      }
    }
  };

  // Public sample preview: first uploaded file for the selected M.Pharm branch/category/semester.
  const handleSemesterSamplePreview = async (semester) => {
    if (!selectedBranch || !selectedCategory) return;
    const subject = selectedCategory === "Notes"
      ? (MPHARM_SUBJECTS[selectedBranch]?.[Number(semester)] || [])[0]
      : "";
    setPreviewLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/api/admin/public/mpharm-semester-sample/${semester}`, {
        params: { category: selectedCategory, specialization: selectedBranch, subject },
        responseType: "blob",
      });
      const blob = response.data;
      if (!blob || !blob.size) throw new Error("Sample file empty hai.");
      const fileName = response.headers?.["x-preview-file-name"] || `MPharm-Semester-${semester}-Sample.pdf`;
      const blobUrl = URL.createObjectURL(blob);
      setPreviewFile({ url: blobUrl, type: "pdf", name: fileName });
    } catch (error) {
      console.error("M.Pharm sample preview failed:", error);
      toast.error(error.response?.status === 404
        ? "Is semester ka sample upload nahi mila."
        : "Sample preview load nahi ho paaya.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreviewFile((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const renderDocx = async () => {
      if (previewFile?.type !== "docx" || !docxPreviewRef.current) return;
      docxPreviewRef.current.innerHTML = "";
      try {
        const response = await fetch(previewFile.url);
        const buffer = await response.arrayBuffer();
        if (!cancelled && docxPreviewRef.current) {
          await renderAsync(buffer, docxPreviewRef.current, docxPreviewRef.current, {
            className: "docx-preview",
            inWrapper: true,
            breakPages: true,
            ignoreWidth: false,
            ignoreHeight: false,
            experimental: true,
          });
        }
      } catch (error) {
        console.error("DOCX preview render failed:", error);
        if (!cancelled) toast.error("DOCX preview load nahi ho paaya. File download karke dekhein.");
      }
    };
    renderDocx();
    return () => { cancelled = true; };
  }, [previewFile]);

  useEffect(() => () => {
    if (previewFile?.url?.startsWith("blob:")) URL.revokeObjectURL(previewFile.url);
  }, [previewFile]);

  const handleView = (item) => fetchProtectedFile(item, "view");
  const handleDownload = (item) => fetchProtectedFile(item, "download");

  // ========== RENDER BRANCH STEP ==========
  const renderBranchStep = () => {
    return (
      <div className="animate-slide-up">
        <div className="text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-wider uppercase">M.Pharm</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Branch</span>
          </h1>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium">Choose your specialization to continue</p>
        </div>

        {/* ✅ FIXED GRID FOR MOBILE: 3 CARDS */}
        <div className="grid grid-cols-3 gap-2 sm:gap-8 max-w-6xl mx-auto">
          {branches.map((branch, index) => {
            const Icon = branch.icon;
            const delayClass = `branch-card-${index + 1}`;
            return (
              <div
                key={branch.id}
                onClick={() => handleBranchClick(branch.id)}
                className={`group relative cursor-pointer animate-slide-up ${delayClass}`}
                onMouseEnter={() => setHoveredCard(branch.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onMouseMove={(e) => handleCardMouseMove(branch.id, e)}
              >
                <div
                  className="absolute -inset-1 rounded-3xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                  style={{
                    background: `radial-gradient(circle at ${mousePositions[branch.id]?.x || 50}% ${mousePositions[branch.id]?.y || 50}%, ${branch.glowColor}, transparent 70%)`,
                  }}
                ></div>

                <div className={`relative bg-gradient-to-br ${branch.bgGradient} rounded-xl sm:rounded-3xl p-3 sm:p-8 transition-all duration-500 group-hover:-translate-y-4 group-hover:shadow-2xl border-2 border-white/50 backdrop-blur-sm overflow-hidden h-full flex flex-col`}>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                  <div className="absolute -inset-0.5 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                    <div
                      className="absolute inset-0 rounded-3xl"
                      style={{
                        background: `conic-gradient(from 0deg, ${branch.glowColor}, transparent, ${branch.glowColor}, transparent)`,
                        animation: "rotateGlow 4s linear infinite",
                      }}
                    ></div>
                  </div>

                  <div className={`w-10 h-10 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-gradient-to-r ${branch.gradient} flex items-center justify-center mb-2 sm:mb-5 shadow-2xl group-hover:scale-110 transition-all duration-500 animate-float-medium relative z-10`}>
                    <Icon className="text-white" size={20} />
                  </div>

                  <div className="absolute top-2 right-2 z-10 hidden sm:block">
                    <span className={`text-[10px] font-['Inter'] font-bold px-3 py-1 rounded-full bg-gradient-to-r ${branch.gradient} text-white shadow-lg animate-pulse`}>
                      {branch.badge}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col flex-grow">
                    <h3 className="text-[11px] sm:text-2xl font-['Space_Grotesk'] font-extrabold text-gray-800 mb-1 sm:mb-2 leading-tight line-clamp-3">{branch.label}</h3>
                    <p className="text-[9px] sm:text-sm font-['Inter'] text-gray-600 leading-relaxed mb-2 sm:mb-3 line-clamp-2 hidden sm:block">{branch.description}</p>
                    <div className="flex items-center gap-1 sm:gap-3 text-[9px] sm:text-xs font-['Inter'] mt-auto">
                      <span className="flex items-center gap-1 text-gray-500">
                        <Award size={10} className="sm:size-3.5 text-amber-500" />
                        <span className="hidden sm:inline">{branch.stats}</span>
                      </span>
                      <span className="hidden sm:block w-px h-4 bg-gray-300"></span>
                      <span className="flex items-center gap-1 text-emerald-600 font-medium group-hover:gap-2 transition-all duration-300">
                        <Zap size={10} className="sm:size-3.5" />
                        <span className="hidden sm:inline">Click to Explore</span>
                      </span>
                    </div>
                  </div>

                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${branch.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-700 origin-left rounded-b-xl sm:rounded-b-3xl`}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ========== RENDER CATEGORY STEP ==========
  const renderCategoryStep = () => {
    const branchLabel = branches.find((b) => b.id === selectedBranch)?.label || "";
    const branchIcon = branches.find((b) => b.id === selectedBranch)?.icon || BookOpen;
    const Icon = branchIcon;
    const branchGradient = branches.find((b) => b.id === selectedBranch)?.gradient || "from-purple-500 to-pink-500";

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
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${branchGradient} flex items-center justify-center shadow-md animate-pulse`}>
              <Icon className="text-white" size={18} />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 text-lg">{branchLabel}</span>
          </div>
        </div>

        <div className="text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-purple-100 to-pink-100 mb-4 animate-float-text">
            <Sparkles className="text-purple-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-purple-700 tracking-wider uppercase">Step 2 of 5</span>
            <Sparkles className="text-purple-600" size={16} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Category</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium">Choose what you want to study</p>
        </div>

        {/* ✅ FIXED GRID FOR MOBILE: 3 CARDS */}
        <div className="grid grid-cols-3 gap-2 sm:gap-8 max-w-5xl mx-auto">
          {categories.map((category, index) => {
            const CatIcon = category.icon;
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

                <div className={`relative bg-gradient-to-br ${category.bgGradient} rounded-xl sm:rounded-3xl p-3 sm:p-9 transition-all duration-500 group-hover:-translate-y-4 group-hover:shadow-2xl border-2 border-white/50 backdrop-blur-sm overflow-hidden h-full flex flex-col`}>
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

                  <div className={`w-10 h-10 sm:w-24 sm:h-24 rounded-xl sm:rounded-2xl bg-gradient-to-r ${category.gradient} flex items-center justify-center mb-2 sm:mb-5 shadow-2xl group-hover:scale-110 transition-all duration-500 animate-float-medium relative z-10`}>
                    <CatIcon className="text-white" size={20} />
                  </div>

                  <div className="absolute top-2 right-2 z-10 hidden sm:block">
                    <span className={`text-[10px] font-['Inter'] font-bold px-3 py-1 rounded-full bg-gradient-to-r ${category.gradient} text-white shadow-lg animate-pulse`}>
                      {category.badge}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col flex-grow">
                    <h3 className="text-[11px] sm:text-2xl font-['Space_Grotesk'] font-extrabold text-gray-800 mb-1 sm:mb-2 leading-tight line-clamp-3">{category.label}</h3>
                    <p className="text-[9px] sm:text-sm font-['Inter'] text-gray-600 leading-relaxed mb-2 sm:mb-3 line-clamp-2 hidden sm:block">{category.description}</p>
                    <div className="flex items-center gap-1 sm:gap-3 text-[9px] sm:text-xs font-['Inter'] mt-auto">
                      <span className="flex items-center gap-1 text-gray-500">
                        <Award size={10} className="sm:size-3.5 text-amber-500" />
                        <span className="hidden sm:inline">{category.stats}</span>
                      </span>
                      <span className="hidden sm:block w-px h-4 bg-gray-300"></span>
                      <span className="flex items-center gap-1 text-emerald-600 font-medium group-hover:gap-2 transition-all duration-300">
                        <Zap size={10} className="sm:size-3.5" />
                        <span className="hidden sm:inline">Click to Explore</span>
                      </span>
                    </div>
                  </div>

                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${category.gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-700 origin-left rounded-b-xl sm:rounded-b-3xl`}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ========== RENDER SEMESTER STEP ==========
  const renderSemesterStep = () => {
    const branchLabel = branches.find((b) => b.id === selectedBranch)?.label || "";
    const categoryLabel = categories.find((c) => c.id === selectedCategory)?.label || "";
    const branchData = MPHARM_SUBJECTS[selectedBranch] || {};
    const allSemesters = [1, 2, 3, 4];
    const hasData = (sem) => Array.isArray(branchData[sem]) && branchData[sem].length > 0;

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
          <div className="flex items-center gap-3 glass-effect rounded-2xl px-5 py-3 shadow-lg border border-white/50 flex-wrap">
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Branch:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{branchLabel}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Category:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{categoryLabel}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-sky-100 to-blue-100 mb-4 shadow-inner animate-float-text">
            <Sparkles className="text-sky-600" size={16} />
            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-widest uppercase">Step 3 of 5</span>
            <Sparkles className="text-sky-600" size={16} />
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight">
            Select Your <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-gradient">Semester</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mx-auto rounded-full mt-4 animate-gradient"></div>
          <p className="text-gray-500 text-base mt-4 font-['Inter'] font-medium flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Har semester ka payment category aur branch ke hisaab se alag hai.
          </p>
        </div>

        {/* ✅ FIXED GRID FOR MOBILE: 3 CARDS */}
        <div className="grid grid-cols-3 gap-2 sm:gap-6 max-w-4xl mx-auto">
          {allSemesters.map((sem, index) => {
            const isAvailable = hasData(sem);
            const colors = semesterColors[index % semesterColors.length];
            const cardId = `semester-${sem}`;
            const delayClass = `semester-card-${index + 1}`;

            return (
              <div
                key={sem}
                onClick={() => isAvailable && (unlockedSemesters.includes(sem) ? handleSemesterClick(sem) : handlePremiumPurchase(sem))}
                className={`group relative ${isAvailable ? "cursor-pointer" : "opacity-50 cursor-not-allowed"}`}
              >
                {isAvailable && (
                  <div
                    className="absolute -inset-2 rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-700 blur-2xl"
                    style={{
                      background: `radial-gradient(circle at ${mousePositions[cardId]?.x || 50}% ${mousePositions[cardId]?.y || 50}%, ${colors.glow}, transparent 68%)`,
                    }}
                  ></div>
                )}

                <div
                  className={`relative rounded-xl sm:rounded-2xl p-3 sm:p-6 text-center transition-all duration-500 overflow-hidden premium-card ${delayClass}
                    ${isAvailable ? `bg-gradient-to-br ${colors.bg} border-2 ${colors.border} shadow-xl ${colors.shadow}` : "bg-gray-100 border-2 border-gray-200"}`}
                  style={isAvailable ? { boxShadow: `0 8px 32px ${colors.glow}, inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.05)` } : undefined}
                >
                  {isAvailable && (
                    <>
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
                      <div className="absolute inset-[2px] rounded-[14px] bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                    </>
                  )}

                  <div className="relative z-10">
                    <div
                      className={`text-3xl sm:text-5xl font-['Space_Grotesk'] font-extrabold ${
                        isAvailable ? `gradient-text bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent` : "text-gray-400"
                      } leading-none number-glow ${
                        isAvailable && !unlockedSemesters.includes(sem) ? "blur-[3px] select-none" : ""
                      }`}
                    >
                      {sem}
                    </div>
                    <div className={`text-[9px] sm:text-xs font-['Inter'] font-semibold uppercase tracking-widest mt-1 sm:mt-1.5 ${
                      isAvailable ? "text-gray-500" : "text-gray-400"
                    } ${isAvailable && !unlockedSemesters.includes(sem) ? "blur-[2px] select-none" : ""}`}>
                      Semester
                    </div>

                    {isAvailable ? (
                      unlockedSemesters.includes(sem) ? (
                        <div className="mt-2 inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[8px] sm:text-[10px] font-['Inter'] font-bold shadow-lg shadow-emerald-200/50 status-pulse">
                          <CheckCircle size={10} className="sm:size-3" /> Open
                        </div>
                      ) : (
                        <div className="mt-2 inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] sm:text-[10px] font-['Inter'] font-bold">
                          <Lock size={10} className="sm:size-3" /> {accessLoading ? "..." : "Pay"}
                        </div>
                      )
                    ) : (
                      <div className="mt-2 inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full bg-gray-200 text-gray-500 text-[8px] sm:text-[10px] font-['Inter'] font-bold">
                        <Lock size={10} className="sm:size-3" /> Locked
                      </div>
                    )}

                    {isAvailable && !unlockedSemesters.includes(sem) && (
                      <div className="mt-1.5 sm:mt-2 flex flex-col items-center gap-0.5">
                        {pricingLoading ? (
                          <span className="text-[8px] sm:text-[10px] text-gray-500">Loading...</span>
                        ) : (() => {
                          const priceDetails = getSemesterPriceDetails(sem);
                          if (!priceDetails) {
                            return <span className="text-[8px] sm:text-[10px] font-semibold text-amber-700">Price not set</span>;
                          }
                          if (priceDetails.isFree) {
                            return <span className="inline-flex rounded-full bg-emerald-100 px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[8px] sm:text-[10px] font-bold text-emerald-700">FREE</span>;
                          }
                          return (
                            <>
                              {priceDetails.discount > 0 && (
                                <span className="text-[8px] sm:text-[10px] text-gray-500 line-through">
                                  {formatPrice(priceDetails.basePrice)}
                                </span>
                              )}
                              <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-base font-extrabold text-gray-800">
                                  {formatPrice(priceDetails.finalPrice)}
                                </span>
                                {priceDetails.discount > 0 && (
                                  <span className="rounded-full bg-green-100 px-1 sm:px-1.5 py-0.5 text-[7px] sm:text-[9px] font-bold text-green-700 whitespace-nowrap">
                                    {priceDetails.discount}% OFF
                                  </span>
                                )}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    )}

                    {isAvailable && (
                      <>
                        <div className={`mt-1.5 sm:mt-2 text-[8px] sm:text-xs font-['Inter'] font-medium text-gray-400 ${
                          !unlockedSemesters.includes(sem) ? "blur-[2px] select-none" : ""
                        }`}>
                          {branchData[sem]?.length || 0} Subjects
                        </div>
                        {!unlockedSemesters.includes(sem) && (
                          <div className="mt-1 text-[7px] sm:text-[10px] font-['Inter'] font-semibold text-amber-600 hidden sm:block">
                            Tap to purchase access
                          </div>
                        )}
                      </>
                    )}
                    {isAvailable && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleSemesterSamplePreview(sem);
                        }}
                        disabled={previewLoading}
                        className="relative z-20 mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 px-2.5 py-1.5 text-[8px] sm:text-xs font-bold text-white shadow-md hover:from-sky-600 hover:to-indigo-700 disabled:opacity-60"
                      >
                        <Eye size={12} /> Preview Sample
                      </button>
                    )}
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
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Semester:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedSemester}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-100 to-pink-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-purple-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-purple-700 tracking-widest uppercase">Step 4 of 5</span>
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
            const SIcon = iconData.icon;
            const cardId = `subject-${index}`;
            const research = isResearchWork(subject);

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
                    <div className="flex flex-col items-start gap-1 sm:gap-2 mb-1 sm:mb-2">
                      <div className={`w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br ${iconData.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-all duration-300 shadow-md`}>
                        {research ? <Mail className={`${iconData.textColor}`} size={16} /> : <SIcon className={`${iconData.textColor}`} size={16} />}
                      </div>
                      <div className="text-[10px] sm:text-lg font-['Space_Grotesk'] font-extrabold bg-gradient-to-r from-gray-800 to-gray-900 bg-clip-text text-transparent leading-tight line-clamp-4">
                        {subject}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-2 mb-1 sm:mb-3">
                      <div className={`w-1 h-1 rounded-full bg-gradient-to-r ${colors.gradient}`}></div>
                      <span className="text-[8px] sm:text-xs font-['Inter'] font-medium text-gray-500 line-clamp-1">
                        {research ? "Get support" : isDirectFilesCategory() ? "View files" : "View units"}
                      </span>
                    </div>

                    <div className="mt-auto pt-2 flex items-center justify-between w-full">
                      <span className="text-[8px] sm:text-xs font-['Inter'] font-medium text-gray-400 group-hover:text-purple-600 transition-colors duration-300 flex items-center gap-0.5 sm:gap-1">
                        {research ? "Support" : "Explore"} <ChevronRight className="group-hover:translate-x-1 transition-transform duration-300" size={10} />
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
            <p className="font-['Inter'] text-gray-400 mt-2">Subjects for this semester are coming soon!</p>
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
    const branchLabel = branches.find((b) => b.id === selectedBranch)?.label || "";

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
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Branch:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{branchLabel}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Category:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{categoryLabel}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Sem:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedSemester}</span>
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
            <span className={`bg-gradient-to-r ${categoryData?.gradient} bg-clip-text text-transparent animate-gradient`}>{categoryLabel}</span>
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

                  <div className={`relative bg-gradient-to-br ${colors.bg} rounded-2xl p-4 sm:p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden`}>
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
                      <div className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-r ${colors.gradient} flex items-center justify-center mb-2 sm:mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                        <FileText className="text-white" size={20} />
                      </div>

                      <h3 className="text-xs sm:text-lg font-['Space_Grotesk'] font-extrabold text-gray-800 mb-1 sm:mb-2 line-clamp-3 leading-tight">
                        {item.title || item.fileName || "Untitled File"}
                      </h3>

                      {item.description && (
                        <p className="text-[10px] sm:text-xs font-['Inter'] text-gray-500 leading-relaxed mb-2 sm:mb-4 line-clamp-2">{item.description}</p>
                      )}

                      {item.fileSize && (
                        <div className="flex items-center gap-2 mb-2 sm:mb-4">
                          <span className="text-[9px] sm:text-xs font-['Inter'] font-medium text-gray-400 bg-white/70 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full border border-white/60">
                            📄 {item.fileSize}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2 mt-2 sm:mt-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(item);
                          }}
                          className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 sm:gap-1.5 hover:shadow-lg transition-all"
                        >
                          <Eye size={12} className="sm:size-3.5" />Preview
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(item);
                          }}
                          className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 sm:gap-1.5 hover:shadow-lg transition-all"
                        >
                          <Download size={12} className="sm:size-3.5" />Download
                        </button>
                      </div>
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
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Semester:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800">{selectedSemester}</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm font-['Inter'] font-medium">Subject:</span>
            <span className="font-['Space_Grotesk'] font-bold text-gray-800 truncate max-w-[120px]">{selectedSubject}</span>
          </div>
        </div>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-emerald-100 to-teal-100 mb-5 shadow-inner animate-float-text">
            <Sparkles className="text-emerald-600" size={18} />
            <span className="text-xs font-['Inter'] font-bold text-emerald-700 tracking-widest uppercase">Step 5 of 5 — Select Unit</span>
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

        {isContentLoading && units.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-50 to-cyan-50 flex items-center justify-center mx-auto mb-5 shadow-lg">
              <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
            </div>
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">Loading Units...</h3>
            <p className="font-['Inter'] text-gray-400 mt-2">Content database se fast fetch ho raha hai...</p>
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

                  <div className={`relative bg-gradient-to-br ${colors.bg} rounded-2xl p-4 sm:p-6 transition-all duration-500 border-2 border-white/80 hover:border-transparent hover:shadow-2xl hover:-translate-y-3 overflow-hidden`}>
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
                      <div className="flex items-center justify-between mb-2 sm:mb-3">
                        <div className={`text-2xl sm:text-5xl font-['Space_Grotesk'] font-extrabold bg-gradient-to-r ${colors.gradient} bg-clip-text text-transparent`}>
                          {unit.name}
                        </div>
                        <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-r ${colors.gradient} flex items-center justify-center text-white text-[10px] sm:text-xs font-['Inter'] font-bold shadow-lg animate-pulse`}>
                          {unit.id || index + 1}
                        </div>
                      </div>

                      {unit.topics && unit.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1 sm:gap-1.5 mt-1 sm:mt-2">
                          {unit.topics.slice(0, 2).map((topic, i) => (
                            <span
                              key={i}
                              className="text-[9px] sm:text-xs font-['Inter'] font-medium px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/70 backdrop-blur-sm text-gray-700 shadow-sm border border-white/50 line-clamp-1"
                            >
                              {topic}
                            </span>
                          ))}
                          {unit.topics.length > 2 && (
                            <span className="text-[9px] sm:text-xs font-['Inter'] font-medium px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-gray-200/70 text-gray-500">
                              +{unit.topics.length - 2} more
                            </span>
                          )}
                        </div>
                      )}

                      {content.length > 0 && (
                        <div className="mt-2 sm:mt-5 pt-2 sm:pt-4 border-t border-gray-200/50">
                          <p className="text-[10px] sm:text-xs font-['Inter'] font-medium text-gray-500 mb-1.5 sm:mb-3">
                            📄 {content.length} {content.length === 1 ? "Doc" : "Docs"} Available
                          </p>

                          <div className="space-y-2 sm:space-y-3">
                            {content.map((item) => (
                              <div key={item._id} className="rounded-lg sm:rounded-xl bg-white/80 border border-gray-200 p-2 sm:p-3 shadow-sm hover:shadow-lg transition-all duration-300">
                                <div className="flex items-center gap-1 sm:gap-2 mb-1.5 sm:mb-2">
                                  <FileText size={12} className="sm:size-4 text-blue-600 shrink-0" />
                                  <span className="text-[10px] sm:text-sm font-['Inter'] font-semibold text-gray-800 truncate">
                                    {item.title || item.fileName || "Document"}
                                  </span>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-1 sm:gap-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleView(item);
                                    }}
                                    className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-1.5 sm:px-3 py-1 sm:py-2 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 hover:shadow-lg transition-all duration-300"
                                  >
                                    <Eye size={10} className="sm:size-3.5" />
                                    Preview
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownload(item);
                                    }}
                                    className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-1.5 sm:px-3 py-1 sm:py-2 rounded-lg font-['Inter'] font-semibold text-[9px] sm:text-xs flex items-center justify-center gap-1 hover:shadow-lg transition-all duration-300"
                                  >
                                    <Download size={10} className="sm:size-3.5" />
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {content.length === 0 && (
                        <div className="mt-2 sm:mt-5 pt-2 sm:pt-4 border-t border-gray-200/50">
                          <p className="text-[10px] font-['Inter'] text-gray-400">No documents uploaded yet</p>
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

  // ========== PROGRESS INDICATOR ==========
  const renderProgress = () => {
    const steps = isDirectFilesCategory()
      ? [
          { number: 1, label: "Branch", icon: FlaskRound },
          { number: 2, label: "Category", icon: BookOpen },
          { number: 3, label: "Semester", icon: GraduationCap },
          { number: 4, label: "Subject", icon: Book },
          { number: 5, label: "Files", icon: FileText },
        ]
      : [
          { number: 1, label: "Branch", icon: FlaskRound },
          { number: 2, label: "Category", icon: BookOpen },
          { number: 3, label: "Semester", icon: GraduationCap },
          { number: 4, label: "Subject", icon: Book },
          { number: 5, label: "Unit", icon: Layers },
        ];

    return (
      <div className="flex items-center justify-center gap-1 sm:gap-4 mb-8 sm:mb-12 flex-wrap">
        {steps.map((step, index) => {
          const isCompleted = currentStep > step.number;
          const isActive = currentStep === step.number;
          const PIcon = step.icon;

          return (
            <div key={step.number} className="flex items-center">
              <div className="flex items-center gap-2">
                <div
                  className={`relative w-9 h-9 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-['Inter'] font-bold text-sm transition-all duration-500 ${
                    isCompleted
                      ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-200"
                      : isActive
                      ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-200 scale-110 animate-pulse-glow"
                      : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {isCompleted ? <CheckCircle size={20} /> : <PIcon size={18} />}
                  {isActive && <div className="absolute -inset-1 rounded-full border-2 border-blue-400/50 animate-pulse"></div>}
                </div>
                <span
                  className={`text-xs sm:text-sm font-['Inter'] font-medium hidden md:inline ${
                    isActive ? "text-blue-600 font-bold animate-pulse" : isCompleted ? "text-emerald-600" : "text-gray-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`w-5 sm:w-12 h-0.5 mx-1 sm:mx-2 transition-all duration-500 ${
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
                  startMPharmCheckout(purchase.semester);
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
            <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="font-['Inter'] text-gray-700 font-medium">Loading...</span>
          </div>
        </div>
      )}

      {/* HERO */}
      <div className="w-screen bg-gradient-to-br from-[#0a1628] via-[#0f2847] to-[#1a3a5c] overflow-hidden relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] mt-16 sm:mt-20">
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

          <div className="absolute top-20 right-10 w-2 h-2 rounded-full bg-blue-400/30 animate-pulse" style={{ animationDelay: "0.5s" }}></div>
          <div className="absolute top-40 right-20 w-3 h-3 rounded-full bg-purple-400/20 animate-pulse" style={{ animationDelay: "1.2s" }}></div>
          <div className="absolute bottom-20 right-30 w-1.5 h-1.5 rounded-full bg-cyan-400/20 animate-pulse" style={{ animationDelay: "2s" }}></div>

          <div className="relative z-20 flex items-end h-full px-4 sm:px-8 md:px-16 lg:px-24 pb-10 sm:pb-12 md:pb-14 lg:pb-16">
            <div className="max-w-2xl animate-slide-up">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 backdrop-blur-sm border border-white/10 mb-4 animate-float-text">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
                <span className="text-xs font-['Inter'] font-semibold text-blue-300 tracking-widest uppercase">M.Pharm Program</span>
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" style={{ animationDelay: "0.5s" }}></span>
              </div>

              <h1 className="text-white font-['Space_Grotesk'] font-extrabold leading-[1.1]">
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl block animate-float-text" style={{ animationDelay: "0.3s" }}>
                  Master of
                </span>
                <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl block bg-gradient-to-r from-blue-400 via-cyan-400 to-purple-400 bg-clip-text text-transparent animate-gradient">
                  Pharmacy
                </span>
              </h1>

              <div className="flex items-center gap-4 mt-4 mb-4">
                <div className="h-1 w-16 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full animate-gradient"></div>
                <div className="h-1 w-8 bg-gradient-to-r from-purple-400 to-cyan-400 rounded-full opacity-60 animate-gradient" style={{ animationDelay: "0.5s" }}></div>
                <div className="h-1 w-4 bg-gradient-to-r from-cyan-400 to-blue-400 rounded-full opacity-30 animate-gradient" style={{ animationDelay: "1s" }}></div>
              </div>

              <p className="text-gray-300 text-sm sm:text-base md:text-lg font-['Inter'] font-light leading-relaxed max-w-xl animate-float-text" style={{ animationDelay: "0.6s" }}>
                Complete Notes, Semester-wise PDFs, Research Guidance & Predictive Papers for M.Pharm Students.
              </p>

              <button
                onClick={() => document.getElementById("content-start")?.scrollIntoView({ behavior: "smooth" })}
                className="mt-6 group inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white font-['Inter'] font-semibold text-sm hover:shadow-2xl hover:shadow-blue-500/30 transition-all duration-300 hover:scale-105 animate-float-text"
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
          {currentStep === 1 && renderBranchStep()}
          {currentStep === 2 && renderCategoryStep()}
          {currentStep === 3 && renderSemesterStep()}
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

      {(previewFile || previewLoading) && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5" onClick={closePreview}>
          <div className="w-full max-w-6xl h-[94vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b bg-slate-50">
              <div className="min-w-0">
                <h3 className="font-bold text-gray-800 truncate">{previewFile?.name || "Document Preview"}</h3>
                <p className="text-xs text-gray-500">PharmaVerse Secure Preview</p>
              </div>
              <button type="button" onClick={closePreview} className="shrink-0 rounded-lg px-4 py-2 bg-red-600 text-white font-semibold hover:bg-red-700">Close</button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto bg-slate-100">
              {previewLoading && <div className="h-full flex items-center justify-center text-gray-600">Loading preview...</div>}
              {!previewLoading && previewFile && <UniversalMPharmPreview file={previewFile} docxPreviewRef={docxPreviewRef} />}
            </div>
          </div>
        </div>
      )}

      {downloadState && (
        <div className="fixed bottom-4 right-4 z-[10000] w-[min(92vw,360px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800">Downloading {downloadState.name}</p>
              <p className="text-xs text-slate-500">
                {downloadState.loaded ? `${(downloadState.loaded / (1024 * 1024)).toFixed(1)} MB` : "Starting download"}
                {downloadState.total ? ` / ${(downloadState.total / (1024 * 1024)).toFixed(1)} MB` : ""}
                {downloadState.percent != null ? ` · ${downloadState.percent}%` : ""}
              </p>
            </div>
            <button type="button" onClick={cancelFileDownload} className="shrink-0 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700">Cancel</button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${downloadState.percent ?? 5}%` }} />
          </div>
        </div>
      )}
    </div>
  );
};

export default MPharm;