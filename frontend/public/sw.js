/* PharmaVerse Web Push Service Worker */

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch (_error) {
    payload = {
      body: event.data ? event.data.text() : ""
    };
  }

  const title = payload.title || "PharmaVerse";
  const imageUrl = payload.image || payload.imageUrl || payload.imageURL || "";
  const targetUrl = payload.url || payload.linkUrl || "/";

  const options = {
    body:
      payload.body ||
      payload.description ||
      "A new notice has been published on PharmaVerse.",
    icon: "/favicon.png",
    badge: "/favicon.png",
    image: imageUrl || undefined,
    tag: payload.noticeId
      ? `pharmaverse-notice-${payload.noticeId}`
      : "pharmaverse-notice",
    renotify: true,
    requireInteraction: false,
    data: {
      url: targetUrl,
      noticeId: payload.noticeId || null,
      linkUrl: payload.linkUrl || ""
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawTarget = event.notification.data?.url || "/";
  let targetUrl;

  try {
    const parsed = new URL(rawTarget, self.location.origin);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      targetUrl = self.location.origin + "/";
    } else {
      targetUrl = parsed.href;
    }
  } catch (_error) {
    targetUrl = self.location.origin + "/";
  }

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(
      (windowClients) => {
        for (const client of windowClients) {
          if (
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            if ("navigate" in client) {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }

        return clients.openWindow(targetUrl);
      }
    )
  );
});
