import { useState, useEffect, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import {
  FileText,
  Download,
  Eye,
  Sparkles,
  Loader2,
  Search,
  BookOpen,
  Lock,
  Unlock,
  X,
} from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in";

/* =========================
   INTERVIEW BANNER IMAGE
========================= */

const interviewBanner =
  "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1800&q=85";

/* =========================
   INTERVIEW PREP PAGE
========================= */

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

// High-resolution in-app PDF renderer for desktop and mobile browsers.
const PdfCanvasPreview = ({ url, httpHeaders = null }) => {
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
        // Load protected PDFs directly through PDF.js. This allows HTTP
        // byte-range requests instead of downloading the entire PDF first.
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

          const wrapper = document.createElement("div");
          wrapper.style.width = "100%";
          wrapper.style.display = "flex";
          wrapper.style.justifyContent = "center";
          wrapper.style.padding = "10px 0";
          wrapper.style.marginBottom = "12px";
          wrapper.style.background = "#e5e7eb";

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { alpha: false });
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.maxWidth = "100%";
          canvas.style.height = "auto";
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
          console.error("Interview PDF render error:", err);
          setError(err?.message || "PDF preview load nahi ho paayi.");
          setLoading(false);
        }
      }
    };

    renderPdf();
    return () => {
      cancelled = true;
      renderTasks.forEach((task) => { try { task.cancel(); } catch { /* already finished */ } });
      try { loadingTask?.destroy(); } catch { /* ignore */ }
      try { pdfDocument?.destroy(); } catch { /* ignore */ }
      if (container) container.replaceChildren();
    };
  }, [url, httpHeaders]);

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto bg-slate-200 p-2 sm:p-4">
      {loading && <div className="sticky top-2 z-10 mx-auto mb-3 w-fit rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow">Loading PDF preview...</div>}
      {error && <div className="mx-auto mt-6 max-w-xl rounded-xl bg-white p-5 text-center text-sm font-medium text-red-600">{error}</div>}
      <div ref={containerRef} className="mx-auto w-full max-w-4xl" />
    </div>
  );
};


const getFileExtension = (name = "") =>
  String(name).split("?")[0].split("#")[0].split(".").pop().toLowerCase();

const getPreviewKind = (mime = "", fileName = "") => {
  const type = String(mime || "").toLowerCase();
  const ext = getFileExtension(fileName);
  if (type.includes("pdf") || ext === "pdf") return "pdf";
  if (type.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "avif"].includes(ext)) return "image";
  if (type.startsWith("video/") || ["mp4", "webm", "ogg", "mov", "m4v"].includes(ext)) return "video";
  if (type.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac", "flac"].includes(ext)) return "audio";
  if (type.startsWith("text/") || ["txt", "json", "csv", "xml", "html", "css", "js", "jsx", "ts", "tsx", "md", "log", "yaml", "yml"].includes(ext)) return "text";
  if (["doc", "docx", "xls", "xlsx", "ppt", "pptx"].includes(ext)) return "office";
  return "other";
};

const UniversalFilePreview = ({ file }) => {
  const [textContent, setTextContent] = useState("Loading file...");
  useEffect(() => {
    let active = true;
    if (file?.kind === "text" && file?.blob) {
      file.blob.text().then((text) => {
        if (!active) return;
        if (getFileExtension(file.name) === "json") {
          try { setTextContent(JSON.stringify(JSON.parse(text), null, 2)); }
          catch { setTextContent(text); }
        } else setTextContent(text);
      }).catch(() => active && setTextContent("This text file could not be displayed."));
    }
    return () => { active = false; };
  }, [file]);

  if (!file) return null;
  if (file.kind === "pdf") return <PdfCanvasPreview url={file.url} />;
  if (file.kind === "image") return <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-3 sm:p-6"><img src={file.url} alt={file.name} className="max-h-full max-w-full object-contain" /></div>;
  if (file.kind === "video") return <div className="flex min-h-0 flex-1 items-center justify-center bg-black p-2"><video src={file.url} controls playsInline className="max-h-full max-w-full" /></div>;
  if (file.kind === "audio") return <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-100 p-6"><audio src={file.url} controls className="w-full max-w-xl" /></div>;
  if (file.kind === "text") return <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words bg-slate-50 p-4 text-xs sm:text-sm text-slate-800">{textContent}</pre>;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center">
      <FileText size={42} className="text-slate-400" />
      <p className="font-semibold text-slate-800">This file format cannot be rendered directly in the browser.</p>
      <p className="text-sm text-slate-500">The original file is available to open or download.</p>
      <a href={file.url} download={file.name} target="_blank" rel="noreferrer" className="rounded-xl bg-sky-600 px-4 py-2 font-semibold text-white">Open / Download file</a>
    </div>
  );
};

