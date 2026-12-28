import { mailAction } from './mail-form.js';

mailAction('unsubscribe', {
  done: 'deleted',
  body: (p) => ({ id: p.get('id'), sig: p.get('s') }),
});
