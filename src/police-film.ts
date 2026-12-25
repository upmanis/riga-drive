// What is written on the police cars, for the atlas of signs. signs.ts paints it, tools/traffic/superb.mjs puts it on the car.
type G = OffscreenCanvasRenderingContext2D;
const FACE = "'Avenir Next', Montserrat, 'Segoe UI', Arial, sans-serif";
/** The lettering on police cars, in metres of one letter height; drawn, because no font has it. */
const POLICE: Record<string, number> = { P: 0.68, O: 0.98, L: 0.56, I: 0.23, C: 0.86, J: 0.62, A: 0.92 };
const STROKE = 0.225;
const SPACE = 0.115;
function policeLetter(g: G, ch: string) {
  const h = STROKE / 2;
  g.lineWidth = STROKE;
  g.beginPath();
  if (ch === 'I') {
    g.moveTo(h, 0);
    g.lineTo(h, 1);
  } else if (ch === 'L') {
    g.moveTo(h, 0);
    g.lineTo(h, 1 - h);
    g.lineTo(0.56, 1 - h);
  } else if (ch === 'P') {
    g.moveTo(h, 1);
    g.lineTo(h, h);
    g.lineTo(0.36, h);
    g.arc(0.36, 0.35, 0.35 - h, -Math.PI / 2, Math.PI / 2);
    g.lineTo(h, 0.7 - h);
  } else if (ch === 'O') {
    g.ellipse(0.49, 0.5, 0.49 - h, 0.5 - h, 0, 0, 7);
  } else if (ch === 'C') {
    g.ellipse(0.49, 0.5, 0.49 - h, 0.5 - h, 0, -0.78, 0.78, true);
  } else if (ch === 'J') {
    g.moveTo(0.13, h);
    g.lineTo(0.62 - h, h);
    g.lineTo(0.62 - h, 0.68);
    g.arc(0.3, 0.68, 0.2075, 0, 2.5);
  } else {
    g.moveTo(0.078, 1.1);
    g.lineTo(0.46, 0.06);
    g.lineTo(0.842, 1.1);
    g.stroke();
    g.beginPath();
    g.lineWidth = 0.18;
    g.moveTo(0.24, 0.72);
    g.lineTo(0.68, 0.72);
  }
  g.stroke();
}
/** Layer k of what is written on a police car, white on black: the word, the motto, or a telephone with 110 and the flag. */
export function policeFilm(g: G, id: string, k: number, w: number, h: number) {
  g.save();
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  if (id === 'word') {
    if (!k) {
      const letters = [...'POLICIJA'];
      const wide = letters.reduce((s, ch) => s + POLICE[ch] + SPACE, -SPACE);
      g.translate(w * 0.0135, h * 0.017);
      g.scale((w * 0.973) / wide, h * 0.966);
      for (const ch of letters) {
        g.save();
        g.beginPath();
        g.rect(-0.05, 0, POLICE[ch] + 0.1, 1);
        g.clip();
        policeLetter(g, ch);
        g.restore();
        g.translate(POLICE[ch] + SPACE, 0);
      }
    }
  } else if (id === 'motto') {
    if (!k) {
      g.font = `800 ${h * 0.9}px ${FACE}`;
      g.fillText('MŪSU DARBS – JŪSU DROŠĪBAI!', w * 0.01, h * 0.88, w * 0.98);
    }
  } else if (!k) {
    const r = h * 0.36;
    g.lineWidth = h * 0.085;
    g.beginPath();
    g.arc(h * 0.48, h * 0.52, r, 0, 7);
    g.stroke();
    g.lineWidth = h * 0.16;
    g.beginPath();
    g.arc(h * 0.72, h * 0.36, h * 0.4, 1.75, 3);
    g.stroke();
    g.font = `800 ${h * 1.1}px ${FACE}`;
    g.fillText('110', h * 1.02, h * 0.91, w * 0.42);
  } else if (k === 1) {
    for (const y of [0.11, 0.59]) g.fillRect(w * 0.76, h * y, w * 0.21, h * 0.32);
  }
  g.restore();
}
