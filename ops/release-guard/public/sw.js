self.addEventListener('push', event => {
  const message = event.data.json();
  event.waitUntil(self.registration.showNotification(message.title, {
    body: message.body, tag: message.tag, icon: '/assets/Icon-192.png', renotify: true,
    data: message.review,
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const hash = event.notification.data;
  // The target can only be a fragment on this inbox, never an arbitrary URL.
  event.waitUntil(self.clients.openWindow(typeof hash === 'string' && hash.startsWith('#pr-') ? '/' + hash : '/'));
});
