
// PharmaVerse Web Push Service Worker

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch (_error) {
    payload = {
      body: event.data ? event.data.text() : "",
    };
  }

  const title = payload.title || "PharmaVerse";

  const options = {
    body:
      payload.body ||
      payload.description ||
      "You have a new notice.",

    // PharmaVerse app icon
    icon: payload.icon || "/favicon.png",
    badge: payload.badge || "/favicon.png",

    // Notice image: Android/Desktop supported browsers
    ...(payload.imageUrl || payload.image
      ? {
          image: payload.imageUrl || payload.image,
        }
      : {}),

    tag: payload.noticeId
      ? `pharmaverse-notice-${payload.noticeId}`
      : "pharmaverse-notice",

    renotify: true,

    requireInteraction: false,

    data: {
      url: payload.url || payload.linkUrl || "/",
      noticeId: payload.noticeId || null,
      imageUrl: payload.imageUrl || payload.image || "",
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    event.notification.data?.url || "/";

  let targetUrl;

  try {
    const parsedUrl = new URL(rawUrl, self.location.origin);

    // Only open safe HTTP/HTTPS URLs
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      targetUrl = self.location.origin + "/";
    } else {
      targetUrl = parsedUrl.href;
    }
  } catch (_error) {
    targetUrl = self.location.origin + "/";
  }

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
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
