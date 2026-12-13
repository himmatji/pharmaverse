import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  User,
  ChevronDown,
  Menu,
  X,
  LogOut,
  UserCircle,
  Trash2,
  ChevronRight,
  Bell,
  ExternalLink,
} from "lucide-react";
import logo from "../assets/logo.png";
import axios from "axios";
import AuthModal from "./AuthModal";

const API_URL = "https://api.pharmaverse.co.in/api/auth";
const NOTIFICATIONS_API_URL = "https://api.pharmaverse.co.in/api/notifications";

// Normalize notice payloads from both current and legacy API response shapes.
const getNotificationArray = (payload) => {
  const candidates = [
    payload?.notices,
    payload?.notifications,
    payload?.data?.notices,
    payload?.data?.notifications,
    payload?.data,
    payload?.results,
  ];
  return candidates.find(Array.isArray) || [];
};

const normalizeNotification = (notice) => ({
  ...notice,
  _id: notice?._id || notice?.id || notice?.noticeId,
  title: notice?.title || notice?.name || "Notification",
  description: notice?.description ?? notice?.message ?? notice?.body ?? "",
  imageUrl:
    notice?.imageUrl || notice?.imageURL || notice?.image_url ||
    notice?.image || notice?.bannerUrl || notice?.banner || "",
  linkUrl: notice?.linkUrl || notice?.url || "",
  readBy: Array.isArray(notice?.readBy) ? notice.readBy : [],
});

// Determine read state for the currently logged-in user.
const isNotificationUnreadForUser = (notice, currentUserId) => {
  const readBy = Array.isArray(notice?.readBy) ? notice.readBy : [];
  const wasReadByUser = currentUserId
    ? readBy.some((entry) =>
        String(entry?._id || entry?.id || entry) === String(currentUserId)
      )
    : false;

  return !(notice?.isRead === true || notice?.read === true || wasReadByUser);
};

