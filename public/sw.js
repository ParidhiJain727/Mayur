// Minimal service worker so browsers treat Mayur as an installable app.
// It never caches pages or data: every request goes straight to the server,
// so staff always see live figures and nothing stale is kept on the phone.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
