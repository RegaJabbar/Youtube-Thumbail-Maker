import { CustomFontRecord } from './types';

const CUSTOM_FONTS_KEY = 'ytt_maker_custom_fonts_v010';
const PACKS_STORAGE_KEY = 'ytt_maker_yt_packs_v010';

export function loadCustomFonts(): CustomFontRecord[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FONTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomFonts(fonts: CustomFontRecord[]): void {
  try {
    localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(fonts));
  } catch {
    // ignore storage quota errors
  }
}

export async function registerCustomFontFace(font: CustomFontRecord): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false;
  try {
    const face = new FontFace(font.family, `url(${font.dataUrl})`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    return false;
  }
}

export async function registerAllSavedCustomFonts(): Promise<CustomFontRecord[]> {
  const saved = loadCustomFonts();
  await Promise.all(saved.map(registerCustomFontFace));
  return saved;
}

export function loadSavedYoutubePacks<T>(fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(PACKS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveYoutubePacks<T>(packs: T[]): void {
  try {
    localStorage.setItem(PACKS_STORAGE_KEY, JSON.stringify(packs));
  } catch {
    // ignore
  }
}
