import { readFileSync } from 'node:fs';
import path from 'node:path';

const css = readFileSync(path.join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
const token = (name: string) =>
  css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1].toUpperCase() ?? 'missing';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test.each([
  ['ink', '#111111'],
  ['paper', '#FFFFFF'],
  ['signal', '#E4002B'],
  ['signal-text', '#C10024'],
  ['grey', '#ECECEC'],
  ['lane', '#F2F2F2'],
  ['line', '#D4D4D4'],
  ['mute', '#5A5A5A'],
  ['on-ink-mute', '#BDBDBD'],
])('--%s is %s', (name, value) => {
  expect(token(name)).toBe(value);
});

test.each([
  ['paper', 'ink'],
  ['paper', 'signal'],
  ['signal-text', 'paper'],
  ['mute', 'paper'],
  ['mute', 'lane'],
  ['on-ink-mute', 'ink'],
])('%s text on %s passes 4.5:1', (text, background) => {
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
});
