// Every tap target comes from a 358 px Flutter test. Each jump outside
// the capture is a labelled review shortcut and cannot perform a purchase.
export const chapters = {
  list: 'First list', pasta: 'Pasta', toast: 'Toast', paste: 'Voice', plans: 'Plans',
};
export const viewers = [{ theme: 'pickle', mode: 'light' }];
export const start = 'list';

const kitchen = ['Choose another meal', 'menu', 'chooseMeal'];
const back = ['Back to dinner', 'menu', 'pantryBack'];
const voiceBack = ['Back to the list', 'paste', 'voiceBack'];
const endVoice = ['Back to my list', 'pasteOnly', 'voiceDone'];
const restart = ['Start with oil', 'list'];
const leave = ['Keep just the oil', 'oil', 'leave'];
const plain = ['Just the list, thanks', 'oil', 'listOnly'];
const dismiss = ['Dismiss suggestions', 'oil', 'dismiss'];
const planBack = ['Back to my list', 'kept'];

export const scenes = {
  list: {
    title: 'The last drop of oil.',
    note: 'You added olive oil as you ran out. It’s saved. You can shop now, invite someone or try planning dinner.',
    alt: 'Shopping list with olive oil. A dismissible prompt sits below the item.',
    next: ['Plan dinner with AI', 'menu', 'dinner'], other: plain,
    more: [['Invite someone', 'invite', 'invite'], dismiss],
  },
  oil: {
    chapter: 'list', title: 'That was enough.',
    note: 'One item, ready for the shop. No recipe, account upgrade or invitation required.',
    alt: 'The original olive oil on its own. The input field is still within reach.',
    next: ['Try toothpaste instead', 'paste'], other: restart,
  },
  invite: {
    chapter: 'list', title: 'One list to share.',
    note: 'This is the actual invitation sheet. Review who gets access before making a code. The tour stops before creating one.',
    alt: 'Invite to Shopping list. Only this list will be shared. No code has been created.',
    next: ['Close invitation', 'oil', 'inviteClose'], other: restart,
  },
  menu: {
    chapter: 'list', title: 'Dinner tonight.',
    note: 'Tomato pasta comes first because it uses the oil. Try it, then compare eggs on toast.',
    alt: 'Pickle cooks spaghetti. Tomato pasta, eggs on toast, pizza and banana pancakes are offered.',
    next: ['Tomato pasta', 'pasta', 'pasta'], other: ['Eggs on toast', 'toast', 'toast'],
    more: [['Return to list', 'list', 'menuClose'], ['Back', 'list', 'menuBack']],
  },
  toast: {
    title: 'Check the fridge.',
    note: 'This time, try it without a store offer. Mark the eggs you already have.',
    alt: 'Three unchecked ingredients. Eggs, bread and tomatoes.',
    next: ['We have eggs', 'kitchen', 'eggs'], other: kitchen, more: [back],
  },
  kitchen: {
    chapter: 'toast', title: 'Two things to buy.',
    note: 'The eggs are set aside. Nothing new has gone onto your real list yet.',
    alt: 'Eggs checked as already at home. Only bread and tomatoes remain.',
    next: ['Preview 2 items', 'preview', 'preview'], other: ['Uncheck eggs', 'toast', 'eggs'],
    more: [kitchen, back],
  },
  preview: {
    chapter: 'toast', title: 'Would you keep these?',
    note: 'This is a local example of a chat request. The only step that adds groceries is the confirmation below.',
    alt: 'An example request and a preview of two new items. Add or leave the list as it is.',
    next: ['Add bread and tomatoes', 'toastDone', 'add'], other: leave,
    more: [['Check the kitchen again', 'kitchen', 'edit']],
  },
  result: {
    chapter: 'pasta', title: 'The tomatoes are yours.',
    note: 'Your list is ready. Would you want your assistant to do this from your own chat next time?',
    alt: 'One item added. Tomatoes join olive oil. A compatible assistant can add ingredients from chat with Premium.',
    next: ['See Premium plans', 'plans', 'plans'], other: ['Continue free', 'kept', 'free'],
    more: [['Check compatibility', 'check', 'help']],
  },
  check: {
    chapter: 'plans', title: 'Will it work with my AI?',
    note: 'The app provides a question to ask your assistant before buying. The tour never copies a prompt or contacts a service.',
    alt: 'A compatibility question with the public Snacklist connection address and an explanation of who gets Premium.',
    next: ['Done', 'result', 'done'], other: ['See plans', 'plans'],
  },
  plans: {
    title: 'Is the connection worth it?',
    note: 'Here the app offers yearly or lifetime access. These are sample store prices. Checkout is disabled in this review.',
    alt: 'Tomato pasta and one added grocery sit above the offer. Yearly is selected. The back arrow returns to the list.',
    next: ['Compare Lifetime', 'life', 'lifetime'], other: [...planBack, 'offerBack'],
  },
  life: {
    chapter: 'plans', title: 'One payment.',
    note: 'The price stays on the plan. The button and terms follow your selection. Back returns to your list.',
    alt: 'Lifetime selected. The plan shows its one-time price. The button reads Buy Lifetime. The back arrow stays at the top.',
    next: [...planBack, 'lifeBack'], other: ['Compare Yearly', 'plans', 'annual'],
  },
  kept: {
    chapter: 'list', title: 'Two items. No repeats.',
    note: 'Tomatoes join the olive oil. Spaghetti and salt stay off your list. You can start shopping.',
    alt: 'Tomatoes, olive oil and the Quick Add field. No sales prompt.',
    next: ['Try toothpaste', 'paste'], other: ['Try eggs on toast', 'toast'],
  },
  pasta: {
    title: 'The oil is covered.',
    note: 'You’re cooking tomato pasta. The oil is on the shopping list already. You have spaghetti and salt in the cupboard.',
    alt: 'Spaghetti, tomatoes and salt can be marked at home. Oil is labelled as already on the list.',
    next: ['We have spaghetti', 'salt', 'spaghetti'], other: kitchen, more: [back],
  },
  salt: {
    chapter: 'pasta', title: 'Check the cupboard.',
    note: 'The spaghetti is covered. You’ve found the salt too.',
    alt: 'Spaghetti is checked. Tomatoes and salt are still needed.',
    next: ['We have salt', 'tomatoes', 'salt'], other: ['Uncheck spaghetti', 'pasta', 'spaghetti'],
    more: [kitchen, back],
  },
  tomatoes: {
    chapter: 'pasta', title: 'Just the tomatoes?',
    note: 'Compare buying one item with finding everything in the kitchen.',
    alt: 'Spaghetti and salt are at home. Tomatoes are unchecked.',
    next: ['Preview 1 item', 'one', 'oneLeft'], other: ['We have tomatoes too', 'covered', 'tomatoes'],
    more: [kitchen, back],
  },
  one: {
    chapter: 'pasta', title: 'One small addition.',
    note: 'Read the example request. Only tomatoes will be added, and only if you confirm.',
    alt: 'Only tomatoes are proposed. Olive oil is already listed.',
    next: ['Add tomatoes', 'result', 'oneAdd'], other: ['Keep just the oil', 'oil', 'oneLeave'],
    more: [['Check again', 'tomatoes', 'edit']],
  },
  toastDone: {
    chapter: 'toast', title: 'Straight to shopping.',
    note: 'You can try the same example on the web. You keep the additions for free and go straight back to the list.',
    alt: 'Bread and tomatoes added. No plan selection.',
    next: ['Back to my list', 'toastList', 'toastBack'], other: ['Try tomato pasta', 'pasta'],
  },
  toastList: {
    chapter: 'toast', title: 'All three are there.',
    note: 'The oil is still there, plus bread and tomatoes. The eggs were already in the kitchen.',
    alt: 'Olive oil, bread and tomatoes. No sales prompt.',
    next: ['Try another meal', 'menu'], other: restart,
  },
  covered: {
    chapter: 'pasta', title: 'Nothing left to buy.',
    note: 'The shopper has everything else. There’s no empty confirmation and no offer.',
    alt: 'All ingredients covered. Back to my list is the main action.',
    next: ['Back to my list', 'oil', 'finish'], other: ['Uncheck tomatoes', 'tomatoes', 'tomatoes'], more: [kitchen, back],
  },
  paste: {
    title: 'Out of toothpaste.',
    note: 'You noticed while brushing your teeth. What would make adding it easier next time?',
    alt: 'Toothpaste saved. The list offers a free voice example or an invitation.',
    next: ['Add by voice', 'speaker', 'voice'], other: ['Just the list', 'pasteOnly', 'listOnly'],
    more: [['Dismiss', 'pasteOnly', 'dismiss']],
  },
  speaker: {
    chapter: 'paste', title: 'Hands full?',
    note: 'The smart speaker example uses a familiar item. The real setup button leads to instructions. This tour never records audio.',
    alt: 'Example Alexa phrase to add toothpaste and setup guidance.',
    next: ['Compare Siri', 'phone', 'phone'], other: endVoice, more: [voiceBack],
  },
  phone: {
    chapter: 'paste', title: 'Or ask your phone.',
    note: 'The phrase and setup change with the device. Voice works separately from the paid AI connection.',
    alt: 'A Siri phrase followed by the example answer, toothpaste.',
    next: endVoice, other: ['Back to Alexa', 'speaker', 'speaker'], more: [voiceBack],
  },
  pasteOnly: {
    chapter: 'paste', title: 'Still just toothpaste.',
    note: 'No microphone permission, second item or upgrade prompt.',
    alt: 'A single unchecked item and the empty Quick Add field.',
    next: restart, other: ['Try dinner', 'menu'],
  },
};
