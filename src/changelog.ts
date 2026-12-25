import versions from '../changelog.json';
import { language, onLanguage, t } from './language';
// The list of versions, opened from the account menu: one sentence for each release, see "Versions" in README.md.
const $ = (id: string) => document.getElementById(id)!,
  box = $('changelog') as HTMLDialogElement,
  list = $('changes'),
  open = document.createElement('button');
open.type = 'button';
open.id = 'accountchanges';
$('signout').before(open);

onLanguage(() => {
  const day = new Intl.DateTimeFormat(language() === 'lv' ? 'lv-LV' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' });
  open.textContent = `${t('What is new')} · ${versions[0].version}`;
  list.replaceChildren(
    ...versions.map(v => {
      const item = document.createElement('li'),
        head = document.createElement('div'),
        number = document.createElement('b'),
        date = document.createElement('time'),
        text = document.createElement('p');
      number.textContent = v.version;
      date.dateTime = v.date;
      date.textContent = day.format(new Date(v.date));
      text.textContent = v[language()];
      head.append(number, date);
      item.append(head, text);
      return item;
    }),
  );
});

open.addEventListener('click', () => {
  box.showModal();
  list.scrollTop = 0;
  list.focus(); // so that the arrow keys scroll
});
$('changesclose').addEventListener('click', () => box.close());
box.addEventListener('click', e => {
  if (e.target === box) box.close(); // beside the list
});
// nothing drives while the list is open; its own keys, such as Escape and the arrows, still work
addEventListener(
  'keydown',
  e => {
    if (box.open) e.stopImmediatePropagation();
  },
  true,
);
