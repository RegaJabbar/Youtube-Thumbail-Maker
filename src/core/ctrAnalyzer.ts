import { CtrAnalysisResult, Layer, TextLayer, ThumbnailProject } from './types';

export interface PixelMetrics {
  avgLuminance: number; // 0..255
  contrastSpread: number; // stddev of luminance 0..128
  saturationMean: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Checks whether a layer overlaps the YouTube bottom-right duration badge safe zone
 * (roughly bottom 18% height, right 22% width) on 16:9 thumbnails.
 */
export function overlapsDurationSafeZone(layer: Layer, canvasWidth: number, canvasHeight: number): boolean {
  if (!layer.visible) return false;
  const safeLeft = canvasWidth * 0.78;
  const safeTop = canvasHeight * 0.80;
  const layerRight = layer.x + layer.width;
  const layerBottom = layer.y + layer.height;
  return layerRight > safeLeft && layerBottom > safeTop && layer.x < canvasWidth && layer.y < canvasHeight;
}

export function analyzeThumbnailCtr(
  project: ThumbnailProject,
  pixelMetrics?: PixelMetrics
): CtrAnalysisResult {
  const visibleLayers = project.layers.filter((l) => l.visible);
  const textLayers = visibleLayers.filter((l): l is TextLayer => l.type === 'text');
  const imageLayers = visibleLayers.filter((l) => l.type === 'image');
  const deviceLayers = visibleLayers.filter((l) => l.type === 'device');
  const visualAccents = visibleLayers.filter(
    (l) => l.type === 'shape' || l.type === 'sticker' || l.type === 'badge' || l.type === 'checklist'
  );

  const suggestions: CtrAnalysisResult['suggestions'] = [];

  // 1. Readability score (word count, font size relative to canvas, stroke/shadow)
  let readability = 55;
  if (textLayers.length === 0) {
    readability = 42;
    suggestions.push({
      id: 'no-text',
      severity: 'medium',
      title: 'No headline text detected',
      detail: 'Most high-CTR thumbnails reinforce curiosity with 2–4 large words.',
    });
  } else {
    const totalWords = textLayers.reduce(
      (acc, t) => acc + t.text.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    const maxFontRatio = Math.max(...textLayers.map((t) => t.fontSize / project.canvasHeight));
    const hasOutlineOrShadow = textLayers.some((t) => t.strokeWidth >= 3 || t.shadowBlur >= 8);

    if (totalWords <= 6) {
      readability += 22;
    } else if (totalWords <= 10) {
      readability += 8;
      suggestions.push({
        id: 'wordy',
        severity: 'medium',
        title: `Trim headline words (${totalWords} words)`,
        detail: 'Thumbnails at 168×94 mobile scale read best with 5–6 words or fewer.',
      });
    } else {
      readability -= 18;
      suggestions.push({
        id: 'too-many-words',
        severity: 'high',
        title: `Too much text (${totalWords} words)`,
        detail: 'Cut text down to a 2–5 word hook so viewers scan it in under 0.4 seconds.',
      });
    }

    if (maxFontRatio >= 0.12) {
      readability += 15;
    } else {
      readability -= 10;
      suggestions.push({
        id: 'small-font',
        severity: 'high',
        title: 'Headline font is small for mobile feeds',
        detail: 'Increase primary text size above 12% of canvas height for 168×94 readability.',
        fixAction: 'boost-text-size',
      });
    }

    if (hasOutlineOrShadow) {
      readability += 10;
    } else {
      readability -= 12;
      suggestions.push({
        id: 'weak-stroke',
        severity: 'high',
        title: 'Add stroke or drop shadow to headline',
        detail: 'Bold outlines separate typography cleanly from complex backgrounds.',
        fixAction: 'add-stroke',
      });
    }
  }
  readability = clamp(Math.round(readability), 15, 100);

  // 2. Contrast & Color vibrancy
  let contrast = 62;
  if (pixelMetrics) {
    const spreadScore = clamp((pixelMetrics.contrastSpread / 68) * 45, 0, 45);
    const satScore = pixelMetrics.saturationMean >= 0.25 && pixelMetrics.saturationMean <= 0.78 ? 35 : 20;
    contrast = clamp(Math.round(25 + spreadScore + satScore), 20, 100);
    if (pixelMetrics.contrastSpread < 35) {
      suggestions.push({
        id: 'low-contrast',
        severity: 'high',
        title: 'Low visual contrast',
        detail: 'Luminance range is narrow; boost contrast or add a darker vignette behind text.',
        fixAction: 'boost-contrast',
      });
    }
  } else {
    const bgHex = project.backgroundColor || '#0f172a';
    const bestRatio = textLayers.length
      ? Math.max(...textLayers.map((t) => contrastRatio(t.color, bgHex)))
      : 4.5;
    contrast = clamp(Math.round(40 + Math.min(bestRatio, 12) * 5), 25, 100);
  }

  // 3. Composition & Subject focus
  let composition = 58;
  const hasPrimaryHero =
    imageLayers.some((img) => img.width * img.height >= project.canvasWidth * project.canvasHeight * 0.14) ||
    deviceLayers.some((dev) => dev.width * dev.height >= project.canvasWidth * project.canvasHeight * 0.14);
  if (hasPrimaryHero) composition += 22;
  const hasOutlineCutout = imageLayers.some((img) => img.cutoutOutline?.enabled) || deviceLayers.length > 0;
  if (hasOutlineCutout) composition += 12;
  if (visualAccents.length >= 1 && visualAccents.length <= 5) composition += 10;
  composition = clamp(Math.round(composition), 20, 100);

  // 4. Emotion & Focal anchor
  let emotionAndFocus = 60;
  if (
    textLayers.some((t) => /[!?$%]|\d/.test(t.text)) ||
    visibleLayers.some((l) => l.type === 'badge' && /60|FPS|PORT|ANDROID|GAMEHUB/i.test(l.label))
  ) {
    emotionAndFocus += 16;
  }
  if (imageLayers.length >= 1 || deviceLayers.length >= 1) emotionAndFocus += 14;
  if (
    visualAccents.some((a) => a.type === 'shape' && a.shapeKind.includes('arrow')) ||
    visibleLayers.some((l) => l.type === 'checklist')
  ) {
    emotionAndFocus += 10;
  }
  emotionAndFocus = clamp(Math.round(emotionAndFocus), 25, 100);

  // 5. Clutter control
  let clutterControl = 92;
  if (visibleLayers.length > 9) {
    clutterControl -= (visibleLayers.length - 9) * 7;
    suggestions.push({
      id: 'cluttered',
      severity: 'medium',
      title: `High layer density (${visibleLayers.length} visible elements)`,
      detail: 'Simplify background elements to keep one clear focal point.',
    });
  }
  clutterControl = clamp(Math.round(clutterControl), 20, 100);

  // 6. YouTube Safe-Zone clearance
  const collidingSafeZone = [...textLayers, ...visualAccents].filter((l) =>
    overlapsDurationSafeZone(l, project.canvasWidth, project.canvasHeight)
  );
  let safeZoneSafety = collidingSafeZone.length === 0 ? 96 : clamp(96 - collidingSafeZone.length * 28, 25, 96);
  if (collidingSafeZone.length > 0) {
    suggestions.push({
      id: 'safe-zone',
      severity: 'high',
      title: 'Text or badge overlaps YouTube timestamp zone',
      detail: `Bottom-right corner covers ${collidingSafeZone.map((c) => c.name).join(', ')}. Move it upward or left.`,
      fixAction: 'move-out-of-safezone',
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: 'all-good',
      severity: 'good',
      title: 'Strong contrast, hierarchy, and safe-zone clearance',
      detail: 'Test an alternate hook color in YouTube Preview to validate feed pop.',
    });
  }

  const overallScore = clamp(
    Math.round(
      readability * 0.25 +
        contrast * 0.22 +
        composition * 0.18 +
        emotionAndFocus * 0.15 +
        clutterControl * 0.1 +
        safeZoneSafety * 0.1
    ),
    1,
    99
  );

  return {
    overallScore,
    breakdown: {
      contrast,
      readability,
      composition,
      emotionAndFocus,
      clutterControl,
      safeZoneSafety,
    },
    suggestions,
  };
}
