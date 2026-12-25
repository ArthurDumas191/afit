/**
 * Helper determinístico de contraste WCAG por luminância relativa.
 * Define automaticamente texto preto (#111111) ou branco (#FFFFFF)
 * sobre cores dinâmicas (--color-outfit e --color-hair) e sinaliza
 * quando é necessária borda escura (#111111) para cores muito claras.
 */

export interface ContrastResult {
  hex: string;
  luminance: number;
  textColor: '#111111' | '#FFFFFF';
  textOnWhite: string;
  contrastWithBlack: number;
  contrastWithWhite: number;
  needsDarkBorder: boolean;
  borderColor: string;
}

const DARK_INK = '#111111';
const LIGHT_INK = '#FFFFFF';
const LIGHT_COLOR_BORDER_THRESHOLD = 0.72;

export function normalizeHex(input: string, fallback = '#111111'): string {
  const trimmed = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

function srgbChannelToLinear(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function getContrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function resolveDynamicColor(rawHex: string): ContrastResult {
  const hex = normalizeHex(rawHex);
  const luminance = getRelativeLuminance(hex);
  const lumBlack = getRelativeLuminance(DARK_INK);
  const lumWhite = getRelativeLuminance(LIGHT_INK);

  const contrastWithBlack = getContrastRatio(luminance, lumBlack);
  const contrastWithWhite = getContrastRatio(luminance, lumWhite);

  const textColor = contrastWithBlack >= contrastWithWhite ? DARK_INK : LIGHT_INK;
  const needsDarkBorder = luminance >= LIGHT_COLOR_BORDER_THRESHOLD;
  const textOnWhite = contrastWithWhite >= 3.0 ? hex : DARK_INK;

  return {
    hex,
    luminance,
    textColor,
    textOnWhite,
    contrastWithBlack,
    contrastWithWhite,
    needsDarkBorder,
    borderColor: needsDarkBorder ? DARK_INK : hex,
  };
}

export function buildAvatarCssVariables(outfitHex: string, hairHex: string): Record<string, string> {
  const outfit = resolveDynamicColor(outfitHex);
  const hair = resolveDynamicColor(hairHex);

  return {
    '--color-outfit': outfit.hex,
    '--color-outfit-contrast': outfit.textColor,
    '--color-outfit-border': outfit.borderColor,
    '--color-outfit-text-on-white': outfit.textOnWhite,
    '--color-hair': hair.hex,
    '--color-hair-contrast': hair.textColor,
    '--color-hair-border': hair.borderColor,
    '--color-hair-text-on-white': hair.textOnWhite,
  };
}
