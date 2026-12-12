const CACHE_NAME = "lamion-pta-v3";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/offline.html",
  "/PTAlogo.png",
  "/pwa-icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache each static asset safely so one missing file never blocks installation
      await Promise.allSettled(
        STATIC_ASSETS.map((assetUrl) => cache.add(assetUrl))
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/socket.io")) {
    return;
  }

  // Page navigations (e.g., opening PWA or pulling down to refresh on /chat or /announcements)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copyForRoute = response.clone();
            const copyForShell = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copyForRoute);
              cache.put("/", copyForShell);
            });
          }
          return response;
        })
        .catch(async () => {
          // Offline: load the cached React app shell so cached messages & announcements open normally
          const cachedRoute = await caches.match(request);
          if (cachedRoute) return cachedRoute;
          const cachedRoot = await caches.match("/");
          if (cachedRoot) return cachedRoot;
          const cachedIndex = await caches.match("/index.html");
          if (cachedIndex) return cachedIndex;
          return caches.match("/offline.html");
        })
    );
    return;
  }

  // Static assets (React JS/CSS bundles, icons, fonts): cache-first, then save new files automatically
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "Lamion Walking (ANNEX) PTA",
    body: "You have a new school update.",
    url: "/announcements",
    tag: "pta-update",
  };

  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }

  const options = {
    body: payload.body,
    icon: "/PTAlogo.png",
    badge: "/pwa-icon.svg",
    vibrate: [200, 100, 200],
    tag: payload.tag || "pta-update",
    renotify: true,
    data: {
      url: payload.url || "/announcements",
    },
  };

  const badgeTask = (async () => {
    try {
      if (typeof payload.badgeCount === "number" && "setAppBadge" in self.navigator) {
        if (payload.badgeCount > 0) {
          await self.navigator.setAppBadge(payload.badgeCount);
        } else if ("clearAppBadge" in self.navigator) {
          await self.navigator.clearAppBadge();
        }
      }
    } catch {
      // Ignore if badge unsupported
    }
  })();

  event.waitUntil(
    Promise.all([self.registration.showNotification(payload.title, options), badgeTask])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/announcements";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});