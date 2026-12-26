// What the page says about the police: that they are after the player, how many, how far the player has got away, and how it ended.
import { t as tr, type Text } from '../language';
import { $ } from './page';
import type { State, Wanted } from './wanted';

const WORDS: Record<Exclude<State, 'calm'>, Text> = {
  wanted: 'Wanted',
  hiding: 'Escaping',
  escaped: 'You got away',
  caught: 'Caught',
};
export class PoliceSign {
  private dots = [...$('policelevel').children];
  constructor(private wanted: Wanted) {}
  /** Once for each picture. */
  show() {
    const { state, level, held, away, over } = this.wanted,
      box = $('police'),
      caught = String(over);
    if (document.body.dataset.caught !== caught) document.body.dataset.caught = caught;
    if (box.hidden !== (state === 'calm')) box.hidden = state === 'calm';
    if (state === 'calm') return;
    if (box.dataset.state !== state) box.dataset.state = state;
    const text = tr(held > 0.15 && state !== 'caught' ? 'Stopped by the police' : WORDS[state]);
    if ($('policeword').textContent !== text) $('policeword').textContent = text;
    this.dots.forEach((d, k) => d.classList.toggle('on', k < level));
    $('policebar').style.transform = `scaleX(${(held || away).toFixed(3)})`;
  }
}
