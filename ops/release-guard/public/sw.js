self.addEventListener('push', event => {
  const message = event.data.json();
  event.waitUntil(self.registration.showNotification(message.title, {
    body: message.body, tag: message.tag, icon: '/assets/Icon-192.png', renotify: true,
    data: message.rolloutJob ? { job: message.rolloutJob } : message.review,
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const hash = event.notification.data;
  // Only the signed-in inbox can resolve this ID to a current GitHub review.
  if (typeof hash?.job === 'string' && /^[1-9]\d{0,15}$/.test(hash.job) && Number.isSafeInteger(Number(hash.job))) {
    event.waitUntil(self.clients.openWindow('/api/inbox?githubRollout=' + hash.job));
    return;
  }
  // Other targets stay within this inbox.
  event.waitUntil(self.clients.openWindow(typeof hash === 'string' && hash.startsWith('#pr-') ? '/' + hash : '/'));
});
