import { signature } from '../../lettering/signatures.mjs';
import { embedded, exportStudy, images, read, symbols, uri } from '../assets.mjs';
import { groceries, copy } from './messages.mjs';
import { productScript, requiredProduct } from '../products.mjs';

const strings = ['en','de'].map(lang =>
  JSON.parse(read('../../../app/l10n/app_' + lang + '.arb')));
const controls = Object.fromEntries([
  'undo','fieldName','itemQuantity','fieldProperties','cancel','done','editSheet',
  'suggestionsExisting','suggestionTyped','addFieldHint','clearInput','suggestionHistory','suggestionCatalog',
].map(id => {
  const values = strings.map(pack => pack[id]);
  if (values.some(v => typeof v !== 'string')) throw Error('Missing product text ' + id);
  return [id, values];
}));
const study = {
  copy: { ...copy, ...controls }, groceries,
  icons:symbols(['expand_more','check','add','close','replay','undo','arrow_forward','edit']),
  art:{...images(['berry','pickle','bag']), oil:uri(requiredProduct('Olive oil').svg)},
  compact:uri(signature('sprig','horizontal-small')),
  mark:uri(signature('sprig','horizontal')),
};
const poster = read('../campaign/last-drop.svg')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
  .replace(/<title>.*?<\/title>/, '');

// Static readers see the same hook and the result on Sam’s list. Only
// reveal the local trial after its controls have been wired up.
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
function markup(lang) {
  const local = pair => escape(pair[lang === 'de' ? 1 : 0]);
  const t = key => local(study.copy[key]);
  const content = key => t(({cta:'stillCta',instructions:'stillGuide'})[key] ?? key);
  const staticResult = `<div class="result" data-market="whole" data-theme="pickle" data-mode="light">
    <div class="market-sign"><strong class="market-type-item">${t('second')}</strong>
    <img alt="" src="${study.art.pickle}"></div>
    <div class="grocery">
      <span class="market-check" aria-hidden="true"><span></span></span>
      <div class="name"><img width="32" height="32" alt="" src="${study.art.oil}">
      <span><b>${local(groceries.oil[0])}</b><small>${t('selected')}</small></span></div>
    </div>
  </div>`;
  const answers = copy.questionsList.map(([question, answer]) =>
    `<details><summary>${local(question)}${study.icons.expand_more}</summary>
      <p>${local(answer)}</p></details>`).join('');
  return read('landing/index.html')
    .replace('lang="en"','lang="' + lang + '"')
    .replace(/<title>.*?<\/title>/,'<title>' + t('title') + '</title>')
    .replaceAll(/(data-text="(\w+)"[^>]*>)(?=<\/)/g, (_,tag,key) => tag + content(key))
    .replace('<source media=', '<source srcset="' + study.compact + '" media=')
    .replace('<img alt="Snacklist">', '<img alt="Snacklist" src="' + study.mark + '">')
    .replace('<img alt="Snacklist">', '<img alt="Snacklist" src="' + study.compact + '">')
    .replace('<!--STORY-->', () => poster)
    .replace('<!--STATIC-->', () => staticResult)
    .replace('<!--ART-->', () => t('artwork'))
    .replace('<!--ANSWERS-->', () => answers);
}
const products = productScript(Object.values(groceries).map(([names]) => names));
for (const initial of [null,'en','de']) {
  exportStudy({
    name:'market-kitchen' + (initial ? '-' + initial : '') + '.html',
    html:markup(initial ?? 'en'),
    css:read('landing/study.css'),
    script:'const study = ' + embedded({ ...study, initial }) + ';\n' + products + read('landing/study.js'),
  });
}