const InterviewPrep = () => {
  const navigate = useNavigate();
  const [pdfs, setPdfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [accessLoading, setAccessLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(true);
  const [buying, setBuying] = useState(false);
  const [interviewPrice, setInterviewPrice] = useState(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [interviewDuration, setInterviewDuration] = useState("");
  const [showPaymentSummary, setShowPaymentSummary] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [samplePreviewUrl, setSamplePreviewUrl] = useState("");
  const [protectedPreview, setProtectedPreview] = useState(null);
  const [downloadState, setDownloadState] = useState(null);
  const downloadAbortControllerRef = useRef(null);

  /* =========================
     SAFE MOBILE / BROWSER BACK
     - In-app navigation: normal React Router back/swipe is preserved.
     - Direct page entry: first back goes to PharmaVerse home instead of
       unexpectedly leaving the site for an external search page.
  ========================= */
  useEffect(() => {
    const currentState = window.history.state || {};
    const routerIndex = currentState.idx;

    // If this page was reached from another PharmaVerse route, let the
    // browser and React Router handle Back/Swipe naturally.
    const hasInAppPreviousPage =
      Number.isInteger(routerIndex) && routerIndex > 0;

    if (hasInAppPreviousPage) return undefined;

    // A direct URL/opened page may have an external page behind it.
    // Add one harmless guard entry so the first Back gesture can be
    // redirected to the app home instead of Google/search results.
    const guardKey = "__pharmaverseInterviewBackGuard";
    if (!currentState[guardKey]) {
      window.history.pushState(
        { ...currentState, [guardKey]: true },
        "",
        window.location.href
      );
    }

    const handleBackSwipe = () => {
      navigate("/", { replace: true });
    };

    window.addEventListener("popstate", handleBackSwipe);
    return () => window.removeEventListener("popstate", handleBackSwipe);
  }, [navigate]);

  const INTERVIEW_PRODUCT_TYPE = "interview-material";
  const INTERVIEW_PRODUCT_ID = "all-interview-material";

  const getUserToken = () => {
    const keys = ["token", "userToken", "authToken", "accessToken"];
    for (const key of keys) {
      const value = localStorage.getItem(key);
      if (value) return value;
    }
    return "";
  };

  const getAuthHeaders = () => {
    const token = getUserToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const checkInterviewAccess = async () => {
    const token = getUserToken();
    if (!token) {
      setHasAccess(false);
      setAccessLoading(false);
      return false;
    }

    try {
      const res = await axios.get(
        `${API_BASE}/api/payment/check-access/${INTERVIEW_PRODUCT_TYPE}/${INTERVIEW_PRODUCT_ID}`,
        { headers: getAuthHeaders(), timeout: 12000 }
      );
      const allowed = Boolean(res?.data?.hasAccess);
      setHasAccess(allowed);
      return allowed;
    } catch (err) {
      console.error("Interview material access check error:", err);
      setHasAccess(false);
      return false;
    } finally {
      setAccessLoading(false);
    }
  };

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const existing = document.querySelector('script[data-razorpay="true"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(true), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.dataset.razorpay = "true";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const startInterviewPayment = async () => {
    if (!getUserToken()) {
      toast.error("Interview Material kharidne ke liye pehle login karo.");
      return;
    }

    setBuying(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Payment gateway load nahi ho paaya. Dobara try karo.");
      }

      const orderRes = await axios.post(
        `${API_BASE}/api/payment/create-order`,
        {
          productType: INTERVIEW_PRODUCT_TYPE,
          productId: INTERVIEW_PRODUCT_ID,
          productTitle: "Complete Interview Material Access",
        },
        { headers: getAuthHeaders(), timeout: 20000 }
      );

      const order = orderRes?.data;
      if (!order?.orderId || !order?.key) {
        throw new Error(order?.message || "Payment order create nahi hua.");
      }

      const options = {
        key: order.key,
        amount: Math.round(Number(order.amount) * 100),
        currency: order.currency || "INR",
        name: "PharmaVerse",
        description: "All Interview Material PDFs - Lifetime Access",
        order_id: order.orderId,
        prefill: {},
        theme: { color: "#0ea5e9" },
        handler: async (response) => {
          try {
            const verifyRes = await axios.post(
              `${API_BASE}/api/payment/verify-payment`,
              {
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
                productType: INTERVIEW_PRODUCT_TYPE,
                productId: INTERVIEW_PRODUCT_ID,
              },
              { headers: getAuthHeaders(), timeout: 20000 }
            );

            if (verifyRes?.data?.success) {
              setHasAccess(true);
              toast.success("Payment successful! All Interview Material unlocked.");
            } else {
              toast.error(verifyRes?.data?.message || "Payment verification pending.");
            }
          } catch (verifyError) {
            console.error("Interview material payment verification error:", verifyError);
            toast.error(
              verifyError?.response?.data?.message ||
              "Payment received, lekin verification pending hai. Please retry after login."
            );
          } finally {
            setBuying(false);
          }
        },
        modal: {
          ondismiss: () => setBuying(false),
        },
      };

      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", (response) => {
        toast.error(response?.error?.description || "Payment failed. Please try again.");
        setBuying(false);
      });
      checkout.open();
    } catch (err) {
      console.error("Interview material purchase error:", err);
      toast.error(err?.response?.data?.message || err.message || "Payment start nahi ho paaya.");
      setBuying(false);
    }
  };

  const handleBuyInterviewMaterial = () => {
    if (!getUserToken()) {
      toast.error("Interview Material kharidne ke liye pehle login karo.");
      return;
    }
    if (priceLoading || !interviewPrice) {
      toast.error("Price abhi load nahi hui. Please wait and try again.");
      return;
    }
    if (interviewPrice.finalPrice > 0 && !interviewDuration) {
      toast.error("Interview Material ki admin access duration nahi mili. Payment start nahi ki gayi.");
      return;
    }
    setShowPaymentSummary(true);
  };

  const makeValidatedPdfUrl = async (blobLike) => {
    const blob = blobLike instanceof Blob ? blobLike : new Blob([blobLike]);
    const header = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    const signature = new TextDecoder().decode(header);
    if (signature !== "%PDF-") {
      const body = await blob.text();
      let message = "Server se valid PDF data nahi mili.";
      try { message = JSON.parse(body)?.message || message; } catch { /* not JSON */ }
      throw new Error(message);
    }
    return URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
  };

  // Free sample preview: first uploaded Interview Material PDF, with only
  // its first two pages visible. Remaining pages are replaced by locked pages.
  const handleInterviewSamplePreview = async () => {
    setSampleLoading(true);
    try {
      const listResponse = await axios.get(
        `${API_BASE}/api/admin/public/interview-pdfs`,
        { timeout: 15000 }
      );
      const materials = Array.isArray(listResponse?.data)
        ? listResponse.data
        : Array.isArray(listResponse?.data?.data)
          ? listResponse.data.data
          : Array.isArray(listResponse?.data?.pdfs)
            ? listResponse.data.pdfs
            : [];
      // The public list is already ordered newest-first; use the first item
      // exactly as it appears in the Interview Prep PDF list.
      const firstMaterial = materials[0];
      if (!firstMaterial?._id) {
        throw new Error("Abhi Interview Material ka sample available nahi hai.");
      }

      const response = await axios.get(
        `${API_BASE}/api/admin/public/sample/interview-pdf/${firstMaterial._id}`,
        { responseType: "blob", timeout: 60000, headers: { Accept: "application/pdf" } }
      );
      const url = await makeValidatedPdfUrl(response.data);
      setSamplePreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return url;
      });
    } catch (err) {
      console.error("Interview sample preview error:", err);
      let message = err?.message || "Sample preview open nahi ho paaya.";
      if (err?.response?.data instanceof Blob) {
        try { message = JSON.parse(await err.response.data.text())?.message || message; } catch { /* keep fallback */ }
      } else {
        message = err?.response?.data?.message || message;
      }
      toast.error(message);
    } finally {
      setSampleLoading(false);
    }
  };

  const closeInterviewSamplePreview = () => {
    setSamplePreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
  };

  const closeProtectedPreview = () => {
    setProtectedPreview((current) => {
      if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
      return null;
    });
  };

  const cancelFileDownload = () => {
    downloadAbortControllerRef.current?.abort();
    downloadAbortControllerRef.current = null;
    setDownloadState(null);
    toast("Download cancelled.");
  };

  useEffect(() => () => {
    downloadAbortControllerRef.current?.abort();
    if (protectedPreview?.url?.startsWith("blob:")) URL.revokeObjectURL(protectedPreview.url);
  }, [protectedPreview]);

  useEffect(() => () => {
    if (samplePreviewUrl) URL.revokeObjectURL(samplePreviewUrl);
  }, [samplePreviewUrl]);

  const fetchProtectedFile = async (item, mode) => {
    if (!item?._id) {
      toast.error("Invalid document");
      return;
    }
    if (!getUserToken()) {
      toast.error("File access ke liye pehle login karo.");
      return;
    }

    const fallbackName = item.fileName || item.originalName || item.title || "interview-material";
    if (mode === "preview") setLoadingItemId(item._id);

    const controller = mode === "download" ? new AbortController() : null;
    if (controller) {
      downloadAbortControllerRef.current = controller;
      setDownloadState({ itemId: item._id, fileName: fallbackName, progress: 0, loaded: 0, total: 0 });
    }

    try {
      // PDFs retain PDF.js range loading; all other formats are fetched as blobs.
      if (mode === "preview" && getPreviewKind(item.mimeType || item.contentType || "", fallbackName) === "pdf") {
        setProtectedPreview({
          url: `${API_BASE}/api/admin/public/preview/interview-pdf/${item._id}`,
          kind: "pdf",
          name: fallbackName,
          title: item.title || fallbackName,
        });
        toast.success("PDF preview ready");
        return;
      }

      const response = await axios.get(
        `${API_BASE}/api/admin/public/download/interview-pdf/${item._id}`,
        {
          headers: getAuthHeaders(),
          responseType: "blob",
          timeout: 0,
          signal: controller?.signal,
          onDownloadProgress: mode === "download" ? (event) => {
            const loaded = Number(event.loaded || 0);
            const total = Number(event.total || 0);
            setDownloadState((current) => current ? {
              ...current,
              loaded,
              total,
              progress: total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0,
            } : current);
          } : undefined,
        }
      );

      const mime = response.headers?.["content-type"] || item.mimeType || item.contentType || "application/octet-stream";
      const disposition = response.headers?.["content-disposition"] || "";
      const encodedName = disposition.match(/filename\\*=UTF-8''([^;]+)/i)?.[1];
      const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
      let fileName = fallbackName;
      try {
        if (encodedName) fileName = decodeURIComponent(encodedName);
        else if (plainName) fileName = plainName;
      } catch { /* keep fallback filename */ }

      const blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: mime });
      const objectUrl = URL.createObjectURL(blob);

      if (mode === "preview") {
        setProtectedPreview({
          url: objectUrl,
          blob,
          kind: getPreviewKind(mime, fileName),
          name: fileName,
          title: item.title || fileName,
        });
        toast.success("File preview ready");
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
        toast.success("Download started!");
      }
    } catch (err) {
      if (axios.isCancel(err) || err?.code === "ERR_CANCELED" || err?.name === "CanceledError" || controller?.signal.aborted) return;
      console.error(`Interview material ${mode} error:`, err);
      const status = err?.response?.status;
      if (status === 401) toast.error("Session expire ho gaya. Dobara login karo.");
      else if (status === 403) toast.error("Pehle Interview Material ka payment complete karo.");
      else {
        let message = err?.response?.data?.message || "File open nahi ho paayi.";
        if (err?.response?.data instanceof Blob) {
          try { message = JSON.parse(await err.response.data.text())?.message || message; } catch { /* keep fallback */ }
        }
        toast.error(message);
      }
    } finally {
      if (controller && downloadAbortControllerRef.current === controller) {
        downloadAbortControllerRef.current = null;
        setDownloadState(null);
      }
      if (mode === "preview") setLoadingItemId(null);
    }
  };

  const handleView = (item) => fetchProtectedFile(item, "preview");
  const handleDownload = (item) => fetchProtectedFile(item, "download");

  /* =========================
     FETCH INTERVIEW MATERIAL PRICE
     Reads the dedicated interviewMaterial object first,
     then falls back to contentPrices for older API responses.
  ========================= */

  useEffect(() => {
    let mounted = true;

    const fetchInterviewPrice = async () => {
      setPriceLoading(true);

      try {
        const res = await axios.get(`${API_BASE}/api/admin/public-price`, {
          timeout: 12000,
        });

        const data = res?.data?.data || res?.data || {};
        const durationRecords = Array.isArray(data?.contentDurations)
          ? data.contentDurations
          : [];
        const durationRecord = durationRecords.find((item) =>
          String(item?.course || "").trim().toLowerCase() === "interview material" &&
          String(item?.category || "").trim().toLowerCase() === "interview material" &&
          !String(item?.semester || "").trim() &&
          !String(item?.year || "").trim() &&
          !String(item?.language || "").trim() &&
          !String(item?.specialization || "").trim() &&
          item?.isActive !== false
        );

        const durationParts = [
          [Number(durationRecord?.durationYears || 0), "Year", "Years"],
          [Number(durationRecord?.durationMonths || 0), "Month", "Months"],
          [Number(durationRecord?.durationDays || 0), "Day", "Days"],
          [Number(durationRecord?.durationHours || 0), "Hour", "Hours"],
          [Number(durationRecord?.durationMinutes || 0), "Minute", "Minutes"],
        ];
        const formattedDuration = durationParts
          .filter(([value]) => Number.isFinite(value) && value > 0)
          .map(([value, singular, plural]) => `${value} ${value === 1 ? singular : plural}`)
          .join(" + ");

        let match = data?.interviewMaterial || null;

        // Backward-compatible fallback for older API response structure.
        if (!match) {
          const records = Array.isArray(data?.contentPrices)
            ? data.contentPrices
            : [];

          const normalize = (value) =>
            String(value || "").trim().toLowerCase().replace(/[_\\s]+/g, "-");

          const expectedKeys = [
            "interview-material|all-interview-material",
            "interview-material-all-interview-material",
            "interview-material",
            "all-interview-material",
          ].map(normalize);

          match = records.find((item) => {
            if (item?.isActive === false || item?.active === false) return false;
            const key = normalize(
              item?.contentKey || item?.key || item?.productId || item?.slug
            );
            return (
              expectedKeys.includes(key) ||
              (key.includes("interview") && key.includes("all"))
            );
          }) || null;
        }

        if (!mounted) return;
        setInterviewDuration(formattedDuration);

        if (match && match.isActive !== false && match.active !== false) {
          const rawPrice = Number(
            match.price ?? match.amount ?? match.basePrice ?? 0
          );
          const rawDiscount = Number(
            match.discount ?? match.discountPercent ?? 0
          );

          const price = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0;
          const discount = Number.isFinite(rawDiscount)
            ? Math.min(100, Math.max(0, rawDiscount))
            : 0;

          const calculatedFinal =
            Math.round(price * (1 - discount / 100) * 100) / 100;
          const suppliedFinal = Number(
            match.finalPrice ?? match.discountedPrice ?? match.salePrice
          );
          const finalPrice =
            Number.isFinite(suppliedFinal) && suppliedFinal >= 0
              ? suppliedFinal
              : calculatedFinal;

          setInterviewPrice({
            price,
            discount,
            finalPrice,
            accessType: String(match.accessType || "paid").toLowerCase(),
          });
        } else {
          setInterviewPrice(null);
        }
      } catch (err) {
        console.error("Interview material price fetch error:", err);
        if (mounted) setInterviewPrice(null);
      } finally {
        if (mounted) setPriceLoading(false);
      }
    };

    fetchInterviewPrice();
    return () => {
      mounted = false;
    };
  }, []);

  /* =========================
     FETCH INTERVIEW PDFs
  ========================= */

  useEffect(() => {
    const fetchPdfs = async () => {
      setLoading(true);
      setError("");

      try {
        const res = await axios.get(
          `${API_BASE}/api/admin/public/interview-pdfs`,
          {
            timeout: 12000,
          }
        );

        const data = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data?.pdfs)
          ? res.data.pdfs
          : [];

        setPdfs(data);
      } catch (err) {
        console.error("Interview PDFs fetch error:", err);

        setError(
          err?.response?.data?.message ||
            "PDFs load nahi ho paayi. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchPdfs();
    checkInterviewAccess();
  }, []);

  /* =========================
     FILTER PDFs
  ========================= */

  const filteredPdfs = pdfs.filter((pdf) => {
    const q = searchQuery.trim().toLowerCase();

    if (!q) return true;

    return (
      String(pdf.title || "")
        .toLowerCase()
        .includes(q) ||
      String(pdf.subtitle || pdf.description || "")
        .toLowerCase()
        .includes(q)
    );
  });

  /* =========================
     PAGE
  ========================= */

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-white via-sky-50/40 to-white">
      <div className={`min-h-screen ${
        !accessLoading && !hasAccess && showUnlockModal ? "blur-[5px] pointer-events-none select-none" : ""
      }`}>

      {/* =========================
          TOASTER
      ========================= */}

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,

          style: {
            background: "#363636",
            color: "#fff",
          },

          success: {
            duration: 3000,

            style: {
              background: "#10b981",
              color: "#fff",
            },
          },

          error: {
            duration: 4000,

            style: {
              background: "#ef4444",
              color: "#fff",
            },
          },
        }}
      />

      {/* =========================
          PREMIUM BANNER
          NAVBAR KE JUST NICHE
      ========================= */}

      <div className="w-screen bg-gradient-to-br from-[#071426] via-[#0f2847] to-[#163b57] overflow-hidden relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw]">

        <div className="relative h-[340px] sm:h-[420px] md:h-[500px] w-full overflow-hidden">

          {/* =========================
              INTERVIEW BACKGROUND IMAGE
              — niche ki side shift ki
          ========================= */}

          <div
  className="absolute inset-0 w-full h-full bg-cover bg-no-repeat"
  style={{
    backgroundImage: `url(${interviewBanner})`,
   backgroundPosition: "center 30%",  // ✅ faces visible
    backgroundSize: "cover",
  }}
