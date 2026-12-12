import { useState, useEffect } from "react";
import axios from "axios";
import AdminSidebar from "./AdminSidebar";
import AdminNavbar from "./navbar";
import UsersComponent from "./user";
import AdminProfile from "./AdminProfile";
import AdminNotice from "./AdminNotice";
import {
  FileText,
  CreditCard,
  Video,
  BookOpen,
  Users,
  Activity,
  GraduationCap,
  Brain,
  X,
  PlayCircle,
  Calendar,
  DollarSign,
  Clock,
  TrendingUp,
  TrendingDown,
  Download,
  Eye,
  Star,
  Zap,
  Award,
  BarChart3,
  Sparkles,
  ShoppingCart,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  TrendingUp as TrendingUpIcon,
  Edit,
  Save,
  Upload,
  Plus,
  Trash2,
  Layers,
  CheckCircle,
  ArrowRight,
  Trash,
  Pencil,
  Briefcase,
  MessageSquare,
  Loader2,
  Send,
  Mail,
  Crown,
  Tag,
  Percent,
  Coins,
  Package,
  SlidersHorizontal,
  Info,
  ChevronDown,
  Check,
  IndianRupee,
  Gift,
  BadgePercent,
  Boxes,
  Settings2,
} from "lucide-react";

const API_URL = "https://api.pharmaverse.co.in/api/admin";

// ========== COURSE CONFIG ==========
const COURSE_CONFIG = {
  "B.Pharm": {
    type: "semester",
    options: [
      { value: "1", label: "Semester 1" },
      { value: "2", label: "Semester 2" },
      { value: "3", label: "Semester 3" },
      { value: "4", label: "Semester 4" },
      { value: "5", label: "Semester 5" },
      { value: "6", label: "Semester 6" },
      { value: "7", label: "Semester 7" },
      { value: "8", label: "Semester 8" }
    ],
    showLanguage: false,
    showMPharmBranch: false
  },
  "D.Pharm": {
    type: "year",
    options: [
      { value: "1", label: "1st Year" },
      { value: "2", label: "2nd Year" }
    ],
    showLanguage: true,
    languageOptions: [
      { value: "hindi", label: "हिंदी (Hindi)" },
      { value: "english", label: "English" }
    ],
    showMPharmBranch: false
  },
  "M.Pharm": {
    type: "semester",
    options: [
      { value: "1", label: "Semester 1" },
      { value: "2", label: "Semester 2" },
      { value: "3", label: "Semester 3" },
      { value: "4", label: "Semester 4" }
    ],
    showLanguage: false,
    showMPharmBranch: true
  },
  "Pharm.D": {
    type: "year",
    options: [
      { value: "1", label: "1st Year" },
      { value: "2", label: "2nd Year" },
      { value: "3", label: "3rd Year" },
      { value: "4", label: "4th Year" },
      { value: "5", label: "5th Year" }
    ],
    showLanguage: false,
    showMPharmBranch: false
  },
  "PhD": {
    type: "semester",
    options: [
      { value: "1", label: "Semester 1" },
      { value: "2", label: "Semester 2" },
      { value: "3", label: "Semester 3" },
      { value: "4", label: "Semester 4" },
      { value: "5", label: "Semester 5" },
      { value: "6", label: "Semester 6" }
    ],
    showLanguage: false,
    showMPharmBranch: false
  }
};

// Interview Material has its own one-time price card below; it appears here
// only in the separate access-duration editor.
const DURATION_COURSE_CONFIG = {
  ...COURSE_CONFIG,
  "Interview Material": {
    type: "global",
    options: [{ value: "all", label: "All Materials" }],
    showLanguage: false,
    showMPharmBranch: false
  }
};

const MPHARM_BRANCHES = [
  { value: "Pharmaceutics", label: "Pharmaceutics" },
  { value: "Pharmacology", label: "Pharmacology" },
  { value: "Pharmaceutical Chemistry", label: "Pharmaceutical Chemistry" },
  { value: "Pharmacognosy", label: "Pharmacognosy" },
  { value: "Regulatory Affairs", label: "Regulatory Affairs" }
];

const BPHARM_SUBJECTS = {
  1: [
    "Basics of Python Programming for Pharmaceutical Sciences",
    "General Pharmacy",
    "Healthcare Psychology and Communication Skills",
    "Human Anatomy, Physiology and Pathophysiology I",
    "Introduction to Pharmacognosy",
    "Pharmaceutical Inorganic and Analytical Chemistry"
  ],
  2: [
    "Applied Biostatistics and Data Analytics for Pharmaceutical Sciences",
    "Biochemistry",
    "Human Anatomy, Physiology and Pathophysiology II",
    "Pharmaceutical Organic Chemistry",
    "Pharmacognosy and Phytochemistry",
    "Physical Pharmaceutics"
  ],
  3: [
    "Introduction to Machine Learning in Pharmaceutical Sciences",
    "Environmental Sciences",
    "Ethics and Universal Human Values",
    "General Pharmacology",
    "Heterocyclic Compounds and Stereochemistry",
    "Pharmaceutical Dosage Forms I",
    "Pharmaceutical Engineering",
    "Pharmaceutical Microbiology"
  ],
  4: [
    "Herbal Drug Technology",
    "Medicinal Chemistry",
    "Pharmaceutical Biotechnology",
    "Social Pharmacy and Public Health",
    "Systemic Pharmacology I"
  ],
  5: [
    "Biomedicinal Chemistry",
    "Industrial Pharmacognosy",
    "Innovation and Startup Ecosystem",
    "Pharmaceutical Dosage Form II",
    "Pharmaceutical Quality Assurance",
    "Systemic Pharmacology II"
  ],
  6: [
    "Advanced Pharmacognosy",
    "Biopharmaceutics and Pharmacokinetics",
    "Intellectual Property Rights",
    "AI Applications in Pharmaceutical Sciences",
    "Pharmaceutical Analysis",
    "Pharmaceutical Jurisprudence",
    "Green Chemistry",
    "Materiovigilance and Hemovigilance",
    "Scientific Writing",
    "Drug Store and Business Management",
    "Career Building in Cultivation of Medicinal Plants",
    "Active Pharmaceutical Ingredients"
  ],
  7: [
    "Biostatistics Research Methodology",
    "Cosmetics and Cosmeceuticals",
    "AI in Clinical Applications",
    "Modern Analytical Techniques",
    "Pharmacovigilance",
    "Pharmacy Practice",
    "Regulatory Affairs",
    "Current Good Manufacturing Practices (cGMP)",
    "Pharmaceutical Automation",
    "Modern Techniques in Cellular Biology",
    "Medical Devices",
    "Transformation of Food Waste into Medicinal Products",
    "Biosimilars, Vaccines & Macromolecules"
  ],
  8: [
    "Ethical Considerations and Translational Applications of AI in Pharmacy",
    "Clinical Pharmacotherapeutics",
    "Industrial Pharmacy and Facility Design",
    "Pharmaceutical Management",
    "Sterile Dosage Forms and Novel Drug Delivery System",
    "Pharmaceutical Packaging",
    "Supply Chain Management",
    "Industrial Safety and Waste Management",
    "Traditional Healing Practices of India",
    "Futuristic Pharma through AR/VR: Pharma 4.0",
    "Herbal Cosmetics for Industry Perspective"
  ]
};

const DPHARM_SUBJECTS = {
  1: [
    "Pharmaceutics",
    "Pharmaceutical Chemistry",
    "Pharmacognosy",
    "Human Anatomy & Physiology",
    "Social Pharmacy"
  ],
  2: [
    "Pharmacology",
    "Community Pharmacy & Management",
    "Biochemistry & Clinical Pathology",
    "Pharmacotherapeutics",
    "Hospital & Clinical Pharmacy",
    "Pharmacy Law & Ethics"
  ]
};

const MPHARM_SUBJECTS = {
  "Pharmaceutics": {
    1: [
      "Modern Pharmaceutical Analytical Techniques",
      "Drug Delivery System",
      "Modern Pharmaceutics",
      "Regulatory Affair"
    ],
    2: [
      "Molecular Pharmaceutics (Nano Tech and Targeted DDS)",
      "Advanced Biopharmaceutics & Pharmacokinetics",
      "Computer Aided Drug Delivery System",
      "Cosmetic and Cosmeceuticals"
    ],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"]
  },
  "Pharmacology": {
    1: [
      "Modern Pharmaceutical Analytical Techniques",
      "Advanced Pharmacology-I",
      "Pharmacological and Toxicological Screening Methods-I",
      "Cellular and Molecular Pharmacology"
    ],
    2: [
      "Advanced Pharmacology-II",
      "Pharmacological and Toxicological Screening Methods-II",
      "Principles of Drug Discovery",
      "Experimental Pharmacology Practical-II"
    ],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"]
  },
  "Pharmaceutical Chemistry": {
    1: [
      "Modern Pharmaceutical Analytical Techniques",
      "Advanced Organic Chemistry-I",
      "Advanced Medicinal Chemistry",
      "Chemistry of Natural Products"
    ],
    2: [
      "Advanced Spectral Analysis",
      "Advanced Organic Chemistry-II",
      "Computer Aided Drug Design",
      "Pharmaceutical Process Chemistry"
    ],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"]
  },
  "Pharmacognosy": {
    1: [
      "Modern Pharmaceutical Analytical Techniques",
      "Advanced Pharmacognosy-I",
      "Phytochemistry",
      "Industrial Pharmacognostical Technology"
    ],
    2: [
      "Medicinal Biotechnology",
      "Advanced Pharmacognosy-II",
      "Indian System of Medicine",
      "Herbal Cosmetics"
    ],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"]
  },
  "Regulatory Affairs": {
    1: [
      "Good Regulatory Practices",
      "Documentation and Regulatory Writing",
      "Clinical Research Regulations",
      "Regulations and Legislation for Drugs & Cosmetics, Medical Devices, Biologicals & Herbals, and Food & Nutraceuticals in India and Intellectual Property Rights"
    ],
    2: [
      "Regulatory Aspects of Drugs & Cosmetics",
      "Regulatory Aspects of Herbal & Biologicals",
      "Regulatory Aspects of Medical Devices",
      "Regulatory Aspects of Food & Nutraceuticals"
    ],
    3: ["Research Methodology & Biostatistics", "Research Work"],
    4: ["Research Work"]
  }
};

const PHARMD_SUBJECTS = {
  1: [
    "Human Anatomy & Physiology",
    "Pharmaceutics-I",
    "Medicinal Biochemistry",
    "Pharmaceutical Organic Chemistry",
    "Pharmaceutical Inorganic Chemistry",
    "Remedial Mathematics / Biology"
  ],
  2: [
    "Pathophysiology",
    "Pharmaceutical Microbiology",
    "Pharmacognosy & Phytopharmaceuticals",
    "Pharmacology-I",
    "Community Pharmacy",
    "Pharmacotherapeutics-I"
  ],
  3: [
    "Pharmacology-II",
    "Pharmaceutical Analysis",
    "Pharmacotherapeutics-II",
    "Pharmaceutical Jurisprudence",
    "Medicinal Chemistry",
    "Pharmaceutical Formulations"
  ],
  4: [
    "Pharmacotherapeutics-III",
    "Hospital Pharmacy",
    "Clinical Pharmacy",
    "Biostatistics & Research Methodology",
    "Biopharmaceutics & Pharmacokinetics",
    "Clinical Toxicology"
  ],
  5: [
    "Clinical Research",
    "Pharmacoepidemiology",
    "Pharmacoeconomics",
    "Clinical Pharmacokinetics",
    "Clerkship",
    "Project Work"
  ]
};

const PHD_SUBJECTS = {
  1: [
    "Research Methodology",
    "Advanced Pharmaceutical Sciences",
    "Pharmaceutical Analysis",
    "Biostatistics",
    "Scientific Writing"
  ],
  2: [
    "Advanced Pharmacology",
    "Pharmaceutical Technology",
    "Pharmaceutical Chemistry",
    "Pharmacognosy",
    "Pharmaceutical Management"
  ],
  3: [
    "Clinical Research",
    "Pharmaceutical Biotechnology",
    "Pharmaceutical Quality",
    "Pharmaceutical Marketing",
    "Pharmaceutical Ethics"
  ],
  4: [
    "Pharmaceutical Nanotechnology",
    "Pharmaceutical Informatics",
    "Pharmaceutical Policy",
    "Pharmaceutical Leadership",
    "Pharmaceutical Innovation"
  ],
  5: [
    "Advanced Research Methods",
    "Pharmaceutical Sustainability",
    "Pharmaceutical Entrepreneurship",
    "Pharmaceutical Regulations",
    "Pharmaceutical Practice"
  ],
  6: [
    "Pharmaceutical Thesis",
    "Pharmaceutical Defense",
    "Pharmaceutical Publication",
    "Pharmaceutical Presentation",
    "Pharmaceutical Collaboration"
  ]
};

const getCourseOptions = (course) => {
  return COURSE_CONFIG[course] || { ...COURSE_CONFIG["B.Pharm"], showLanguage: false, showMPharmBranch: false };
};

const MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB for every content category
const MAX_DIRECT_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
const MAX_INTERVIEW_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
const INTERVIEW_CHUNK_SIZE = 32 * 1024 * 1024; // Must match backend chunk size
const ADMIN_CHUNK_SIZE = 32 * 1024 * 1024; // Must match backend admin.js
const UPLOAD_CONCURRENCY = 4;


