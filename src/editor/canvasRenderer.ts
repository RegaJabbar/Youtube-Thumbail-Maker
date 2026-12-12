import { LUT_PRESETS } from '../core/catalog';
import { PixelMetrics } from '../core/ctrAnalyzer';
import {
  AdjustmentLayer,
  ChecklistLayer,
  ColorBlindMode,
  DeviceFrameLayer,
  DrawingLayer,
  GamingBadgeLayer,
  ImageAdjustments,
  ImageLayer,
  Layer,
  ShapeLayer,
  StickerLayer,
  TextLayer,
  ThumbnailProject,
} from '../core/types';

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageCached(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function preloadProjectImages(project: ThumbnailProject): Promise<void> {
  const urls: string[] = [];
  for (const l of project.layers) {
    if (l.type === 'image' && l.src) urls.push(l.src);
    if (l.type === 'device' && l.screenSrc) urls.push(l.screenSrc);
  }
  await Promise.all(urls.map(loadImageCached));
}

/**
 * Offline pixel-level subject background remover (corner-color flood + edge feathering).
 * Works 100% locally on HTML5 Canvas2D without network or external ML endpoints.
 */
export async function removeBackgroundOffline(src: string, tolerance = 38): Promise<string> {
  const img = await loadImageCached(src);
  if (!img) return src;
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample average border background color from 4 corners
  const samples = [
    0,
    (w - 1) * 4,
    ((h - 1) * w) * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let br = 0, bg = 0, bb = 0;
  for (const idx of samples) {
    br += d[idx];
    bg += d[idx + 1];
    bb += d[idx + 2];
  }
  br /= samples.length;
  bg /= samples.length;
  bb /= samples.length;

  // BFS flood-fill from image edges so interior subject colors matching bg are preserved!
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBg = (pIdx: number) => {
    const i = pIdx * 4;
    const dist = Math.hypot(d[i] - br, d[i + 1] - bg, d[i + 2] - bb);
    return dist <= tolerance * 1.6;
  };

  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (isBg(top)) { visited[top] = 1; queue[tail++] = top; }
    if (!visited[bot] && isBg(bot)) { visited[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 1; y < h - 1; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (!visited[left] && isBg(left)) { visited[left] = 1; queue[tail++] = left; }
    if (!visited[right] && isBg(right)) { visited[right] = 1; queue[tail++] = right; }
  }

  while (head < tail) {
    const p = queue[head++];
    d[p * 4 + 3] = 0;
    const px = p % w;
    const py = (p - px) / w;
    const neighbors = [
      px > 0 ? p - 1 : -1,
      px < w - 1 ? p + 1 : -1,
      py > 0 ? p - w : -1,
      py < h - 1 ? p + w : -1,
    ];
    for (const n of neighbors) {
      if (n >= 0 && !visited[n] && isBg(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Soft 1px alpha feather on cutout edge
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (d[p * 4 + 3] > 0) {
        const transNeighbors =
          (d[(p - 1) * 4 + 3] === 0 ? 1 : 0) +
          (d[(p + 1) * 4 + 3] === 0 ? 1 : 0) +
          (d[(p - w) * 4 + 3] === 0 ? 1 : 0) +
          (d[(p + w) * 4 + 3] === 0 ? 1 : 0);
        if (transNeighbors >= 2) {
          d[p * 4 + 3] = 140;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

function buildFilterString(adj: ImageAdjustments): string {
  const parts: string[] = [];
  const lut = LUT_PRESETS.find((l) => l.id === adj.lutPreset);
  if (lut && lut.filterCss !== 'none') parts.push(lut.filterCss);
  if (adj.brightness !== 0 || adj.exposure !== 0 || adj.shadows !== 0 || adj.highlights !== 0) {
    const b = Math.max(
      0.1,
      1 + (adj.brightness + adj.exposure * 0.7 + adj.shadows * 0.25 + adj.highlights * 0.2) / 100
    );
    parts.push(`brightness(${b.toFixed(2)})`);
  }
  if (adj.contrast !== 0 || adj.sharpness !== 0) {
    const c = Math.max(0.1, 1 + (adj.contrast + adj.sharpness * 0.25) / 100);
    parts.push(`contrast(${c.toFixed(2)})`);
  }
  if (adj.saturation !== 0 || adj.vibrance !== 0) {
    const s = Math.max(0, 1 + (adj.saturation + adj.vibrance * 0.65) / 100);
    parts.push(`saturate(${s.toFixed(2)})`);
  }
  if (adj.temperature > 0) {
    parts.push(`sepia(${(adj.temperature / 200).toFixed(2)})`);
  } else if (adj.temperature < 0) {
    parts.push(`hue-rotate(${Math.round(adj.temperature * 0.25)}deg)`);
  }
  if (adj.tint !== 0) {
    parts.push(`hue-rotate(${Math.round(adj.tint * 0.4)}deg)`);
  }
  if (adj.blur > 0) {
    parts.push(`blur(${adj.blur}px)`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function applyMaskClip(ctx: CanvasRenderingContext2D, layer: Layer): void {
  const { width: w, height: h, maskShape } = layer;
  if (!maskShape || maskShape === 'none') return;
  ctx.beginPath();
  if (maskShape === 'circle') {
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (maskShape === 'rounded') {
    const r = Math.min(w, h) * 0.1;
    ctx.roundRect(0, 0, w, h, r);
  } else if (maskShape === 'diagonal') {
    ctx.moveTo(w * 0.14, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w * 0.86, h);
    ctx.lineTo(0, h);
    ctx.closePath();
  } else if (maskShape === 'star') {
    const cx = w / 2;
    const cy = h / 2;
    const outer = Math.min(w, h) * 0.48;
    const inner = outer * 0.45;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.clip();
}

function drawImageLayer(ctx: CanvasRenderingContext2D, layer: ImageLayer): void {
  const img = imageCache.get(layer.src);
  if (!img || !img.complete || img.naturalWidth === 0) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, layer.width, layer.height);
    return;
  }

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  let sx = 0, sy = 0, sw = iw, sh = ih;
  if (layer.fit === 'cover') {
    const targetRatio = layer.width / layer.height;
    const imgRatio = iw / ih;
    if (imgRatio > targetRatio) {
      sw = ih * targetRatio;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / targetRatio;
      sy = (ih - sh) / 2;
    }
  }

  // Interactive crop zoom & pan inside the image frame
  const zoom = Math.max(1, layer.cropZoom || 1);
  if (zoom > 1) {
    const zoomedW = sw / zoom;
    const zoomedH = sh / zoom;
    const panX = (layer.cropX || 0) * (sw - zoomedW);
    const panY = (layer.cropY || 0) * (sh - zoomedH);
    sx = Math.max(0, Math.min(iw - zoomedW, sx + (sw - zoomedW) / 2 + panX));
    sy = Math.max(0, Math.min(ih - zoomedH, sy + (sh - zoomedH) / 2 + panY));
    sw = zoomedW;
    sh = zoomedH;
  }

  // Cutout glowing outline: works both around transparent PNG alpha silhouettes AND masked frames
  if (layer.cutoutOutline?.enabled) {
    const size = Math.max(2, layer.cutoutOutline.size);
    const isTransparentCutout = layer.src.startsWith('data:image/png');
    if (isTransparentCutout) {
      ctx.save();
      ctx.shadowColor = layer.cutoutOutline.color;
      ctx.shadowBlur = layer.cutoutOutline.glow || 12;
      // Multi-angle silhouette stamp creates crisp sticker outline around transparent cutout!
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        ctx.drawImage(
          img,
          sx,
          sy,
          sw,
          sh,
          Math.cos(a) * size,
          Math.sin(a) * size,
          layer.width,
          layer.height
        );
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.shadowColor = layer.cutoutOutline.color;
      ctx.shadowBlur = layer.cutoutOutline.glow || 12;
      ctx.strokeStyle = layer.cutoutOutline.color;
      ctx.lineWidth = size * 2;
      if (layer.maskShape === 'circle') {
        ctx.beginPath();
        ctx.ellipse(layer.width / 2, layer.height / 2, layer.width / 2, layer.height / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const r = layer.maskShape === 'rounded' ? Math.min(layer.width, layer.height) * 0.1 : 6;
        ctx.beginPath();
        ctx.roundRect(0, 0, layer.width, layer.height, r);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.save();
  applyMaskClip(ctx, layer);
  ctx.filter = buildFilterString(layer.adjustments);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, layer.width, layer.height);
  ctx.filter = 'none';

  if (layer.adjustments.vignette > 0) {
    const alpha = Math.min(0.85, layer.adjustments.vignette / 100);
    const grad = ctx.createRadialGradient(
      layer.width / 2,
      layer.height / 2,
      Math.min(layer.width, layer.height) * 0.28,
      layer.width / 2,
      layer.height / 2,
      Math.max(layer.width, layer.height) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, layer.width, layer.height);
  }

  if (layer.adjustments.grain > 0) {
    const alpha = (layer.adjustments.grain / 100) * 0.18;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    for (let gx = 0; gx < layer.width; gx += 12) {
      for (let gy = 0; gy < layer.height; gy += 12) {
        if (((gx * 17 + gy * 31) % 7) === 0) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }
    }
  }
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer): void {
  const raw = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const lines = raw.split('\n');
  ctx.save();
  ctx.font = `${layer.fontWeight} ${layer.fontSize}px ${layer.fontFamily}`;
  ctx.textBaseline = 'top';
  ctx.direction = layer.rtl ? 'rtl' : 'ltr';
  ctx.textAlign = layer.align;

  const lineStep = layer.fontSize * layer.lineHeight;
  const getLineX = () => {
    if (layer.align === 'center') return layer.width / 2;
    if (layer.align === 'right') return layer.width - 8;
    return 8;
  };

  const renderString = (text: string, x: number, y: number, mode: 'fill' | 'stroke', strokeW?: number) => {
    // RTL Arabic/Kurdish shaping requires intact strings unless curved
    if ((layer.letterSpacing === 0 || layer.rtl) && layer.curveRadius === 0) {
      if (mode === 'stroke') {
        if (strokeW) ctx.lineWidth = strokeW;
        ctx.strokeText(text, x, y);
      } else {
        ctx.fillText(text, x, y);
      }
      return;
    }

    if (layer.curveRadius !== 0) {
      const chars = Array.from(text);
      const radius = Math.abs(layer.curveRadius) + 120;
      const sign = layer.curveRadius > 0 ? 1 : -1;
      const arcAngle = Math.min(Math.PI * 0.9, (chars.length * (layer.fontSize * 0.58 + layer.letterSpacing)) / radius);
      const cx = layer.width / 2;
      const cy = sign > 0 ? y + radius : y - radius + layer.fontSize;
      ctx.save();
      ctx.textAlign = 'center';
      chars.forEach((ch, idx) => {
        const t = chars.length === 1 ? 0 : idx / (chars.length - 1) - 0.5;
        const a = t * arcAngle;
        ctx.save();
        ctx.translate(cx + Math.sin(a) * radius, cy - sign * Math.cos(a) * radius);
        ctx.rotate(sign * a);
        if (mode === 'stroke') {
          if (strokeW) ctx.lineWidth = strokeW;
          ctx.strokeText(ch, 0, 0);
        } else {
          ctx.fillText(ch, 0, 0);
        }
        ctx.restore();
      });
      ctx.restore();
      return;
    }

    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * layer.letterSpacing;
    let cursorX = x;
    if (layer.align === 'center') cursorX = x - totalW / 2;
    else if (layer.align === 'right') cursorX = x - totalW;

    ctx.save();
    ctx.textAlign = 'left';
    chars.forEach((ch, idx) => {
      if (mode === 'stroke') {
        if (strokeW) ctx.lineWidth = strokeW;
        ctx.strokeText(ch, cursorX, y);
      } else {
        ctx.fillText(ch, cursorX, y);
      }
      cursorX += widths[idx] + layer.letterSpacing;
    });
    ctx.restore();
  };

  lines.forEach((line, idx) => {
    const lx = getLineX();
    const ly = idx * lineStep;

    if (layer.extrudeDepth > 0) {
      ctx.save();
      ctx.fillStyle = layer.extrudeColor;
      for (let d = layer.extrudeDepth; d >= 1; d--) {
        renderString(line, lx + d * 0.8, ly + d, 'fill');
      }
      ctx.restore();
    }

    if (layer.shadowBlur > 0 || layer.shadowOffsetX !== 0 || layer.shadowOffsetY !== 0) {
      ctx.save();
      ctx.shadowColor = layer.shadowColor;
      ctx.shadowBlur = layer.shadowBlur;
      ctx.shadowOffsetX = layer.shadowOffsetX;
      ctx.shadowOffsetY = layer.shadowOffsetY;
      ctx.fillStyle = layer.color;
      renderString(line, lx, ly, 'fill');
      ctx.restore();
    }

    if (layer.stroke2Width > 0) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = layer.stroke2Color;
      renderString(line, lx, ly, 'stroke', layer.strokeWidth + layer.stroke2Width * 2);
      ctx.restore();
    }

    if (layer.strokeWidth > 0) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = layer.strokeColor;
      renderString(line, lx, ly, 'stroke', layer.strokeWidth);
      ctx.restore();
    }

    ctx.save();
    if (layer.glowBlur > 0) {
      ctx.shadowColor = layer.glowColor;
      ctx.shadowBlur = layer.glowBlur;
    }
    if (layer.useGradient) {
      const grad = ctx.createLinearGradient(0, ly, 0, ly + layer.fontSize);
      grad.addColorStop(0, layer.gradientColors[0]);
      grad.addColorStop(1, layer.gradientColors[1]);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = layer.color;
    }
    renderString(line, lx, ly, 'fill');
    ctx.restore();
  });

  ctx.restore();
}

function drawShapeLayer(ctx: CanvasRenderingContext2D, layer: ShapeLayer): void {
  const { width: w, height: h, shapeKind } = layer;
  ctx.save();
  if (layer.shadowBlur > 0) {
    ctx.shadowColor = layer.shadowColor;
    ctx.shadowBlur = layer.shadowBlur;
  }

  if (layer.fillGradientEnd && layer.fillColor !== 'transparent') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, layer.fillColor);
    grad.addColorStop(1, layer.fillGradientEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = layer.fillColor;
  }
  ctx.strokeStyle = layer.strokeColor;
  ctx.lineWidth = layer.strokeWidth;

  ctx.beginPath();
  if (shapeKind === 'rectangle') {
    ctx.rect(0, 0, w, h);
  } else if (shapeKind === 'rounded-rect') {
    ctx.roundRect(0, 0, w, h, layer.cornerRadius);
  } else if (shapeKind === 'highlight-frame') {
    ctx.roundRect(0, 0, w, h, 14);
  } else if (shapeKind === 'circle') {
    ctx.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, Math.PI * 2);
  } else if (shapeKind === 'arrow-right') {
    ctx.moveTo(0, h * 0.28);
    ctx.lineTo(w * 0.62, h * 0.28);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w * 0.62, h);
    ctx.lineTo(w * 0.62, h * 0.72);
    ctx.lineTo(0, h * 0.72);
    ctx.closePath();
  } else if (shapeKind === 'arrow-curved') {
    ctx.moveTo(w * 0.08, h * 0.88);
    ctx.quadraticCurveTo(w * 0.22, h * 0.16, w * 0.76, h * 0.34);
    ctx.lineTo(w * 0.74, h * 0.12);
    ctx.lineTo(w * 0.98, h * 0.44);
    ctx.lineTo(w * 0.68, h * 0.66);
    ctx.lineTo(w * 0.72, h * 0.48);
    ctx.quadraticCurveTo(w * 0.3, h * 0.38, w * 0.2, h * 0.92);
    ctx.closePath();
  } else if (shapeKind === 'star' || shapeKind === 'burst') {
    const spikes = shapeKind === 'star' ? 5 : 14;
    const cx = w / 2;
    const cy = h / 2;
    const outer = Math.min(w, h) * 0.48;
    const inner = shapeKind === 'star' ? outer * 0.44 : outer * 0.68;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shapeKind === 'speech-bubble') {
    ctx.roundRect(0, 0, w, h * 0.78, 24);
    ctx.moveTo(w * 0.24, h * 0.78);
    ctx.lineTo(w * 0.15, h);
    ctx.lineTo(w * 0.42, h * 0.78);
  } else if (shapeKind === 'banner') {
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - 28, h / 2);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.lineTo(28, h / 2);
    ctx.closePath();
  }

  if (layer.fillColor !== 'transparent') {
    ctx.fill();
  }
  if (layer.strokeWidth > 0) {
    ctx.stroke();
  }
  ctx.restore();
}

function drawStickerLayer(ctx: CanvasRenderingContext2D, layer: StickerLayer): void {
  ctx.save();
  const size = Math.min(layer.width, layer.height) * 0.85;
  ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = layer.accentColor;
  ctx.shadowBlur = 16;
  ctx.fillText(layer.glyph, layer.width / 2, layer.height / 2);
  ctx.restore();
}

function drawDrawingLayer(ctx: CanvasRenderingContext2D, layer: DrawingLayer): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of layer.strokes) {
    if (stroke.points.length < 2) continue;
    ctx.save();
    ctx.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawAdjustmentLayer(ctx: CanvasRenderingContext2D, layer: AdjustmentLayer): void {
  const { width: w, height: h, effectOverlay, effectIntensity } = layer;
  const alpha = Math.max(0.05, Math.min(0.85, effectIntensity / 100));
  ctx.save();
  if (effectOverlay === 'light-leak') {
    const g = ctx.createRadialGradient(w * 0.15, h * 0.2, 10, w * 0.2, h * 0.3, w * 0.7);
    g.addColorStop(0, `rgba(251, 146, 60, ${alpha})`);
    g.addColorStop(0.5, `rgba(225, 29, 72, ${(alpha * 0.45).toFixed(2)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (effectOverlay === 'speed-lines') {
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.6).toFixed(2)})`;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r1 = Math.min(w, h) * 0.34;
      const r2 = Math.max(w, h);
      ctx.lineWidth = i % 3 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
  } else if (effectOverlay === 'sparks') {
    ctx.fillStyle = `rgba(250, 204, 21, ${alpha})`;
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 179) % w);
      const sy = ((i * 113) % h);
      const r = 2 + (i % 5);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effectOverlay === 'halftone') {
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.25).toFixed(2)})`;
    for (let x = 20; x < w; x += 34) {
      for (let y = 20; y < h; y += 34) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (effectOverlay === 'bokeh') {
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 211) % w);
      const by = ((i * 149) % h);
      const br = 24 + (i % 4) * 16;
      ctx.fillStyle = `rgba(56, 189, 248, ${(alpha * 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effectOverlay === 'sunburst') {
    const cx = w * 0.65;
    const cy = h * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.18).toFixed(2)})`;
    for (let i = 0; i < 20; i += 2) {
      const a1 = (i / 20) * Math.PI * 2;
      const a2 = ((i + 1) / 20) * Math.PI * 2;
      const r = Math.max(w, h) * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBadgeVectorIcon(
  ctx: CanvasRenderingContext2D,
  icon: GamingBadgeLayer['icon'],
  cx: number,
  cy: number,
  size: number,
  accentColor: string
): void {
  if (icon === 'none') return;
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.45;
  if (icon === 'android') {
    // Signature green Android head
    ctx.fillStyle = '#84CC16';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, size * 0.06);
    ctx.beginPath();
    ctx.arc(0, size * 0.08, r * 0.85, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Antennae
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.55);
    ctx.lineTo(-r * 0.72, -r * 0.95);
    ctx.moveTo(r * 0.45, -r * 0.55);
    ctx.lineTo(r * 0.72, -r * 0.95);
    ctx.stroke();
    // Eyes
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.25, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.32, -r * 0.25, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'fps') {
    // Speedometer dial
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = Math.max(2, size * 0.1);
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.85, Math.PI * 0.85, Math.PI * 2.15, false);
    ctx.stroke();
    ctx.strokeStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.15);
    ctx.lineTo(r * 0.55, -r * 0.45);
    ctx.stroke();
  } else if (icon === 'switch') {
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.85, -r * 0.85, r * 0.72, r * 1.7, r * 0.28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(r * 0.13, -r * 0.85, r * 0.72, r * 1.7, r * 0.28);
    ctx.fill();
  } else if (icon === 'xbox') {
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, size * 0.1);
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, -r * 0.48);
    ctx.lineTo(r * 0.48, r * 0.48);
    ctx.moveTo(r * 0.48, -r * 0.48);
    ctx.lineTo(-r * 0.48, r * 0.48);
    ctx.stroke();
  } else if (icon === 'pc' || icon === 'gamehub' || icon === 'redmagic') {
    ctx.fillStyle = icon === 'redmagic' ? '#E11D48' : icon === 'gamehub' ? '#38BDF8' : '#FACC15';
    ctx.beginPath();
    ctx.roundRect(-r * 0.88, -r * 0.65, r * 1.76, r * 1.2, 5);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-r * 0.65, -r * 0.44, r * 1.3, r * 0.76, 3);
    ctx.fill();
    ctx.fillStyle = accentColor;
    ctx.fillRect(-r * 0.35, r * 0.65, r * 0.7, r * 0.18);
  } else {
    // Flame / Trophy accent
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(r * 0.6, r * 0.1);
    ctx.lineTo(0, r * 0.85);
    ctx.lineTo(-r * 0.6, r * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawGamingBadgeLayer(ctx: CanvasRenderingContext2D, layer: GamingBadgeLayer): void {
  const { width: w, height: h } = layer;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, layer.bgColor);
  grad.addColorStop(1, layer.bgColorEnd || layer.bgColor);

  ctx.beginPath();
  if (layer.variant === 'ribbon') {
    const slant = Math.min(24, w * 0.07);
    ctx.moveTo(slant, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - slant, h);
    ctx.lineTo(0, h);
    ctx.closePath();
  } else if (layer.variant === 'tag') {
    ctx.roundRect(0, 0, w, h, 10);
  } else {
    ctx.roundRect(0, 0, w, h, Math.min(h * 0.45, 28));
  }

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (layer.borderColor && layer.borderColor !== 'transparent') {
    ctx.lineWidth = Math.max(2, Math.min(5, h * 0.06));
    ctx.strokeStyle = layer.borderColor;
    ctx.stroke();
  }

  const hasIcon = layer.icon !== 'none';
  const iconSize = Math.min(h * 0.66, 46);
  const iconCx = hasIcon ? iconSize * 0.85 : 0;
  if (hasIcon) {
    drawBadgeVectorIcon(ctx, layer.icon, iconCx, h / 2, iconSize, layer.textColor);
  }

  const textLeft = hasIcon ? iconCx + iconSize * 0.62 : 16;
  const textAreaW = Math.max(40, w - textLeft - 14);

  ctx.fillStyle = layer.textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = hasIcon ? 'left' : 'center';
  const textX = hasIcon ? textLeft : w / 2;

  if (layer.subLabel) {
    const mainSize = Math.max(14, Math.round(h * 0.38));
    const subSize = Math.max(11, Math.round(h * 0.24));
    ctx.font = `900 ${mainSize}px Impact, "Oswald", "Arial Narrow Bold", sans-serif`;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = Math.max(2, mainSize * 0.14);
    ctx.lineJoin = 'round';
    ctx.strokeText(layer.label, textX, h * 0.36, textAreaW);
    ctx.fillText(layer.label, textX, h * 0.36, textAreaW);

    ctx.font = `800 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#FACC15';
    ctx.strokeText(layer.subLabel, textX, h * 0.72, textAreaW);
    ctx.fillText(layer.subLabel, textX, h * 0.72, textAreaW);
  } else {
    const mainSize = Math.max(16, Math.round(h * 0.46));
    ctx.font = `900 ${mainSize}px Impact, "Oswald", "Arial Narrow Bold", sans-serif`;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = Math.max(2, mainSize * 0.14);
    ctx.lineJoin = 'round';
    ctx.strokeText(layer.label, textX, h / 2 + 1, textAreaW);
    ctx.fillText(layer.label, textX, h / 2 + 1, textAreaW);
  }
  ctx.restore();
}

function drawChecklistLayer(ctx: CanvasRenderingContext2D, layer: ChecklistLayer): void {
  const { width: w, height: h, items } = layer;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 16);
  ctx.fillStyle = layer.bgColor;
  ctx.fill();
  ctx.shadowBlur = 0;

  if (layer.borderColor && layer.borderColor !== 'transparent') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = layer.borderColor;
    ctx.stroke();
  }

  const padX = 18;
  const padY = 14;
  let yCursor = padY;
  if (layer.title) {
    const titleSize = Math.max(14, Math.round(h * 0.11));
    ctx.font = `900 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#FACC15';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(layer.title.toUpperCase(), padX, yCursor, w - padX * 2);
    yCursor += titleSize + 10;
  }

  const list = items.length > 0 ? items : ['Smooth Gameplay', '60FPS', 'High Graphics'];
  const rowSpace = Math.max(24, (h - yCursor - padY) / list.length);
  const fontSize = Math.max(14, Math.min(30, Math.round(rowSpace * 0.56)));
  const checkR = Math.max(8, Math.round(fontSize * 0.44));

  list.forEach((line, idx) => {
    const cy = yCursor + idx * rowSpace + rowSpace / 2;
    const cx = padX + checkR;
    // Green checkmark circle
    ctx.fillStyle = layer.checkColor;
    ctx.beginPath();
    ctx.arc(cx, cy, checkR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(2, checkR * 0.28);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - checkR * 0.42, cy + checkR * 0.05);
    ctx.lineTo(cx - checkR * 0.1, cy + checkR * 0.36);
    ctx.lineTo(cx + checkR * 0.48, cy - checkR * 0.32);
    ctx.stroke();

    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Arial", sans-serif`;
    ctx.fillStyle = layer.textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(line, cx + checkR + 12, cy + 1, w - (cx + checkR + 24));
    ctx.fillText(line, cx + checkR + 12, cy + 1, w - (cx + checkR + 24));
  });

  ctx.restore();
}

function drawDeviceFrameLayer(ctx: CanvasRenderingContext2D, layer: DeviceFrameLayer): void {
  const { width: w, height: h, frameStyle } = layer;
  ctx.save();
  ctx.shadowColor = layer.glowColor || 'rgba(56,189,248,0.5)';
  ctx.shadowBlur = 24;

  const outerRadius = frameStyle === 'handheld-console' ? 32 : 22;
  const sideGrip = frameStyle === 'handheld-console' ? w * 0.12 : w * 0.035;
  const padY = h * 0.06;

  // Device outer body
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, outerRadius);
  ctx.fillStyle = layer.bezelColor || '#0F172A';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  // Redmagic shoulder/accent bars
  if (frameStyle === 'redmagic-tablet') {
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(w * 0.16, 0, w * 0.14, 5);
    ctx.fillRect(w * 0.7, 0, w * 0.14, 5);
  } else if (frameStyle === 'handheld-console') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(0, 0, sideGrip * 0.88, h, [outerRadius, 0, 0, outerRadius]);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(w - sideGrip * 0.88, 0, sideGrip * 0.88, h, [0, outerRadius, outerRadius, 0]);
    ctx.fill();
  }

  // Screen interior
  const sx = sideGrip;
  const sy = padY;
  const sw = w - sideGrip * 2;
  const sh = h - padY * 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 12);
  ctx.clip();

  const screenImg = imageCache.get(layer.screenSrc);
  if (screenImg && screenImg.complete && screenImg.naturalWidth > 0) {
    const imgRatio = screenImg.naturalWidth / screenImg.naturalHeight;
    const scrRatio = sw / sh;
    let cx = 0, cy = 0, cw = screenImg.naturalWidth, ch = screenImg.naturalHeight;
    if (imgRatio > scrRatio) {
      cw = ch * scrRatio;
      cx = (screenImg.naturalWidth - cw) / 2;
    } else {
      ch = cw / scrRatio;
      cy = (screenImg.naturalHeight - ch) / 2;
    }
    ctx.drawImage(screenImg, cx, cy, cw, ch, sx, sy, sw, sh);
  } else {
    const g = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
    g.addColorStop(0, '#0F172A');
    g.addColorStop(1, '#1E293B');
    ctx.fillStyle = g;
    ctx.fillRect(sx, sy, sw, sh);
  }

  // Subtle glass reflection diagonal
  const shine = ctx.createLinearGradient(sx, sy, sx + sw * 0.6, sy + sh * 0.6);
  shine.addColorStop(0, 'rgba(255,255,255,0.16)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(sx, sy, sw, sh);

  if (layer.fpsOverlay) {
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.beginPath();
    ctx.roundRect(sx + 10, sy + 10, Math.min(115, sw * 0.4), 26, 6);
    ctx.fill();
    ctx.fillStyle = '#4ADE80';
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(layer.fpsOverlay, sx + 18, sy + 23);
  }

  ctx.restore();
  ctx.restore();
}

export type HandleKind = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';

export function getLayerHandles(layer: Layer): Array<{ kind: HandleKind; x: number; y: number }> {
  const { x, y, width: w, height: h } = layer;
  return [
    { kind: 'nw', x, y },
    { kind: 'n', x: x + w / 2, y },
    { kind: 'ne', x: x + w, y },
    { kind: 'e', x: x + w, y: y + h / 2 },
    { kind: 'se', x: x + w, y: y + h },
    { kind: 's', x: x + w / 2, y: y + h },
    { kind: 'sw', x, y: y + h },
    { kind: 'w', x, y: y + h / 2 },
    { kind: 'rotate', x: x + w / 2, y: y - 40 },
  ];
}

export interface RenderOptions {
  showGrid?: boolean;
  showSafeZones?: boolean;
  showHeatmap?: boolean;
  colorBlindMode?: ColorBlindMode;
  selectedLayerIds?: string[];
  transparentBackground?: boolean;
  durationBadge?: string;
  snapGuide?: { x: boolean; y: boolean };
}

export function renderProjectToCanvas(
  canvas: HTMLCanvasElement,
  project: ThumbnailProject,
  options: RenderOptions = {}
): void {
  const { canvasWidth: w, canvasHeight: h } = project;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  if (!options.transparentBackground) {
    if (project.backgroundGradient) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, project.backgroundGradient[0]);
      grad.addColorStop(1, project.backgroundGradient[1]);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = project.backgroundColor || '#0B0E14';
    }
    ctx.fillRect(0, 0, w, h);
  }

  for (const layer of project.layers) {
    if (!layer.visible || layer.type === 'group') continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.globalCompositeOperation = layer.blendMode;

    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    if (layer.rotation !== 0) {
      ctx.rotate((layer.rotation * Math.PI) / 180);
    }
    if (layer.skewX !== 0 || layer.skewY !== 0) {
      ctx.transform(
        1,
        Math.tan((layer.skewY * Math.PI) / 180),
        Math.tan((layer.skewX * Math.PI) / 180),
        1,
        0,
        0
      );
    }
    ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
    ctx.translate(-layer.width / 2, -layer.height / 2);

    if (layer.type === 'image') drawImageLayer(ctx, layer);
    else if (layer.type === 'text') drawTextLayer(ctx, layer);
    else if (layer.type === 'shape') drawShapeLayer(ctx, layer);
    else if (layer.type === 'sticker') drawStickerLayer(ctx, layer);
    else if (layer.type === 'badge') drawGamingBadgeLayer(ctx, layer);
    else if (layer.type === 'checklist') drawChecklistLayer(ctx, layer);
    else if (layer.type === 'device') drawDeviceFrameLayer(ctx, layer);
    else if (layer.type === 'drawing') drawDrawingLayer(ctx, layer);
    else if (layer.type === 'adjustment') drawAdjustmentLayer(ctx, layer);

    ctx.restore();
  }

  if (options.colorBlindMode && options.colorBlindMode !== 'none') {
    applyColorBlindSimulation(ctx, w, h, options.colorBlindMode);
  }

  if (options.showHeatmap) {
    ctx.save();
    for (const layer of project.layers) {
      if (!layer.visible || (layer.type !== 'text' && layer.type !== 'image' && layer.type !== 'sticker')) continue;
      if (layer.type === 'image' && layer.width >= w * 0.9 && layer.height >= h * 0.9) continue;
      const cx = layer.x + layer.width / 2;
      const cy = layer.y + layer.height / 2;
      const rad = Math.max(layer.width, layer.height) * 0.55;
      const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
      g.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
      g.addColorStop(0.5, 'rgba(250, 204, 21, 0.35)');
      g.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  if (options.showGrid) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let x = 80; x < w; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 80; y < h; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([8, 6]);
    [w / 3, (w * 2) / 3].forEach((gx) => {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    });
    [h / 3, (h * 2) / 3].forEach((gy) => {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    });
    ctx.restore();
  }

  if (options.showSafeZones) {
    ctx.save();
    const badgeW = w * 0.16;
    const badgeH = h * 0.11;
    const bx = w - badgeW - 22;
    const by = h - badgeH - 22;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, badgeH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(h * 0.046)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.durationBadge || project.durationBadge || '12:45', bx + badgeW / 2, by + badgeH / 2);

    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
    ctx.beginPath();
    ctx.roundRect(w - 104, 20, 84, 84, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(225, 29, 72, 0.85)';
    ctx.fillRect(0, h - 10, w * 0.62, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(w * 0.62, h - 10, w * 0.38, 10);
    ctx.restore();
  }

  // Smart center snap crosshairs while dragging
  if (options.snapGuide && (options.snapGuide.x || options.snapGuide.y)) {
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    if (options.snapGuide.x) {
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    }
    if (options.snapGuide.y) {
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8-Handle Selection Gizmo + Rotation Handle
  if (options.selectedLayerIds && options.selectedLayerIds.length > 0) {
    ctx.save();
    for (const id of options.selectedLayerIds) {
      const layer = project.layers.find((l) => l.id === id);
      if (!layer) continue;
      ctx.save();
      const cx = layer.x + layer.width / 2;
      const cy = layer.y + layer.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.translate(-layer.width / 2, -layer.height / 2);

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, layer.width, layer.height);

      const hs = 14;
      const points = [
        [0, 0],
        [layer.width / 2, 0],
        [layer.width, 0],
        [layer.width, layer.height / 2],
        [layer.width, layer.height],
        [layer.width / 2, layer.height],
        [0, layer.height],
        [0, layer.height / 2],
      ];
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2;
      points.forEach(([px, py]) => {
        ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs);
        ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs);
      });

      ctx.beginPath();
      ctx.moveTo(layer.width / 2, 0);
      ctx.lineTo(layer.width / 2, -36);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(layer.width / 2, -40, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }
}

function applyColorBlindSimulation(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: ColorBlindMode
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  const matrices: Record<Exclude<ColorBlindMode, 'none'>, number[]> = {
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
  };
  const m = matrices[mode as Exclude<ColorBlindMode, 'none'>];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    d[i] = Math.min(255, r * m[0] + g * m[1] + b * m[2]);
    d[i + 1] = Math.min(255, r * m[3] + g * m[4] + b * m[5]);
    d[i + 2] = Math.min(255, r * m[6] + g * m[7] + b * m[8]);
  }
  ctx.putImageData(imgData, 0, 0);
}

export function extractPixelMetrics(canvas: HTMLCanvasElement): PixelMetrics {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { avgLuminance: 120, contrastSpread: 50, saturationMean: 0.45 };
  const sampleW = 160;
  const sampleH = 90;
  const tmp = document.createElement('canvas');
  tmp.width = sampleW;
  tmp.height = sampleH;
  const tctx = tmp.getContext('2d');
  if (!tctx) return { avgLuminance: 120, contrastSpread: 50, saturationMean: 0.45 };
  tctx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const data = tctx.getImageData(0, 0, sampleW, sampleH).data;
  const lums: number[] = [];
  let satSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lums.push(lum);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    satSum += max === 0 ? 0 : (max - min) / max;
  }
  const avgLum = lums.reduce((a, b) => a + b, 0) / lums.length;
  const variance = lums.reduce((a, b) => a + (b - avgLum) ** 2, 0) / lums.length;
  return {
    avgLuminance: avgLum,
    contrastSpread: Math.sqrt(variance),
    saturationMean: satSum / lums.length,
  };
}