/>

          {/* =========================
              IMAGE DARK OVERLAY
          ========================= */}

          <div className="absolute inset-0 bg-gradient-to-r from-[#061326]/95 via-[#071426]/65 via-55% to-[#071426]/20" />

          {/* =========================
              BOTTOM DARK OVERLAY
          ========================= */}

          <div className="absolute inset-0 bg-gradient-to-t from-[#071426]/90 via-[#071426]/15 to-transparent" />

          {/* =========================
              SOFT BLUE OVERLAY
          ========================= */}

          <div className="absolute inset-0 bg-[#0b3150]/15 mix-blend-multiply" />

          {/* =========================
              LEFT DARK AREA
          ========================= */}

          <div className="absolute left-0 top-0 h-full w-[58%] bg-gradient-to-r from-[#071426]/75 via-[#0f2847]/35 to-transparent pointer-events-none" />

          {/* =========================
              FLOATING PARTICLES
          ========================= */}

          <div className="absolute top-16 right-10 w-2 h-2 rounded-full bg-blue-400/40 animate-pulse" />

          <div
            className="absolute top-32 right-24 w-3 h-3 rounded-full bg-purple-400/30 animate-pulse"
            style={{
              animationDelay: "1s",
            }}
          />

          <div
            className="absolute bottom-24 right-16 w-1.5 h-1.5 rounded-full bg-cyan-400/40 animate-pulse"
            style={{
              animationDelay: "2s",
            }}
          />

          <div
            className="absolute top-1/2 right-40 w-2.5 h-2.5 rounded-full bg-sky-400/30 animate-pulse"
            style={{
              animationDelay: "3s",
            }}
          />

          {/* =========================
              HERO CONTENT
          ========================= */}

          <div className="relative z-20 flex items-end h-full px-4 sm:px-8 md:px-16 lg:px-24 pb-10 sm:pb-12 md:pb-16">

            <div className="max-w-3xl">

              {/* =========================
                  BADGE
              ========================= */}

              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-500/20 to-purple-500/20 backdrop-blur-sm border border-white/10 mb-4">

                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />

                <span className="text-xs font-['Inter'] font-semibold text-sky-300 tracking-widest uppercase">
                  Interview Preparation
                </span>

                <span
                  className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"
                  style={{
                    animationDelay: "0.5s",
                  }}
                />

              </div>

              {/* =========================
                  MAIN HEADING
              ========================= */}

              <h1 className="text-white font-['Space_Grotesk'] font-extrabold leading-[1.1] mb-3">

                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl block">
                  Crack Your
                </span>

                <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl block bg-gradient-to-r from-sky-400 via-cyan-400 to-purple-400 bg-clip-text text-transparent">
                  Interview
                </span>

              </h1>

              {/* =========================
                  DECORATIVE LINES
              ========================= */}

              <div className="flex items-center gap-3 mt-4 mb-4">

                <div className="h-1 w-16 bg-gradient-to-r from-sky-400 to-purple-400 rounded-full" />

                <div className="h-1 w-8 bg-gradient-to-r from-purple-400 to-cyan-400 rounded-full opacity-60" />

                <div className="h-1 w-4 bg-gradient-to-r from-cyan-400 to-sky-400 rounded-full opacity-30" />

              </div>

              {/* =========================
                  DESCRIPTION
              ========================= */}

              <p className="text-gray-300 text-sm sm:text-base md:text-lg font-['Inter'] font-light leading-relaxed max-w-2xl">
                Handpicked interview questions, model answers, tips &
                guidance — everything you need to walk into your interview
                with confidence.
              </p>

            </div>

          </div>

          {/* =========================
              BOTTOM FADE
          ========================= */}

          <div className="absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-[#f0f7ff] via-[#f0f7ff]/45 to-transparent pointer-events-none" />

        </div>

      </div>

      {/* =========================
          MAIN SECTION
      ========================= */}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-12 sm:py-16">

        {/* =========================
            SECTION HEADING
        ========================= */}

        <div className="text-center mb-10 sm:mb-14">

          {/* LABEL */}

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-sky-100 to-purple-100 mb-4">

            <BookOpen
              className="text-sky-600"
              size={16}
            />

            <span className="text-xs font-['Inter'] font-bold text-sky-700 tracking-widest uppercase">
              Study Material
            </span>

            <Sparkles
              className="text-purple-600"
              size={16}
            />

          </div>

          {/* HEADING */}

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-['Space_Grotesk'] font-extrabold text-gray-900 leading-tight mb-4">

            Interview{" "}

            <span className="bg-gradient-to-r from-sky-600 via-blue-600 to-purple-600 bg-clip-text text-transparent">
              Preparation PDFs
            </span>

          </h2>

          {/* LINE */}

          <div className="w-24 h-1.5 bg-gradient-to-r from-sky-500 via-blue-500 to-purple-500 mx-auto rounded-full mb-4" />

          {/* DESCRIPTION */}

          <p className="text-gray-500 text-sm sm:text-base font-['Inter'] max-w-2xl mx-auto">
            Browse all interview preparation PDFs uploaded by our team.
          </p>

        </div>

        {/* =========================
            SEARCH
        ========================= */}

        {!loading && pdfs.length > 0 && (
          <div className="max-w-xl mx-auto mb-10">

            <div className="relative">

              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(e.target.value)
                }
                placeholder="Search PDFs by title or topic..."
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-gray-800 font-['Inter'] text-sm outline-none transition-all focus:border-sky-400 focus:ring-4 focus:ring-sky-50"
              />

            </div>

          </div>
        )}

        {/* =========================
            LOADING
        ========================= */}

        {loading && (
          <div className="text-center py-20">

            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-sky-50 to-purple-50 flex items-center justify-center mx-auto mb-5 shadow-lg">

              <Loader2
                size={36}
                className="text-sky-500 animate-spin"
              />

            </div>

            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">
              Loading PDFs...
            </h3>

            <p className="font-['Inter'] text-gray-400 mt-2 text-sm">
              Fetching interview preparation materials...
            </p>

          </div>
        )}

        {/* =========================
            ERROR
        ========================= */}

        {!loading && error && (
          <div className="text-center py-16">

            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-rose-100 to-pink-100 flex items-center justify-center mx-auto mb-4 shadow-inner">

              <FileText
                className="text-rose-400"
                size={44}
              />

            </div>

            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">
              Failed to Load PDFs
            </h3>

            <p className="font-['Inter'] text-gray-400 mt-2 text-sm max-w-md mx-auto">
              {error}
            </p>

          </div>
        )}

        {/* =========================
            NO RESULTS
        ========================= */}

        {!loading &&
          !error &&
          filteredPdfs.length === 0 && (
            <div className="text-center py-20">

              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mx-auto mb-4 shadow-inner">

                <FileText
                  className="text-gray-400"
                  size={44}
                />

              </div>

              <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-700">

                {pdfs.length === 0
                  ? "No PDFs Available Yet"
                  : "No Results Found"}

              </h3>

              <p className="font-['Inter'] text-gray-400 mt-2 text-sm max-w-md mx-auto">

                {pdfs.length === 0
                  ? "Admin hasn't uploaded any interview preparation PDFs yet. Please check back soon."
                  : "Try searching with a different keyword."}

              </p>

            </div>
          )}

        {/* =========================
            PDF CARDS
        ========================= */}

        {!loading &&
          !error &&
          filteredPdfs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

              {filteredPdfs.map((item, index) => (

                <div
                  key={item._id || index}
                  className="group relative bg-white rounded-3xl border border-gray-100 shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 overflow-hidden"
                  style={{
                    animationDelay: `${index * 0.05}s`,
                  }}
                >

                  {/* TOP LINE */}

                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 via-blue-500 to-purple-500" />

                  <div className="p-6 sm:p-7">

                    {/* ICON */}

                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-purple-600 flex items-center justify-center shadow-lg mb-5 group-hover:scale-110 transition-transform duration-300">

                      <FileText
                        className="text-white"
                        size={26}
                      />

                    </div>

                    {/* TITLE */}

                    <h3 className="text-lg sm:text-xl font-['Space_Grotesk'] font-extrabold text-gray-900 mb-2 line-clamp-2 leading-tight">
                      {item.title || "Untitled PDF"}
                    </h3>

                    {/* DESCRIPTION */}

                    {(item.subtitle ||
                      item.description) && (
                      <p className="text-sm font-['Inter'] text-gray-500 leading-relaxed mb-5 line-clamp-3">
                        {item.subtitle ||
                          item.description}
                      </p>
                    )}

                    {/* FILE INFO */}

                    {item.fileSize && (
                      <div className="flex items-center gap-2 mb-4">

                        <span className="text-xs font-['Inter'] font-medium text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full">
                          📄 {item.fileSize}
                        </span>

                        {item.pages && (
                          <span className="text-xs font-['Inter'] font-medium text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full">
                            {item.pages} pages
                          </span>
                        )}

                      </div>
                    )}

                    {/* PAYMENT-LOCKED ACTIONS */}
                    {hasAccess ? (
                      <div className="flex gap-2.5 mt-5">
                        <button
                          onClick={() => handleView(item)}
                          disabled={loadingItemId === item._id}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-['Inter'] font-semibold text-xs sm:text-sm hover:bg-gray-200 transition-colors disabled:opacity-50"
                        >
                          {loadingItemId === item._id ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />}
                          Preview
                        </button>
                        <button
                          onClick={() => handleDownload(item)}
                          disabled={loadingItemId === item._id}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-purple-600 text-white font-['Inter'] font-semibold text-xs sm:text-sm shadow-md hover:shadow-lg hover:scale-[1.03] transition-all disabled:opacity-50"
                        >
                          <Download size={15} />
                          Download
                        </button>
                      </div>
                    ) : (
                      <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-3 text-amber-700 font-['Inter'] text-xs sm:text-sm font-semibold">
                        <Lock size={15} /> Pay once to unlock Preview & Download
                      </div>
                    )}

                  </div>

                  {/* BOTTOM HOVER LINE */}

                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 via-blue-500 to-purple-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left" />

                </div>

              ))}

            </div>
          )}

      </div>
      </div>

      {!accessLoading && !hasAccess && showUnlockModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/35 backdrop-blur-md px-4">
          <div className="relative w-full max-w-md rounded-3xl border border-white/60 bg-white/95 p-7 sm:p-9 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => { window.location.href = "/"; }}
              aria-label="Return to home page"
              title="Back to Home"
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              <X size={20} />
            </button>

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-purple-600 shadow-lg shadow-sky-200">
              <Lock className="text-white" size={30} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-['Space_Grotesk'] font-extrabold text-slate-900">
              Unlock Interview Material
            </h2>

            <div className="mt-6 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-purple-50 px-5 py-4">
             
              {priceLoading ? (
                <div className="mt-2 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
                  <Loader2 size={16} className="animate-spin" />
                  Loading price...
                </div>
              ) : interviewPrice ? (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  {interviewPrice.discount > 0 && interviewPrice.price > interviewPrice.finalPrice && (
                    <span className="text-base font-semibold text-slate-400 line-through">
                      ₹{interviewPrice.price.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="text-3xl font-extrabold text-slate-900">
                    {interviewPrice.finalPrice <= 0
                      ? "FREE"
                      : `₹${interviewPrice.finalPrice.toLocaleString("en-IN")}`}
                  </span>
                  {interviewPrice.discount > 0 && interviewPrice.price > interviewPrice.finalPrice && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      {interviewPrice.discount}% OFF
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm font-semibold text-slate-600">
                  Price unavailable
                </p>
              )}
              
            </div>

            {!priceLoading && interviewPrice && (
              <p className="mt-3 text-xs sm:text-sm text-slate-500">
                <span className="font-semibold text-slate-700">Access duration:</span>{" "}
                {interviewPrice.finalPrice <= 0
                  ? "Free access"
                  : interviewDuration || "Duration not configured"}
              </p>
            )}

            <button
              type="button"
              onClick={handleBuyInterviewMaterial}
              disabled={buying}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-purple-600 px-6 py-4 text-base font-['Inter'] font-bold text-white shadow-lg shadow-sky-200 transition-all hover:scale-[1.02] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
            >
              {buying ? <Loader2 size={20} className="animate-spin" /> : <Unlock size={20} />}
              {buying ? "Please wait..." : "Unlock All PDFs"}
            </button>
            <button
              type="button"
              onClick={handleInterviewSamplePreview}
              disabled={sampleLoading}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-6 py-3 text-sm font-['Inter'] font-bold text-sky-700 shadow-sm transition-all hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sampleLoading ? <Loader2 size={18} className="animate-spin" /> : <Eye size={18} />}
              {sampleLoading ? "Loading Sample..." : "Preview Sample"}
            </button>
            <p className="mt-3 text-xs text-slate-400">
              Secure one-time payment · All PDFs unlock after verification
            </p>
          </div>
        </div>
      )}

      {samplePreviewUrl && (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5">
          <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
              <div>
                <h3 className="font-bold text-gray-900">Interview Material — Sample Preview</h3>
                <p className="text-xs text-gray-500">First 2 pages are visible; remaining pages are locked</p>
              </div>
              <button type="button" onClick={closeInterviewSamplePreview} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close sample preview">
                <X size={21} />
              </button>
            </div>
            <PdfCanvasPreview url={samplePreviewUrl} />
          </div>
        </div>
      )}

      {protectedPreview?.url && (
        <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-slate-950/80 p-2 sm:p-5">
          <div className="flex h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate font-bold text-gray-900">{protectedPreview.title}</h3>
                <p className="text-xs text-gray-500">{protectedPreview.name || "File"} · {String(protectedPreview.kind || "file").toUpperCase()} preview</p>
              </div>
              <button type="button" onClick={closeProtectedPreview} className="shrink-0 rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close file preview"><X size={21} /></button>
            </div>
            <UniversalFilePreview file={protectedPreview} />
          </div>
        </div>
      )}

      {downloadState && (
        <div className="fixed bottom-4 right-4 z-[10010] w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800">Downloading {downloadState.fileName}</p>
              <p className="text-xs text-slate-500">
                {downloadState.total > 0
                  ? `${downloadState.progress}% · ${(downloadState.loaded / 1048576).toFixed(1)} / ${(downloadState.total / 1048576).toFixed(1)} MB`
                  : `${(downloadState.loaded / 1048576).toFixed(1)} MB downloaded`}
              </p>
            </div>
            <button type="button" onClick={cancelFileDownload} className="shrink-0 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50">Cancel</button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-purple-600 transition-all" style={{ width: downloadState.total > 0 ? `${downloadState.progress}%` : "35%" }} />
          </div>
        </div>
      )}

      {showPaymentSummary && interviewPrice && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-left">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-600">Payment Summary</p>
                <h3 className="mt-1 text-xl font-extrabold text-gray-900">Confirm Purchase</h3>
                <p className="mt-1 text-sm text-gray-500">Complete Interview Material Access</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentSummary(false)}
                className="rounded-full px-3 py-1 text-xl text-gray-500 hover:bg-gray-100"
                aria-label="Close payment summary"
              >
                ×
              </button>
            </div>

            <div className="space-y-3 rounded-xl bg-gray-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Original Price</span>
                <span className={interviewPrice.discount > 0 ? "font-semibold text-gray-500 line-through" : "font-semibold text-gray-800"}>
                  ₹{interviewPrice.price.toFixed(2)}
                </span>
              </div>
              {interviewPrice.discount > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Discount</span>
                  <span className="font-semibold text-emerald-600">{interviewPrice.discount}% OFF</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-gray-200 pt-3">
                <span className="font-bold text-gray-800">Final Payable</span>
                <span className="text-2xl font-extrabold text-purple-700">
                  {interviewPrice.finalPrice <= 0 ? "FREE" : `₹${interviewPrice.finalPrice.toFixed(2)}`}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Access duration: {interviewPrice.finalPrice <= 0 ? "Free access" : interviewDuration + " after successful payment verification."}
              </p>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowPaymentSummary(false)}
                className="flex-1 rounded-xl border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={buying}
                onClick={() => {
                  setShowPaymentSummary(false);
                  startInterviewPayment();
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 font-bold text-white shadow-lg hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60"
              >
                {buying ? "Please wait..." : interviewPrice.finalPrice <= 0 ? "Continue" : "Continue to Pay"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );



  
};

export default InterviewPrep;