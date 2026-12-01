
// PharmaVerse Web Push Service Worker

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch (_error) {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "PharmaVerse";

  const options = {
    body: payload.body || "You have a new notice.",

    // PharmaVerse custom favicon
    icon: "/favicon.png",
    badge: "/favicon.png",

    tag: payload.noticeId
      ? `pharmaverse-notice-${payload.noticeId}`
      : "pharmaverse-notice",

    renotify: true,

    data: {
      url: payload.url || "/",
      noticeId: payload.noticeId || null,
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  ).href;

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }).then((windowClients) => {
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
    })
  );
});
