export const chapters = { ticked: 'Undo', recent: 'Later', offline: 'Offline', failing: 'Retry', refused: 'Refused' };
export const scenes = {
  ticked: {
    title: 'Still need olive oil?',
    note: 'You ticked it off by mistake. Tap Undo to put it back, or skip ahead to see what happens if you miss the message.',
    alt: 'Six items. Olive oil is under Recently used. Undo is still available.',
    next: ['Undo check-off', 'restored', 'undo'], other: ['Skip past Undo', 'recent'],
  },
  list: {
    title: 'Try the checkbox.',
    note: 'Olive oil is between the bread and oat milk. The box checks it off. Tapping the name in the app opens the editor.',
    alt: 'Seven items with olive oil in the second row.',
    next: ['Check off olive oil', 'ticked', 'oil'], chapter: 'ticked',
  },
  restored: {
    title: 'Back in its place.',
    note: 'Seven items again. Olive oil is back between the bread and oat milk, with “Extra virgin” still on the row.',
    alt: 'Seven items. The oil is back in its original place.',
    next: ['Check it off again', 'ticked', 'oil'], other: ['Try it offline', 'offline'], chapter: 'ticked',
  },
  closed: {
    title: 'Closed it earlier?',
    note: 'Snacklist remembers when you close Recently used. Tap the heading to see what you’ve checked off.',
    alt: 'The notice has gone. Recently used is folded.',
    next: ['Open Recently used', 'recent', 'recent'], chapter: 'recent',
  },
  recent: {
    title: 'Missed Undo?',
    note: 'Undo lasts about four seconds. Recently used stays open by default. Tap the oil anywhere on its row to put it back.',
    alt: 'Recently used shows olive oil, extra virgin, with a return arrow.',
    next: ['Put olive oil back', 'restored', 'used'], other: ['Close Recently used', 'closed', 'recent'],
  },
  offline: {
    title: 'No signal in the aisle.',
    note: 'You can keep shopping. Check off the oil and look for the small message about where your change is saved.',
    alt: 'Offline. The list will sync when the phone reconnects.',
    next: ['Check off olive oil', 'queued', 'offlineOil'],
  },
  queued: {
    title: 'Saved on this phone.',
    note: 'The other shopper hasn’t received the change yet. The message folds into the header after three seconds. Undo still works.',
    alt: 'Offline. Saved on this device. Six items. Undo is still available.',
    next: ['Fold the message', 'folded', 'offline'], other: ['Undo while offline', 'offlineUndo', 'undo'], chapter: 'offline',
  },
  folded: {
    title: 'More room to shop.',
    note: 'Tap Offline to see the details again. The check-off is still on this device. You can undo it before you reconnect.',
    alt: 'The small Offline button sits beside Groceries. Undo is still visible.',
    next: ['Undo while offline', 'offlineUndo', 'undo'], other: ['Show sync details', 'queued', 'folded'], chapter: 'offline',
  },
  offlineUndo: {
    title: 'Still on the list.',
    note: 'The phone remembers the check-off and Undo in order. When it reconnects, the oil stays on the list.',
    alt: 'Seven items with the oil back. Offline remains in the header.',
    next: ['Reconnect', 'restored'], chapter: 'offline',
  },
  failing: {
    title: 'One change is waiting.',
    note: 'Your phone has the check-off. The server couldn’t take it yet. Snacklist will keep trying, or you can tap Retry now.',
    alt: 'Sync paused. Saved on this device. Retry.',
    next: ['Retry now', 'recovered', 'retry'],
  },
  recovered: {
    title: 'Caught up.',
    note: 'The check-off reached the server once. The warning quietly disappears and the oil stays off the list.',
    alt: 'Six items. No sync warning.',
    next: ['Try a refused change', 'refused'], other: ['Put olive oil back', 'restored', 'used'], chapter: 'failing',
  },
  refused: {
    title: 'That change didn’t save.',
    note: 'The server refused this check-off. The oil is back, unchecked. There’s nothing waiting to sync. You can check it off again.',
    alt: 'Couldn’t save changes to Olive oil. The oil is back on the list.',
    next: ['Check off olive oil', 'ticked', 'oil'], other: ['Back to the list', 'list'],
  },
};

export const viewers = [{ theme: 'pickle', mode: 'light' }];
export const start = 'ticked';
