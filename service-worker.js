const CACHE_NAME = "finance-tracker-v2";

const APP_FILES = [
  "./",
  "./index.html",
  "./login.html",
  "./register.html",
  "./dashboard.html",
  "./reports.html",
  "./profile.html",
  "./accounts.html",
  "./budgets.html",
  "./notifications.html",
  "./recurring.html",
  "./savings.html",
  "./settings.html",
  "./setup.html",
  "./transactions.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./static/css/index.css",
  "./static/css/login.css",
  "./static/css/register.css",
  "./static/css/setup.css",
  "./static/css/dashboard.css",
  "./static/css/accounts.css",
  "./static/css/transactions.css",
  "./static/css/budgets.css",
  "./static/css/savings.css",
  "./static/css/recurring.css",
  "./static/css/reports.css",
  "./static/css/notifications.css",
  "./static/css/profile.css",
  "./static/css/settings.css",
  "./static/js/api.js",
  "./static/js/index.js",
  "./static/js/login.js",
  "./static/js/register.js",
  "./static/js/setup.js",
  "./static/js/dashboard.js",
  "./static/js/accounts.js",
  "./static/js/transactions.js",
  "./static/js/budgets.js",
  "./static/js/savings.js",
  "./static/js/recurring.js",
  "./static/js/reports.js",
  "./static/js/notifications.js",
  "./static/js/profile.js",
  "./static/js/settings.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        );
      })
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    }),
  );
});