export async function exportProjectBlob(
  project: ThumbnailProject,
  format: 'image/png' | 'image/jpeg' | 'image/webp',
  quality: number,
  targetWidth: number,
  targetHeight: number,
  transparentBg: boolean,
  under2Mb: boolean
): Promise<{ blob: Blob; finalQuality: number }> {
  await preloadProjectImages(project);
  const off = document.createElement('canvas');
  const scaledProject: ThumbnailProject = {
    ...project,
    canvasWidth: targetWidth,
    canvasHeight: targetHeight,
    layers: project.layers.map((l) => {
      const sx = targetWidth / project.canvasWidth;
      const sy = targetHeight / project.canvasHeight;
      if (l.type === 'text') {
        return {
          ...l,
          x: l.x * sx,
          y: l.y * sy,
          width: l.width * sx,
          height: l.height * sy,
          fontSize: Math.round(l.fontSize * sy),
          strokeWidth: Math.round(l.strokeWidth * sy),
          stroke2Width: Math.round(l.stroke2Width * sy),
        };
      }
      return {
        ...l,
        x: l.x * sx,
        y: l.y * sy,
        width: l.width * sx,
        height: l.height * sy,
      };
    }),
  };

  renderProjectToCanvas(off, scaledProject, { transparentBackground: transparentBg });

  const toBlob = (q: number) =>
    new Promise<Blob>((resolve) => {
      off.toBlob(
        (b) => resolve(b || new Blob()),
        format,
        format === 'image/png' ? undefined : q / 100
      );
    });

  let currentQ = quality;
  let blob = await toBlob(currentQ);
  const limitBytes = 2 * 1024 * 1024;
  if (under2Mb && format !== 'image/png') {
    while (blob.size > limitBytes && currentQ > 25) {
      currentQ -= 8;
      blob = await toBlob(currentQ);
    }
  }
  return { blob, finalQuality: currentQ };
}
