import { useState, useEffect, useRef } from "react";
import { User, Search, Bell, LogOut, Menu, X, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";

const AdminNavbar = ({
  notes = [],
  videos = [],
  paidPDFs = [],
  papers = [],
}) => {
  const navigate = useNavigate();
  const [adminName, setAdminName] = useState("Lala");
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin notifications
  const [showNotifications, setShowNotifications] = useState(false);
  const [adminNotices, setAdminNotices] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);

  const dropdownRef = useRef(null);
  const notificationRef = useRef(null);

  // Admin name
  useEffect(() => {
    const admin = localStorage.getItem("admin");

    if (admin) {
      try {
        const adminData = JSON.parse(admin);
        setAdminName(
          adminData.username ||
          adminData.name ||
          (adminData.email ? adminData.email.split("@")[0] : "Lala")
        );
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Search
  useEffect(() => {
    if (searchTerm.trim() === "") {
      setResults([]);
      return;
    }

    const allData = [...notes, ...videos, ...paidPDFs, ...papers];

    const filtered = allData.filter(
      (item) =>
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.course?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setResults(filtered);
  }, [searchTerm]); // Keep existing dependency behavior unchanged.

  // Close profile and notification dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadAdminNotices = async () => {
    const token =
      localStorage.getItem("adminToken") ||
      sessionStorage.getItem("adminToken");

    if (!token) {
      setNotificationError("Admin login session nahi mila. Please login again.");
      setAdminNotices([]);
      return;
    }

    setNotificationsLoading(true);
    setNotificationError("");

    try {
      const apiBase = (
        import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in"
      ).replace(/\/$/, "");

      // Existing admin-only endpoint protected by adminAuth.
      const response = await fetch(`${apiBase}/api/admin/notices`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          payload.message || `Notifications load nahi hui (${response.status})`
        );
      }

      const notices = Array.isArray(payload.notices)
        ? payload.notices
        : Array.isArray(payload.data)
          ? payload.data
          : [];

      setAdminNotices(notices);
      setNotificationsLoaded(true);
    } catch (error) {
      console.error("Admin notifications load error:", error);
      setNotificationError(error.message || "Notifications load nahi hui.");
    } finally {
      setNotificationsLoading(false);
    }
  };

  const handleNotificationClick = async () => {
    const willOpen = !showNotifications;
    setShowNotifications(willOpen);
    setShowDropdown(false);

    if (willOpen && !notificationsLoaded) {
      await loadAdminNotices();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("admin");
    navigate("/login");
  };

  const getNoticeReadCount = (notice) => {
    if (Array.isArray(notice.readBy)) return notice.readBy.length;
    return Number(notice.readCount || 0);
  };

  const getNoticeDate = (notice) => {
    const date = notice.createdAt ? new Date(notice.createdAt) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleString()
      : "";
  };

  const activeNoticeCount = adminNotices.filter(
    (notice) => notice.isActive !== false
  ).length;

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 bg-sky-100 shadow-lg">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <img src={logo} alt="PharmaVerse Logo" className="w-28 h-28 object-contain" />
            </div>

            <div className="flex items-center gap-3 relative">
              {/* SEARCH BAR */}
              <div className="relative hidden sm:block">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-52 pl-9 pr-3 py-2 rounded-full border border-gray-300 bg-white shadow-sm outline-none focus:ring-2 focus:ring-sky-400 text-sm"
                />
                {results.length > 0 && (
                  <div className="absolute top-12 left-0 w-72 bg-white shadow-2xl rounded-2xl max-h-80 overflow-y-auto z-50 border border-gray-200">
                    {results.map((item, index) => (
                      <div key={index} className="px-4 py-3 border-b hover:bg-sky-50 transition cursor-pointer">
                        <h3 className="font-semibold text-gray-800 text-sm">{item.title}</h3>
                        <p className="text-xs text-gray-500">{item.course}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ADMIN NOTIFICATIONS */}
              <div className="relative" ref={notificationRef}>
                <button
                  type="button"
                  onClick={handleNotificationClick}
                  aria-label="Open admin notices"
                  aria-expanded={showNotifications}
                  className="relative text-sky-700 hover:text-sky-900 transition cursor-pointer p-1"
                >
                  <Bell size={20} />
                  {activeNoticeCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                      {activeNoticeCount > 99 ? "99+" : activeNoticeCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-3 w-[calc(100vw-2rem)] sm:w-96 max-h-[70vh] overflow-hidden bg-white rounded-xl shadow-2xl border border-gray-200 z-[60]">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                      <div>
                        <h3 className="font-semibold text-gray-800 text-sm">Admin Notices</h3>
                        <p className="text-xs text-gray-500">
                          {activeNoticeCount} active notice{activeNoticeCount === 1 ? "" : "s"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={loadAdminNotices}
                        disabled={notificationsLoading}
                        className="text-xs font-medium text-sky-700 hover:text-sky-900 disabled:opacity-50"
                      >
                        Refresh
                      </button>
                    </div>

                    <div className="max-h-[calc(70vh-58px)] overflow-y-auto">
                      {notificationsLoading ? (
                        <p className="px-4 py-6 text-sm text-center text-gray-500">
                          Loading notices...
                        </p>
                      ) : notificationError ? (
                        <div className="px-4 py-6 text-sm text-center">
                          <p className="text-red-600">{notificationError}</p>
                          <button
                            type="button"
                            onClick={loadAdminNotices}
                            className="mt-2 text-sky-700 font-medium hover:underline"
                          >
                            Try again
                          </button>
                        </div>
                      ) : adminNotices.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-center text-gray-500">
                          Abhi koi notice available nahi hai.
                        </p>
                      ) : (
                        adminNotices.map((notice) => (
                          <div
                            key={notice._id}
                            className="px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-sky-50/60"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="text-sm font-semibold text-gray-800 break-words">
                                {notice.title || "Untitled notice"}
                              </h4>
                              <span
                                className={`shrink-0 text-[10px] px-2 py-1 rounded-full ${
                                  notice.isActive === false
                                    ? "bg-gray-100 text-gray-600"
                                    : "bg-green-100 text-green-700"
                                }`}
                              >
                                {notice.isActive === false ? "Inactive" : "Active"}
                              </span>
                            </div>
                            {notice.description && (
                              <p className="mt-1 text-xs text-gray-600 whitespace-pre-wrap break-words">
                                {notice.description}
                              </p>
                            )}
                            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-gray-400">
                              <span>{getNoticeDate(notice)}</span>
                              <span>{getNoticeReadCount(notice)} student reads</span>
                            </div>
                            {notice.linkUrl && (
                              <a
                                href={notice.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block mt-2 text-xs font-medium text-sky-700 hover:underline"
                              >
                                {notice.linkText || "Open link"}
                              </a>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* ADMIN DROPDOWN */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => {
                    setShowDropdown(!showDropdown);
                    setShowNotifications(false);
                  }}
                  className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-md border border-gray-200 hover:shadow-lg transition"
                >
                  <User size={18} className="text-sky-700" />
                  <span className="text-sky-900 text-sm font-semibold capitalize hidden sm:inline">
                    {adminName}
                  </span>
                  <ChevronDown size={16} className={`text-gray-500 transition-transform ${showDropdown ? "rotate-180" : ""}`} />
                </button>

                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="font-semibold text-gray-800 text-sm">{adminName}</p>
                      <p className="text-xs text-gray-500">Administrator</p>
                    </div>
                    <button
                      onClick={() => { setShowDropdown(false); navigate("/admin/profile"); }}
                      className="w-full text-left px-4 py-2 text-gray-700 hover:bg-sky-50 hover:text-sky-600 transition text-sm flex items-center gap-2"
                    >
                      <User size={14} /> Profile
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 transition text-sm flex items-center gap-2"
                    >
                      <LogOut size={14} /> Logout
                    </button>
                  </div>
                )}
              </div>

              {/* MOBILE MENU */}
              <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="sm:hidden text-sky-700 hover:text-sky-900 transition">
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* MOBILE MENU */}
      {mobileMenuOpen && (
        <div className="sm:hidden fixed top-16 left-0 right-0 bg-sky-100 border-b border-sky-200 px-4 py-3 z-40">
          <div className="relative mb-3">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-full border border-gray-300 bg-white shadow-sm outline-none focus:ring-2 focus:ring-sky-400 text-sm"
            />
          </div>
          <button onClick={() => { setMobileMenuOpen(false); navigate("/admin/profile"); }} className="w-full text-left text-sky-700 hover:text-sky-900 py-2 flex items-center gap-2">
            <User size={18} /> Profile
          </button>
          <button onClick={handleLogout} className="w-full text-left text-red-600 hover:text-red-700 py-2 flex items-center gap-2">
            <LogOut size={18} /> Logout
          </button>
        </div>
      )}

      <div className="h-16"></div>
    </>
  );
};

export default AdminNavbar;
