/** Two fingers must not zoom the page: while playing there is often one on each side. Safari on the iPad does not listen to the page's viewport setting, so its own gesture events are stopped too; on a computer, zooming stays. */
export const noPinch = () => {
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  if (navigator.maxTouchPoints > 0) for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault(), { passive: false });
};
/** On-screen keys for touch screens; index.html shows them only where the main pointer is a finger. Each finger holds the key under it, and may slide from one key to the next. */
export class TouchKeys {
  private fingers = new Map<number, string>(); private buttons: HTMLElement[];
  constructor(box: HTMLElement, wake: () => void, press: (code: string) => void) {
    this.buttons = [...box.querySelectorAll<HTMLElement>('[data-key]')];
    const at = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-key]'); this.fingers.set(e.pointerId, b?.dataset.key ?? ''); this.show(); };
    box.addEventListener('pointerdown', e => { e.preventDefault(); box.setPointerCapture(e.pointerId); wake(); at(e); press(this.fingers.get(e.pointerId)!); }); // once per touch, not when a finger slides onto a key
    box.addEventListener('pointermove', e => { if (this.fingers.has(e.pointerId)) at(e); });
    const up = (e: PointerEvent) => { this.fingers.delete(e.pointerId); this.show(); };
    box.addEventListener('pointerup', e => { wake(); up(e); }); // some browsers allow sound only once the finger lifts
    box.addEventListener('pointercancel', up); box.addEventListener('lostpointercapture', up); box.addEventListener('contextmenu', e => e.preventDefault());
  }
  has(code: string) { for (const c of this.fingers.values()) if (c === code) return true; return false; }
  clear() { this.fingers.clear(); this.show(); }
  private show() { for (const b of this.buttons) b.classList.toggle('on', this.has(b.dataset.key!)); }
}