// Upload chunks concurrently instead of waiting for each request one-by-one.
// Progress includes bytes sent by active chunks and fully completed chunks.
const uploadFileChunksParallel = async ({
  file,
  chunkSize,
  concurrency = 4,
  uploadUrl,
  headers,
  onProgress,
}) => {
  const totalChunks = Math.ceil(file.size / chunkSize);
  let nextIndex = 0;
  let completedBytes = 0;
  const activeBytes = new Map();

  const updateProgress = () => {
    let activeTotal = 0;
    for (const bytes of activeBytes.values()) activeTotal += bytes;
    const percent = Math.round(((completedBytes + activeTotal) / file.size) * 100);
    onProgress?.(Math.min(99, percent));
  };

  const worker = async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= totalChunks) return;

      const start = index * chunkSize;
      const chunk = file.slice(start, Math.min(file.size, start + chunkSize));
      let lastError = null;
      let uploaded = false;

      for (let attempt = 1; attempt <= 3 && !uploaded; attempt += 1) {
        try {
          // New FormData per attempt avoids retrying a consumed request body.
          const formData = new FormData();
          formData.append('chunk', chunk, `${file.name}.part-${index}`);
          await axios.put(`${uploadUrl}/${index}`, formData, {
            headers,
            timeout: 0,
            onUploadProgress: (event) => {
              activeBytes.set(index, Math.min(event.loaded || 0, chunk.size));
              updateProgress();
            },
          });
          uploaded = true;
          completedBytes += chunk.size;
          activeBytes.delete(index);
          updateProgress();
        } catch (error) {
          lastError = error;
          activeBytes.delete(index);
          updateProgress();
          if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
        }
      }

      if (!uploaded) throw lastError || new Error(`Chunk ${index + 1} upload failed`);
    }
  };

  const workerCount = Math.min(Math.max(1, concurrency), totalChunks);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  onProgress?.(99);
  return totalChunks;
};


