// Service Worker for Push Notifications
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "Thông báo vận đơn", body: event.data.text() };
  }

  const isDelivered = data.data?.new_status &&
    (data.data.new_status.toLowerCase().includes("giao hàng thành công") ||
     data.data.new_status.toLowerCase().includes("delivered"));

  const options = {
    body: data.body || "",
    vibrate: [200, 100, 200],
    data: data.data || {},
    requireInteraction: isDelivered, // Giữ notification trên màn hình nếu đã giao
    tag: `tracking-${data.data?.tracking_code || Date.now()}`,
    renotify: true,
    timestamp: Date.now(),
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "📦 Cập nhật vận đơn", options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const code = event.notification.data && event.notification.data.tracking_code;
  const path = code ? "/?code=" + encodeURIComponent(code) : "/";
  const urlToOpen = new URL(path, self.location.origin).href;

  event.waitUntil((async () => {
    const clientList = await clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    const existing = clientList.find((client) =>
      client.url.startsWith(self.location.origin)
    );
    if (existing) {
      if ("focus" in existing) await existing.focus();
      if (code && typeof existing.navigate === "function") {
        await existing.navigate(urlToOpen);
        return;
      }
      existing.postMessage({ type: "OPEN_TRACKING", code: code || "" });
      return;
    }
    if (clients.openWindow) await clients.openWindow(urlToOpen);
  })());
});

// Background sync - đồng bộ khi có mạng trở lại (optional)
self.addEventListener("online", () => {
  console.log("[SW] Back online");
});
