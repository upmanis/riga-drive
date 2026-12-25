// Names for colours, so that nobody has to read '#28405f'.
export type RGB = [number, number, number];
export const bytes = (hex: string) => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)) as RGB;
export const hexOf = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
/** from linear light to what a screen shows */
export const shown = (c: RGB) => c.map(v => 255 * (v / 255) ** (1 / 2.2)) as RGB;

/** upper end of each hue in degrees */
const HUES: [number, string][] = [
  [14, 'red'],
  [42, 'orange'],
  [68, 'yellow'],
  [165, 'green'],
  [195, 'turquoise'],
  [255, 'blue'],
  [292, 'purple'],
  [342, 'pink'],
  [360, 'red'],
];
export function colourName(hex: string): string {
  const [r, g, b] = bytes(hex).map(v => v / 255),
    high = Math.max(r, g, b),
    low = Math.min(r, g, b),
    d = high - low,
    light = (high + low) / 2,
    /* how strong the colour is, dark or light */ strong = high ? d / high : 0;
  if (high < 0.17) return 'black';
  if (strong < 0.13 || (strong < 0.2 && light < 0.35)) return light > 0.87 ? 'white' : light > 0.68 ? 'light grey' : light > 0.4 ? 'grey' : 'dark grey';
  const h = (60 * (high === r ? (g - b) / d + 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360,
    hue = HUES.find(([end]) => h <= end)![1];
  if (h > 8 && h < 55) {
    if (light > 0.62 && strong < 0.55) return 'beige';
    if (light < 0.42 && strong < 0.8) return light < 0.22 ? 'dark brown' : 'brown';
    if (strong < 0.5) return 'light brown';
  }
  return light < 0.3 ? `dark ${hue}` : light > 0.65 ? `light ${hue}` : hue;
}