// Reusable circular upload progress indicator (used in branch uploads + Interview Material).
const CircularUploadProgress = ({ progress = 0, title = "Uploading file", subtitle = "Please wait while your file is being uploaded." }) => {
  const safeProgress = Math.max(0, Math.min(100, Number(progress) || 0));
  return (
    <div className="mb-6 rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
        <div
          className="relative h-24 w-24 shrink-0 rounded-full grid place-items-center"
          style={{ background: `conic-gradient(#2563eb ${safeProgress * 3.6}deg, #dbeafe 0deg)` }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={safeProgress}
          aria-label={`${safeProgress}% uploaded`}
        >
          <div className="h-[76px] w-[76px] rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
            <span className="text-2xl font-extrabold text-blue-700 tabular-nums">{safeProgress}%</span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-gray-400">Uploaded</span>
          </div>
        </div>
        <div className="text-center sm:text-left min-w-0 flex-1">
          <p className="font-bold text-gray-800">{title}</p>
          <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-all duration-200"
              style={{ width: `${safeProgress}%` }}
            />
          </div>
          <p className="text-xs font-semibold text-blue-700 mt-2">
            {safeProgress >= 100 ? "Upload complete" : "Please keep this page open until upload completes."}
          </p>
        </div>
      </div>
    </div>
  );
};

// ===================================================================
// ================== INTERVIEW MATERIAL COMPONENT ===================
// ===================================================================
const InterviewMaterial = () => {
  const [form, setForm] = useState({ title: "", description: "", file: null });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  const getToken = () => localStorage.getItem("adminToken");

  const fetchMaterials = async () => {
    try {
      const token = getToken();
      if (!token) return;
      const res = await axios.get(`${API_URL}/interview-materials`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = res.data?.data || res.data || [];
      setMaterials(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch interview materials error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
  }, []);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_INTERVIEW_FILE_SIZE) {
      alert("❌ File 5GB se badi hai. Maximum 5GB file choose karo.");
      e.target.value = "";
      return;
    }
    setForm((p) => ({ ...p, file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title.trim()) return alert("Title daalo");
    if (!form.description.trim()) return alert("Description daalo");
    if (!form.file) return alert("File choose karo");

    setUploading(true);
    setProgress(0);

    try {
      const token = getToken();
      if (!token) {
        alert("Login karo pehle");
        setUploading(false);
        return;
      }

      // Start a server-side upload session. Each request carries only 10MB,
      // so large files do not hit Nginx's single-request body-size limit.
      const totalChunks = Math.ceil(form.file.size / INTERVIEW_CHUNK_SIZE);
      const startRes = await axios.post(
        `${API_URL}/interview-materials/chunks/start`,
        {
          title: form.title.trim(),
          description: form.description.trim(),
          fileName: form.file.name,
          fileType: form.file.type || "application/octet-stream",
          fileSize: form.file.size,
          totalChunks,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const uploadId = startRes.data?.uploadId;
      if (!uploadId) throw new Error("Server upload session create nahi hua.");

      try {
        await uploadFileChunksParallel({
          file: form.file,
          chunkSize: INTERVIEW_CHUNK_SIZE,
          concurrency: UPLOAD_CONCURRENCY,
          uploadUrl: `${API_URL}/interview-materials/chunks/${uploadId}`,
          headers: { Authorization: `Bearer ${token}` },
          onProgress: setProgress,
        });

        const completeRes = await axios.post(
          `${API_URL}/interview-materials/chunks/${uploadId}/complete`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (completeRes.data?.success === false) {
          throw new Error(completeRes.data?.message || "Upload complete nahi hua.");
        }
      } catch (uploadError) {
        // Remove incomplete chunks on any chunk/assembly failure.
        await axios.delete(`${API_URL}/interview-materials/chunks/${uploadId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
        throw uploadError;
      }

      setProgress(100);
      alert("✅ Interview Material upload ho gaya!");
      setForm({ title: "", description: "", file: null });
      const fileInput = document.getElementById("interview-file-input");
      if (fileInput) fileInput.value = "";
      await fetchMaterials();
    } catch (err) {
      alert("❌ Upload failed: " + (err.response?.data?.message || err.message));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete karna hai?")) return;
    try {
      const token = getToken();
      await axios.delete(`${API_URL}/interview-materials/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("✅ Delete ho gaya");
      fetchMaterials();
    } catch (err) {
      alert("❌ Delete failed: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="animate-fadeIn">
      <div className="mb-8">
        <h2 className="text-3xl sm:text-4xl font-['Space_Grotesk'] font-extrabold text-gray-900">
          <span className="bg-gradient-to-r from-violet-500 to-purple-600 bg-clip-text text-transparent">
            Interview Material
          </span>
        </h2>
        <p className="text-gray-500 font-['Inter'] text-sm mt-2">
          Upload interview prep files (PDF, DOC, Video — max 5GB, chunked upload)
        </p>
      </div>

      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-6 sm:p-8 mb-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-sm font-['Inter'] font-bold text-gray-800 block mb-2">
              Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Pharma Interview Q&A"
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-gray-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-50 outline-none font-['Inter'] text-sm"
            />
          </div>

          <div>
            <label className="text-sm font-['Inter'] font-bold text-gray-800 block mb-2">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short description..."
              rows={3}
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-gray-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-50 outline-none font-['Inter'] text-sm resize-none"
            />
          </div>

          <div>
            <label className="text-sm font-['Inter'] font-bold text-gray-800 block mb-2">
              File (max 5GB)
            </label>
            <div className="relative">
              <input
                id="interview-file-input"
                type="file"
                onChange={handleFile}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.mp4,.mkv,.mov,.zip,.rar"
              />
              <div
                className={`p-6 border-2 border-dashed rounded-2xl text-center transition-all ${
                  form.file
                    ? "border-emerald-300 bg-emerald-50/60"
                    : "border-gray-300 bg-gray-50/60 hover:border-violet-400 hover:bg-violet-50/50"
                }`}
              >
                <div
                  className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-2 ${
                    form.file
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-white text-violet-500 shadow-sm"
                  }`}
                >
                  {form.file ? <CheckCircle size={25} /> : <Upload size={25} />}
                </div>
                <p className="font-['Inter'] text-sm text-gray-700 font-medium">
                  {form.file ? (
                    <span className="text-emerald-700 font-bold break-all">
                      {form.file.name}
                    </span>
                  ) : (
                    <>
                      Click to choose file{" "}
                      <span className="text-gray-400">or drag & drop</span>
                    </>
                  )}
                </p>
                <p className="text-xs text-gray-400 font-['Inter'] mt-1">
                  PDF, DOC, PPT, Video, ZIP • Max 5GB
                </p>
              </div>
            </div>
          </div>

          {uploading && (
            <CircularUploadProgress
              progress={progress}
              title="Uploading Interview Material"
              subtitle="Your interview file is uploading in secure chunks."
            />
          )}

          <button
            type="submit"
            disabled={uploading}
            className="w-full py-4 bg-gradient-to-r from-violet-500 via-purple-600 to-indigo-600 text-white rounded-2xl font-['Inter'] font-bold text-base shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            {uploading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Uploading file...
              </>
            ) : (
              <>
                <Upload size={20} />
                Upload Interview Material
              </>
            )}
          </button>
        </form>
      </div>

      <div>
        <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Briefcase size={20} className="text-violet-600" />
          Uploaded Materials ({materials.length})
        </h3>

        {loading ? (
          <div className="text-center py-8 text-gray-400">Loading...</div>
        ) : materials.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-200">
            <div className="text-6xl mb-4">📭</div>
            <p className="text-gray-500">No interview material uploaded yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((m) => (
              <div
                key={m._id}
                className="bg-white rounded-2xl shadow-lg border border-gray-100 p-5 hover:shadow-xl transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-['Space_Grotesk'] font-bold text-gray-800 truncate">
                      {m.title}
                    </h4>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                      {m.description}
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      📄 {m.fileName} • {m.fileSize}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(m._id)}
                    className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex-shrink-0 ml-2"
                  >
                    <Trash size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ===================================================================
// ==================== ADMIN DOUBTS COMPONENT =======================
// ===================================================================
const DOUBTS_API = "https://api.pharmaverse.co.in/api/doubts";

const AdminDoubts = () => {
  const [doubts, setDoubts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState({});
  const [replying, setReplying] = useState(null);

  const token = localStorage.getItem("adminToken");

  const fetchDoubts = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${DOUBTS_API}`);
      setDoubts(Array.isArray(res?.data?.doubts) ? res.data.doubts : []);
    } catch (err) {
      console.error("Fetch doubts error:", err);
      setDoubts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoubts();
  }, []);

  const handleDeleteDoubt = async (doubtId) => {
    if (!window.confirm("Delete this doubt and all replies?")) return;
    try {
      await axios.delete(`${DOUBTS_API}/${doubtId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("✅ Doubt deleted");
      fetchDoubts();
    } catch (err) {
      alert("❌ Failed to delete: " + (err.response?.data?.message || err.message));
    }
  };

  const handleDeleteReply = async (doubtId, replyId) => {
    if (!window.confirm("Delete this reply?")) return;
    try {
      await axios.delete(`${DOUBTS_API}/${doubtId}/reply/${replyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("✅ Reply deleted");
      fetchDoubts();
    } catch (err) {
      alert("❌ Failed to delete reply: " + (err.response?.data?.message || err.message));
    }
  };

  const handleAdminReply = async (doubtId) => {
    const msg = (replyText[doubtId] || "").trim();
    if (!msg) {
      alert("Write something first");
      return;
    }

    setReplying(doubtId);
    try {
      await axios.post(
        `${DOUBTS_API}/${doubtId}/admin-reply`,
        { message: msg },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert("✅ Reply posted");
      setReplyText((prev) => ({ ...prev, [doubtId]: "" }));
      fetchDoubts();
    } catch (err) {
      alert("❌ Failed to reply: " + (err.response?.data?.message || err.message));
    } finally {
      setReplying(null);
    }
  };

  const formatTime = (date) => new Date(date).toLocaleString();

  return (
    <div className="animate-fadeIn">
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-800 flex items-center gap-3">
            <MessageSquare className="text-sky-600" size={28} />
            Doubts Management
            <span className="text-sm bg-sky-100 text-sky-700 px-3 py-1 rounded-full font-semibold">
              {doubts.length} total
            </span>
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            View, reply, and delete user doubts
          </p>
        </div>

        <button
          onClick={fetchDoubts}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border-2 border-gray-200 text-gray-700 font-semibold text-sm hover:border-sky-400 transition-all"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="text-center py-16">
          <Loader2 size={36} className="text-sky-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400 text-sm">Loading doubts...</p>
        </div>
      ) : doubts.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <MessageSquare size={48} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No doubts yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {doubts.map((doubt) => (
            <div
              key={doubt._id}
              className="bg-white rounded-2xl border border-gray-100 shadow-md overflow-hidden"
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {(doubt.userName || "A").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-800 text-sm">
                          {doubt.userName}
                        </span>
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <Clock size={11} />
                          {formatTime(doubt.createdAt)}
                        </span>
                      </div>
                      <p className="text-gray-700 text-sm whitespace-pre-wrap">
                        {doubt.question}
                      </p>
                      {doubt.userEmail && (
                        <p className="text-xs text-gray-400 mt-1 inline-flex items-center gap-1">
                          <Mail size={11} />
                          {doubt.userEmail}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteDoubt(doubt._id)}
                    className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors shrink-0"
                    title="Delete doubt"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {doubt.replies && doubt.replies.length > 0 && (
                  <div className="ml-13 pl-4 border-l-2 border-sky-100 space-y-3 mt-4">
                    {doubt.replies.map((reply) => (
                      <div
                        key={reply._id}
                        className={`flex items-start justify-between gap-3 rounded-xl p-3 ${
                          reply.isAdmin
                            ? "bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-100"
                            : "bg-gray-50/60"
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${
                              reply.isAdmin
                                ? "bg-gradient-to-br from-amber-500 to-orange-600"
                                : "bg-gradient-to-br from-emerald-500 to-teal-600"
                            }`}
                          >
                            {reply.isAdmin ? (
                              <Crown size={14} />
                            ) : (
                              (reply.userName || "A").charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                              <span className="font-semibold text-gray-800 text-xs">
                                {reply.userName}
                              </span>
                              {reply.isAdmin && (
                                <span className="text-[10px] bg-gradient-to-r from-amber-500 to-orange-600 text-white px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                                  <Crown size={8} />
                                  TEAM
                                </span>
                              )}
                              <span className="text-[10px] text-gray-400">
                                {formatTime(reply.createdAt)}
                              </span>
                            </div>
                            <p className="text-gray-600 text-sm whitespace-pre-wrap">
                              {reply.message}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteReply(doubt._id, reply._id)}
                          className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors shrink-0"
                          title="Delete reply"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
                  <input
                    type="text"
                    value={replyText[doubt._id] || ""}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [doubt._id]: e.target.value }))
                    }
                    placeholder="Reply as PharmaVerse Team..."
                    className="flex-1 px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-gray-800 text-sm outline-none focus:border-sky-400"
                  />
                  <button
                    onClick={() => handleAdminReply(doubt._id)}
                    disabled={replying === doubt._id}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-purple-600 text-white text-sm font-semibold hover:scale-[1.02] transition-all disabled:opacity-50"
                  >
                    {replying === doubt._id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    Reply
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ===================================================================
// ======================= ADMIN DASHBOARD ===========================
// ===================================================================
const AdminDashboard = ({ initialTab = "dashboard", onLogout }) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [adminName, setAdminName] = useState("Admin");
  const [stats, setStats] = useState({
    totalNotes: 0,
    totalVideos: 0,
    totalUsers: 0,
    totalPaidPDFs: 0,
    totalPapers: 0,
    totalUploadedPDFs: 0,
    activeSubAdmins: 0,
  });
  const [notes, setNotes] = useState([]);
  const [videos, setVideos] = useState([]);
  const [paidPDFs, setPaidPDFs] = useState([]);
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState({ type: null, open: false });
  const [uploading, setUploading] = useState(false);
  const [popularContent, setPopularContent] = useState([]);
  const [latestUploadedPdfs, setLatestUploadedPdfs] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [revenueStats, setRevenueStats] = useState({
    monthlyRevenue: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    totalDownloads: 0,
    activeUsers: 0,
    revenueGrowth: 0,
    downloadGrowth: 0
  });
  const [weeklyData, setWeeklyData] = useState([
    { day: "Mon", views: 0, downloads: 0, revenue: 0 },
    { day: "Tue", views: 0, downloads: 0, revenue: 0 },
    { day: "Wed", views: 0, downloads: 0, revenue: 0 },
    { day: "Thu", views: 0, downloads: 0, revenue: 0 },
    { day: "Fri", views: 0, downloads: 0, revenue: 0 },
    { day: "Sat", views: 0, downloads: 0, revenue: 0 },
    { day: "Sun", views: 0, downloads: 0, revenue: 0 }
  ]);
  const [studentPurchaseSummary, setStudentPurchaseSummary] = useState([]);
  const [selectedPurchaseStudent, setSelectedPurchaseStudent] = useState(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [selectedRevenueMonth, setSelectedRevenueMonth] = useState(null);

  const [coursePrices, setCoursePrices] = useState({
    "B.Pharm": { price: 99, discount: 0 },
    "D.Pharm": { price: 79, discount: 0 },
    "M.Pharm": { price: 149, discount: 0 },
    "Pharm.D": { price: 129, discount: 0 },
    "PhD": { price: 199, discount: 0 }
  });
  const [contentPrices, setContentPrices] = useState([]);
  const [interviewMaterialPrice, setInterviewMaterialPrice] = useState({
    accessType: "paid",
    price: 99,
    discount: 0,
    isActive: true
  });
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [savingPrices, setSavingPrices] = useState(false);
  const [expandedPriceCourse, setExpandedPriceCourse] = useState("");
  const [expandedPriceCategory, setExpandedPriceCategory] = useState("");
  const [selectedMPharmSpecialization, setSelectedMPharmSpecialization] = useState("Pharmaceutics");

  // Separate access-duration configuration; existing pricing state and APIs remain untouched.
  const [contentDurations, setContentDurations] = useState([]);
  const [loadingDurations, setLoadingDurations] = useState(false);
  const [savingDurations, setSavingDurations] = useState(false);
  const [durationCourse, setDurationCourse] = useState("B.Pharm");
  const [durationCategory, setDurationCategory] = useState("Notes");
  const [durationSpecialization, setDurationSpecialization] = useState("Pharmaceutics");

  const durationIdentityKey = (item) => [
    item.course || "", item.category || "", item.semester || "", item.year || "",
    String(item.language || "").toLowerCase(), item.specialization || ""
  ].join("::");

  const loadContentDurations = async () => {
    setLoadingDurations(true);
    try {
      const headers = getAuthHeaders();
      if (!headers) throw new Error("Admin session missing. Please login again.");
      const response = await axios.get(`${API_URL}/course-durations`, headers);
      const loaded = Array.isArray(response.data?.contentDurations) ? response.data.contentDurations : [];
      setContentDurations(loaded.map((item) => {
        // Migrate old single-unit records into the composite editor without losing them.
        if (item.durationYears !== undefined || item.durationMonths !== undefined ||
            item.durationDays !== undefined || item.durationHours !== undefined || item.durationMinutes !== undefined) return item;
        const parts = { durationYears: 0, durationMonths: 0, durationDays: 0, durationHours: 0, durationMinutes: 0 };
        const legacyValue = Number(item.durationValue || 0);
        const legacyUnit = String(item.durationUnit || '').toLowerCase();
        const legacyField = ({ years: 'durationYears', months: 'durationMonths', days: 'durationDays', hours: 'durationHours', minutes: 'durationMinutes' })[legacyUnit];
        if (legacyField && Number.isFinite(legacyValue)) parts[legacyField] = legacyValue;
        return { ...item, ...parts };
      }));
    } catch (err) {
      alert("Duration settings load nahi hui: " + (err.response?.data?.message || err.message));
    } finally {
      setLoadingDurations(false);
    }
  };

  useEffect(() => {
    if (activeTab === "set-time-duration") loadContentDurations();
  }, [activeTab]);

  const updateContentDuration = (identity, field, value) => {
    const key = durationIdentityKey(identity);
    setContentDurations((current) => {
      const index = current.findIndex((item) => durationIdentityKey(item) === key);
      if (index >= 0) return current.map((item, i) => i === index ? { ...item, [field]: value } : item);
      return [...current, { ...identity, durationYears: 0, durationMonths: 0, durationDays: 0, durationHours: 0, durationMinutes: 0, [field]: value }];
    });
  };

  const saveContentDurations = async () => {
    const fields = ["durationYears", "durationMonths", "durationDays", "durationHours", "durationMinutes"];
    const invalid = contentDurations.find((item) => {
      const values = fields.map((field) => Number(item[field] === "" || item[field] == null ? 0 : item[field]));
      return values.some((value) => !Number.isFinite(value) || value < 0);
    });
    if (invalid) { alert("Please enter valid non-negative numbers. Decimal values are allowed and there is no duration limit."); return; }
    setSavingDurations(true);
    try {
      const headers = getAuthHeaders();
      if (!headers) throw new Error("Admin session missing. Please login again.");
      await axios.put(`${API_URL}/course-durations`, {
        contentDurations: contentDurations.map((item) => ({ ...item,
          durationYears: Number(item.durationYears || 0), durationMonths: Number(item.durationMonths || 0),
          durationDays: Number(item.durationDays || 0), durationHours: Number(item.durationHours || 0),
          durationMinutes: Number(item.durationMinutes || 0)
        }))
      }, headers);
      alert("Access durations successfully save ho gayi!");
      await loadContentDurations();
    } catch (err) {
      alert("Duration save nahi hui: " + (err.response?.data?.message || err.message));
    } finally { setSavingDurations(false); }
  };

  const findPricingRule = (identity) => contentPrices.findIndex((item) =>
    item.course === identity.course &&
    item.category === identity.category &&
    String(item.semester || "") === String(identity.semester || "") &&
    String(item.year || "") === String(identity.year || "") &&
    String(item.language || "").toLowerCase() === String(identity.language || "").toLowerCase() &&
    String(item.specialization || "") === String(identity.specialization || "")
  );

  const updatePricingIdentity = (identity, field, value) => {
    setContentPrices((current) => {
      const index = current.findIndex((item) =>
        item.course === identity.course && item.category === identity.category &&
        String(item.semester || "") === String(identity.semester || "") &&
        String(item.year || "") === String(identity.year || "") &&
        String(item.language || "").toLowerCase() === String(identity.language || "").toLowerCase() &&
        String(item.specialization || "") === String(identity.specialization || "")
      );
      if (index >= 0) {
        return current.map((item, i) => {
          if (i !== index) return item;
          const next = { ...item, [field]: value };
          if (field === "accessType" && value === "free") { next.price = 0; next.discount = 0; }
          return next;
        });
      }
      const item = {
        course: identity.course, category: identity.category,
        semester: String(identity.semester || ""), year: String(identity.year || ""),
        language: identity.language || "", specialization: identity.specialization || "",
        accessType: "paid", price: 99, discount: 0, isActive: true, contentKey: ""
      };
      item.contentKey = makeContentKey(item);
      item[field] = value;
      if (field === "accessType" && value === "free") { item.price = 0; item.discount = 0; }
      return [...current, item];
    });
  };

  // Open the pricing interface when the Manage Price sidebar tab is selected.
  useEffect(() => {
    if (
      activeTab === "manage-price" ||
      activeTab === "managePrice" ||
      activeTab === "manage-prices"
    ) {
      setShowPriceModal(true);
    }
  }, [activeTab]);

  const closePriceModal = () => {
    setShowPriceModal(false);
    // ✅ FIX: Modal close karte hi Dashboard pe wapas le jao taaki blank screen na aaye
    if (
      activeTab === "manage-price" ||
      activeTab === "managePrice" ||
      activeTab === "manage-prices"
    ) {
      setActiveTab("dashboard");
    }
  };

  const makeContentKey = (item) => {
  const course = String(item.course || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const category = String(item.category || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const semester = Number(item.semester);

  if (course === "bpharm" && category && semester) {
    return `bpharm:${category}:semester:${semester}`;
  }

  const parts = [
    item.course,
    item.category,
    item.semester,
    item.year,
    item.language,
    item.specialization
  ].filter(Boolean);

  return parts.join("|").toLowerCase().replace(/\s+/g, "-");
};

  const addContentPrice = () => {
    const item = {
      course: "B.Pharm",
      category: "Notes",
      semester: "1",
      year: "",
      language: "",
      specialization: "",
      contentKey: "",
      accessType: "paid",
      price: 99,
      discount: 0,
      isActive: true
    };
    item.contentKey = makeContentKey(item);
    setContentPrices((current) => [...current, item]);
  };

  const updateContentPrice = (index, field, value) => {
    setContentPrices((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const next = { ...item, [field]: value };
      if (["course", "category", "semester", "year", "language", "specialization"].includes(field)) {
        const previousGenerated = makeContentKey(item);
        if (!item.contentKey || item.contentKey === previousGenerated) {
          next.contentKey = makeContentKey(next);
        }
      }
      if (field === "accessType" && value === "free") {
        next.price = 0;
        next.discount = 0;
      }
      return next;
    }));
  };

  const removeContentPrice = (index) => {
    if (!window.confirm("Is content pricing entry ko delete karna hai?")) return;
    setContentPrices((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const [uploadForm, setUploadForm] = useState({
    branch: "B.Pharm",
    mpharmBranch: "",
    category: "",
    semester: "",
    subject: "",
    unit: "",
    language: "",
    units: [{ id: 1, name: "Unit 1", topics: [""] }],
    title: "",
    description: "",
    file: null,
    isPremium: false,
    type: "note"
  });
  const [uploadProgress, setUploadProgress] = useState(0);

  const categories = [
    { id: "Notes", icon: <BookOpen size={18} />, color: "from-blue-500 to-indigo-500", bg: "from-blue-50 to-indigo-50" },
    { id: "Exam Crash Course", icon: <Zap size={18} />, color: "from-orange-500 to-amber-500", bg: "from-orange-50 to-amber-50" },
    { id: "PYQs", icon: <Brain size={18} />, color: "from-rose-500 to-pink-500", bg: "from-rose-50 to-pink-50" }
  ];

  useEffect(() => {
    const admin = localStorage.getItem("admin");
    if (admin) {
      try {
        const adminData = JSON.parse(admin);
        setAdminName(adminData.name || adminData.username || "Admin");
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const getStoredAdmin = () => {
    try {
      const rawAdmin = localStorage.getItem("admin");
      return rawAdmin ? JSON.parse(rawAdmin) : null;
    } catch (e) {
      console.error("Failed to read admin data:", e);
      return null;
    }
  };

  const storedAdmin = getStoredAdmin();
  const isSuperAdmin = storedAdmin?.role === "super_admin";
  const allowedCourses = Array.isArray(storedAdmin?.permissions?.courses)
    ? storedAdmin.permissions.courses
    : [];
  const branchCourseMap = {
    bpharm: "B.Pharm",
    dpharm: "D.Pharm",
    mpharm: "M.Pharm",
    phd: "PhD",
    pharmd: "Pharm.D",
  };
  const firstAllowedBranchId = Object.keys(branchCourseMap).find((id) =>
    allowedCourses.includes(branchCourseMap[id])
  );

  // Prevent a Sub-Admin from opening a branch by manually changing the tab.
  useEffect(() => {
    if (isSuperAdmin || !activeTab?.startsWith("branch-")) return;
    const requestedBranchId = activeTab.slice("branch-".length);
    if (!allowedCourses.includes(branchCourseMap[requestedBranchId])) {
      setActiveTab(firstAllowedBranchId ? `branch-${firstAllowedBranchId}` : "dashboard");
    }
  }, [activeTab, isSuperAdmin, allowedCourses.join("|"), firstAllowedBranchId]);

  const getFilteredNotes = () => {
    if (isSuperAdmin) return notes;
    return notes.filter(note => allowedCourses.includes(note.course));
  };

  const getFilteredVideos = () => {
    if (isSuperAdmin) return videos;
    return videos.filter(video => allowedCourses.includes(video.course));
  };

  const getFreeVideos = () => {
    const filtered = isSuperAdmin ? videos : videos.filter(video => allowedCourses.includes(video.course));
    return filtered.filter(video => video.isPremium === false);
  };

  const getPremiumVideos = () => {
    const filtered = isSuperAdmin ? videos : videos.filter(video => allowedCourses.includes(video.course));
    return filtered.filter(video => video.isPremium === true);
  };

  const getFilteredPapers = () => {
    if (isSuperAdmin) return papers;
    return papers.filter(paper => allowedCourses.includes(paper.course));
  };

  const getFreePapers = () => {
    const filtered = isSuperAdmin ? papers : papers.filter(paper => allowedCourses.includes(paper.course));
    return filtered.filter(paper => paper.isPremium === false);
  };

  const getPremiumPapers = () => {
    const filtered = isSuperAdmin ? papers : papers.filter(paper => allowedCourses.includes(paper.course));
    return filtered.filter(paper => paper.isPremium === true);
  };

  const getFilteredPaidPDFs = () => {
    if (isSuperAdmin) return paidPDFs;
    return paidPDFs.filter(pdf => allowedCourses.includes(pdf.course));
  };

  const getTotalDownloadsFromData = () => {
    const allNotes = Array.isArray(notes) ? notes : [];
    const allVideos = Array.isArray(videos) ? videos : [];
    const allPaidPDFs = Array.isArray(paidPDFs) ? paidPDFs : [];
    const allPapers = Array.isArray(papers) ? papers : [];

    return (
      allNotes.reduce((total, item) => total + Number(item?.downloadCount || 0), 0) +
      allVideos.reduce((total, item) => total + Number(item?.downloadCount || 0), 0) +
      allPaidPDFs.reduce((total, item) => total + Number(item?.downloadCount || 0), 0) +
      allPapers.reduce((total, item) => total + Number(item?.downloadCount || 0), 0)
    );
  };

  const getMonthlyRevenueFromData = () => {
    return getFilteredPaidPDFs().reduce((sum, pdf) => sum + (pdf.price || 0), 0);
  };

  const getAuthHeaders = () => {
    const token = localStorage.getItem("adminToken");
    if (!token) {
      if (onLogout) onLogout();
      return null;
    }
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const isTokenValid = () => {
    const token = localStorage.getItem("adminToken");
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp > Date.now() / 1000;
    } catch {
      return false;
    }
  };

  const toSafeNumber = (value, fallback = 0) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  };

  const formatPrice = (value) => `₹${toSafeNumber(value).toFixed(2)}`;

  const getDiscountedPrice = (price, discount) => {
    const safePrice = toSafeNumber(price);
    const safeDiscount = Math.min(100, Math.max(0, toSafeNumber(discount)));
    const discounted = safePrice - (safePrice * safeDiscount / 100);
    return Number(discounted.toFixed(2));
  };

  const getDiscountDisplay = (price, discount) => {
    const safePrice = toSafeNumber(price);
    const safeDiscount = Math.min(100, Math.max(0, toSafeNumber(discount)));
    const discounted = getDiscountedPrice(safePrice, safeDiscount);
    if (safeDiscount > 0) {
      return {
        original: safePrice,
        discounted,
        display: formatPrice(discounted),
        badge: `${safeDiscount}% OFF`
      };
    }
    return {
      original: safePrice,
      discounted: safePrice,
      display: formatPrice(safePrice),
      badge: null
    };
  };

  const fetchAllData = async () => {
    const token = localStorage.getItem("adminToken");

    if (!token || !isTokenValid()) {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("admin");
      if (onLogout) onLogout();
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const headers = {
        Authorization: `Bearer ${token}`
      };

      const [
        statsRes,
        notesRes,
        videosRes,
        paidRes,
        papersRes,
        popularRes,
        activityRes,
        revenueRes,
        weeklyRes,
        pricesRes,
        studentPurchasesRes,
        monthlyRevenueRes,
        latestPdfsRes
      ] = await Promise.allSettled([
        axios.get(`${API_URL}/stats`, { headers }),
        axios.get(`${API_URL}/notes`, { headers }),
        axios.get(`${API_URL}/videos`, { headers }),
        axios.get(`${API_URL}/paid-pdfs`, { headers }),
        axios.get(`${API_URL}/papers`, { headers }),
        axios.get(`${API_URL}/popular-content`, { headers }),
        axios.get(`${API_URL}/recent-activity`, { headers }),
        axios.get(`${API_URL}/revenue-stats`, { headers }),
        axios.get(`${API_URL}/weekly-performance`, { headers }),
        axios.get(`${API_URL}/course-prices`, { headers }),
        axios.get(`${API_URL}/student-purchase-summary`, { headers }),
        axios.get(`${API_URL}/monthly-revenue-history`, { headers }),
        axios.get(`${API_URL}/latest-uploaded-pdfs`, { headers })
      ]);

      if (statsRes.status === "fulfilled") {
        const data = statsRes.value?.data || {};
        setStats({
          totalNotes: Number(data.totalNotes || 0),
          totalVideos: Number(data.totalVideos || 0),
          totalUsers: Number(data.totalUsers || 0),
          totalPaidPDFs: Number(data.totalPaidPDFs || 0),
          totalPapers: Number(data.totalPapers || 0),
          totalUploadedPDFs: Number(data.totalUploadedDocuments ?? data.totalUploadedPDFs ?? 0),
          activeSubAdmins: Number(data.activeSubAdmins || 0)
        });
      }

      if (notesRes.status === "fulfilled") {
        const response = notesRes.value?.data;
        setNotes(Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []);
      } else {
        setNotes([]);
      }

      if (videosRes.status === "fulfilled") {
        const response = videosRes.value?.data;
        setVideos(Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []);
      } else {
        setVideos([]);
      }

      if (paidRes.status === "fulfilled") {
        const response = paidRes.value?.data;
        setPaidPDFs(Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []);
      } else {
        setPaidPDFs([]);
      }

      if (papersRes.status === "fulfilled") {
        const response = papersRes.value?.data;
        setPapers(Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []);
      } else {
        setPapers([]);
      }

      if (popularRes.status === "fulfilled") {
        const response = popularRes.value?.data;
        setPopularContent(Array.isArray(response?.notes) ? response.notes : []);
      } else {
        setPopularContent([]);
      }

      if (activityRes.status === "fulfilled") {
        const response = activityRes.value?.data;
        setRecentActivities(Array.isArray(response?.activities) ? response.activities : []);
      } else {
        setRecentActivities([]);
      }

      if (revenueRes.status === "fulfilled") {
        const data = revenueRes.value?.data || {};
        setRevenueStats({
          monthlyRevenue: Number(data.totalRevenue || 0),
          totalRevenue: Number(data.totalRevenue || 0),
          todayRevenue: Number(data.todayRevenue || 0),
          totalDownloads: Number(data.totalDownloads || 0),
          activeUsers: Number(data.activeUsers || 0),
          revenueGrowth: Number(data.revenueGrowth || 0),
          downloadGrowth: Number(data.downloadGrowth || 0)
        });
      }

      if (weeklyRes.status === "fulfilled") {
        const response = weeklyRes.value?.data;
        if (Array.isArray(response?.data)) {
          setWeeklyData(response.data);
        }
      }

      if (pricesRes.status === "fulfilled") {
        const response = pricesRes.value?.data;
        if (response && typeof response === "object" && !Array.isArray(response)) {
          const receivedPrices = response.prices && typeof response.prices === "object"
            ? response.prices
            : response;
          setCoursePrices((current) => {
            const next = { ...current };
            const aliases = {
              "B.Pharm": receivedPrices["B.Pharm"] || receivedPrices.BPharm,
              "D.Pharm": receivedPrices["D.Pharm"] || receivedPrices.DPharm,
              "M.Pharm": receivedPrices["M.Pharm"] || receivedPrices.MPharm,
              "Pharm.D": receivedPrices["Pharm.D"] || receivedPrices.PharmD,
              "PhD": receivedPrices.PhD
            };
            for (const course of Object.keys(current)) {
              const incoming = aliases[course] || receivedPrices[course];
              if (incoming && typeof incoming === "object") {
                next[course] = {
                  price: toSafeNumber(incoming.price, current[course].price),
                  discount: toSafeNumber(incoming.discount, current[course].discount)
                };
              }
            }
            return next;
          });
          setContentPrices(Array.isArray(response.contentPrices) ? response.contentPrices.map((item) => ({
            course: item.course || "B.Pharm",
            category: item.category || "Notes",
            semester: item.semester == null ? "" : String(item.semester),
            year: item.year == null ? "" : String(item.year),
            language: item.language || "",
            specialization: item.specialization || "",
            contentKey: item.contentKey || "",
            accessType: item.accessType === "free" ? "free" : "paid",
            price: toSafeNumber(item.price, 0),
            discount: toSafeNumber(item.discount, 0),
            isActive: item.isActive !== false
          })) : []);
          if (response.interviewMaterial && typeof response.interviewMaterial === "object") {
            setInterviewMaterialPrice({
              accessType: response.interviewMaterial.accessType === "free" ? "free" : "paid",
              price: toSafeNumber(response.interviewMaterial.price, 99),
              discount: toSafeNumber(response.interviewMaterial.discount, 0),
              isActive: response.interviewMaterial.isActive !== false
            });
          }
        }
      }

      if (monthlyRevenueRes.status === "fulfilled") {
        const response = monthlyRevenueRes.value?.data;
        setMonthlyRevenue(Array.isArray(response?.months) ? response.months : []);
      } else {
        setMonthlyRevenue([]);
      }

      if (latestPdfsRes.status === "fulfilled") {
        const response = latestPdfsRes.value?.data;
        setLatestUploadedPdfs(
          (Array.isArray(response?.data) ? response.data : []).slice().sort((a, b) => {
            const dateA = new Date(a?.createdAt || 0).getTime();
            const dateB = new Date(b?.createdAt || 0).getTime();
            return dateB - dateA;
          })
        );
      } else {
        setLatestUploadedPdfs([]);
      }

      if (studentPurchasesRes.status === "fulfilled") {
        const response = studentPurchasesRes.value?.data;
        setStudentPurchaseSummary(Array.isArray(response?.students) ? response.students : []);
      } else {
        setStudentPurchaseSummary([]);
      }

    } catch (error) {
      console.error("❌ Admin dashboard error:", error);

      if (error?.response?.status === 401 || error?.response?.status === 403) {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("admin");
        if (onLogout) onLogout();
        return;
      }

      setError("Failed to load dashboard data. Please refresh the page.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleSaveCoursePrices = async () => {
    for (const [course, data] of Object.entries(coursePrices)) {
      const p = Number(data.price);
      const d = Number(data.discount);
      if (!Number.isFinite(p) || p < 0) {
        alert(`${course} price cannot be negative or invalid`);
        return;
      }
      if (!Number.isFinite(d) || d < 0 || d > 100) {
        alert(`${course} discount must be between 0 and 100`);
        return;
      }
    }

    setSavingPrices(true);
    try {
      const headers = getAuthHeaders();
      if (!headers) throw new Error("No token");
      const invalidContentPrice = contentPrices.find((item) =>
        !item.course ||
        !item.category?.trim() ||
        !item.contentKey?.trim() ||
        (COURSE_CONFIG[item.course]?.type === "semester" && !String(item.semester || "").trim()) ||
        (COURSE_CONFIG[item.course]?.type === "year" && !String(item.year || "").trim()) ||
        (item.course === "D.Pharm" && !["Hindi", "English"].includes(item.language)) ||
        (item.course === "M.Pharm" && !String(item.specialization || "").trim()) ||
        !["free", "paid"].includes(item.accessType) ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0 ||
        !Number.isFinite(Number(item.discount)) ||
        Number(item.discount) < 0 ||
        Number(item.discount) > 100
      );
      if (invalidContentPrice) {
        alert("Har content pricing entry mein valid course, category, contentKey, price aur 0-100 discount hona chahiye.");
        return;
      }

      const interviewPrice = Number(interviewMaterialPrice.price);
      const interviewDiscount = Number(interviewMaterialPrice.discount);
      if (!Number.isFinite(interviewPrice) || interviewPrice < 0) {
        alert("Interview Material price cannot be negative or invalid");
        return;
      }
      if (!Number.isFinite(interviewDiscount) || interviewDiscount < 0 || interviewDiscount > 100) {
        alert("Interview Material discount must be between 0 and 100");
        return;
      }

      await axios.put(`${API_URL}/course-prices`, {
        interviewMaterial: {
          accessType: interviewMaterialPrice.accessType === "free" ? "free" : "paid",
          price: interviewMaterialPrice.accessType === "free" ? 0 : interviewPrice,
          discount: interviewMaterialPrice.accessType === "free" ? 0 : interviewDiscount,
          isActive: interviewMaterialPrice.isActive !== false
        },
        prices: Object.fromEntries(
          Object.entries(coursePrices).map(([course, data]) => [
            course,
            {
              price: Number(data.price) || 0,
              discount: Math.min(100, Math.max(0, Number(data.discount) || 0))
            }
          ])
        ),
        contentPrices: contentPrices.map((item) => ({
          ...item,
          contentKey: item.course === "B.Pharm"
  ? makeContentKey(item)
  : item.contentKey,
          semester: String(item.semester || ""),
          year: String(item.year || ""),
          language: String(item.language || ""),
          specialization: String(item.specialization || ""),
          price: item.accessType === "free" ? 0 : Number(item.price) || 0,
          discount: item.accessType === "free" ? 0 : Math.min(100, Math.max(0, Number(item.discount) || 0)),
          isActive: item.isActive !== false
        }))
      }, headers);
      alert("✅ Course prices updated successfully!");
      closePriceModal(); // ✅ save hone ke baad bhi dashboard pe wapas
      fetchAllData();
    } catch (error) {
      alert("❌ Failed to update prices: " + (error.response?.data?.message || error.message));
    } finally {
      setSavingPrices(false);
    }
  };

  const resetToDefault = () => {
    if (window.confirm("Reset all prices to default values?")) {
      const defaultPrices = {
        "B.Pharm": { price: 99, discount: 0 },
        "D.Pharm": { price: 79, discount: 0 },
        "M.Pharm": { price: 149, discount: 0 },
        "Pharm.D": { price: 129, discount: 0 },
        "PhD": { price: 199, discount: 0 }
      };
      setCoursePrices(defaultPrices);
    }
  };

  const compressImage = (file, maxWidth = 400, maxHeight = 400) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleUploadChange = (e) => {
    const { name, value, type, checked } = e.target;
    setUploadForm(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleUploadFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const category = uploadForm.category;
    const maxSize = MAX_FILE_SIZE;

    if (file.size > maxSize) {
      alert("File size exceeds 5GB limit.");
      e.target.value = "";
      return;
    }

    setUploadForm(prev => ({ ...prev, file }));
  };

  const handleUnitChange = (index, field, value) => {
    setUploadForm(prev => ({
      ...prev,
      units: prev.units.map((unit, i) =>
        i === index ? { ...unit, [field]: value } : unit
      )
    }));
  };

  const handleTopicChange = (unitIndex, topicIndex, value) => {
    setUploadForm(prev => ({
      ...prev,
      units: prev.units.map((unit, i) => {
        if (i !== unitIndex) return unit;
        return {
          ...unit,
          topics: unit.topics.map((topic, j) =>
            j === topicIndex ? value : topic
          )
        };
      })
    }));
  };

  const addUnit = () => {
    setUploadForm(prev => {
      const usedIds = prev.units
        .map(unit => Number(unit?.id))
        .filter(id => Number.isInteger(id) && id > 0);

      const newId = usedIds.length > 0 ? Math.max(...usedIds) + 1 : 1;

      return {
        ...prev,
        units: [
          ...prev.units,
          { id: newId, name: `Unit ${newId}`, topics: [""] }
        ]
      };
    });
  };

  const removeUnit = (index) => {
    if (uploadForm.units.length <= 1) {
      alert("At least one unit is required");
      return;
    }
    setUploadForm(prev => ({
      ...prev,
      units: prev.units.filter((_, i) => i !== index)
    }));
  };

  const addTopic = (unitIndex) => {
    setUploadForm(prev => ({
      ...prev,
      units: prev.units.map((unit, i) =>
        i === unitIndex
          ? { ...unit, topics: [...unit.topics, ""] }
          : unit
      )
    }));
  };

  const removeTopic = (unitIndex, topicIndex) => {
    if (uploadForm.units[unitIndex]?.topics?.length <= 1) {
      alert("At least one topic is required");
      return;
    }
    setUploadForm(prev => ({
      ...prev,
      units: prev.units.map((unit, i) =>
        i === unitIndex
          ? { ...unit, topics: unit.topics.filter((_, j) => j !== topicIndex) }
          : unit
      )
    }));
  };

  const getSubjectsForBranch = () => {
    const branchName = getBranchName();
    const semesterKey = uploadForm.semester;

    if (!semesterKey) return [];

    if (branchName === "M.Pharm") {
      if (!uploadForm.mpharmBranch) return [];
      return MPHARM_SUBJECTS[uploadForm.mpharmBranch]?.[semesterKey] || [];
    }

    switch (branchName) {
      case "B.Pharm":
        return BPHARM_SUBJECTS[semesterKey] || [];
      case "D.Pharm":
        return DPHARM_SUBJECTS[semesterKey] || [];
      case "Pharm.D":
        return PHARMD_SUBJECTS[semesterKey] || [];
      case "PhD":
        return PHD_SUBJECTS[semesterKey] || [];
      default:
        return BPHARM_SUBJECTS[semesterKey] || [];
    }
  };

  const getBranchOptions = () => {
    const branchName = getBranchName();
    const config = COURSE_CONFIG[branchName];

    if (!config || !Array.isArray(config.options)) {
      return [];
    }

    return config.options;
  };

  const getSubjectsForSemester = () => {
    const branchName = getBranchName();

    if (branchName === "D.Pharm") {
      return DPHARM_SUBJECTS[uploadForm.semester] || [];
    }

    if (branchName === "M.Pharm") {
      if (!uploadForm.mpharmBranch) return [];
      return MPHARM_SUBJECTS[uploadForm.mpharmBranch]?.[uploadForm.semester] || [];
    }

    if (branchName === "Pharm.D") {
      return PHARMD_SUBJECTS[uploadForm.semester] || [];
    }

    if (branchName === "PhD") {
      return PHD_SUBJECTS[uploadForm.semester] || [];
    }

    return BPHARM_SUBJECTS[uploadForm.semester] || [];
  };

  const getBranchName = () => {
    if (!activeTab?.startsWith("branch-")) return "B.Pharm";
    const branchId = activeTab.replace("branch-", "");
    const branchNames = {
      bpharm: "B.Pharm",
      dpharm: "D.Pharm",
      mpharm: "M.Pharm",
      phd: "PhD",
      pharmd: "Pharm.D"
    };
    const requestedCourse = branchNames[branchId];
    if (!requestedCourse) return firstAllowedBranchId ? branchNames[firstAllowedBranchId] : "";
    if (!isSuperAdmin && !allowedCourses.includes(requestedCourse)) {
      return firstAllowedBranchId ? branchNames[firstAllowedBranchId] : "";
    }
    return requestedCourse;
  };

  const handleDeleteContent = async (id, type) => {
    if (!window.confirm("Are you sure you want to delete this content?")) return;

    try {
      const token = localStorage.getItem("adminToken");
      if (!token) {
        alert("Please login first");
        return;
      }

      let url;
      if (type === "note") url = `${API_URL}/notes/${id}`;
      else if (type === "video") url = `${API_URL}/videos/${id}`;
      else if (type === "paper") url = `${API_URL}/papers/${id}`;
      else {
        alert("Invalid content type");
        return;
      }

      await axios.delete(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      alert("✅ Content deleted successfully!");
      fetchAllData();

    } catch (error) {
      alert("❌ Failed to delete: " + (error.response?.data?.message || error.message));
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();

    if (!uploadForm.category) {
      alert("Please select a category");
      return;
    }

    const branchName = getBranchName();
    const isNotes = uploadForm.category === "Notes";
    const isDirectUpload =
      uploadForm.category === "Exam Crash Course" ||
      uploadForm.category === "PYQs";

    if (branchName === "M.Pharm" && !uploadForm.mpharmBranch) {
      alert("Please select M.Pharm specialization (branch)");
      return;
    }

    if (branchName === "D.Pharm" && !uploadForm.language) {
      alert("Please select a language (Hindi/English)");
      return;
    }

    if (!uploadForm.semester) {
      alert(`Please select a ${COURSE_CONFIG[branchName]?.type === "year" ? "year" : "semester"}`);
      return;
    }
    if (!uploadForm.subject) {
      alert("Please select a subject");
      return;
    }

    const unitNumber = Number(uploadForm.unit);
    if (isNotes && (!Number.isSafeInteger(unitNumber) || unitNumber <= 0)) {
      alert("Please enter a valid positive whole unit number (e.g. 9)");
      return;
    }

    if (!uploadForm.title || !uploadForm.title.trim()) {
      alert("Please enter a title");
      return;
    }

    if (!uploadForm.description || !uploadForm.description.trim()) {
      alert("Please enter a description");
      return;
    }

    if (!uploadForm.file) {
      alert("Please select a file to upload");
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const token = localStorage.getItem("adminToken");
      if (!token) {
        alert("Please login first");
        setUploading(false);
        return;
      }

      const file = uploadForm.file;
      const CHUNK_SIZE = ADMIN_CHUNK_SIZE;
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      const fields = {
        course: branchName,
        branch: branchName,
        category: uploadForm.category,
        isPremium: "false",
        type: "note",
        semester: uploadForm.semester,
        subject: uploadForm.subject,
        title: uploadForm.title.trim(),
        description: uploadForm.description.trim()
      };

      if (branchName === "M.Pharm") fields.mpharmBranch = uploadForm.mpharmBranch || "";
      if (branchName === "D.Pharm") fields.language = uploadForm.language || "";
      if (COURSE_CONFIG[branchName]?.type === "year") fields.year = uploadForm.semester;
      if (isNotes) {
        fields.unit = String(unitNumber);
        fields.units = JSON.stringify(uploadForm.units);
      } else {
        fields.isDirectFile = "true";
      }

      const headers = { Authorization: `Bearer ${token}` };
      const startResponse = await axios.post(`${API_URL}/uploads/chunks/start`, {
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSize: file.size,
        totalChunks,
        fields
      }, { headers });

      const uploadId = startResponse.data.uploadId;
      if (!uploadId) throw new Error("Server did not return an upload ID");

      try {
        await uploadFileChunksParallel({
          file,
          chunkSize: CHUNK_SIZE,
          concurrency: UPLOAD_CONCURRENCY,
          uploadUrl: `${API_URL}/uploads/chunks/${uploadId}`,
          headers,
          onProgress: setUploadProgress,
        });

        const response = await axios.post(`${API_URL}/uploads/chunks/${uploadId}/complete`, {}, {
          headers,
          timeout: 0
        });
        setUploadProgress(100);

      if (response.data.success) {
        alert("✅ Upload successful!");
        setUploadForm({
          branch: getBranchName(),
          mpharmBranch: "",
          category: "",
          semester: "",
          subject: "",
          unit: "",
          language: "",
          units: [{ id: 1, name: "Unit 1", topics: [""] }],
          title: "",
          description: "",
          file: null,
          isPremium: false,
          type: "note"
        });
        setUploadProgress(0);
        const fileInput = document.getElementById("upload-file-input");
        if (fileInput) fileInput.value = "";
        fetchAllData();
      } else {
        alert("❌ " + (response.data.message || "Upload failed"));
      }
      } catch (chunkError) {
        await axios.delete(`${API_URL}/uploads/chunks/${uploadId}`, { headers }).catch(() => {});
        throw chunkError;
      }
    } catch (error) {
      alert("❌ Upload failed: " + (error.response?.data?.message || error.message));
    } finally {
      setUploading(false);
    }
  };

  const formatDate = (date) => {
    const now = new Date();
    const diff = now - new Date(date);
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours} hours ago`;
    if (hours < 48) return 'Yesterday';
    return `${Math.floor(hours / 24)} days ago`;
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const isBranchTab = () => {
    return activeTab?.startsWith("branch-");
  };

  const StatCard = ({ title, value, icon: Icon, color }) => (
    <div className="group relative overflow-hidden bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-2">
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${color} rounded-bl-full opacity-10 group-hover:opacity-20 transition-opacity duration-500`}></div>
      <div className="relative p-6">
        <div className="flex items-center justify-between mb-4">
          <div className={`p-3 rounded-xl bg-gradient-to-br ${color} text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
            <Icon size={24} />
          </div>
        </div>
        <h3 className="text-gray-500 text-sm font-medium mb-1">{title}</h3>
        <p className="text-3xl font-bold text-gray-800">{value}</p>
      </div>
    </div>
  );

  const EnhancedCard = ({ title, icon: Icon, color, children }) => (
    <div className="group relative overflow-hidden bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-2 cursor-pointer">
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${color} rounded-bl-full opacity-10 group-hover:opacity-20 transition-opacity duration-500`}></div>
      <div className="relative p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className={`p-3 rounded-xl bg-gradient-to-br ${color} text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
            <Icon size={24} />
          </div>
          <h3 className="text-lg font-bold text-gray-800">{title}</h3>
        </div>
        {children}
      </div>
    </div>
  );

  const renderUploadTab = () => {
    const branchName = getBranchName();
    const subjects = getSubjectsForBranch();
    const branchOptions = getBranchOptions();
    const isYearBased = COURSE_CONFIG[branchName]?.type === "year";
    const showLanguage = COURSE_CONFIG[branchName]?.showLanguage || false;
    const showMPharmBranch = COURSE_CONFIG[branchName]?.showMPharmBranch || false;

    const isNotes = uploadForm.category === "Notes";
    const isDirectUpload =
      uploadForm.category === "Exam Crash Course" ||
      uploadForm.category === "PYQs";

    const branchContent = notes.filter((n) => {
      const itemCourse = String(n?.course || n?.branch || "").trim().toLowerCase();
      const targetCourse = branchName.trim().toLowerCase();

      if (itemCourse === targetCourse) return true;

      if (branchName === "M.Pharm") {
        const itemBranch = String(n?.mpharmBranch || "").trim();
        return itemCourse === "m.pharm" && MPHARM_BRANCHES.some((b) => b.value === itemBranch);
      }

      return false;
    });

    let stepCounter = 1;
    const categoryStep = stepCounter++;
    const languageStep = showLanguage ? stepCounter++ : null;
    const mpharmBranchStep = showMPharmBranch ? stepCounter++ : null;
    const semesterStep = stepCounter++;
    const subjectStep = stepCounter++;
    const contentStep = stepCounter++;
    const fileStep = isNotes ? stepCounter++ : contentStep;

    return (
      <div className="animate-fadeIn">
        <div className="mb-8">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-3xl sm:text-4xl font-['Space_Grotesk'] font-extrabold text-gray-900">
              <span className="bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent">{branchName}</span>
            </h2>
            <span className="px-4 py-1.5 bg-gradient-to-r from-emerald-100 to-teal-100 text-emerald-700 font-['Inter'] font-bold text-sm rounded-full border border-emerald-200">
              {branchContent.length} Items
            </span>
          </div>
          <p className="text-gray-500 font-['Inter'] text-sm mt-2">Upload and manage content for {branchName}</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden mb-8">
          <div className="px-6 sm:px-8 py-5 border-b border-gray-100 bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md">
                    <Upload size={18} />
                  </div>
                  <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-800">Upload Content</h3>
                </div>
                <p className="text-xs sm:text-sm text-gray-500 font-['Inter'] mt-1 ml-11">
                  {uploadForm.category === "Exam Crash Course" || uploadForm.category === "PYQs"
                    ? "Select Semester, Subject, then choose file"
                    : branchName === "M.Pharm"
                    ? "Select Branch, Semester, Subject & Unit"
                    : isYearBased
                    ? "Select Language, Year, Subject & Unit"
                    : "Select Semester, Subject & Unit"}
                </p>
              </div>
              {isNotes && uploadForm.unit && uploadForm.subject && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-['Inter'] font-bold">
                  <CheckCircle size={15} />
                  Unit {uploadForm.unit}
                </div>
              )}
              {isDirectUpload && uploadForm.file && uploadForm.subject && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-['Inter'] font-bold">
                  <CheckCircle size={15} />
                  Ready to Upload
                </div>
              )}
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {uploading && (
              <CircularUploadProgress
                progress={uploadProgress}
                title={`Uploading ${branchName} content`}
                subtitle="Your file is uploading in secure chunks. Progress updates automatically."
              />
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-5">
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50 border border-sky-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-white shadow-sm text-sky-600">
                    <GraduationCap size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-gray-400 font-['Inter'] font-bold">Course</p>
                    <p className="font-['Inter'] font-bold text-gray-800 truncate">{branchName}</p>
                  </div>
                </div>
                <span className="text-[11px] font-['Inter'] font-semibold text-sky-600 bg-white px-2.5 py-1 rounded-full border border-sky-100">
                  Auto selected
                </span>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-sky-500 text-white text-xs font-bold">{categoryStep}</span>
                  <label className="text-sm font-['Inter'] font-bold text-gray-800">What are you uploading?</label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setUploadForm(prev => ({
                        ...prev,
                        category: cat.id,
                        semester: "",
                        subject: "",
                        unit: "",
                        title: "",
                        description: ""
                      }))}
                      className={`group p-3.5 rounded-2xl border-2 transition-all duration-300 flex items-center gap-3 font-['Inter'] text-left ${
                        uploadForm.category === cat.id
                          ? `border-sky-500 bg-gradient-to-r ${cat.color} text-white shadow-lg scale-[1.02]`
                          : "border-gray-200 bg-white hover:border-sky-300 hover:bg-sky-50 hover:-translate-y-0.5 text-gray-700"
                      }`}
                    >
                      <span className={`p-2 rounded-xl ${uploadForm.category === cat.id ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500 group-hover:text-sky-600"}`}>
                        {cat.icon}
                      </span>
                      <span className="font-semibold text-sm leading-tight">{cat.id}</span>
                      {uploadForm.category === cat.id && <CheckCircle size={16} className="ml-auto" />}
                    </button>
                  ))}
                </div>
              </div>

              {showLanguage && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold">{languageStep}</span>
                    <label className="text-sm font-['Inter'] font-bold text-gray-800">Language</label>
                    {uploadForm.language && (
                      <span className="text-xs font-['Inter'] font-bold text-amber-600">
                        {uploadForm.language === "hindi" ? "🇮🇳 Hindi" : "🇬🇧 English"} selected
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { value: "hindi", label: "हिंदी (Hindi)", icon: "🇮🇳" },
                      { value: "english", label: "English", icon: "🇬🇧" }
                    ].map((lang) => (
                      <button
                        key={lang.value}
                        type="button"
                        onClick={() => setUploadForm(prev => ({ ...prev, language: lang.value }))}
                        className={`p-3.5 rounded-2xl border-2 transition-all duration-300 flex items-center gap-3 font-['Inter'] text-left ${
                          uploadForm.language === lang.value
                            ? "border-amber-500 bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-lg scale-[1.02]"
                            : "border-gray-200 bg-white hover:border-amber-300 hover:bg-amber-50 hover:-translate-y-0.5 text-gray-700"
                        }`}
                      >
                        <span className="text-2xl">{lang.icon}</span>
                        <span className="font-semibold text-sm">{lang.label}</span>
                        {uploadForm.language === lang.value && <CheckCircle size={16} className="ml-auto" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showMPharmBranch && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-500 text-white text-xs font-bold">{mpharmBranchStep}</span>
                    <label className="text-sm font-['Inter'] font-bold text-gray-800">M.Pharm Branch / Specialization</label>
                    {uploadForm.mpharmBranch && (
                      <span className="text-xs font-['Inter'] font-bold text-indigo-600">
                        {uploadForm.mpharmBranch} selected
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {MPHARM_BRANCHES.map((b) => (
                      <button
                        key={b.value}
                        type="button"
                        onClick={() =>
                          setUploadForm((prev) => ({
                            ...prev,
                            mpharmBranch: b.value,
                            subject: "",
                            unit: "",
                          }))
                        }
                        className={`p-3.5 rounded-2xl border-2 transition-all duration-300 font-['Inter'] text-left flex items-center gap-2 ${
                          uploadForm.mpharmBranch === b.value
                            ? "border-indigo-500 bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg scale-[1.02]"
                            : "border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50 hover:-translate-y-0.5 text-gray-700"
                        }`}
                      >
                        <span className="font-semibold text-sm">{b.label}</span>
                        {uploadForm.mpharmBranch === b.value && <CheckCircle size={16} className="ml-auto" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-purple-500 text-white text-xs font-bold">{semesterStep}</span>
                  <label className="text-sm font-['Inter'] font-bold text-gray-800">
                    {isYearBased ? "Year" : "Semester"}
                  </label>
                </div>
                <select
                  value={uploadForm.semester}
                  onChange={(e) => setUploadForm(prev => ({ ...prev, semester: e.target.value, subject: "", unit: "" }))}
                  disabled={branchName === "M.Pharm" && !uploadForm.mpharmBranch}
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-gray-800 font-['Inter'] text-sm font-medium outline-none transition-all focus:border-purple-400 focus:ring-4 focus:ring-purple-50 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {branchName === "M.Pharm" && !uploadForm.mpharmBranch
                      ? "Select M.Pharm branch first"
                      : `Select ${isYearBased ? "year" : "semester"}`}
                  </option>
                  {branchOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-purple-500 text-white text-xs font-bold">{subjectStep}</span>
                  <label className="text-sm font-['Inter'] font-bold text-gray-800">Subject</label>
                </div>
                <select
                  value={uploadForm.subject}
                  onChange={(e) => setUploadForm(prev => ({ ...prev, subject: e.target.value, unit: "" }))}
                  disabled={!uploadForm.semester}
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-gray-800 font-['Inter'] text-sm font-medium outline-none transition-all focus:border-purple-400 focus:ring-4 focus:ring-purple-50 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <option value="">{uploadForm.semester ? "Select subject" : `Select ${isYearBased ? "year" : "semester"} first`}</option>
                  {subjects.map((subject) => (
                    <option key={subject} value={subject}>{subject}</option>
                  ))}
                </select>
              </div>

              {isNotes && (
                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500 text-white text-xs font-bold">{contentStep}</span>
                      <label className="text-sm font-['Inter'] font-bold text-gray-800">Unit</label>
                    </div>
                    {uploadForm.unit && (
                      <span className="text-xs font-['Inter'] font-bold text-emerald-600">Unit {uploadForm.unit} selected</span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="upload-unit-number"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={uploadForm.unit}
                      disabled={!uploadForm.subject}
                      onChange={(e) => {
                        const value = e.target.value;
                        setUploadForm((prev) => ({ ...prev, unit: value }));
                      }}
                      onKeyDown={(e) => {
                        if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
                      }}
                      placeholder="Enter unit number (e.g. 9)"
                      className="w-full px-4 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-gray-800 font-['Inter'] text-sm font-semibold outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-50 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                    />
                    <p className="text-xs text-gray-500 font-['Inter'] mt-2">
                      Enter any positive whole number, such as 1, 8, 9, 10 or 15.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold">{fileStep}</span>
                  <label className="text-sm font-['Inter'] font-bold text-gray-800">Choose file</label>
                </div>
                <div className="relative">
                  <input
                    id="upload-file-input"
                    type="file"
                    onChange={handleUploadFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    accept={isDirectUpload ? undefined : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"}
                  />
                  <div className={`p-5 sm:p-6 border-2 border-dashed rounded-2xl text-center transition-all duration-300 ${
                    uploadForm.file
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-gray-300 bg-gray-50/60 hover:border-sky-400 hover:bg-sky-50/50"
                  }`}>
                    <div className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-2 ${uploadForm.file ? "bg-emerald-100 text-emerald-600" : "bg-white text-sky-500 shadow-sm"}`}>
                      {uploadForm.file ? <CheckCircle size={25} /> : <Upload size={25} />}
                    </div>
                    <p className="font-['Inter'] text-sm text-gray-700 font-medium">
                      {uploadForm.file ? (
                        <span className="text-emerald-700 font-bold break-all">{uploadForm.file.name}</span>
                      ) : (
                        <>Click to choose a file <span className="text-gray-400">or drag & drop</span></>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 font-['Inter'] mt-1">PDF, DOC, PPT, XLS, TXT • {isDirectUpload ? "Max 5GB" : "Max 50MB"}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4 space-y-4">
                <div>
                  <label htmlFor="upload-title" className="block text-sm font-['Inter'] font-bold text-gray-800 mb-2">
                    Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="upload-title"
                    type="text"
                    name="title"
                    value={uploadForm.title}
                    onChange={handleUploadChange}
                    required
                    maxLength={200}
                    autoComplete="off"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none font-['Inter'] text-sm"
                    placeholder="Enter title"
                  />
                </div>
                <div>
                  <label htmlFor="upload-description" className="block text-sm font-['Inter'] font-bold text-gray-800 mb-2">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="upload-description"
                    name="description"
                    value={uploadForm.description}
                    onChange={handleUploadChange}
                    required
                    maxLength={5000}
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none font-['Inter'] text-sm resize-y"
                    placeholder="Enter description"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="w-full py-4 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 text-white rounded-2xl font-['Inter'] font-bold text-base sm:text-lg shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
              >
                {uploading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Uploading file...
                  </>
                ) : (
                  <>
                    <Upload size={20} />
                    {isNotes
                      ? `Upload to ${uploadForm.unit ? `Unit ${uploadForm.unit}` : "Selected Unit"}`
                      : `Upload ${uploadForm.category || "File"}`}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-['Space_Grotesk'] font-bold text-gray-800 flex items-center gap-2">
              <FileText size={20} className="text-emerald-600" />
              Uploaded Content ({branchContent.length})
            </h3>
            <button
              onClick={() => fetchAllData()}
              className="text-sm text-sky-600 hover:text-sky-700 font-['Inter'] font-medium flex items-center gap-1"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          {branchContent.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-200">
              <div className="text-6xl mb-4">📭</div>
              <p className="text-gray-500 text-lg font-['Inter']">No content uploaded yet for {branchName}</p>
              <p className="text-gray-400 text-sm mt-1">Upload your first content using the form above</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {branchContent.map((item) => (
                <div key={item._id} className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden hover:shadow-xl transition-all duration-300">
                  <div className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-['Space_Grotesk'] font-bold text-gray-800 truncate">{item.title}</h4>
                        <div className="flex flex-wrap gap-1 mt-2">
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">{item.category}</span>
                          {(item.mpharmBranch || item.branch) && branchName === "M.Pharm" && (
                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full">
                              {item.mpharmBranch || item.branch}
                            </span>
                          )}
                          {item.semester && (
                            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                              {COURSE_CONFIG[branchName]?.type === "year" ? `Year ${item.semester || item.year}` : `Sem ${item.semester}`}
                            </span>
                          )}
                          {item.unit && (
                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full">
                              Unit {item.unit}
                            </span>
                          )}
                          {item.language && (
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              item.language === "hindi"
                                ? "bg-orange-100 text-orange-700"
                                : "bg-blue-100 text-blue-700"
                            }`}>
                              {item.language === "hindi" ? "🇮🇳 Hindi" : "🇬🇧 English"}
                            </span>
                          )}
                          {item.isPremium && (
                            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">Premium</span>
                          )}
                          {item.isDirectFile && (
                            <span className="text-xs bg-rose-100 text-rose-700 px-2 py-1 rounded-full">Direct</span>
                          )}
                        </div>
                        {item.subject && (
                          <p className="text-xs text-gray-500 mt-2 font-['Inter']">Subject: {item.subject}</p>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0 ml-2">
                        <button
                          onClick={() => handleDeleteContent(item._id, "note")}
                          className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                          title="Delete"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <p className="text-xs text-gray-400 font-['Inter']">
                        📄 {item.fileName} • {item.fileSize}
                      </p>
                      <p className="text-xs text-gray-400 font-['Inter'] mt-1">
                        📅 {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className={`h-1 w-full bg-gradient-to-r ${item.isPremium ? 'from-amber-400 to-orange-500' : 'from-emerald-400 to-teal-500'}`}></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="relative w-24 h-24 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-gray-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-2 border-4 border-purple-600 rounded-full border-b-transparent animate-spin animation-delay-300"></div>
          </div>
          <p className="text-xl text-gray-600 animate-pulse">Loading Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center bg-white rounded-2xl p-8 shadow-xl max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <p className="text-red-600 text-lg font-semibold mb-2">Error Loading Data</p>
          <p className="text-gray-500 mb-4">{error}</p>
          <button onClick={fetchAllData} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
      <AdminNavbar />
      <AdminSidebar activeTab={activeTab} setActiveTab={setActiveTab} onLogout={onLogout} />

      <div className="lg:ml-[250px] p-4 sm:p-6 md:p-8 mt-16 min-h-[calc(100vh-64px)]">

        {/* ============================================================ */}
        {/* ✅ FIXED RENDER LOGIC — Fallback to Dashboard                 */}
        {/* ============================================================ */}
        {(() => {
          const isManagePriceTab =
            activeTab === "manage-price" ||
            activeTab === "managePrice" ||
            activeTab === "manage-prices";

          if (activeTab === "set-time-duration") {
            const config = DURATION_COURSE_CONFIG[durationCourse];
            const categories = durationCourse === "Interview Material"
              ? ["Interview Material"]
              : ["Notes", "Exam Crash Course", "PYQs"];
            const options = config.options;
            const languages = durationCourse === "D.Pharm" ? [
              { value: "hindi", label: "Hindi" }, { value: "english", label: "English" }
            ] : [{ value: "", label: "" }];
            const specializations = durationCourse === "M.Pharm" ? MPHARM_BRANCHES : [{ value: "", label: "" }];
            const rows = [];
            categories.filter((category) => category === durationCategory).forEach((category) => {
              options.forEach((option) => languages.forEach((language) => specializations
                .filter((specialization) => durationCourse !== "M.Pharm" || specialization.value === durationSpecialization)
                .forEach((specialization) => {
                  const identity = { course: durationCourse, category,
                    semester: config.type === "semester" ? String(option.value) : "",
                    year: config.type === "year" ? String(option.value) : "",
                    language: language.value, specialization: specialization.value };
                  const saved = contentDurations.find((item) => durationIdentityKey(item) === durationIdentityKey(identity));
                  rows.push({ identity, label: `${option.label}${language.label ? ` · ${language.label}` : ""}`,
                    durationYears: saved?.durationYears ?? 0, durationMonths: saved?.durationMonths ?? 0,
                    durationDays: saved?.durationDays ?? 0, durationHours: saved?.durationHours ?? 0,
                    durationMinutes: saved?.durationMinutes ?? 0 });
                })));
            });
            return <div className="max-w-6xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-7">
                <div><h2 className="text-2xl sm:text-3xl font-bold text-slate-800">Set Time Duration</h2>
                  <p className="text-sm text-slate-500 mt-1">Payment ke exact time se access expiry calculate hogi. Existing purchases ki expiry change nahi hogi.</p></div>
                <button type="button" onClick={saveContentDurations} disabled={savingDurations || loadingDurations} className="px-5 py-3 rounded-xl bg-sky-600 text-white font-bold hover:bg-sky-700 disabled:opacity-50">{savingDurations ? "Saving..." : "Save Durations"}</button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><label className="block text-xs font-bold text-slate-600 mb-2">Course</label><select value={durationCourse} onChange={(e) => { const nextCourse = e.target.value; setDurationCourse(nextCourse); setDurationSpecialization("Pharmaceutics"); setDurationCategory(nextCourse === "Interview Material" ? "Interview Material" : "Notes"); }} className="w-full p-3 rounded-xl border border-slate-200 bg-white">{Object.keys(DURATION_COURSE_CONFIG).map((course) => <option key={course} value={course}>{course}</option>)}</select></div>
                <div><label className="block text-xs font-bold text-slate-600 mb-2">Content Category</label><select value={durationCategory} onChange={(e) => setDurationCategory(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 bg-white">{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
                {durationCourse === "M.Pharm" && <div><label className="block text-xs font-bold text-slate-600 mb-2">Specialization</label><select value={durationSpecialization} onChange={(e) => setDurationSpecialization(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 bg-white">{MPHARM_BRANCHES.map((branch) => <option key={branch.value} value={branch.value}>{branch.label}</option>)}</select></div>}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100"><h3 className="font-bold text-slate-800">{durationCourse} · {durationCategory}</h3><p className="text-xs text-slate-500 mt-1">Har semester/year ki duration alag set karein.</p></div>
                {loadingDurations ? <div className="p-8 text-center text-slate-500">Loading duration settings...</div> : <div className="divide-y divide-slate-100">{rows.map((row) => <div key={durationIdentityKey(row.identity)} className="p-4 grid grid-cols-1 sm:grid-cols-[1fr_repeat(5,minmax(90px,1fr))] gap-3 items-center"><div><div className="font-semibold text-sm text-slate-800">{row.label}</div><div className="text-xs text-slate-400">{row.identity.specialization || durationCourse}{row.identity.language ? ` · ${row.identity.language}` : ""}</div></div>{[["durationYears","Years"],["durationMonths","Months"],["durationDays","Days"],["durationHours","Hours"],["durationMinutes","Minutes"]].map(([field,label]) => <label key={field} className="block"><span className="block text-xs font-semibold text-slate-500 mb-1">{label}</span><input type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={row[field]} onChange={(e) => updateContentDuration(row.identity, field, e.target.value)} className="w-full p-3 rounded-xl border border-slate-200"/></label>)}</div>)}</div>}
              </div>
              <p className="text-xs text-slate-500 mt-4">Note: Years/Months calendar ke hisaab se add honge; Days/Hours/Minutes exact elapsed time hain. Example: 1 Year + 2 Months + 4 Hours + 8 Minutes.</p>
            </div>;
          }
          if (isBranchTab()) return renderUploadTab();
          if (activeTab === "interview-material") return <InterviewMaterial />;
          if (activeTab === "doubts") return <AdminDoubts />;
          if (activeTab === "users") return <UsersComponent />;
          if (activeTab === "profile") return <AdminProfile />;
          if (activeTab === "notice") return <AdminNotice />;

          // Manage Price tab ya default/unknown tab — Dashboard render karo
          return (
            <div className="animate-fadeIn">
              <div className="mb-8">
                <h2 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Dashboard Overview</h2>
                <p className="text-gray-500 mt-2">Welcome, {adminName}! Here's your real-time platform analytics</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 mb-8">
                <StatCard title="Total Revenue" value={formatCurrency(revenueStats.totalRevenue)} icon={Wallet} color="from-green-500 to-green-700" />
                <StatCard title="Active Sub Admins" value={stats.activeSubAdmins} icon={Users} color="from-purple-500 to-purple-700" />
                <StatCard title="Total Users" value={stats.totalUsers} icon={GraduationCap} color="from-blue-500 to-blue-700" />
                <StatCard title="Total Uploaded Documents" value={stats.totalUploadedPDFs} icon={FileText} color="from-orange-500 to-orange-700" />
                <StatCard title="Today's Revenue" value={formatCurrency(revenueStats.todayRevenue)} icon={IndianRupee} color="from-emerald-500 to-teal-700" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-8">
                {monthlyRevenue.map((month, index) => {
                  const themes = [
                    { icon: "from-emerald-500 to-teal-600", soft: "bg-emerald-50", text: "text-emerald-700", ring: "hover:border-emerald-200" },
                    { icon: "from-blue-500 to-indigo-600", soft: "bg-blue-50", text: "text-blue-700", ring: "hover:border-blue-200" },
                    { icon: "from-violet-500 to-purple-600", soft: "bg-violet-50", text: "text-violet-700", ring: "hover:border-violet-200" },
                    { icon: "from-orange-500 to-rose-500", soft: "bg-orange-50", text: "text-orange-700", ring: "hover:border-orange-200" }
                  ];
                  const theme = themes[index % themes.length];
                  return (
                    <button key={month.key} type="button" onClick={() => setSelectedRevenueMonth(month)} className={`group relative overflow-hidden text-left bg-white rounded-2xl p-5 shadow-md border border-gray-100 ${theme.ring} hover:shadow-xl hover:-translate-y-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-300`}>
                      <div className="absolute -right-7 -top-8 w-28 h-28 rounded-full bg-gray-50 group-hover:scale-125 transition-transform duration-300" />
                      <div className="relative flex items-center justify-between gap-3">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${theme.icon} flex items-center justify-center shadow-lg`}><Wallet size={23} className="text-white" /></div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${theme.soft} ${theme.text}`}>{month.transactionCount} payments</span>
                      </div>
                      <p className="relative mt-5 text-sm font-semibold text-gray-500">{month.label}</p>
                      <p className="relative mt-1 text-3xl font-extrabold tracking-tight text-gray-900">{formatCurrency(month.totalRevenue)}</p>
                      <div className="relative mt-4 flex items-center justify-between border-t border-gray-100 pt-3"><span className="text-xs text-gray-400">Successful payments</span><span className={`text-xs font-bold ${theme.text}`}>View history →</span></div>
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-lg border border-gray-100 mb-8">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Student Purchase Summary</h3>
                    <p className="text-sm text-gray-500 mt-1">Each student appears once • Successful payments only</p>
                  </div>
                  <button type="button" onClick={fetchAllData} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500" title="Refresh purchases"><RefreshCw size={18} /></button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left">
                    <thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                      <th className="py-3 px-3 font-semibold">Student Name</th>
                      <th className="py-3 px-3 font-semibold">Purchased Courses</th>
                      <th className="py-3 px-3 font-semibold">Total Payment</th>
                    </tr></thead>
                    <tbody>
                      {studentPurchaseSummary.length ? studentPurchaseSummary.map((student) => (
                        <tr key={student.userId} className="border-b border-gray-50 hover:bg-blue-50/40">
                          <td className="py-4 px-3"><button type="button" onClick={() => setSelectedPurchaseStudent(student)} className="font-semibold text-blue-700 hover:text-blue-900 hover:underline text-left">{student.name || 'Unnamed Student'}</button><p className="text-xs text-gray-400 mt-1">{student.email || student.mobile || ''}</p></td>
                          <td className="py-4 px-3"><div className="flex flex-wrap gap-1.5">{(student.courses || []).map((course, index) => <span key={`${course}-${index}`} className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium">{course}</span>)}</div></td>
                          <td className="py-4 px-3"><span className="font-semibold text-gray-800">{(student.paymentAmounts || []).map((amount) => formatCurrency(amount)).join(' + ')} = {formatCurrency(student.totalPaid)}</span></td>
                        </tr>
                      )) : <tr><td colSpan="3" className="py-10 text-center text-gray-400">No successful student purchases found</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-lg border border-gray-100 mb-8">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                      <FileText size={22} className="text-orange-500" />
                      Last 50 Uploaded Documents
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      Latest uploads first • Showing {latestUploadedPdfs.length} available document{latestUploadedPdfs.length === 1 ? "" : "s"} (Branch uploads + all Interview Material files)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={fetchAllData}
                    className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"
                    title="Refresh uploaded PDFs"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>

                {latestUploadedPdfs.length > 0 ? (
                  <div className="space-y-3">
                    {latestUploadedPdfs.map((pdf, index) => (
                      <div
                        key={`${pdf.collection || "pdf"}-${pdf._id}`}
                        className="relative rounded-2xl border border-gray-100 bg-gradient-to-r from-white to-slate-50 p-4 sm:p-5 hover:border-orange-200 hover:shadow-md transition-all"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
                              <FileText size={20} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-bold text-gray-800 break-words">
                                  {pdf.fileName || pdf.title || "Untitled File"}
                                </h4>
                                <span className="text-[10px] font-bold uppercase tracking-wide rounded-full bg-orange-50 text-orange-700 px-2 py-1">
                                  {pdf.collection || "PDF"}
                                </span>
                              </div>
                              <p className="text-xs text-gray-500 mt-1 break-words">
                                {[
                                  pdf.course || pdf.branch,
                                  pdf.category,
                                  pdf.semester ? `Semester ${pdf.semester}` : "",
                                  pdf.year,
                                  pdf.language,
                                  pdf.mpharmBranch,
                                  pdf.subject ? `Subject: ${pdf.subject}` : "",
                                  pdf.unit ? `Unit ${pdf.unit}` : ""
                                ].filter(Boolean).join(" • ") || "Course details not recorded"}
                              </p>
                              {pdf.description && (
                                <p className="text-xs text-gray-400 mt-2 line-clamp-2">{pdf.description}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-xs text-gray-400">
                                {pdf.fileSize && <span>{pdf.fileSize}</span>}
                                {pdf.fileName && pdf.fileName.includes(".") && (
                                  <span>{pdf.fileName.split(".").pop().toUpperCase()} FILE</span>
                                )}
                                <span>{pdf.createdAt ? new Date(pdf.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Upload date not recorded"}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 py-14 text-center">
                    <FileText size={42} className="mx-auto mb-3 text-gray-300" />
                    <p className="font-semibold text-gray-600">No Documents Uploaded Yet</p>
                    <p className="text-sm text-gray-400 mt-1">Uploaded PDF details will appear here.</p>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {selectedRevenueMonth && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5">
          <button type="button" aria-label="Close monthly payment history" className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={() => setSelectedRevenueMonth(null)} />
          <div className="relative w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 p-5 sm:p-6 bg-gradient-to-r from-slate-50 to-white">
              <div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Monthly payment report</p><h3 className="mt-1 text-2xl font-extrabold text-gray-900">{selectedRevenueMonth.label}</h3><p className="mt-1 text-sm text-gray-500">{selectedRevenueMonth.transactionCount} successful transactions</p></div>
              <button type="button" onClick={() => setSelectedRevenueMonth(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><X size={21} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5 sm:p-6 pb-2">
              <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-700">TOTAL REVENUE</p><p className="mt-1 text-2xl font-extrabold text-emerald-800">{formatCurrency(selectedRevenueMonth.totalRevenue)}</p></div>
              <div className="rounded-2xl bg-indigo-50 p-4"><p className="text-xs font-semibold text-indigo-700">SUCCESSFUL PAYMENTS</p><p className="mt-1 text-2xl font-extrabold text-indigo-800">{selectedRevenueMonth.transactionCount}</p></div>
            </div>
            <div className="max-h-[58vh] overflow-auto p-5 sm:p-6 pt-3">
              {selectedRevenueMonth.payments?.length ? (
                <div className="overflow-x-auto rounded-2xl border border-gray-100"><table className="w-full min-w-[900px] text-left"><thead className="sticky top-0 bg-gray-50"><tr className="text-xs uppercase tracking-wide text-gray-500"><th className="p-3">Student</th><th className="p-3">Course / Purchase</th><th className="p-3">Amount</th><th className="p-3">Payment ID</th><th className="p-3">Order ID</th><th className="p-3">Date &amp; Time</th></tr></thead><tbody>{selectedRevenueMonth.payments.map((payment) => <tr key={payment.paymentRecordId} className="border-t border-gray-100 align-top"><td className="p-3"><p className="font-semibold text-gray-800">{payment.studentName}</p><p className="text-xs text-gray-500">{payment.email || payment.mobile || "Contact not available"}</p>{payment.email && payment.mobile && <p className="text-xs text-gray-500">{payment.mobile}</p>}</td><td className="p-3"><p className="font-medium text-gray-800">{payment.productTitle || payment.productType || "Purchase"}</p><p className="mt-1 text-xs text-indigo-700">{[payment.course, payment.category, payment.semester ? `Semester ${payment.semester}` : "", payment.year ? `Year ${payment.year}` : "", payment.language, payment.specialization].filter(Boolean).join(" • ") || "Details not recorded"}</p></td><td className="p-3 font-bold text-gray-900">{formatCurrency(payment.amount)}</td><td className="p-3 text-xs text-gray-500 break-all">{payment.paymentId || "—"}</td><td className="p-3 text-xs text-gray-500 break-all">{payment.orderId || "—"}</td><td className="p-3 text-xs text-gray-600 whitespace-nowrap">{payment.paidAt ? new Date(payment.paidAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"}</td></tr>)}</tbody></table></div>
              ) : <div className="py-14 text-center text-gray-400">No successful payments found for this month.</div>}
            </div>
          </div>
        </div>
      )}

      {selectedPurchaseStudent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
          <button type="button" aria-label="Close student purchase details" className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setSelectedPurchaseStudent(null)} />
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-5 sm:p-6">
              <div><h3 className="text-xl sm:text-2xl font-bold text-gray-800">{selectedPurchaseStudent.name || 'Student Details'}</h3><p className="text-sm text-gray-500 mt-1">{selectedPurchaseStudent.email || 'No email'} {selectedPurchaseStudent.mobile ? ` • ${selectedPurchaseStudent.mobile}` : ''}</p></div>
              <button type="button" onClick={() => setSelectedPurchaseStudent(null)} className="p-2 rounded-xl hover:bg-gray-100"><X size={20} /></button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto max-h-[calc(90vh-150px)]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5"><p className="text-sm text-gray-500">{selectedPurchaseStudent.purchases?.length || 0} successful purchase(s)</p><p className="text-lg font-bold text-emerald-700">{(selectedPurchaseStudent.paymentAmounts || []).map((amount) => formatCurrency(amount)).join(' + ')} = {formatCurrency(selectedPurchaseStudent.totalPaid)}</p></div>
              <div className="space-y-3">
                {(selectedPurchaseStudent.purchases || []).map((purchase, index) => (
                  <div key={purchase.paymentRecordId || purchase.paymentId || index} className="rounded-2xl border border-gray-100 p-4 bg-gray-50/70">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-gray-800">{purchase.productTitle || purchase.productType || 'Course purchase'}</p><p className="text-sm text-indigo-700 mt-1">{[purchase.course, purchase.category, purchase.semester ? `Semester ${purchase.semester}` : '', purchase.year ? `Year ${purchase.year}` : '', purchase.language, purchase.specialization].filter(Boolean).join(' • ') || 'Course details not recorded'}</p></div><p className="font-bold text-gray-900">{formatCurrency(purchase.amount)}</p></div>
                    <div className="grid sm:grid-cols-2 gap-2 mt-3 text-xs text-gray-500"><p>Status: <span className="font-semibold text-green-700">{purchase.status}</span></p><p>Date: {purchase.purchasedAt ? new Date(purchase.purchasedAt).toLocaleString('en-IN') : '—'}</p><p className="break-all">Razorpay Payment ID: {purchase.paymentId || '—'}</p><p className="break-all">Order ID: {purchase.orderId || '—'}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ✅ PREMIUM LIGHT THEME — MANAGE PRICE MODAL                  */}
      {/* ============================================================ */}
      {showPriceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-md"
            onClick={closePriceModal}
          />

          {/* Modal */}
          <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#FCFCFD] rounded-3xl shadow-[0_20px_60px_-15px_rgba(15,23,42,0.25)] border border-slate-200/70 overflow-hidden animate-fadeIn">

            {/* ── Header ── */}
            <div className="relative px-6 sm:px-8 py-6 border-b border-slate-100 bg-gradient-to-br from-white via-amber-50/40 to-white">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-200/60">
                    <Tag size={22} className="text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-['Space_Grotesk'] font-extrabold text-slate-900 tracking-tight">
                      Manage Pricing
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 font-['Inter'] mt-0.5">
                      Configure course &amp; content-level access rules
                    </p>
                  </div>
                </div>
                <button
                  onClick={closePriceModal}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* ── Scrollable Body ── */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-8">

              {/* Hierarchical course -> category -> semester/year pricing */}
              <section className="space-y-3">
                <div className="mb-4">
                  <h4 className="text-sm font-['Inter'] font-bold uppercase tracking-wider text-slate-700">Choose Course</h4>
                  <p className="text-xs text-slate-500 mt-1">Course par click karein, phir category, phir semester/year ki price set karein.</p>
                </div>
                {Object.keys(COURSE_CONFIG).map((course) => {
                  const courseOpen = expandedPriceCourse === course;
                  const categoriesForCourse = ["Notes", "Exam Crash Course", "PYQs"];
                  const config = COURSE_CONFIG[course];
                  return (
                    <div key={course} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                      <button type="button" onClick={() => { setExpandedPriceCourse(courseOpen ? "" : course); setExpandedPriceCategory(""); }} className={`w-full flex items-center justify-between p-4 text-left font-bold ${courseOpen ? "bg-amber-50 text-amber-900" : "text-slate-800 hover:bg-slate-50"}`}>
                        <span className="flex items-center gap-3"><GraduationCap size={19} />{course}</span>
                        {courseOpen ? <ChevronDown size={18} /> : <ArrowRight size={18} />}
                      </button>
                      {courseOpen && <div className="p-3 sm:p-4 space-y-2 border-t border-slate-100">
                        {categoriesForCourse.map((category) => {
                          const categoryKey = `${course}::${category}`;
                          const categoryOpen = expandedPriceCategory === categoryKey;
                          return <div key={category} className="rounded-xl border border-slate-200 overflow-hidden">
                            <button type="button" onClick={() => setExpandedPriceCategory(categoryOpen ? "" : categoryKey)} className={`w-full flex items-center justify-between p-3 text-left font-semibold text-sm ${categoryOpen ? "bg-violet-50 text-violet-800" : "bg-white text-slate-700 hover:bg-slate-50"}`}>
                              <span className="flex items-center gap-2"><BookOpen size={16}/>{category}</span>
                              {categoryOpen ? <ChevronDown size={16}/> : <ArrowRight size={16}/>}
                            </button>
                            {categoryOpen && <div className="p-3 space-y-3 bg-slate-50/60 border-t border-slate-100">
                              {course === "M.Pharm" && <div>
                                <label className="block text-xs font-bold text-slate-600 mb-1">Specialization</label>
                                <select value={selectedMPharmSpecialization} onChange={(e) => setSelectedMPharmSpecialization(e.target.value)} className="w-full sm:max-w-sm px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm">
                                  {MPHARM_BRANCHES.map((branch) => <option key={branch.value} value={branch.value}>{branch.label}</option>)}
                                </select>
                              </div>}
                              <div className="space-y-3">
                                {config.options.map((option) => {
                                  const isSemester = config.type === "semester";
                                  const base = { course, category, semester: isSemester ? option.value : "", year: isSemester ? "" : option.value, language: "", specialization: course === "M.Pharm" ? selectedMPharmSpecialization : "" };
                                  const languages = course === "D.Pharm" ? [{value:"Hindi", label:"Hindi"},{value:"English",label:"English"}] : [{value:"",label:""}];
                                  return languages.map((lang) => {
                                    const identity = { ...base, language: lang.value };
                                    const ruleIndex = findPricingRule(identity);
                                    const rule = ruleIndex >= 0 ? contentPrices[ruleIndex] : null;
                                    const isFree = rule?.accessType === "free";
                                    const originalPrice = Math.max(0, Number(rule?.price ?? 99) || 0);
                                    const discountPercent = Math.min(100, Math.max(0, Number(rule?.discount ?? 0) || 0));
                                    const finalPrice = isFree ? 0 : Math.round((originalPrice * (1 - discountPercent / 100) + Number.EPSILON) * 100) / 100;
                                    const itemLabel = option.label + (lang.label ? ` · ${lang.label}` : "");
                                    return <div key={`${option.value}-${lang.value || "all"}`} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                        <div className="sm:w-40 shrink-0">
                                          <div className="font-bold text-sm text-slate-800">{itemLabel}</div>
                                          <div className={`text-[11px] mt-1 font-semibold ${!rule ? "text-slate-400" : isFree ? "text-emerald-600" : "text-violet-600"}`}>{!rule ? "Not configured" : isFree ? "FREE · ₹0.00" : `PRICE · ₹${originalPrice.toFixed(2)}`}</div>
                                          {rule && <div className="text-[11px] mt-1 font-bold text-emerald-700">FINAL PRICE · ₹{finalPrice.toFixed(2)}</div>}
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                                          <div className="col-span-2 sm:col-span-1">
                                            <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Access</label>
                                            <select value={rule?.accessType || "paid"} onChange={(e) => updatePricingIdentity(identity, "accessType", e.target.value)} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white text-sm">
                                              <option value="paid">Paid</option><option value="free">Free</option>
                                            </select>
                                          </div>
                                          <div>
                                            <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Price ₹</label>
                                            <input type="text" inputMode="decimal" pattern="[0-9]*[.]?[0-9]*" disabled={isFree} value={isFree ? "0" : (rule?.price ?? 99)} onChange={(e) => { const value = e.target.value; if (value === "" || /^\d*\.?\d*$/.test(value)) updatePricingIdentity(identity, "price", value === "" || value === "." ? value : value); }} className="w-full min-w-0 px-2 py-2 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-100" />
                                          </div>
                                          <div>
                                            <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Discount %</label>
                                            <input type="text" inputMode="decimal" pattern="[0-9]*[.]?[0-9]*" disabled={isFree} value={isFree ? "0" : (rule?.discount ?? 0)} onChange={(e) => { const value = e.target.value; if (value === "" || /^\d*\.?\d*$/.test(value)) updatePricingIdentity(identity, "discount", value); }} className="w-full min-w-0 px-2 py-2 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-100" />
                                          </div>
                                          <div className="flex items-end">
                                            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 pb-2"><input type="checkbox" checked={rule?.isActive !== false} onChange={(e) => updatePricingIdentity(identity, "isActive", e.target.checked)} /> Active</label>
                                          </div>
                                        </div>
                                      </div>
                                    </div>;
                                  });
                                })}
                              </div>
                            </div>}
                          </div>;
                        })}
                      </div>}
                    </div>
                  );
                })}

                {/* Interview Material — sixth option, directly below PhD */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      const isOpen = expandedPriceCourse === "Interview Material";
                      setExpandedPriceCourse(isOpen ? "" : "Interview Material");
                      setExpandedPriceCategory("");
                    }}
                    className={`w-full flex items-center justify-between p-4 text-left font-bold ${
                      expandedPriceCourse === "Interview Material"
                        ? "bg-orange-50 text-orange-900"
                        : "text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <BookOpen size={19} />
                      <span>
                        <span className="block">Interview Material</span>
                        <span className="block text-xs font-normal text-slate-500 mt-1">
                          One-time payment · Unlock all PDFs
                        </span>
                      </span>
                    </span>
                    {expandedPriceCourse === "Interview Material"
                      ? <ChevronDown size={18} />
                      : <ArrowRight size={18} />}
                  </button>

                  {expandedPriceCourse === "Interview Material" && (
                    <div className="p-4 sm:p-5 border-t border-slate-100 bg-orange-50/40 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="font-bold text-slate-900">Interview Material Pricing</h4>
                        <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-orange-100 text-orange-700">
                          Global Access
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Access</label>
                          <select
                            value={interviewMaterialPrice.accessType}
                            onChange={(e) => setInterviewMaterialPrice((current) => ({
                              ...current,
                              accessType: e.target.value,
                              ...(e.target.value === "free" ? { price: 0, discount: 0 } : {})
                            }))}
                            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm"
                          >
                            <option value="paid">Paid</option>
                            <option value="free">Free</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Price ₹</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={interviewMaterialPrice.accessType === "free" ? "0" : interviewMaterialPrice.price}
                            disabled={interviewMaterialPrice.accessType === "free"}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value === "" || /^\d*\.?\d*$/.test(value)) {
                                setInterviewMaterialPrice((current) => ({ ...current, price: value }));
                              }
                            }}
                            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Discount %</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={interviewMaterialPrice.accessType === "free" ? "0" : interviewMaterialPrice.discount}
                            disabled={interviewMaterialPrice.accessType === "free"}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value === "" || /^\d*\.?\d*$/.test(value)) {
                                setInterviewMaterialPrice((current) => ({ ...current, discount: value }));
                              }
                            }}
                            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-100"
                          />
                        </div>
                        <div className="flex items-end">
                          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 pb-3">
                            <input
                              type="checkbox"
                              checked={interviewMaterialPrice.isActive !== false}
                              onChange={(e) => setInterviewMaterialPrice((current) => ({
                                ...current,
                                isActive: e.target.checked
                              }))}
                            />
                            Active
                          </label>
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-emerald-700">
                        Final Price: ₹{interviewMaterialPrice.accessType === "free"
                          ? "0.00"
                          : (Math.max(0, Number(interviewMaterialPrice.price) || 0) *
                            (1 - Math.min(100, Math.max(0, Number(interviewMaterialPrice.discount) || 0)) / 100)).toFixed(2)}
                      </div>
                      <p className="text-xs text-slate-600">
                        Is price se ek successful payment par student ke liye saare Interview Material PDFs unlock honge.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-2 p-3 rounded-xl bg-sky-50 border border-sky-100 text-xs text-sky-800"><Info size={15} className="shrink-0 mt-0.5"/><p>Har category aur semester/year ka rule alag save hota hai. D.Pharm mein Hindi aur English ki pricing bhi alag hai. Interview Material ke liye ek hi payment se saare PDFs unlock honge.</p></div>
              </section>
            </div>

            {/* ── Footer Actions ── */}
            <div className="px-4 sm:px-8 py-4 border-t border-slate-100 bg-white/80 backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={handleSaveCoursePrices}
                  disabled={savingPrices}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-['Inter'] font-bold shadow-lg shadow-amber-200/60 hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingPrices ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save All Prices
                    </>
                  )}
                </button>
                <button
                  onClick={resetToDefault}
                  className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 text-sm font-['Inter'] font-bold hover:bg-slate-200 transition-colors"
                >
                  Reset Default
                </button>
                <button
                  onClick={closePriceModal}
                  className="px-4 py-3 rounded-xl text-slate-500 text-sm font-['Inter'] font-bold hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
















export default AdminDashboard;


