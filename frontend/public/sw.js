// PharmaVerse Web Push Service Worker
// Place this file at: frontend/public/sw.js

const getAbsoluteHttpUrl = (value) => {
  if (!value || typeof value !== "string") return "";

  try {
    const url = new URL(value, self.location.origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch (_error) {
    return "";
  }
};

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    if (event.data) {
      const raw = event.data.text();

      try {
        payload = raw ? JSON.parse(raw) : {};
      } catch (_jsonError) {
        // Support plain-text push payloads too.
        payload = { body: raw };
      }
    }
  } catch (_error) {
    payload = {};
  }

  // Support both the current backend payload and common nested payload shapes.
  const data = payload.data && typeof payload.data === "object"
    ? payload.data
    : {};
  const notice = payload.notice && typeof payload.notice === "object"
    ? payload.notice
    : {};

  const title =
    payload.title ||
    data.title ||
    notice.title ||
    "PharmaVerse Notice";

  const body =
    payload.body ||
    payload.description ||
    payload.message ||
    data.body ||
    data.description ||
    data.message ||
    notice.description ||
    notice.message ||
    "A new notice is available. Open PharmaVerse to view it.";

  const imageUrl = getAbsoluteHttpUrl(
    payload.imageUrl ||
    payload.image ||
    data.imageUrl ||
    notice.imageUrl ||
    ""
  );

  const iconUrl = getAbsoluteHttpUrl(
    payload.icon || data.icon || "/favicon.png"
  ) || "/favicon.png";

  const badgeUrl = getAbsoluteHttpUrl(
    payload.badge || data.badge || "/favicon.png"
  ) || "/favicon.png";

  const targetUrl = getAbsoluteHttpUrl(
    payload.url ||
    payload.linkUrl ||
    data.url ||
    data.linkUrl ||
    notice.linkUrl ||
    "/"
  ) || `${self.location.origin}/`;

  const noticeId =
    payload.noticeId ||
    data.noticeId ||
    notice._id ||
    null;

  const options = {
    body: String(body),
    icon: iconUrl,
    badge: badgeUrl,
    tag: noticeId
      ? `pharmaverse-notice-${noticeId}`
      : `pharmaverse-notice-${Date.now()}`,
    renotify: true,
    requireInteraction: false,
    data: {
      url: targetUrl,
      noticeId,
      imageUrl
    }
  };

  // The image is shown by supported browsers/devices, often after expanding
  // the Android notification. It cannot be forced on every Android version.
  if (imageUrl) {
    options.image = imageUrl;
  }

  event.waitUntil(
    self.registration.showNotification(String(title), options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = getAbsoluteHttpUrl(
    event.notification.data && event.notification.data.url
      ? event.notification.data.url
      : "/"
  ) || `${self.location.origin}/`;

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(async (windowClients) => {
      for (const client of windowClients) {
        if (
          client.url.startsWith(self.location.origin) &&
          "focus" in client
        ) {
          if ("navigate" in client) {
            await client.navigate(targetUrl);
          }
          return client.focus();
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});
