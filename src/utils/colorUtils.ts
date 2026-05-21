// ============================================================================
// COLORUTILS.TS — HSL/LCH color helpers for themes
// ============================================================================

/** Parse a CSS hsl/hex string to [h, s, l] */
export function parseHSL(color: string): [number, number, number] | null {
  const m = color.match(/hsl\((\d+),\s*([\d.]+)%,\s*([\d.]+)%\)/);
  if (m) return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
  return null;
}

/** Format [h, s, l] to a CSS hsl string */
export function formatHSL(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
}

/** Lerp between two CSS hex/hsl colors by t ∈ [0,1] (simple RGB lerp) */
export function lerpColor(a: string, b: string, t: number): string {
  const ra = hexToRGB(a), rb = hexToRGB(b);
  if (!ra || !rb) return a;
  const r = Math.round(ra[0] + (rb[0] - ra[0]) * t);
  const g = Math.round(ra[1] + (rb[1] - ra[1]) * t);
  const bl = Math.round(ra[2] + (rb[2] - ra[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function hexToRGB(hex: string): [number, number, number] | null {
  const m = hex.replace('#', '').match(/.{2}/g);
  if (!m || m.length < 3) return null;
  return [parseInt(m[0], 16), parseInt(m[1], 16), parseInt(m[2], 16)];
}

/** Apply ThemeVars as CSS custom properties on the document root */
export function applyTheme(theme: Record<string, string>): void {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme)) {
    root.style.setProperty(key, value);
  }
}
