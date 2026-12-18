self.addEventListener("install", (e) =>
  e.waitUntil(caches.open("cf1").then((c) => c.add("/offline.html"))),
);
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("ClassFlow", {
      body: "You have a classroom update.",
      icon: "/small.png",
      tag: e.data.json().tag,
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});