const Navbar = () => {
  const [activeBanner, setActiveBanner] = useState(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [openDropdown, setOpenDropdown] = useState(null);
  const [openSubmenuPath, setOpenSubmenuPath] = useState([]);

  const [submenuPositions, setSubmenuPositions] = useState({});

  const [user, setUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationItems, setNotificationItems] = useState([]);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [pushLoading, setPushLoading] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushStatus, setPushStatus] = useState("");
  const [pushError, setPushError] = useState("");
  const [showPushWelcome, setShowPushWelcome] = useState(false);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const userMenuRef = useRef(null);
  const userDropdownTimeoutRef = useRef(null);
  const closeTimeoutRef = useRef(null);
  const submenuTimeoutRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchRef = useRef(null);
  const autoPopupTimerRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);
  // Popup-seen IDs are persisted per user so a page reload never repeats
  // the same notice popup. "Seen" is separate from "read".

  /* =========================================================
     AUTH
  ========================================================= */

  useEffect(() => {
    const checkAuth = () => {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("userToken");

      const userData = localStorage.getItem("user");

      if (token && userData) {
        setIsLoggedIn(true);
        setUser(JSON.parse(userData));
      } else {
        setIsLoggedIn(false);
        setUser(null);
      }
    };

    checkAuth();

    // Re-check auth after same-tab login/logout flows as well as other-tab changes.
    window.addEventListener("storage", checkAuth);
    window.addEventListener("authChanged", checkAuth);
    window.addEventListener("userLoggedIn", checkAuth);
    window.addEventListener("userLoggedOut", checkAuth);

    return () => {
      window.removeEventListener("storage", checkAuth);
      window.removeEventListener("authChanged", checkAuth);
      window.removeEventListener("userLoggedIn", checkAuth);
      window.removeEventListener("userLoggedOut", checkAuth);
    };
  }, []);

  /* =========================================================
     NOTIFICATION UNREAD COUNT + ONE-TIME AUTO POPUP
  ========================================================= */

  useEffect(() => {
    let isMounted = true;
    let intervalId;

    const loadUnreadNotifications = async () => {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("userToken");

      // Admin notices should popup only for an authenticated user.
      // This also avoids saving popup history under a temporary token key
      // before the user's ID is available during initial page loading.
      if (!isLoggedIn || !user) return;

      if (!token) {
        if (isMounted) setNotificationCount(0);
        return;
      }

      try {
        const response = await axios.get(NOTIFICATIONS_API_URL, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000,
        });

        if (!isMounted) return;

        const payload = response?.data || {};
        const items = getNotificationArray(payload).map(normalizeNotification);
        const explicitCount =
          payload.unreadCount ??
          payload.data?.unreadCount ??
          payload.unread ??
          payload.data?.unread;
        const currentUserId = user?._id || user?.id;
        const unreadItems = items.filter((notice) =>
          isNotificationUnreadForUser(notice, currentUserId)
        );
        const parsedExplicitCount =
          explicitCount == null ? NaN : Number(explicitCount);
        const count = Number.isFinite(parsedExplicitCount)
          ? parsedExplicitCount
          : unreadItems.length;

        setNotificationCount(Math.max(0, count));

        // Show ONLY the newest unread notice in a popup.
        // On login/first load, older unread notices are skipped for popups;
        // they remain unread and continue contributing to the bell badge.
        // If several new notices arrive between polls, collapse them into one
        // popup for the newest notice and mark the whole batch as popup-seen.
        const getNoticeTimestamp = (notice) => {
          const dateValue =
            notice?.createdAt ||
            notice?.created_at ||
            notice?.date ||
            notice?.updatedAt ||
            notice?.timestamp;

          if (dateValue) {
            const parsed = new Date(dateValue).getTime();
            if (Number.isFinite(parsed)) return parsed;
          }

          // MongoDB ObjectId starts with a 4-byte creation timestamp.
          const id = String(notice?._id || notice?.id || "");
          if (/^[a-f0-9]{24}$/i.test(id)) {
            return parseInt(id.slice(0, 8), 16) * 1000;
          }

          return 0;
        };

        // Store popup-seen IDs in localStorage, scoped to this user.
        // This survives reloads and browser restarts without marking notices read.
        const popupUserKey = String(
          currentUserId ||
          user?.email ||
          user?.mobile ||
          token
        );
        const popupSeenStorageKey =
          `pharmaverse:notification-popup-seen:${popupUserKey}`;

        let popupSeenIds = [];
        try {
          const savedIds = JSON.parse(
            localStorage.getItem(popupSeenStorageKey) || "[]"
          );
          if (Array.isArray(savedIds)) {
            popupSeenIds = savedIds.map((id) => String(id));
          }
        } catch (storageError) {
          console.warn("Could not read notification popup history:", storageError);
        }

        const popupSeenSet = new Set(popupSeenIds);
        const unseenUnreadItems = unreadItems.filter((notice) => {
          const noticeId = String(notice._id || notice.id || "");
          return noticeId && !popupSeenSet.has(noticeId);
        });

        if (
          unseenUnreadItems.length > 0 &&
          !showNotifications &&
          !selectedNotification
        ) {
          const newestNotice = [...unseenUnreadItems].sort(
            (a, b) => getNoticeTimestamp(b) - getNoticeTimestamp(a)
          )[0];

          // Mark the whole unseen batch as popup-seen BEFORE showing the popup.
          // Therefore 5-6 notices received while the student was logged out
          // produce only one popup (the newest), and none repeat after reload.
          // This does NOT mark any notice as read or change the bell badge.
          unseenUnreadItems.forEach((notice) => {
            const noticeId = String(notice._id || notice.id || "");
            if (noticeId) popupSeenSet.add(noticeId);
          });

          try {
            localStorage.setItem(
              popupSeenStorageKey,
              JSON.stringify(Array.from(popupSeenSet))
            );
          } catch (storageError) {
            console.warn("Could not save notification popup history:", storageError);
          }

          setSelectedNotification(newestNotice);
          setShowNotifications(true);

          if (autoPopupTimerRef.current) {
            window.clearTimeout(autoPopupTimerRef.current);
          }

          autoPopupTimerRef.current = window.setTimeout(() => {
            setShowNotifications(false);
            setSelectedNotification(null);
            autoPopupTimerRef.current = null;
            // Badge stays — do NOT touch notificationCount or call /read here.
          }, 10000);
        }

        hasLoadedOnceRef.current = true;
      } catch (error) {
        if (error.response?.status === 401) {
          setNotificationCount(0);
        }
      }
    };

    loadUnreadNotifications();
    intervalId = window.setInterval(loadUnreadNotifications, 10000);

    const handleNotificationUpdate = () => loadUnreadNotifications();
    window.addEventListener("notificationsUpdated", handleNotificationUpdate);
    window.addEventListener("storage", handleNotificationUpdate);

    return () => {
      isMounted = false;
      if (intervalId) window.clearInterval(intervalId);
      window.removeEventListener("notificationsUpdated", handleNotificationUpdate);
      window.removeEventListener("storage", handleNotificationUpdate);
    };
    // Recreate the polling closure when the notification panel opens/closes.
    // Popup-seen IDs are persisted before display, so this cannot repeat the
    // same notice after a refresh or when this effect is recreated.
  }, [isLoggedIn, user, showNotifications, selectedNotification]);

  // Save the prompt state on the server so old users never see it again
  // just because they log in from a new browser or device.
  const markPushWelcomeSeen = async () => {
    const token = localStorage.getItem("token") || localStorage.getItem("userToken");
    if (!token || !user?.pushWelcomePromptPending) return false;

    try {
      await axios.post(
        `${API_URL}/push-welcome-seen`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
      );

      setUser((previous) => {
        if (!previous) return previous;
        const updatedUser = { ...previous, pushWelcomePromptPending: false };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        return updatedUser;
      });
      return true;
    } catch (error) {
      console.error("Could not save push welcome prompt status:", error);
      return false;
    }
  };

  // Only accounts explicitly marked by the backend at signup can see this prompt.
  // Existing accounts default to false in the database, across every device.
  useEffect(() => {
    let cancelled = false;
    let timer;

    const checkFirstTimePrompt = async () => {
      if (!isLoggedIn || !user || user.pushWelcomePromptPending !== true) {
        setShowPushWelcome(false);
        return;
      }

      try {
        if (
          "serviceWorker" in navigator &&
          "PushManager" in window &&
          "Notification" in window
        ) {
          const registration =
            (await navigator.serviceWorker.getRegistration("/")) ||
            (await navigator.serviceWorker.getRegistration());
          const subscription = await registration?.pushManager?.getSubscription();

          if (cancelled) return;
          if (subscription && Notification.permission === "granted") {
            setPushEnabled(true);
            await markPushWelcomeSeen();
            return;
          }
        }
      } catch (error) {
        console.warn("Could not check existing push subscription:", error);
      }

      timer = window.setTimeout(() => {
        if (!cancelled) setShowPushWelcome(true);
      }, 1000);
    };

    checkFirstTimePrompt();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [isLoggedIn, user]);

  // Close the signup welcome prompt once push has been enabled.
  useEffect(() => {
    if (!pushEnabled || user?.pushWelcomePromptPending !== true) return;
    setShowPushWelcome(false);
    markPushWelcomeSeen();
  }, [pushEnabled, user]);

  // Keep the toggle in sync with this browser/device subscription.
  useEffect(() => {
    let cancelled = false;

    const syncPushStatus = async () => {
      if (!isLoggedIn || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        if (!cancelled) setPushEnabled(false);
        return;
      }

      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (!cancelled) setPushEnabled(Boolean(subscription) && Notification.permission === "granted");
      } catch (error) {
        console.error("Could not check push notification status:", error);
        if (!cancelled) setPushEnabled(false);
      }
    };

    if (showNotifications) syncPushStatus();

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, showNotifications]);

  const urlBase64ToUint8Array = (base64String) => {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
  };

  const togglePushNotifications = async () => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("userToken");

    if (!token) {
      setPushError("Push notifications enable karne ke liye pehle login karein.");
      return;
    }

    // If already enabled, unsubscribe this device and remove its server record.
    if (pushEnabled) {
      setPushLoading(true);
      setPushError("");
      setPushStatus("");

      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();

        if (subscription) {
          await axios.post(
            `${NOTIFICATIONS_API_URL}/unsubscribe`,
            { endpoint: subscription.endpoint },
            {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 15000,
            }
          );

          const unsubscribed = await subscription.unsubscribe();
          if (!unsubscribed) {
            throw new Error("Browser subscription disable nahi ho paayi. Dobara try karein.");
          }
        }

        setPushEnabled(false);
        setPushStatus("Notifications disabled on this device.");
      } catch (error) {
        console.error("Disable push notifications error:", error);
        setPushError(
          error.response?.data?.message ||
          error.message ||
          "Push notifications disable nahi ho paayi."
        );
      } finally {
        setPushLoading(false);
      }
      return;
    }

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushError("Is browser mein web push notifications supported nahi hain.");
      return;
    }

    if (!("Notification" in window)) {
      setPushError("Is browser mein notification permission available nahi hai.");
      return;
    }

    setPushLoading(true);
    setPushError("");
    setPushStatus("");

    try {
      if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") {
        throw new Error("Push notifications ke liye HTTPS connection zaroori hai.");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(
          permission === "denied"
            ? "Browser settings mein PharmaVerse notifications allow karein."
            : "Notification permission allow nahi hui."
        );
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const keyResponse = await axios.get(
        `${NOTIFICATIONS_API_URL}/vapid-public-key`,
        { timeout: 15000 }
      );
      const publicKey = keyResponse?.data?.publicKey || keyResponse?.data?.key;

      if (!publicKey) {
        throw new Error("Server se VAPID public key nahi mili.");
      }

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      await axios.post(
        `${NOTIFICATIONS_API_URL}/subscribe`,
        subscription.toJSON(),
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000,
        }
      );

      setPushEnabled(true);
      setShowPushWelcome(false);
      await markPushWelcomeSeen();
      setPushStatus("Notifications enabled on this device.");
    } catch (error) {
      console.error("Enable push notifications error:", error);
      setPushError(
        error.response?.data?.message ||
        error.message ||
        "Push notifications enable nahi ho paayi."
      );
    } finally {
      setPushLoading(false);
    }
  };

  /* =========================================================
     NOTIFICATIONS PANEL
  ========================================================= */

  const loadNotifications = async () => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("userToken");

    if (!token) {
      setNotificationItems([]);
      setNotificationCount(0);
      setNotificationsError("Please log in to view notifications.");
      return;
    }

    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const response = await axios.get(NOTIFICATIONS_API_URL, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      const payload = response?.data || {};
      const items = getNotificationArray(payload).map(normalizeNotification);
      setNotificationItems(items);
      const explicitCount = payload.unreadCount ?? payload.data?.unreadCount ?? payload.unread ?? payload.data?.unread;
      const currentUserId = user?._id || user?.id;
      const calculatedCount = items.filter((notice) =>
        isNotificationUnreadForUser(notice, currentUserId)
      ).length;
      const count = explicitCount == null ? calculatedCount : Number(explicitCount);
      setNotificationCount(Number.isFinite(count) ? Math.max(0, count) : calculatedCount);
    } catch (error) {
      setNotificationsError(
        error.response?.data?.message ||
        "Notifications load nahi ho paayi. Backend API check karein."
      );
    } finally {
      setNotificationsLoading(false);
    }
  };

  const openNotifications = () => {
    if (autoPopupTimerRef.current) {
      window.clearTimeout(autoPopupTimerRef.current);
      autoPopupTimerRef.current = null;
    }
    setShowNotifications(true);
    setSelectedNotification(null);
    loadNotifications();
  };

  const closeNotifications = () => {
    if (autoPopupTimerRef.current) {
      window.clearTimeout(autoPopupTimerRef.current);
      autoPopupTimerRef.current = null;
    }
    setShowNotifications(false);
    setSelectedNotification(null);
  };

  const openNotificationDetails = async (notice) => {
    if (autoPopupTimerRef.current) {
      window.clearTimeout(autoPopupTimerRef.current);
      autoPopupTimerRef.current = null;
    }
    setSelectedNotification(notice);
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("userToken");
    const isRead = Array.isArray(notice.readBy)
      ? notice.readBy.some((entry) => String(entry?._id || entry) === String(user?._id || user?.id))
      : Boolean(notice.isRead || notice.read);

    if (!isRead && token && notice._id) {
      try {
        await axios.post(
          `${NOTIFICATIONS_API_URL}/${notice._id}/read`,
          {},
          { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
        );
        setNotificationItems((previous) => previous.map((item) =>
          item._id === notice._id ? { ...item, isRead: true, read: true } : item
        ));
        setNotificationCount((previous) => Math.max(0, previous - 1));
        window.dispatchEvent(new Event("notificationsUpdated"));
      } catch (error) {}
    }
  };

  /* =========================================================
     USER OUTSIDE CLICK
  ========================================================= */

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target)
      ) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  /* =========================================================
     LOGOUT
  ========================================================= */

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userToken");
    localStorage.removeItem("user");
    localStorage.removeItem("isLoggedIn");

    setIsLoggedIn(false);
    setUser(null);
    setShowUserMenu(false);

    navigate("/");

    setTimeout(() => {
      window.location.reload();
    }, 100);
  };

  /* =========================================================
     DELETE ACCOUNT
  ========================================================= */

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      setDeleteError("Please enter your password");
      return;
    }

    setDeleteLoading(true);
    setDeleteError("");

    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("userToken");

      const response = await axios.delete(
        `${API_URL}/delete-account`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          data: {
            password: deletePassword,
          },
        }
      );

      if (response.data.success) {
        localStorage.removeItem("token");
        localStorage.removeItem("userToken");
        localStorage.removeItem("user");
        localStorage.removeItem("isLoggedIn");

        setShowDeleteModal(false);
        setDeletePassword("");
        setIsLoggedIn(false);
        setUser(null);

        navigate("/");

        setTimeout(() => {
          window.location.reload();
        }, 100);
      }
    } catch (error) {
      setDeleteError(
        error.response?.data?.message ||
          "Failed to delete account"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  /* =========================================================
     USER MENU
  ========================================================= */

  const handleUserMouseEnter = () => {
    if (userDropdownTimeoutRef.current) {
      clearTimeout(userDropdownTimeoutRef.current);
    }

    setShowUserMenu(true);
  };

  const handleUserMouseLeave = () => {
    userDropdownTimeoutRef.current = setTimeout(() => {
      setShowUserMenu(false);
    }, 300);
  };

  const handleDropdownMouseEnter = () => {
    if (userDropdownTimeoutRef.current) {
      clearTimeout(userDropdownTimeoutRef.current);
    }

    setShowUserMenu(true);
  };

  const handleDropdownMouseLeave = () => {
    userDropdownTimeoutRef.current = setTimeout(() => {
      setShowUserMenu(false);
    }, 300);
  };

  /* =========================================================
     SEARCH DATA
  ========================================================= */

  const searchableData = [
    {
      title: "B.Pharm Sem 1 - Pharmaceutics Notes",
      path: "/bpharm",
      sectionId: "notes",
      category: "B.Pharm",
      type: "Notes",
    },
    {
      title: "B.Pharm Sem 1 - Semester PDF",
      path: "/bpharm",
      sectionId: "semester",
      category: "B.Pharm",
      type: "Semester PDFs",
    },

    {
      title: "D.Pharm Hindi Notes",
      path: "/dpharm",
      sectionId: "hindi-notes",
      category: "D.Pharm",
      type: "Hindi Notes",
    },
    {
      title: "D.Pharm English Notes",
      path: "/dpharm",
      sectionId: "english-notes",
      category: "D.Pharm",
      type: "English Notes",
    },
    {
      title: "D.Pharm Exam Crash Course",
      path: "/dpharm",
      sectionId: "exam-crash-course",
      category: "D.Pharm",
      type: "Exam Crash Course",
    },
    {
      title: "D.Pharm PYQs",
      path: "/dpharm",
      sectionId: "pyqs",
      category: "D.Pharm",
      type: "PYQs",
    },

    {
      title: "M.Pharm Sem 1 - Notes",
      path: "/mpharm",
      sectionId: "notes",
      category: "M.Pharm",
      type: "Notes",
    },
    {
      title: "M.Pharm Sem 1 - Semester PDF",
      path: "/mpharm",
      sectionId: "semester",
      category: "M.Pharm",
      type: "Semester PDFs",
    },
    {
      title: "Pharm.D Notes",
      path: "/pharmd",
      sectionId: "notes",
      category: "Pharm.D",
      type: "Notes",
    },
    {
      title: "Pharm.D 1st Year PDFs",
      path: "/pharmd",
      sectionId: "yearwise",
      year: 1,
      category: "Pharm.D",
      type: "Year-wise PDFs",
    },
    {
      title: "PhD Notes",
      path: "/phd",
      sectionId: "notes",
      category: "PhD",
      type: "Notes",
    },
    {
      title: "PhD Semester 1 PDFs",
      path: "/phd",
      sectionId: "yearwise",
      year: 1,
      category: "PhD",
      type: "Semester PDFs",
    },
  ];

  const handleSearch = (query) => {
    setSearchQuery(query);

    if (query.trim() === "") {
      setSearchResults([]);
      setShowSearchDropdown(false);
      return;
    }

    const lowerQuery = query.toLowerCase();

    const results = searchableData.filter(
      (item) =>
        item.title.toLowerCase().includes(lowerQuery) ||
        item.category.toLowerCase().includes(lowerQuery) ||
        item.type.toLowerCase().includes(lowerQuery)
    );

    setSearchResults(results.slice(0, 8));
    setShowSearchDropdown(true);
  };

  const handleResultClick = (result) => {
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchDropdown(false);

    navigate(result.path, {
      state: {
        scrollTo: result.sectionId,
        semester: result.semester,
        year: result.year,
        language: result.language,
        type: result.type,
        subject: result.subject,
      },
    });
  };


  // B.Pharm Navbar navigation must never skip the semester payment gate.
  // If access is not confirmed, open the category's semester-selection step;
  // the existing BPharm semester card then opens its normal purchase flow.
  const navigateBPharmMenuItem = async (item) => {
    if (!item?.path) return;

    const category = item.category || item.name;
    const semester = Number(item.semester);
    const hasSemester = Number.isInteger(semester) && semester >= 1 && semester <= 8;

    if (!hasSemester) {
      navigate(item.path, {
        state: {
          course: "B.Pharm",
          category,
          scrollTo: item.sectionId,
          contentType: item.contentType || category,
        },
      });
      setOpenDropdown(null);
      setOpenSubmenuPath([]);
      setSubmenuPositions({});
      setMobileMenuOpen(false);
      return;
    }

    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("userToken") ||
      localStorage.getItem("authToken");

    const categorySlug = String(category)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const contentKey = `bpharm:${categorySlug}:semester:${semester}`;

    let hasAccess = false;
    if (token) {
      try {
        const apiBase = (
          import.meta.env.VITE_API_URL || "https://api.pharmaverse.co.in"
        ).replace(/\/$/, "");
        const response = await axios.get(
          `${apiBase}/api/payment/check-access/course-content/${encodeURIComponent(contentKey)}`,
          {
            params: {
              contentKey,
              course: "B.Pharm",
              category,
              semester: String(semester),
              year: "",
              language: "",
              specialization: "",
            },
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000,
          }
        );
        hasAccess = Boolean(response.data?.hasAccess);
      } catch (error) {
        // Fail closed: an API/network error must not unlock the subject page.
        console.error("B.Pharm Navbar access check failed:", error);
      }
    }

    navigate(item.path, {
      state: {
        course: "B.Pharm",
        category,
        ...(hasAccess ? { semester, subject: item.subject } : {}),
        scrollTo: item.sectionId,
        contentType: item.contentType || category,
      },
    });

    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
    setMobileMenuOpen(false);
  };

  const navigateMPharmMenuItem = (item) => {
    if (!item?.path || !item?.branch || !item?.category) return;
    navigate(item.path, {
      state: {
        course: "M.Pharm",
        branch: item.branch,
        category: item.category,
        scrollTo: item.sectionId,
        contentType: item.contentType || item.category,
      },
    });
    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
    setMobileMenuOpen(false);
  };

  const navigateDPharmMenuItem = (item) => {
    if (!item?.path) return;
    navigate(item.path, { state: {
      course: "D.Pharm",
      category: item.category,
      language: item.language,
      year: item.year,
      scrollTo: item.sectionId,
      contentType: item.contentType || item.category,
    }});
    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
    setMobileMenuOpen(false);
  };

  const navigatePharmDMenuItem = (item) => {
    if (!item?.path || !item?.category) return;
    navigate(item.path, {
      state: {
        course: "Pharm.D",
        category: item.category,
        year: item.year,
        scrollTo: item.sectionId,
        contentType: item.contentType || item.category,
      },
    });
    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
    setMobileMenuOpen(false);
  };

  const handleHomeClick = () => {
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchDropdown(false);
    setMobileMenuOpen(false);
    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});

    navigate("/", {
      state: {
        scrollTo: null,
      },
    });

    setTimeout(() => {
      window.scrollTo({
        top: 0,
        behavior: "instant",
      });
    }, 0);
  };

  /* =========================================================
     SEARCH OUTSIDE CLICK
  ========================================================= */

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setShowSearchDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  /* =========================================================
     BANNER
  ========================================================= */

  useEffect(() => {
    const handleBannerChange = (event) => {
      setActiveBanner(event.detail.activeBanner);
    };

    window.addEventListener("bannerChange", handleBannerChange);

    return () => {
      window.removeEventListener(
        "bannerChange",
        handleBannerChange
      );
    };
  }, []);

  /* =========================================================
     LOCATION CHANGE
  ========================================================= */

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
    setShowSearchDropdown(false);
    setSearchQuery("");
    setShowUserMenu(false);
  }, [location]);

  /* =========================================================
     CLEANUP
  ========================================================= */

  useEffect(() => {
    return () => {
      if (autoPopupTimerRef.current) {
        window.clearTimeout(autoPopupTimerRef.current);
      }
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }

      if (userDropdownTimeoutRef.current) {
        clearTimeout(userDropdownTimeoutRef.current);
      }

      if (submenuTimeoutRef.current) {
        clearTimeout(submenuTimeoutRef.current);
      }
    };
  }, []);

  /* =========================================================
     MAIN DROPDOWN
  ========================================================= */

  const handleMouseEnter = (index) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    setOpenDropdown(index);
    setOpenSubmenuPath([]);
    setSubmenuPositions({});
  };

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setOpenDropdown(null);
      setOpenSubmenuPath([]);
      setSubmenuPositions({});
    }, 500);
  };

  const handleDropdownContainerMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
  };

  /* =========================================================
     B.PHARM SUBJECTS
  ========================================================= */

  const bpharmSemesterSubjects = [
    {
      semester: 1,
      subjects: [
        "Basics of Python Programming for Pharmaceutical Sciences",
        "General Pharmacy",
        "Healthcare Psychology and Communication Skills",
        "Human Anatomy, Physiology and Pathophysiology I",
        "Introduction to Pharmacognosy",
        "Pharmaceutical Inorganic and Analytical Chemistry",
      ],
    },
    {
      semester: 2,
      subjects: [
        "Applied Biostatistics and Data Analytics for Pharmaceutical Sciences",
        "Biochemistry",
        "Human Anatomy, Physiology and Pathophysiology II",
        "Pharmaceutical Organic Chemistry",
        "Pharmacognosy and Phytochemistry",
        "Physical Pharmaceutics",
      ],
    },
    {
      semester: 3,
      subjects: [
        "Introduction to Machine Learning in Pharmaceutical Sciences",
        "Environmental Sciences",
        "Ethics and Universal Human Values",
        "General Pharmacology",
        "Heterocyclic Compounds and Stereochemistry",
        "Pharmaceutical Dosage Forms I",
        "Pharmaceutical Engineering",
        "Pharmaceutical Microbiology",
      ],
    },
    {
      semester: 4,
      subjects: [
        "Herbal Drug Technology",
        "Medicinal Chemistry",
        "Pharmaceutical Biotechnology",
        "Social Pharmacy and Public Health",
        "Systemic Pharmacology I",
      ],
    },
    {
      semester: 5,
      subjects: [
        "Biomedicinal Chemistry",
        "Industrial Pharmacognosy",
        "Innovation and Startup Ecosystem",
        "Pharmaceutical Dosage Form II",
        "Pharmaceutical Quality Assurance",
        "Systemic Pharmacology II",
      ],
    },
    {
      semester: 6,
      subjects: [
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
        "Active Pharmaceutical Ingredients and Excipient Sciences",
      ],
    },
    {
      semester: 7,
      subjects: [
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
        "Biosimilars, Vaccines & Macromolecules",
      ],
    },
    {
      semester: 8,
      subjects: [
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
        "Herbal Cosmetics for Industry Perspective",
      ],
    },
  ];

  const createBPharmCategory = (
    categoryName,
    sectionId
  ) => ({
    name: categoryName,
    path: "/bpharm",
    sectionId,
    course: "B.Pharm",
    category: categoryName,
    hasSubmenu: true,

    submenuItems: bpharmSemesterSubjects.map(
      (semesterData) => ({
        name: `Semester ${semesterData.semester}`,
        path: "/bpharm",
        sectionId,
        course: "B.Pharm",
        category: categoryName,
        semester: semesterData.semester,
        semesterNumber: semesterData.semester,
        hasSubmenu: true,

        submenuItems: semesterData.subjects.map(
          (subject) => ({
            name: subject,
            path: "/bpharm",
            sectionId,
            course: "B.Pharm",
            category: categoryName,
            semester: semesterData.semester,
            subject,
            contentType: categoryName,
          })
        ),
      })
    ),
  });

  /* D.PHARM LANGUAGE -> YEAR MENU (no subjects in Navbar) */
  const createDPharmYearItems = (categoryName, language, sectionId) => [
    { name: "First Year", path: "/dpharm", course: "D.Pharm", category: categoryName, sectionId, year: 1, language, contentType: categoryName },
    { name: "Second Year", path: "/dpharm", course: "D.Pharm", category: categoryName, sectionId, year: 2, language, contentType: categoryName },
  ];

  const createDPharmLanguageItems = (categoryName, sectionId) => {
    const isNotes = categoryName === "Notes";
    return [
      { name: isNotes ? "Hindi Notes" : "Hindi", path: "/dpharm", course: "D.Pharm", category: categoryName, sectionId, language: "Hindi", hasSubmenu: true, submenuItems: createDPharmYearItems(categoryName, "Hindi", sectionId) },
      { name: isNotes ? "English Notes" : "English", path: "/dpharm", course: "D.Pharm", category: categoryName, sectionId, language: "English", hasSubmenu: true, submenuItems: createDPharmYearItems(categoryName, "English", sectionId) },
    ];
  };

  /* =========================================================
     COURSE DROPDOWN ITEMS
  ========================================================= */

  const courseDropdownItems = [
    /* ================= B.PHARM ================= */

    {
      name: "B.Pharm",

      items: [
        createBPharmCategory(
          "Notes",
          "notes"
        ),

        createBPharmCategory(
          "Exam Crash Course",
          "exam-crash-course"
        ),

        createBPharmCategory(
          "PYQs",
          "pyqs"
        ),
      ],
    },

    /* ================= D.PHARM ================= */

    {
      name: "D.Pharm",
      items: [
        {
          name: "Notes",
          path: "/dpharm",
          course: "D.Pharm",
          sectionId: "notes",
          category: "Notes",
          hasSubmenu: true,
          submenuItems: createDPharmLanguageItems("Notes", "notes"),
        },
        {
          name: "Exam Crash Course",
          path: "/dpharm",
          course: "D.Pharm",
          sectionId: "exam-crash-course",
          category: "Exam Crash Course",
          hasSubmenu: true,
          submenuItems: createDPharmLanguageItems(
            "Exam Crash Course",
            "exam-crash-course"
          ),
        },
        {
          name: "PYQs",
          path: "/dpharm",
          course: "D.Pharm",
          sectionId: "pyqs",
          category: "PYQs",
          hasSubmenu: true,
          submenuItems: createDPharmLanguageItems("PYQs", "pyqs"),
        },
      ],
    },

    /* ================= M.PHARM ================= */

    {
      name: "M.Pharm",
      items: [
        {
          name: "Pharmaceutics",
          path: "/mpharm",
          course: "M.Pharm",
          branch: "Pharmaceutics",
          category: "Notes",
          sectionId: "notes",
          contentType: "Notes",
          hasSubmenu: true,
          submenuItems: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
            name: category,
            path: "/mpharm",
            course: "M.Pharm",
            branch: "Pharmaceutics",
            category,
            sectionId: category === "Notes" ? "notes" : category === "Exam Crash Course" ? "exam-crash-course" : "pyqs",
            contentType: category,
          })),
        },
        {
          name: "Pharmacology",
          path: "/mpharm",
          course: "M.Pharm",
          branch: "Pharmacology",
          category: "Notes",
          sectionId: "notes",
          contentType: "Notes",
          hasSubmenu: true,
          submenuItems: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
            name: category,
            path: "/mpharm",
            course: "M.Pharm",
            branch: "Pharmacology",
            category,
            sectionId: category === "Notes" ? "notes" : category === "Exam Crash Course" ? "exam-crash-course" : "pyqs",
            contentType: category,
          })),
        },
        {
          name: "Pharmaceutical Chemistry",
          path: "/mpharm",
          course: "M.Pharm",
          branch: "Pharmaceutical Chemistry",
          category: "Notes",
          sectionId: "notes",
          contentType: "Notes",
          hasSubmenu: true,
          submenuItems: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
            name: category,
            path: "/mpharm",
            course: "M.Pharm",
            branch: "Pharmaceutical Chemistry",
            category,
            sectionId: category === "Notes" ? "notes" : category === "Exam Crash Course" ? "exam-crash-course" : "pyqs",
            contentType: category,
          })),
        },
        {
          name: "Pharmacognosy",
          path: "/mpharm",
          course: "M.Pharm",
          branch: "Pharmacognosy",
          category: "Notes",
          sectionId: "notes",
          contentType: "Notes",
          hasSubmenu: true,
          submenuItems: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
            name: category,
            path: "/mpharm",
            course: "M.Pharm",
            branch: "Pharmacognosy",
            category,
            sectionId: category === "Notes" ? "notes" : category === "Exam Crash Course" ? "exam-crash-course" : "pyqs",
            contentType: category,
          })),
        },
        {
          name: "Regulatory Affairs",
          path: "/mpharm",
          course: "M.Pharm",
          branch: "Regulatory Affairs",
          category: "Notes",
          sectionId: "notes",
          contentType: "Notes",
          hasSubmenu: true,
          submenuItems: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
            name: category,
            path: "/mpharm",
            course: "M.Pharm",
            branch: "Regulatory Affairs",
            category,
            sectionId: category === "Notes" ? "notes" : category === "Exam Crash Course" ? "exam-crash-course" : "pyqs",
            contentType: category,
          })),
        },
      ],
    },

    /* ================= PHARM.D ================= */

    {
      name: "Pharm.D",
      items: ["Notes", "Exam Crash Course", "PYQs"].map((category) => ({
        name: category,
        path: "/pharmd",
        course: "Pharm.D",
        category,
        sectionId:
          category === "Notes"
            ? "notes"
            : category === "Exam Crash Course"
              ? "exam-crash-course"
              : "pyqs",
        contentType: category,
        hasSubmenu: true,
        submenuItems: [1, 2, 3, 4, 5].map((year) => ({
          name: `${year}${year === 1 ? "st" : year === 2 ? "nd" : year === 3 ? "rd" : "th"} Year`,
          path: "/pharmd",
          course: "Pharm.D",
          category,
          year,
          sectionId: "yearwise",
          contentType: category,
        })),
      })),
    },

    /* ================= PHD ================= */

    {
      name: "PhD",
      items: ["Notes", "Exam Crash Course", "PYQs", "Research & Project"].map(
        (category) => ({
          name: category,
          path: "/phd",
          course: "PhD",
          category,
          hasSubmenu: false,
        })
      ),
    },
  ];

  /* =========================================================
     INTERVIEW MATERIAL
  ========================================================= */

  const interviewMaterialDropdownItems = [
    {
      name: "Interview PDFs",
      path: "/interview-prep",
      hasSubmenu: false,
    },
  ];

  const navItems = [
    {
      name: "Home",
      path: "/",
      isLink: true,
      isHome: true,
    },

    ...courseDropdownItems.map((course) => ({
      name: course.name,
      isDropdown: true,
      dropdownItems: course.items,
    })),

    {
      name: " Job Interview Material",
      isDropdown: true,
      dropdownItems: interviewMaterialDropdownItems,
    },
  ];

  /* =========================================================
     SUBMENU PATH
  ========================================================= */

  const isSubmenuPathOpen = (path) => {
    if (!path || path.length === 0) {
      return false;
    }

    if (openSubmenuPath.length < path.length) {
      return false;
    }

    return path.every(
      (value, index) =>
        openSubmenuPath[index] === value
    );
  };

  /* =========================================================
     B.PHARM SEM 6-8 POSITION
     SEM 1-5 UNCHANGED
  ========================================================= */

  const getSubjectSubmenuStyle = (
    parentItem
  ) => {
    const semester =
      parentItem.semesterNumber;

    if (semester === 6) {
      return {
        top: "-185px",
      };
    }

    if (semester === 7) {
      return {
        top: "-235px",
      };
    }

    if (semester === 8) {
      return {
        top: "-285px",
      };
    }

    return {
      top: "0px",
    };
  };

  /* =========================================================
     SMART SUBMENU POSITIONING
  ========================================================= */

  const calculateSubmenuPosition = (
    element,
    path
  ) => {
    if (!element) return;

    const rect = element.getBoundingClientRect();

    const submenuWidth = 256;
    const gap = 6;
    const viewportWidth = window.innerWidth;

    const spaceOnRight =
      viewportWidth - rect.right - gap;

    const spaceOnLeft =
      rect.left - gap;

    let direction = "right";

    if (
      spaceOnRight < submenuWidth &&
      spaceOnLeft >= submenuWidth
    ) {
      direction = "left";
    }

    setSubmenuPositions((previous) => ({
      ...previous,
      [path.join("-")]: direction,
    }));
  };

  /* =========================================================
     DESKTOP RECURSIVE MENU
  ========================================================= */

  const renderDesktopDropdownItems = (
    items,
    parentPath = []
  ) => {
    return items.map((subItem, idx) => {
      const currentPath = [
        ...parentPath,
        idx,
      ];

      const pathKey = currentPath.join("-");

      const submenuIsOpen =
        isSubmenuPathOpen(currentPath);

      if (subItem.hasSubmenu) {
        const isSemesterSubjectMenu =
          Boolean(subItem.semesterNumber);

        const smartDirection =
          submenuPositions[pathKey] || "right";

        let submenuStyle = {};

        /*
          B.Pharm Sem 6-8:
          Existing upward positioning preserved.
        */

        if (
          isSemesterSubjectMenu &&
          subItem.semesterNumber >= 6
        ) {
          submenuStyle = {
            ...getSubjectSubmenuStyle(
              subItem
            ),
          };
        }

        /*
          D.Pharm / deepest subject menu:
          If right side doesn't have enough room,
          open on LEFT side.
        */

        if (
          !isSemesterSubjectMenu &&
          parentPath.length >= 2
        ) {
          if (smartDirection === "left") {
            submenuStyle.left = "auto";
            submenuStyle.right = "100%";
            submenuStyle.marginRight = "0px";
            submenuStyle.marginLeft = "0px";
          } else {
            submenuStyle.left = "100%";
            submenuStyle.right = "auto";
            submenuStyle.marginLeft = "0px";
            submenuStyle.marginRight = "0px";
          }
        }

        return (
          <div
            key={`${pathKey}-${subItem.name}`}
            className="relative"
            onMouseEnter={(event) => {
              if (submenuTimeoutRef.current) {
                clearTimeout(
                  submenuTimeoutRef.current
                );
              }

              calculateSubmenuPosition(
                event.currentTarget,
                currentPath
              );

              setOpenSubmenuPath(
                currentPath
              );
            }}
            onMouseLeave={() => {
              submenuTimeoutRef.current =
                setTimeout(() => {
                  setOpenSubmenuPath(
                    (previousPath) => {
                      if (
                        currentPath.length ===
                        1
                      ) {
                        return [];
                      }

                      return previousPath.slice(
                        0,
                        currentPath.length - 1
                      );
                    }
                  );
                }, 500);
            }}
          >
            <div
              role={subItem.path ? "link" : undefined}
              tabIndex={subItem.path ? 0 : undefined}
              onClick={() => {
                if (subItem.course === "D.Pharm" && subItem.path) {
                  navigateDPharmMenuItem(subItem);
                  return;
                }
                if (subItem.course === "Pharm.D" && subItem.path) {
                  navigatePharmDMenuItem(subItem);
                  return;
                }
                if (!subItem.path) return;
                if (subItem.course === "B.Pharm") {
                  navigateBPharmMenuItem(subItem);
                  return;
                }
                if (subItem.course === "M.Pharm") {
                  navigateMPharmMenuItem(subItem);
                  return;
                }
                navigate(subItem.path, {
                  state: {
                    course: subItem.course,
                    category: subItem.category || subItem.name,
                    semester: subItem.semester,
                    subject: subItem.subject,
                    scrollTo: subItem.sectionId,
                    contentType: subItem.contentType || subItem.category || subItem.name,
                  },
                });
                setOpenDropdown(null);
                setOpenSubmenuPath([]);
                setSubmenuPositions({});
              }}
              onKeyDown={(event) => {
                if (subItem.path && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  event.currentTarget.click();
                }
              }}
              className="
                flex
                items-center
                justify-between
                px-4
                py-2
                text-gray-700
                hover:bg-[#e9f9f7]
                hover:text-[#18c1b7]
                transition
                cursor-pointer
                text-sm
                whitespace-nowrap
              "
            >
              <span>{subItem.name}</span>

              <ChevronRight
                size={14}
                className="shrink-0 ml-3"
              />
            </div>

            {submenuIsOpen && (
              <div
                className="
                  absolute
                  w-56
                  xl:w-64
                  bg-white
                  rounded-lg
                  shadow-xl
                  border
                  border-gray-100
                  py-2
                  z-[100]
                "
                style={{
                  left:
                    submenuStyle.left ??
                    "100%",

                  right:
                    submenuStyle.right ??
                    "auto",

                  marginLeft:
                    submenuStyle.marginLeft ??
                    "0px",

                  marginRight:
                    submenuStyle.marginRight ??
                    "0px",

                  top:
                    submenuStyle.top ??
                    "0px",
                }}
                onMouseEnter={() => {
                  if (
                    submenuTimeoutRef.current
                  ) {
                    clearTimeout(
                      submenuTimeoutRef.current
                    );
                  }

                  setOpenSubmenuPath(
                    currentPath
                  );
                }}
                onMouseLeave={() => {
                  submenuTimeoutRef.current =
                    setTimeout(() => {
                      setOpenSubmenuPath(
                        (previousPath) =>
                          previousPath.slice(
                            0,
                            Math.max(
                              0,
                              currentPath.length -
                                1
                            )
                          )
                      );
                    }, 500);
                }}
              >
                <div
                  className={
                    isSemesterSubjectMenu &&
                    subItem.semesterNumber >= 6
                      ? "overflow-visible"
                      : parentPath.length >= 2
                      ? "max-h-[420px] overflow-y-auto"
                      : ""
                  }
                >
                  {renderDesktopDropdownItems(
                    subItem.submenuItems,
                    currentPath
                  )}
                </div>
              </div>
            )}
          </div>
        );
      }

      return (
        <Link
          key={`${pathKey}-${subItem.name}`}
          to={subItem.path}
          state={{
            course: subItem.course,
            category: subItem.category || subItem.contentType,
            scrollTo: subItem.sectionId,
            semester: subItem.semester,
            year: subItem.year,
            language: subItem.language,
            subject: subItem.subject,
            type: subItem.contentType,
            contentType: subItem.contentType,
          }}
          className="
            block
            px-4
            py-2
            text-gray-700
            hover:bg-[#e9f9f7]
            hover:text-[#18c1b7]
            transition
            text-sm
            leading-5
          "
          onClick={(event) => {
            if (subItem.course === "B.Pharm") {
              event.preventDefault();
              navigateBPharmMenuItem(subItem);
              return;
            }
            if (subItem.course === "D.Pharm") {
              event.preventDefault();
              navigateDPharmMenuItem(subItem);
              return;
            }
            if (subItem.course === "Pharm.D") {
              event.preventDefault();
              navigatePharmDMenuItem(subItem);
              return;
            }
            if (subItem.course === "M.Pharm") {
              event.preventDefault();
              navigateMPharmMenuItem(subItem);
              return;
            }
            setOpenDropdown(null);
            setOpenSubmenuPath([]);
            setSubmenuPositions({});
          }}
        >
          {subItem.name}
        </Link>
      );
    });
  };

  /* =========================================================
     MOBILE RECURSIVE MENU
  ========================================================= */

  const renderMobileItems = (
    items,
    parentPath = []
  ) => {
    return items.map((subItem, idx) => {
      const currentPath = [
        ...parentPath,
        idx,
      ];

      const submenuIsOpen =
        isSubmenuPathOpen(currentPath);

      if (subItem.hasSubmenu) {
        return (
          <div
            key={`${currentPath.join(
              "-"
            )}-${subItem.name}`}
          >
            <button
              onClick={() => {
                if (subItem.path && subItem.course === "B.Pharm") {
                  navigateBPharmMenuItem(subItem);
                  return;
                }
                if (submenuIsOpen) {
                  setOpenSubmenuPath(
                    openSubmenuPath.slice(
                      0,
                      currentPath.length - 1
                    )
                  );
                } else {
                  setOpenSubmenuPath(
                    currentPath
                  );
                }
              }}
              className={`
                flex
                items-center
                justify-between
                w-full
                py-1.5
                sm:py-2
                px-2
                rounded
                transition
                text-xs
                sm:text-sm

                ${
                  activeBanner === 1
                    ? "text-gray-600 hover:text-[#18c1b7]"
                    : "text-gray-200 hover:text-white"
                }
              `}
            >
              <span>{subItem.name}</span>

              <ChevronRight
                size={14}
                className={`
                  transform
                  transition-transform
                  duration-200

                  ${
                    submenuIsOpen
                      ? "rotate-90"
                      : ""
                  }
                `}
              />
            </button>

            {submenuIsOpen && (
              <div
                className="
                  ml-3
                  sm:ml-4
                  mt-1
                  space-y-1
                  border-l
                  border-gray-300
                  pl-2
                  sm:pl-3
                "
              >
                {renderMobileItems(
                  subItem.submenuItems,
                  currentPath
                )}
              </div>
            )}
          </div>
        );
      }

      return (
        <Link
          key={`${currentPath.join(
            "-"
          )}-${subItem.name}`}
          to={subItem.path}
          state={{
            course: subItem.course,
            category: subItem.category || subItem.contentType,
            scrollTo: subItem.sectionId,
            semester: subItem.semester,
            year: subItem.year,
            language: subItem.language,
            subject: subItem.subject,
            type: subItem.contentType,
            contentType: subItem.contentType,
          }}
          onClick={(event) => {
            if (subItem.course === "B.Pharm") {
              event.preventDefault();
              navigateBPharmMenuItem(subItem);
              return;
            }
            if (subItem.course === "D.Pharm") {
              event.preventDefault();
              navigateDPharmMenuItem(subItem);
              return;
            }
            if (subItem.course === "Pharm.D") {
              event.preventDefault();
              navigatePharmDMenuItem(subItem);
              return;
            }
            if (subItem.course === "M.Pharm") {
              event.preventDefault();
              navigateMPharmMenuItem(subItem);
              return;
            }
            setMobileMenuOpen(false);
            setOpenDropdown(null);
            setOpenSubmenuPath([]);
          }}
          className={`
            block
            py-1.5
            sm:py-2
            px-2
            rounded
            transition
            text-xs
            sm:text-sm

            ${
              activeBanner === 1
                ? "text-gray-600 hover:text-[#18c1b7]"
                : "text-gray-200 hover:text-white"
            }
          `}
        >
          {subItem.name}
        </Link>
      );
    });
  };

  /* =========================================================
     DISPLAY NAME
  ========================================================= */

  const getDisplayName = () => {
    if (!user) return "";

    return (
      user.name?.split(" ")[0] ||
      user.email?.split("@")[0]
    );
  };

  /* =========================================================
     RETURN
  ========================================================= */

  return (
    <>
      <style>{`
        @keyframes gradientMove {
          0% {
            background-position: 0% 50%;
          }

          50% {
            background-position: 100% 50%;
          }

          100% {
            background-position: 0% 50%;
          }
        }

        .mobile-menu-scroll::-webkit-scrollbar {
          width: 4px;
        }

        .mobile-menu-scroll::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 4px;
        }

        .mobile-menu-scroll::-webkit-scrollbar-thumb {
          background: #18c1b7;
          border-radius: 4px;
        }
      `}</style>

      {/* =====================================================
          NAVBAR
      ====================================================== */}

      <nav
        className={`
          fixed
          top-0
          left-0
          right-0
          z-50
          w-full
          px-3
          sm:px-4
          md:px-6
          py-1
          transition-all
          duration-300
          shadow-md

          ${
            activeBanner === 1
              ? "bg-[#e9f9f7]"
              : "bg-gradient-to-r from-[#063b47] via-[#0b5c60] to-[#1aa19d]"
          }
        `}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">

          {/* LOGO */}

          <Link
            to="/"
            onClick={handleHomeClick}
            className="flex items-center shrink-0"
          >
            <img
              src={logo}
              alt="PharmaVerse Logo"
              className="
                w-14
                xs:w-16
                sm:w-20
                md:w-24
                lg:w-28
                xl:w-32
                h-auto
                object-contain
              "
            />
          </Link>

          {/* DESKTOP NAVIGATION */}

          <ul
            className="
              hidden
              lg:flex
              items-center
              justify-center
              gap-3
              xl:gap-5
              2xl:gap-7
              text-[12px]
              xl:text-[14px]
              2xl:text-[15px]
              font-semibold
            "
          >
            {navItems.map(
              (item, index) => (
                <li
                  key={index}
                  className="relative"
                  onMouseEnter={() => {
                    if (item.isDropdown) {
                      handleMouseEnter(index);
                    }
                  }}
                  onMouseLeave={() => {
                    if (item.isDropdown) {
                      handleMouseLeave();
                    }
                  }}
                >
                  {item.isLink ? (
                    item.isHome ? (
                      <button
                        onClick={handleHomeClick}
                        className={`
                          cursor-pointer
                          transition-colors
                          duration-200
                          hover:text-[#18c1b7]
                          whitespace-nowrap

                          ${
                            location.pathname ===
                            item.path
                              ? "text-[#18c1b7]"
                              : ""
                          }

                          ${
                            activeBanner === 1
                              ? "text-black"
                              : "text-white"
                          }
                        `}
                      >
                        {item.name}
                      </button>
                    ) : (
                      <Link
                        to={item.path}
                        state={{
                          scrollTo: null,
                        }}
                        className={`
                          cursor-pointer
                          transition-colors
                          duration-200
                          hover:text-[#18c1b7]
                          whitespace-nowrap

                          ${
                            location.pathname ===
                            item.path
                              ? "text-[#18c1b7]"
                              : ""
                          }

                          ${
                            activeBanner === 1
                              ? "text-black"
                              : "text-white"
                          }
                        `}
                      >
                        {item.name}
                      </Link>
                    )
                  ) : (
                    <div
                      className={`
                        flex
                        items-center
                        gap-1
                        cursor-pointer
                        transition-colors
                        duration-200
                        hover:text-[#18c1b7]
                        whitespace-nowrap

                        ${
                          activeBanner === 1
                            ? "text-black"
                            : "text-white"
                        }
                      `}
                    >
                      {item.name}

                      <ChevronDown
                        size={14}
                        className={`
                          transition-transform
                          duration-200

                          ${
                            openDropdown ===
                            index
                              ? "rotate-180"
                              : ""
                          }
                        `}
                      />
                    </div>
                  )}

                  {/* MAIN DROPDOWN */}

                  {item.isDropdown &&
                    openDropdown === index && (
                      <div
                        className="
                          absolute
                          top-full
                          left-0
                          w-56
                          xl:w-64
                          bg-white
                          rounded-lg
                          shadow-xl
                          border
                          border-gray-100
                          py-2
                          z-50
                          overflow-visible
                        "
                        onMouseEnter={
                          handleDropdownContainerMouseEnter
                        }
                        onMouseLeave={
                          handleMouseLeave
                        }
                      >
                        {renderDesktopDropdownItems(
                          item.dropdownItems
                        )}
                      </div>
                    )}
                </li>
              )
            )}

            {/* =====================================================
                NOTIFICATION BELL (SIMPLE)
            ====================================================== */}

            <li>
              <button
                onClick={openNotifications}
                aria-label="Notifications"
                className={`
                  flex
                  items-center
                  justify-center
                  w-8
                  h-8
                  xl:w-9
                  xl:h-9
                  rounded-full
                  transition-all
                  duration-200
                  hover:bg-[#18c1b7]/10
                  hover:text-[#18c1b7]

                  ${
                    activeBanner === 1
                      ? "text-black"
                      : "text-white"
                  }
                `}
              >
                <span className="relative inline-flex overflow-visible">
                  <Bell size={18} className="xl:w-5 xl:h-5" />
                  {notificationCount > 0 && (
                    <span className="absolute z-20 -right-2 -top-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center leading-none ring-2 ring-white shadow-md" aria-label={`${notificationCount} unread notifications`}>
                      {notificationCount > 99 ? "99+" : notificationCount}
                    </span>
                  )}
                </span>
              </button>
            </li>
          </ul>

          {/* RIGHT SECTION */}

          <div
            className="
              flex
              items-center
              justify-end
              gap-2
              xs:gap-3
              sm:gap-4
            "
          >
            {/* SEARCH */}

            <div
              ref={searchRef}
              className="relative hidden md:block"
            >
              <div
                className="p-[2px] rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, #2563eb, #ef4444, #2563eb)",
                  backgroundSize: "200% 200%",
                  animation:
                    "gradientMove 3s linear infinite",
                }}
              >
                <div
                  className="
                    flex
                    items-center
                    bg-white
                    rounded-full
                    px-3
                    lg:px-4
                    py-[5px]
                    lg:py-[7px]
                    w-[160px]
                    lg:w-[200px]
                    xl:w-[220px]
                  "
                >
                  <input
                    type="text"
                    placeholder="Search notes, videos..."
                    className="
                      bg-transparent
                      outline-none
                      text-[12px]
                      lg:text-[13px]
                      w-full
                      text-gray-700
                      placeholder:text-gray-400
                    "
                    value={searchQuery}
                    onChange={(e) =>
                      handleSearch(
                        e.target.value
                      )
                    }
                    onFocus={() =>
                      searchQuery.trim() !== "" &&
                      setShowSearchDropdown(true)
                    }
                  />

                  <Search
                    size={16}
                    className="
                      lg:w-[18px]
                      lg:h-[18px]
                      text-gray-500
                      cursor-pointer
                      hover:text-[#18c1b7]
                      shrink-0
                    "
                  />
                </div>
              </div>

              {showSearchDropdown &&
                searchResults.length > 0 && (
                  <div
                    className="
                      absolute
                      top-full
                      left-0
                      mt-2
                      w-[280px]
                      lg:w-[320px]
                      xl:w-[350px]
                      bg-white
                      rounded-xl
                      shadow-2xl
                      border
                      border-gray-100
                      py-2
                      z-50
                      max-h-[400px]
                      overflow-y-auto
                    "
                  >
                    {searchResults.map(
                      (result, idx) => (
                        <button
                          key={idx}
                          onClick={() =>
                            handleResultClick(
                              result
                            )
                          }
                          className="
                            w-full
                            text-left
                            px-4
                            py-3
                            hover:bg-[#e9f9f7]
                            transition-colors
                            border-b
                            border-gray-50
                            last:border-0
                          "
                        >
                          <div className="font-semibold text-gray-800 text-sm">
                            {result.title}
                          </div>

                          <div className="flex gap-2 mt-1">
                            <span className="text-xs text-[#18c1b7] font-medium">
                              {result.category}
                            </span>

                            <span className="text-xs text-gray-400">
                              •
                            </span>

                            <span className="text-xs text-gray-500">
                              {result.type}
                            </span>
                          </div>
                        </button>
                      )
                    )}
                  </div>
                )}

              {showSearchDropdown &&
                searchQuery.trim() !== "" &&
                searchResults.length === 0 && (
                  <div
                    className="
                      absolute
                      top-full
                      left-0
                      mt-2
                      w-[280px]
                      lg:w-[320px]
                      xl:w-[350px]
                      bg-white
                      rounded-xl
                      shadow-2xl
                      border
                      border-gray-100
                      py-4
                      z-50
                      text-center
                    "
                  >
                    <p className="text-gray-500 text-sm">
                      No results found for "
                      {searchQuery}"
                    </p>
                  </div>
                )}
            </div>

            {/* USER */}

            <div
              className="relative"
              ref={userMenuRef}
            >
              {isLoggedIn && user ? (
                <div
                  className="relative"
                  onMouseEnter={
                    handleUserMouseEnter
                  }
                  onMouseLeave={
                    handleUserMouseLeave
                  }
                >
                  <button
                    type="button"
                    aria-label={`User menu for ${getDisplayName() || "your account"}`}
                    aria-haspopup="true"
                    aria-expanded={showUserMenu}
                    title="Open user menu"
                    className={`
                      flex
                      items-center
                      gap-1
                      xs:gap-2
                      px-2
                      xs:px-3
                      sm:px-4
                      py-1
                      xs:py-1.5
                      sm:py-2
                      rounded-full
                      transition-all
                      duration-200
                      text-xs
                      xs:text-sm

                      ${
                        activeBanner === 1
                          ? "bg-[#18c1b7] text-white hover:bg-[#0fa39a]"
                          : "bg-white/20 backdrop-blur-md text-white hover:bg-white/30"
                      }
                    `}
                  >
                    <UserCircle
                      size={16}
                      className="
                        xs:w-[18px]
                        xs:h-[18px]
                        sm:w-[20px]
                        sm:h-[20px]
                      "
                    />

                    <span
                      className="
                        hidden
                        xs:inline
                        font-medium
                        truncate
                        max-w-[60px]
                        sm:max-w-[100px]
                      "
                    >
                      {getDisplayName()}
                    </span>

                    <ChevronDown
                      size={12}
                      className={`
                        xs:w-[14px]
                        xs:h-[14px]
                        sm:w-[16px]
                        sm:h-[16px]
                        transition-transform
                        duration-200

                        ${
                          showUserMenu
                            ? "rotate-180"
                            : ""
                        }
                      `}
                    />
                  </button>

                  {showUserMenu && (
                    <div
                      className="
                        absolute
                        right-0
                        mt-2
                        w-48
                        sm:w-56
                        bg-white
                        rounded-2xl
                        shadow-2xl
                        border
                        border-gray-100
                        py-2
                        z-50
                      "
                      onMouseEnter={
                        handleDropdownMouseEnter
                      }
                      onMouseLeave={
                        handleDropdownMouseLeave
                      }
                    >
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="font-semibold text-gray-900 text-sm sm:text-base truncate">
                          {user.name}
                        </p>

                        <p className="text-xs sm:text-sm text-gray-500 truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            navigate("/profile");
                          }}
                          className="
                            w-full
                            flex
                            items-center
                            gap-3
                            px-4
                            py-2.5
                            text-gray-700
                            hover:bg-purple-50
                            hover:text-purple-600
                            transition-colors
                            text-sm
                          "
                        >
                          <UserCircle
                            size={16}
                            className="sm:w-[18px] sm:h-[18px]"
                          />
                          <span>Profile</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            setShowDeleteModal(true);
                          }}
                          className="
                            w-full
                            flex
                            items-center
                            gap-3
                            px-4
                            py-2.5
                            text-red-600
                            hover:bg-red-50
                            transition-colors
                            text-sm
                          "
                        >
                          <Trash2
                            size={16}
                            className="sm:w-[18px] sm:h-[18px]"
                          />
                          <span>Delete Account</span>
                        </button>

                        <button
                          onClick={handleLogout}
                          className="
                            w-full
                            flex
                            items-center
                            gap-3
                            px-4
                            py-2.5
                            text-gray-700
                            hover:bg-gray-100
                            transition-colors
                            border-t
                            border-gray-100
                            mt-1
                            text-sm
                          "
                        >
                          <LogOut
                            size={16}
                            className="sm:w-[18px] sm:h-[18px]"
                          />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() =>
                    setShowLoginModal(true)
                  }
                  className={`
                    flex
                    items-center
                    gap-1
                    xs:gap-2
                    px-2
                    xs:px-3
                    sm:px-4
                    py-1
                    xs:py-1.5
                    sm:py-2
                    rounded-full
                    transition-all
                    duration-200
                    text-xs
                    xs:text-sm

                    ${
                      activeBanner === 1
                        ? "bg-[#18c1b7] text-white hover:bg-[#0fa39a]"
                        : "bg-white/20 backdrop-blur-md text-white hover:bg-white/30"
                    }
                  `}
                >
                  <User
                    size={16}
                    className="xs:w-[18px] xs:h-[18px] sm:w-[20px] sm:h-[20px]"
                  />

                  <span className="hidden xs:inline font-medium">
                    Login
                  </span>
                </button>
              )}
            </div>

            {/* MOBILE MENU BUTTON */}

            <button
              onClick={() =>
                setMobileMenuOpen(
                  !mobileMenuOpen
                )
              }
              className="
                lg:hidden
                flex
                items-center
                justify-center
                w-8
                xs:w-9
                sm:w-10
                h-8
                xs:h-9
                sm:h-10
                rounded-full
                transition-all
                duration-200
              "
            >
              {mobileMenuOpen ? (
                <X
                  size={20}
                  className={`
                    xs:w-[22px]
                    xs:h-[22px]
                    sm:w-[24px]
                    sm:h-[24px]

                    ${
                      activeBanner === 1
                        ? "text-black"
                        : "text-white"
                    }
                  `}
                />
              ) : (
                <Menu
                  size={20}
                  className={`
                    xs:w-[22px]
                    xs:h-[22px]
                    sm:w-[24px]
                    sm:h-[24px]

                    ${
                      activeBanner === 1
                        ? "text-black"
                        : "text-white"
                    }
                  `}
                />
              )}
            </button>
          </div>
        </div>

        {/* =====================================================
            MOBILE MENU
        ====================================================== */}

        {mobileMenuOpen && (
          <div
            className="
              lg:hidden
              mt-2
              sm:mt-4
              pb-4
              border-t
              border-gray-200/20
              max-h-[70vh]
              sm:max-h-[75vh]
              md:max-h-[80vh]
              overflow-y-auto
              mobile-menu-scroll
            "
          >
            <div className="flex flex-col space-y-1 sm:space-y-2 pt-2 sm:pt-4">

              {/* MOBILE SEARCH */}

              <div className="md:hidden px-2 sm:px-3 pb-3 sm:pb-4">
                <div className="relative">
                  <div
                    className="p-[2px] rounded-full"
                    style={{
                      background:
                        "linear-gradient(90deg, #2563eb, #ef4444, #2563eb)",
                      backgroundSize: "200% 200%",
                      animation:
                        "gradientMove 3s linear infinite",
                    }}
                  >
                    <div className="flex items-center bg-white rounded-full px-3 py-2 w-full">
                      <input
                        type="text"
                        placeholder="Search notes, videos..."
                        className="
                          bg-transparent
                          outline-none
                          text-sm
                          w-full
                          text-gray-700
                          placeholder:text-gray-400
                        "
                        value={searchQuery}
                        onChange={(e) =>
                          handleSearch(
                            e.target.value
                          )
                        }
                        onFocus={() =>
                          searchQuery.trim() !== "" &&
                          setShowSearchDropdown(true)
                        }
                      />

                      <Search
                        size={18}
                        className="
                          text-gray-500
                          cursor-pointer
                          hover:text-[#18c1b7]
                          shrink-0
                        "
                      />
                    </div>
                  </div>

                  {showSearchDropdown &&
                    searchResults.length > 0 && (
                      <div
                        className="
                          absolute
                          top-full
                          left-0
                          mt-2
                          w-full
                          bg-white
                          rounded-xl
                          shadow-2xl
                          border
                          border-gray-100
                          py-2
                          z-50
                          max-h-[50vh]
                          overflow-y-auto
                        "
                      >
                        {searchResults.map(
                          (result, idx) => (
                            <button
                              key={idx}
                              onClick={() =>
                                handleResultClick(
                                  result
                                )
                              }
                              className="
                                w-full
                                text-left
                                px-4
                                py-3
                                hover:bg-[#e9f9f7]
                                transition-colors
                                border-b
                                border-gray-50
                                last:border-0
                              "
                            >
                              <div className="font-semibold text-gray-800 text-sm">
                                {result.title}
                              </div>

                              <div className="flex gap-2 mt-1">
                                <span className="text-xs text-[#18c1b7] font-medium">
                                  {result.category}
                                </span>

                                <span className="text-xs text-gray-400">
                                  •
                                </span>

                                <span className="text-xs text-gray-500">
                                  {result.type}
                                </span>
                              </div>
                            </button>
                          )
                        )}
                      </div>
                    )}
                </div>
              </div>

              {/* HOME */}

              <button
                onClick={handleHomeClick}
                className={`
                  block
                  w-full
                  text-left
                  py-1.5
                  sm:py-2
                  px-2
                  sm:px-3
                  rounded-lg
                  transition
                  text-sm
                  sm:text-base

                  ${
                    location.pathname === "/"
                      ? "bg-[#18c1b7]/10 text-[#18c1b7] font-semibold"
                      : activeBanner === 1
                      ? "text-black hover:bg-gray-100"
                      : "text-white hover:bg-white/10"
                  }
                `}
              >
                Home
              </button>

              {/* COURSES */}

              {courseDropdownItems.map(
                (course, idx) => (
                  <div key={idx}>
                    <button
                      onClick={() => {
                        if (
                          openDropdown === idx
                        ) {
                          setOpenDropdown(null);
                          setOpenSubmenuPath([]);
                        } else {
                          setOpenDropdown(idx);
                          setOpenSubmenuPath([]);
                        }
                      }}
                      className={`
                        flex
                        items-center
                        justify-between
                        w-full
                        py-1.5
                        sm:py-2
                        px-2
                        sm:px-3
                        rounded-lg
                        transition
                        text-sm
                        sm:text-base

                        ${
                          activeBanner === 1
                            ? "text-black hover:bg-gray-100"
                            : "text-white hover:bg-white/10"
                        }
                      `}
                    >
                      {course.name}

                      <ChevronDown
                        size={16}
                        className={`
                          transform
                          transition-transform
                          duration-200

                          ${
                            openDropdown === idx
                              ? "rotate-180"
                              : ""
                          }
                        `}
                      />
                    </button>

                    {openDropdown === idx && (
                      <div
                        className="
                          ml-3
                          sm:ml-4
                          mt-1
                          sm:mt-2
                          space-y-1
                          sm:space-y-2
                          border-l-2
                          border-[#18c1b7]
                          pl-2
                          sm:pl-3
                        "
                      >
                        {renderMobileItems(
                          course.items
                        )}
                      </div>
                    )}
                  </div>
                )
              )}

              {/* MOBILE INTERVIEW MATERIAL */}

              {(() => {
                const interviewDropdownIndex =
                  courseDropdownItems.length;

                return (
                  <div>
                    <button
                      onClick={() => {
                        if (
                          openDropdown === interviewDropdownIndex
                        ) {
                          setOpenDropdown(null);
                          setOpenSubmenuPath([]);
                        } else {
                          setOpenDropdown(interviewDropdownIndex);
                          setOpenSubmenuPath([]);
                        }
                      }}
                      className={`
                        flex
                        items-center
                        justify-between
                        w-full
                        py-1.5
                        sm:py-2
                        px-2
                        sm:px-3
                        rounded-lg
                        transition
                        text-sm
                        sm:text-base

                        ${
                          activeBanner === 1
                            ? "text-black hover:bg-gray-100"
                            : "text-white hover:bg-white/10"
                        }
                      `}
                    >
                      Interview Material

                      <ChevronDown
                        size={16}
                        className={`
                          transform
                          transition-transform
                          duration-200

                          ${
                            openDropdown === interviewDropdownIndex
                              ? "rotate-180"
                              : ""
                          }
                        `}
                      />
                    </button>

                    {openDropdown === interviewDropdownIndex && (
                      <div
                        className="
                          ml-3
                          sm:ml-4
                          mt-1
                          sm:mt-2
                          space-y-1
                          sm:space-y-2
                          border-l-2
                          border-[#18c1b7]
                          pl-2
                          sm:pl-3
                        "
                      >
                        {renderMobileItems(
                          interviewMaterialDropdownItems
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* MOBILE NOTIFICATION BELL (SIMPLE) */}

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openNotifications();
                }}
                className={`
                  flex
                  items-center
                  gap-2
                  w-full
                  py-1.5
                  sm:py-2
                  px-2
                  sm:px-3
                  rounded-lg
                  transition
                  text-sm
                  sm:text-base

                  ${
                    activeBanner === 1
                      ? "text-black hover:bg-gray-100"
                      : "text-white hover:bg-white/10"
                  }
                `}
              >
                <span className="relative inline-flex shrink-0 overflow-visible">
                  <Bell size={16} className="sm:w-[18px] sm:h-[18px]" />
                  {notificationCount > 0 && (
                    <span className="absolute z-20 -right-2 -top-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center leading-none ring-2 ring-white shadow-md" aria-label={`${notificationCount} unread notifications`}>
                      {notificationCount > 99 ? "99+" : notificationCount}
                    </span>
                  )}
                </span>
                Notifications
              </button>

              {/* MOBILE USER */}

              {isLoggedIn && user ? (
                <div className="pt-3 px-2 sm:px-3 border-t border-gray-200/20 mt-2">

                  <div className="bg-white/10 rounded-xl p-3 mb-2">
                    <p className="font-semibold text-sm sm:text-base">
                      {user.name}
                    </p>

                    <p className="text-xs text-gray-400 truncate">
                      {user.email}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      navigate("/profile");
                      setMobileMenuOpen(false);
                    }}
                    className="
                      block
                      w-full
                      text-left
                      py-1.5
                      sm:py-2
                      px-2
                      sm:px-3
                      rounded-lg
                      text-sm
                      sm:text-base
                      hover:bg-white/10
                      transition
                    "
                  >
                    Profile
                  </button>

                  <button
                    onClick={() => {
                      setShowDeleteModal(true);
                      setMobileMenuOpen(false);
                    }}
                    className="
                      block
                      w-full
                      text-left
                      py-1.5
                      sm:py-2
                      px-2
                      sm:px-3
                      rounded-lg
                      text-sm
                      sm:text-base
                      text-red-400
                      hover:bg-red-500/10
                      transition
                    "
                  >
                    Delete Account
                  </button>

                  <button
                    onClick={handleLogout}
                    className="
                      block
                      w-full
                      text-left
                      py-1.5
                      sm:py-2
                      px-2
                      sm:px-3
                      rounded-lg
                      text-sm
                      sm:text-base
                      hover:bg-white/10
                      transition
                    "
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setShowLoginModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className={`
                    flex
                    items-center
                    justify-center
                    gap-2
                    mx-2
                    sm:mx-3
                    mt-2
                    py-1.5
                    sm:py-2
                    rounded-full
                    transition
                    text-sm
                    sm:text-base

                    ${
                      activeBanner === 1
                        ? "bg-[#18c1b7] text-white hover:bg-[#0fa39a]"
                        : "bg-white/20 backdrop-blur-md text-white hover:bg-white/30"
                    }
                  `}
                >
                  <User
                    size={18}
                    className="sm:w-[20px] sm:h-[20px]"
                  />

                  Login
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* FIRST-TIME PUSH NOTIFICATION WELCOME POPUP */}
      {showPushWelcome && isLoggedIn && (
        <div className="fixed inset-0 z-[190] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Enable PharmaVerse notifications">
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-6 text-center shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => {
                setShowPushWelcome(false);
                markPushWelcomeSeen();
              }}
              className="absolute right-4 top-4 rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-[#18a99f]">
              <Bell size={32} />
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#18a99f]">Stay Connected</p>
            <h2 className="text-2xl font-extrabold leading-tight text-gray-900">Never Miss Important Updates!</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              Enable notifications to get the latest PharmaVerse notices, important announcements and study updates.
            </p>

            {pushError && (
              <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-left text-xs text-red-700">{pushError}</p>
            )}

            <button
              type="button"
              onClick={togglePushNotifications}
              disabled={pushLoading}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18b7ad] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-100 transition hover:bg-[#109b93] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Bell size={18} />
              {pushLoading ? "Enabling..." : "Enable Notifications"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPushWelcome(false);
                setPushError("");
                markPushWelcomeSeen();
              }}
              className="mt-3 w-full rounded-xl px-5 py-3 text-sm font-semibold text-gray-500 transition hover:bg-gray-50 hover:text-gray-800"
            >
              Maybe Later
            </button>
          </div>
        </div>
      )}

      {/* AUTH MODAL */}

      {/* NOTIFICATIONS MODAL */}
      {showNotifications && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center p-3 sm:p-5" role="dialog" aria-modal="true" aria-label="Student notifications">
          <button className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-default" aria-label="Close notifications" onClick={closeNotifications} />
          <div className="relative z-[181] flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 bg-[#e9f9f7] px-4 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900 sm:text-xl">Student Notifications</h2>
                <p className="mt-1 text-xs text-gray-600 sm:text-sm">{notificationCount} unread notification{notificationCount === 1 ? "" : "s"}</p>
              </div>
              <button onClick={closeNotifications} className="rounded-full p-2 text-gray-600 transition hover:bg-white hover:text-gray-900" aria-label="Close"><X size={20} /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={togglePushNotifications}
                disabled={pushLoading}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  pushEnabled
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#18c1b7] hover:bg-[#0fa39a]"
                }`}
              >
                {pushLoading
                  ? (pushEnabled ? "Disabling..." : "Enabling...")
                  : (pushEnabled ? "Disable Mobile Notifications" : "Enable Mobile Notifications")}
              </button>
              {pushStatus && <span className="text-xs font-medium text-green-700">{pushStatus}</span>}
              {pushError && <span className="w-full text-xs text-red-600">{pushError}</span>}
            </div>
            {selectedNotification ? (
              <div className="overflow-y-auto p-4 sm:p-6">
                <button onClick={() => setSelectedNotification(null)} className="mb-4 text-sm font-semibold text-teal-700 hover:text-teal-900">← Back to all notifications</button>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${selectedNotification.type === "danger" ? "bg-red-100 text-red-700" : selectedNotification.type === "warning" ? "bg-amber-100 text-amber-800" : selectedNotification.type === "success" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"}`}>{String(selectedNotification.type || "info").toUpperCase()}</span>
                  {selectedNotification.createdAt && <span className="text-xs text-gray-500">{new Date(selectedNotification.createdAt).toLocaleString()}</span>}
                </div>
                <h3 className="mb-3 break-words text-xl font-bold text-gray-900">{selectedNotification.title || "Notification"}</h3>
                
                {/* IMAGE DISPLAY */}
                {selectedNotification.imageUrl && (
                  <img
                    src={selectedNotification.imageUrl}
                    alt="Notice attachment"
                    onError={(event) => { event.currentTarget.style.display = "none"; }}
                    className="mb-4 max-h-64 w-full rounded-xl object-contain border border-gray-100 bg-slate-50"
                  />
                )}

                <p className="whitespace-pre-wrap break-words text-sm leading-7 text-gray-700">{selectedNotification.description || selectedNotification.message || "No additional details."}</p>
                
                {/* LINK DISPLAY */}
                {selectedNotification.linkUrl && (
                  <a
                    href={selectedNotification.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#18c1b7] px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#0fa39a]"
                  >
                    {selectedNotification.linkText || "Open Link"}
                    <ExternalLink size={16} />
                  </a>
                )}
              </div>
            ) : (
              <div className="min-h-[180px] overflow-y-auto p-3 sm:p-4">
                {notificationsLoading ? (
                  <div className="py-12 text-center text-sm text-gray-500">Loading notifications...</div>
                ) : notificationsError ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-red-600">{notificationsError}</p>
                    <button onClick={loadNotifications} className="mt-3 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">Try again</button>
                  </div>
                ) : notificationItems.length === 0 ? (
                  <div className="py-12 text-center">
                    <Bell size={30} className="mx-auto mb-3 text-gray-300" />
                    <p className="font-semibold text-gray-700">No notifications yet</p>
                    <p className="mt-1 text-sm text-gray-500">New notices from PharmaVerse will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {notificationItems.map((notice) => {
                      const currentUserId = user?._id || user?.id;
                      const isRead = Boolean(notice.isRead || notice.read) || (Array.isArray(notice.readBy) && notice.readBy.some((entry) => String(entry?._id || entry) === String(currentUserId)));
                      return (
                        <button key={notice._id || notice.id || notice.title} onClick={() => openNotificationDetails(notice)} className={`block w-full rounded-xl border p-3 text-left transition sm:p-4 ${isRead ? "border-gray-100 bg-white hover:bg-gray-50" : "border-teal-100 bg-teal-50/70 hover:bg-teal-50"}`}>
                          <div className="flex items-start gap-3">
                            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${isRead ? "bg-gray-300" : "bg-red-500"}`} />
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="break-words text-sm font-bold text-gray-900 sm:text-base">{notice.title || "Notification"}</span>
                                {!isRead && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">New</span>}
                              </span>
                              
                              {/* IMAGE THUMBNAIL IN LIST */}
                              {notice.imageUrl && (
                                <img
                                  src={notice.imageUrl}
                                  alt="Notice attachment"
                                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                                  className="mt-2 max-h-32 w-full rounded-lg object-contain border border-gray-100 bg-white"
                                />
                              )}

                              <span className="mt-1 block line-clamp-2 whitespace-pre-wrap break-words text-sm text-gray-600">{notice.description || notice.message || "Open to view details."}</span>
                              {notice.createdAt && <span className="mt-2 block text-xs text-gray-400">{new Date(notice.createdAt).toLocaleString()}</span>}
                            </span>
                            <ChevronRight size={18} className="mt-1 shrink-0 text-gray-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end border-t border-gray-100 px-4 py-3">
              <button onClick={closeNotifications} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Close</button>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={showLoginModal}
        onClose={() =>
          setShowLoginModal(false)
        }
        onLoginSuccess={() => {
          setShowLoginModal(false);
          window.dispatchEvent(new Event("authChanged"));
          window.location.reload();
        }}
      />

      {/* DELETE ACCOUNT MODAL */}

      {showDeleteModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4">

          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => {
              setShowDeleteModal(false);
              setDeletePassword("");
              setDeleteError("");
            }}
          ></div>

          <div className="relative bg-white rounded-2xl w-full max-w-[90%] sm:max-w-md p-4 sm:p-6 mx-2 sm:mx-4">

            <h3 className="text-lg sm:text-xl font-bold text-red-600 mb-2">
              Delete Account
            </h3>

            <p className="text-gray-600 text-sm sm:text-base mb-4">
              Are you sure? This action cannot be undone.
            </p>

            <input
              type="password"
              placeholder="Enter your password to confirm"
              value={deletePassword}
              onChange={(e) =>
                setDeletePassword(
                  e.target.value
                )
              }
              className="
                w-full
                border
                border-gray-300
                rounded-xl
                px-4
                py-2
                mb-3
                focus:outline-none
                focus:border-red-500
                text-sm
              "
            />

            {deleteError && (
              <p className="text-red-500 text-xs sm:text-sm mb-3">
                {deleteError}
              </p>
            )}

            <div className="flex gap-2 sm:gap-3">

              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletePassword("");
                  setDeleteError("");
                }}
                className="
                  flex-1
                  px-3
                  sm:px-4
                  py-2
                  border
                  border-gray-300
                  rounded-xl
                  hover:bg-gray-50
                  transition
                  text-sm
                "
              >
                Cancel
              </button>

              <button
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
                className="
                  flex-1
                  px-3
                  sm:px-4
                  py-2
                  bg-red-600
                  text-white
                  rounded-xl
                  hover:bg-red-700
                  transition
                  disabled:opacity-50
                  text-sm
                "
              >
                {deleteLoading
                  ? "Deleting..."
                  : "Delete Account"}
              </button>

            </div>
          </div>
        </div>
      )}

      <div className="h-0"></div>
    </>
  );
  
};

export default Navbar;