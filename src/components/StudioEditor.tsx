import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Brush,
  ClipboardPaste,
  Copy,
  Crop,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal,
  FlipVertical,
  Grid,
  History,
  Image as ImageIcon,
  ImagePlus,
  Layers as LayersIcon,
  Lock,
  Magnet,
  Maximize2,
  Merge,
  Redo2,
  RotateCcw,
  Ruler,
  Scissors,
  Shapes,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  FONT_CATALOG,
  GENERATED_MEDIA_ASSETS,
  LUT_PRESETS,
  SHAPE_CATALOG,
  STICKER_CATALOG,
  TEXT_STYLE_PRESETS,
} from '../core/catalog';
import { LanguagePack } from '../core/i18n';
import {
  buildProceduralBackgroundSvg,
  generateOfflineHeadlines,
  ProceduralBgStyle,
} from '../core/offlineGenerator';
import {
  AdjustmentLayer,
  BlendMode,
  ColorBlindMode,
  CustomFontRecord,
  DEFAULT_ADJUSTMENTS,
  DrawingLayer,
  ImageLayer,
  Layer,
  ShapeLayer,
  StickerLayer,
  TextLayer,
  TextPresetId,
  ThumbnailProject,
} from '../core/types';
import {
  exportProjectBlob,
  preloadProjectImages,
  removeBackgroundOffline,
  renderProjectToCanvas,
} from '../editor/canvasRenderer';

interface StudioEditorProps {
  project: ThumbnailProject;
  lang: LanguagePack;
  customFonts: CustomFontRecord[];
  showGrid: boolean;
  snapToGrid: boolean;
  showRulers: boolean;
  showSafeZones: boolean;
  onUpdateProject: (updated: ThumbnailProject) => void;
  onToggleSetting: (key: 'showGrid' | 'snapToGrid' | 'showRulers' | 'showSafeZones') => void;
  onAddCustomFont: (file: File, language: CustomFontRecord['language']) => Promise<boolean>;
  onOpenCtr: () => void;
  onOpenOfflineAi: () => void;
}

type LeftToolTab = 'media' | 'text' | 'assets' | 'draw';
type RightInspectorTab = 'properties' | 'layers' | 'history';
type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface HistoryEntry {
  label: string;
  layers: Layer[];
  backgroundColor: string;
  backgroundGradient?: [string, string] | null;
  timestamp: number;
}

export const StudioEditor: React.FC<StudioEditorProps> = ({
  project,
  lang,
  customFonts,
  showGrid,
  snapToGrid,
  showRulers,
  showSafeZones,
  onUpdateProject,
  onToggleSetting,
  onAddCustomFont,
  onOpenCtr,
  onOpenOfflineAi,
}) => {
  const [leftTab, setLeftTab] = useState<LeftToolTab>('media');
  const [rightTab, setRightTab] = useState<RightInspectorTab>('properties');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    project.layers.length > 0 ? [project.layers[project.layers.length - 1].id] : []
  );

  // History timeline
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      label: 'Initial State',
      layers: structuredClone(project.layers),
      backgroundColor: project.backgroundColor,
      backgroundGradient: project.backgroundGradient,
      timestamp: Date.now(),
    },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Viewport controls
  const [zoom, setZoom] = useState(0.58);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [colorBlindMode, setColorBlindMode] = useState<ColorBlindMode>('none');
  const [showSmallPreview, setShowSmallPreview] = useState(false);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [isDragOverStage, setIsDragOverStage] = useState(false);
  const [inlineEditTextId, setInlineEditTextId] = useState<string | null>(null);

  // Tool states
  const [headlineTopic, setHeadlineTopic] = useState(project.name);
  const [fontCategory, setFontCategory] = useState<string>('All');
  const [customFontLang, setCustomFontLang] = useState<CustomFontRecord['language']>('Kurdish');
  const [procStyle, setProcStyle] = useState<ProceduralBgStyle>('radial-burst');
  const [procColorA, setProcColorA] = useState('#090D16');
  const [procColorB, setProcColorB] = useState('#E11D48');

  // Image background removal & drag-reorder states
  const [bgTolerance, setBgTolerance] = useState(38);
  const [bgBusy, setBgBusy] = useState(false);
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);
  const [quickExportMsg, setQuickExportMsg] = useState<string | null>(null);

  // Brush draw state
  const [brushMode, setBrushMode] = useState<'draw' | 'erase'>('draw');
  const [brushColor, setBrushColor] = useState('#FACC15');
  const [brushSize, setBrushSize] = useState(14);

  // Video frame extractor
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smallCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const quickImageInputRef = useRef<HTMLInputElement | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;

  const dragStateRef = useRef<{
    mode: 'move' | 'resize' | 'rotate' | 'pan' | 'draw' | null;
    handle?: ResizeHandle;
    layerId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    drawPoints?: Array<{ x: number; y: number }>;
  }>({ mode: null, startX: 0, startY: 0, origX: 0, origY: 0, origW: 0, origH: 0, origRot: 0 });

  // Reset history when project ID switches
  useEffect(() => {
    setHistory([
      {
        label: 'Opened Project',
        layers: structuredClone(project.layers),
        backgroundColor: project.backgroundColor,
        backgroundGradient: project.backgroundGradient,
        timestamp: Date.now(),
      },
    ]);
    setHistoryIdx(0);
    setSelectedIds(project.layers.length > 0 ? [project.layers[project.layers.length - 1].id] : []);
    setInlineEditTextId(null);
  }, [project.id]);

  const primaryLayer = useMemo(
    () => project.layers.find((l) => l.id === selectedIds[0]) || null,
    [project.layers, selectedIds]
  );

  const commitLayers = useCallback(
    (
      nextLayers: Layer[],
      actionLabel: string,
      bgColor = projectRef.current.backgroundColor,
      bgGrad = projectRef.current.backgroundGradient
    ) => {
      const curr = projectRef.current;
      const updated: ThumbnailProject = {
        ...curr,
        layers: nextLayers,
        backgroundColor: bgColor,
        backgroundGradient: bgGrad,
        updatedAt: Date.now(),
      };
      onUpdateProject(updated);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const entry: HistoryEntry = {
          label: actionLabel,
          layers: structuredClone(nextLayers),
          backgroundColor: bgColor,
          backgroundGradient: bgGrad,
          timestamp: Date.now(),
        };
        const next = [...sliced, entry].slice(-40);
        setHistoryIdx(next.length - 1);
        return next;
      });
    },
    [onUpdateProject, historyIdx]
  );

  const updateProjectSoft = useCallback(
    (nextLayers: Layer[]) => {
      onUpdateProject({
        ...projectRef.current,
        layers: nextLayers,
        updatedAt: Date.now(),
      });
    },
    [onUpdateProject]
  );

  const addImageLayerAt = useCallback(
    (
      src: string,
      name: string,
      opts?: { asSubject?: boolean; centerX?: number; centerY?: number }
    ) => {
      const curr = projectRef.current;
      const id = `img-${Date.now()}-${Math.round(Math.random() * 999)}`;
      const asSubject = opts?.asSubject ?? true;
      const w = asSubject ? Math.round(curr.canvasWidth * 0.44) : curr.canvasWidth;
      const h = asSubject ? Math.round(curr.canvasHeight * 0.78) : curr.canvasHeight;
      const x =
        typeof opts?.centerX === 'number'
          ? Math.round(opts.centerX - w / 2)
          : asSubject
          ? Math.round(curr.canvasWidth * 0.28)
          : 0;
      const y =
        typeof opts?.centerY === 'number'
          ? Math.round(opts.centerY - h / 2)
          : asSubject
          ? Math.round(curr.canvasHeight * 0.11)
          : 0;

      const layer: ImageLayer = {
        id,
        name,
        type: 'image',
        src,
        originalSrc: src,
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        flipX: false,
        flipY: false,
        skewX: 0,
        skewY: 0,
        opacity: 1,
        blendMode: 'source-over',
        visible: true,
        locked: false,
        fit: 'cover',
        cropX: 0,
        cropY: 0,
        cropZoom: 1,
        maskShape: 'none',
        cutoutOutline: { enabled: false, color: '#FFFFFF', size: 8, glow: 14 },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      const next = asSubject ? [...curr.layers, layer] : [layer, ...curr.layers];
      commitLayers(next, `Add Image ${name}`);
      setSelectedIds([id]);
      setRightTab('properties');
    },
    [commitLayers]
  );

  // Global clipboard paste (Ctrl+V / Cmd+V) to freely drop images onto canvas
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              addImageLayerAt(reader.result, 'Pasted Image', { asSubject: true });
            }
          };
          reader.readAsDataURL(blob);
          e.preventDefault();
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [addImageLayerAt]);

  // Keyboard arrow nudging & Delete key for selected layers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (!primaryLayer || primaryLayer.locked) return;
      const step = e.shiftKey ? 10 : 2;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        commitLayers(
          projectRef.current.layers.map((l) =>
            l.id === primaryLayer.id ? { ...l, x: l.x - step } : l
          ),
          'Nudge Left'
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        commitLayers(
          projectRef.current.layers.map((l) =>
            l.id === primaryLayer.id ? { ...l, x: l.x + step } : l
          ),
          'Nudge Right'
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitLayers(
          projectRef.current.layers.map((l) =>
            l.id === primaryLayer.id ? { ...l, y: l.y - step } : l
          ),
          'Nudge Up'
        );
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitLayers(
          projectRef.current.layers.map((l) =>
            l.id === primaryLayer.id ? { ...l, y: l.y + step } : l
          ),
          'Nudge Down'
        );
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        commitLayers(
          projectRef.current.layers.filter((l) => l.id !== primaryLayer.id),
          'Delete Layer'
        );
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [primaryLayer, commitLayers]);

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    onUpdateProject({
      ...project,
      layers: structuredClone(snap.layers),
      backgroundColor: snap.backgroundColor,
      backgroundGradient: snap.backgroundGradient,
      updatedAt: Date.now(),
    });
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    onUpdateProject({
      ...project,
      layers: structuredClone(snap.layers),
      backgroundColor: snap.backgroundColor,
      backgroundGradient: snap.backgroundGradient,
      updatedAt: Date.now(),
    });
  };

  const jumpHistory = (idx: number) => {
    const snap = history[idx];
    if (!snap) return;
    setHistoryIdx(idx);
    onUpdateProject({
      ...project,
      layers: structuredClone(snap.layers),
      backgroundColor: snap.backgroundColor,
      backgroundGradient: snap.backgroundGradient,
      updatedAt: Date.now(),
    });
  };

  // Render main canvas + optional 168x94 small readability canvas
  useEffect(() => {
    let active = true;
    const draw = async () => {
      await preloadProjectImages(project);
      if (!active || !canvasRef.current) return;
      renderProjectToCanvas(canvasRef.current, project, {
        showGrid,
        showSafeZones,
        showHeatmap,
        colorBlindMode,
        selectedLayerIds: leftTab === 'draw' ? [] : selectedIds,
      });
      if (showSmallPreview && smallCanvasRef.current) {
        renderProjectToCanvas(smallCanvasRef.current, project, {
          showSafeZones: true,
          colorBlindMode,
        });
      }
    };
    draw();
    return () => {
      active = false;
    };
  }, [project, showGrid, showSafeZones, showHeatmap, colorBlindMode, selectedIds, leftTab, showSmallPreview]);

  // Coordinate mapping from client pointer to canvas pixels
  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * project.canvasWidth;
    const y = ((clientY - rect.top) / rect.height) * project.canvasHeight;
    return { x, y };
  };

  // Transform canvas coordinates into a layer's unrotated local space (0..width, 0..height)
  const toLayerLocal = (pt: { x: number; y: number }, layer: Layer) => {
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    const rad = (-layer.rotation * Math.PI) / 180;
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    return {
      lx: dx * Math.cos(rad) - dy * Math.sin(rad) + layer.width / 2,
      ly: dx * Math.sin(rad) + dy * Math.cos(rad) + layer.height / 2,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (leftTab === 'draw') {
      dragStateRef.current = {
        mode: 'draw',
        startX: pt.x,
        startY: pt.y,
        origX: 0,
        origY: 0,
        origW: 0,
        origH: 0,
        origRot: 0,
        drawPoints: [{ x: pt.x, y: pt.y }],
      };
      return;
    }

    if (e.button === 1 || e.altKey) {
      dragStateRef.current = {
        mode: 'pan',
        startX: e.clientX - pan.x,
        startY: e.clientY - pan.y,
        origX: 0,
        origY: 0,
        origW: 0,
        origH: 0,
        origRot: 0,
      };
      return;
    }

    // 8 Resize Handles + Rotation Handle on selected layer
    if (primaryLayer && !primaryLayer.locked) {
      const { lx, ly } = toLayerLocal(pt, primaryLayer);
      if (Math.hypot(lx - primaryLayer.width / 2, ly - -40) < 28) {
        dragStateRef.current = {
          mode: 'rotate',
          layerId: primaryLayer.id,
          startX: pt.x,
          startY: pt.y,
          origX: primaryLayer.x,
          origY: primaryLayer.y,
          origW: primaryLayer.width,
          origH: primaryLayer.height,
          origRot: primaryLayer.rotation,
        };
        return;
      }

      const handles: Array<{ id: ResizeHandle; hx: number; hy: number }> = [
        { id: 'nw', hx: 0, hy: 0 },
        { id: 'n', hx: primaryLayer.width / 2, hy: 0 },
        { id: 'ne', hx: primaryLayer.width, hy: 0 },
        { id: 'e', hx: primaryLayer.width, hy: primaryLayer.height / 2 },
        { id: 'se', hx: primaryLayer.width, hy: primaryLayer.height },
        { id: 's', hx: primaryLayer.width / 2, hy: primaryLayer.height },
        { id: 'sw', hx: 0, hy: primaryLayer.height },
        { id: 'w', hx: 0, hy: primaryLayer.height / 2 },
      ];
      const hitHandle = handles.find((h) => Math.hypot(lx - h.hx, ly - h.hy) < 24);
      if (hitHandle) {
        dragStateRef.current = {
          mode: 'resize',
          handle: hitHandle.id,
          layerId: primaryLayer.id,
          startX: pt.x,
          startY: pt.y,
          origX: primaryLayer.x,
          origY: primaryLayer.y,
          origW: primaryLayer.width,
          origH: primaryLayer.height,
          origRot: primaryLayer.rotation,
        };
        return;
      }
    }

    // Hit test layers top-down (supports rotated bounds)
    const hit = [...project.layers].reverse().find((l) => {
      if (!l.visible || l.type === 'group') return false;
      const { lx, ly } = toLayerLocal(pt, l);
      return lx >= 0 && lx <= l.width && ly >= 0 && ly <= l.height;
    });

    if (hit) {
      if (e.shiftKey) {
        setSelectedIds((prev) =>
          prev.includes(hit.id) ? prev.filter((id) => id !== hit.id) : [hit.id, ...prev]
        );
      } else {
        setSelectedIds([hit.id]);
      }
      if (!hit.locked) {
        dragStateRef.current = {
          mode: 'move',
          layerId: hit.id,
          startX: pt.x,
          startY: pt.y,
          origX: hit.x,
          origY: hit.y,
          origW: hit.width,
          origH: hit.height,
          origRot: hit.rotation,
        };
      }
    } else {
      setSelectedIds([]);
      setInlineEditTextId(null);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const hit = [...project.layers].reverse().find((l) => {
      if (!l.visible || l.type !== 'text') return false;
      const { lx, ly } = toLayerLocal(pt, l);
      return lx >= 0 && lx <= l.width && ly >= 0 && ly <= l.height;
    });
    if (hit && hit.type === 'text') {
      setSelectedIds([hit.id]);
      setInlineEditTextId(hit.id);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag.mode) return;

    if (drag.mode === 'pan') {
      setPan({ x: e.clientX - drag.startX, y: e.clientY - drag.startY });
      return;
    }

    const pt = toCanvasCoords(e.clientX, e.clientY);

    if (drag.mode === 'draw' && drag.drawPoints) {
      drag.drawPoints.push({ x: pt.x, y: pt.y });
      // Live stroke feedback directly on canvas context
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx && drag.drawPoints.length >= 2) {
        const prev = drag.drawPoints[drag.drawPoints.length - 2];
        ctx.save();
        ctx.strokeStyle = brushMode === 'erase' ? '#0F172A' : brushColor;
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (!drag.layerId) return;
    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;

    if (drag.mode === 'move') {
      let nextX = Math.round(drag.origX + dx);
      let nextY = Math.round(drag.origY + dy);
      let snappedX = false;
      let snappedY = false;

      if (snapToGrid) {
        const centerX = nextX + drag.origW / 2;
        const centerY = nextY + drag.origH / 2;
        if (Math.abs(centerX - project.canvasWidth / 2) < 14) {
          nextX = Math.round(project.canvasWidth / 2 - drag.origW / 2);
          snappedX = true;
        }
        if (Math.abs(centerY - project.canvasHeight / 2) < 14) {
          nextY = Math.round(project.canvasHeight / 2 - drag.origH / 2);
          snappedY = true;
        }
      }
      setSnapGuide({ x: snappedX, y: snappedY });
      updateProjectSoft(
        project.layers.map((l) => (l.id === drag.layerId ? { ...l, x: nextX, y: nextY } : l))
      );
    } else if (drag.mode === 'resize') {
      const h = drag.handle || 'se';
      let nextX = drag.origX;
      let nextY = drag.origY;
      let nextW = drag.origW;
      let nextH = drag.origH;

      if (h.includes('e')) nextW = Math.max(40, Math.round(drag.origW + dx));
      if (h.includes('s')) nextH = Math.max(32, Math.round(drag.origH + dy));
      if (h.includes('w')) {
        const w = Math.max(40, Math.round(drag.origW - dx));
        nextX = Math.round(drag.origX + (drag.origW - w));
        nextW = w;
      }
      if (h.includes('n')) {
        const hh = Math.max(32, Math.round(drag.origH - dy));
        nextY = Math.round(drag.origY + (drag.origH - hh));
        nextH = hh;
      }

      updateProjectSoft(
        project.layers.map((l) =>
          l.id === drag.layerId ? { ...l, x: nextX, y: nextY, width: nextW, height: nextH } : l
        )
      );
    } else if (drag.mode === 'rotate') {
      const cx = drag.origX + drag.origW / 2;
      const cy = drag.origY + drag.origH / 2;
      const angle = Math.round((Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90);
      updateProjectSoft(
        project.layers.map((l) => (l.id === drag.layerId ? { ...l, rotation: angle } : l))
      );
    }
  };

  const handleCanvasPointerUp = () => {
    const drag = dragStateRef.current;
    setSnapGuide({ x: false, y: false });
    if (drag.mode === 'draw' && drag.drawPoints && drag.drawPoints.length > 1) {
      const existing = project.layers.find((l): l is DrawingLayer => l.type === 'drawing');
      const newStroke = { points: drag.drawPoints, color: brushColor, size: brushSize, mode: brushMode };
      if (existing) {
        const nextLayers = project.layers.map((l) =>
          l.id === existing.id ? { ...existing, strokes: [...existing.strokes, newStroke] } : l
        );
        commitLayers(nextLayers, brushMode === 'erase' ? 'Brush Erase' : 'Brush Stroke');
      } else {
        const drawLayer: DrawingLayer = {
          id: `draw-${Date.now()}`,
          name: 'Paint / Mask Layer',
          type: 'drawing',
          x: 0,
          y: 0,
          width: project.canvasWidth,
          height: project.canvasHeight,
          rotation: 0,
          flipX: false,
          flipY: false,
          skewX: 0,
          skewY: 0,
          opacity: 1,
          blendMode: 'source-over',
          visible: true,
          locked: false,
          strokes: [newStroke],
        };
        commitLayers([...project.layers, drawLayer], 'Add Paint Layer');
        setSelectedIds([drawLayer.id]);
      }
    } else if (drag.mode === 'move' || drag.mode === 'resize' || drag.mode === 'rotate') {
      commitLayers(project.layers, `Transform (${drag.mode})`);
    }
    dragStateRef.current = {
      mode: null,
      startX: 0,
      startY: 0,
      origX: 0,
      origY: 0,
      origW: 0,
      origH: 0,
      origRot: 0,
    };
  };

  // Drag-and-drop image files onto canvas stage
  const handleStageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverStage(false);
    const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          addImageLayerAt(reader.result, file.name.replace(/\.[^.]+$/, ''), {
            asSubject: true,
            centerX: pt.x + idx * 30,
            centerY: pt.y + idx * 30,
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePasteClipboardBtn = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) return;
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              addImageLayerAt(reader.result, 'Clipboard Image', { asSubject: true });
            }
          };
          reader.readAsDataURL(blob);
        }
      }
    } catch {
      // Clipboard read not permitted without gesture/HTTPS; Ctrl+V still works
    }
  };

  // Multi-image file input handler
  const handleUploadImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          addImageLayerAt(reader.result, file.name.replace(/\.[^.]+$/, ''), {
            asSubject: true,
            centerX: project.canvasWidth * 0.5 + idx * 36,
            centerY: project.canvasHeight * 0.5 + idx * 24,
          });
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleQuickExportJpg = async () => {
    setQuickExportMsg('Rendering...');
    try {
      const res = await exportProjectBlob(
        project,
        'image/jpeg',
        94,
        project.canvasWidth,
        project.canvasHeight,
        false,
        true
      );
      const slug = project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'thumbnail';
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-${project.canvasWidth}x${project.canvasHeight}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
      setQuickExportMsg(`Saved (${Math.round(res.blob.size / 1024)} KB)`);
      window.setTimeout(() => setQuickExportMsg(null), 2600);
    } catch {
      setQuickExportMsg(null);
    }
  };

  // Layer creation helpers
  const addTextLayer = (text: string, presetId: TextPresetId = 'viral-yellow') => {
    const preset = TEXT_STYLE_PRESETS.find((p) => p.id === presetId) || TEXT_STYLE_PRESETS[0];
    const hasKurdish = /[\u0600-\u06FF]/.test(text);
    const defaultFontFamily = hasKurdish
      ? customFonts.find((f) => f.language === 'Kurdish')?.family ||
        FONT_CATALOG.find((f) => f.lang === 'Kurdish')?.family ||
        FONT_CATALOG[0].family
      : FONT_CATALOG[0].family;

    const id = `txt-${Date.now()}`;
    const newLayer: TextLayer = {
      id,
      name: text.slice(0, 18) || 'Headline Text',
      type: 'text',
      x: Math.round(project.canvasWidth * 0.08),
      y: Math.round(project.canvasHeight * 0.25),
      width: Math.round(project.canvasWidth * 0.55),
      height: 160,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
      text,
      fontFamily: defaultFontFamily,
      fontWeight: 900,
      fontSize: 110,
      color: '#FACC15',
      useGradient: false,
      gradientColors: ['#FEF08A', '#EAB308'],
      strokeColor: '#000000',
      strokeWidth: 10,
      stroke2Color: '#FFFFFF',
      stroke2Width: 0,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowBlur: 18,
      shadowOffsetX: 0,
      shadowOffsetY: 8,
      glowColor: '#FACC15',
      glowBlur: 0,
      extrudeDepth: 6,
      extrudeColor: '#0F172A',
      letterSpacing: hasKurdish ? 0 : 1,
      lineHeight: 1.08,
      curveRadius: 0,
      align: hasKurdish ? 'right' : 'left',
      uppercase: !hasKurdish,
      rtl: hasKurdish || lang.rtl,
      presetId,
      ...preset.apply,
    };
    commitLayers([...project.layers, newLayer], `Add Text "${newLayer.name}"`);
    setSelectedIds([id]);
    setRightTab('properties');
  };

  const addShapeLayer = (item: (typeof SHAPE_CATALOG)[number]) => {
    const id = `shp-${Date.now()}`;
    const layer: ShapeLayer = {
      id,
      name: item.label,
      type: 'shape',
      shapeKind: item.kind,
      x: Math.round((project.canvasWidth - item.defaultW) / 2),
      y: Math.round((project.canvasHeight - item.defaultH) / 2),
      width: item.defaultW,
      height: item.defaultH,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
      fillColor: item.fill,
      strokeColor: item.fill === 'transparent' ? '#FACC15' : '#FFFFFF',
      strokeWidth: item.fill === 'transparent' ? 8 : 3,
      cornerRadius: 18,
      shadowBlur: 14,
      shadowColor: 'rgba(0,0,0,0.7)',
    };
    commitLayers([...project.layers, layer], `Add ${item.label}`);
    setSelectedIds([id]);
  };

  const addStickerLayer = (stk: (typeof STICKER_CATALOG)[number]) => {
    const id = `stk-${Date.now()}`;
    const layer: StickerLayer = {
      id,
      name: stk.label,
      type: 'sticker',
      stickerId: stk.id,
      glyph: stk.glyph,
      label: stk.label,
      accentColor: stk.accent,
      style: 'emoji',
      x: Math.round(project.canvasWidth * 0.45),
      y: Math.round(project.canvasHeight * 0.4),
      width: 140,
      height: 140,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
    };
    commitLayers([...project.layers, layer], `Add Sticker ${stk.label}`);
    setSelectedIds([id]);
  };

  const addEffectOverlayLayer = (
    effect: AdjustmentLayer['effectOverlay'],
    label: string
  ) => {
    const id = `fx-${Date.now()}`;
    const layer: AdjustmentLayer = {
      id,
      name: label,
      type: 'adjustment',
      x: 0,
      y: 0,
      width: project.canvasWidth,
      height: project.canvasHeight,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 0.75,
      blendMode: 'screen',
      visible: true,
      locked: false,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      effectOverlay: effect,
      effectIntensity: 65,
    };
    commitLayers([...project.layers, layer], `Add Effect ${label}`);
    setSelectedIds([id]);
  };

  const handleUploadVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const grabVideoFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const c = document.createElement('canvas');
    c.width = vid.videoWidth;
    c.height = vid.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0);
    addImageLayerAt(c.toDataURL('image/jpeg', 0.92), 'Gameplay Frame', { asSubject: false });
  };

  // Offline AI Background Removal for selected image layer
  const handleRemoveImageBg = async (layer: ImageLayer) => {
    setBgBusy(true);
    try {
      const sourceToSegment = layer.originalSrc || layer.src;
      const cutoutDataUrl = await removeBackgroundOffline(sourceToSegment, bgTolerance);
      updateSelectedLayer<ImageLayer>(
        {
          originalSrc: sourceToSegment,
          src: cutoutDataUrl,
          removeBgThreshold: bgTolerance,
          cutoutOutline: {
            enabled: true,
            color: layer.cutoutOutline?.color || '#FFFFFF',
            size: layer.cutoutOutline?.size || 8,
            glow: layer.cutoutOutline?.glow || 16,
          },
        },
        'Remove Background (Offline)'
      );
    } finally {
      setBgBusy(false);
    }
  };

  const handleRestoreImageBg = (layer: ImageLayer) => {
    if (!layer.originalSrc) return;
    updateSelectedLayer<ImageLayer>({ src: layer.originalSrc }, 'Restore Original Image');
  };

  // Layer stack operations
  const moveLayer = (id: string, dir: 1 | -1) => {
    const idx = project.layers.findIndex((l) => l.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= project.layers.length) return;
    const copy = [...project.layers];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    commitLayers(copy, 'Reorder Layer');
  };

  const reorderLayerByDrop = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const copy = [...project.layers];
    const fromIdx = copy.findIndex((l) => l.id === fromId);
    const toIdx = copy.findIndex((l) => l.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    commitLayers(copy, 'Reorder Layer');
  };

  const duplicateLayer = (id: string) => {
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const clone: Layer = {
      ...structuredClone(project.layers[idx]),
      id: `copy-${Date.now()}`,
      name: `${project.layers[idx].name} Copy`,
      x: project.layers[idx].x + 28,
      y: project.layers[idx].y + 28,
    };
    const copy = [...project.layers];
    copy.splice(idx + 1, 0, clone);
    commitLayers(copy, `Duplicate ${project.layers[idx].name}`);
    setSelectedIds([clone.id]);
  };

  const deleteLayer = (id: string) => {
    commitLayers(
      project.layers.filter((l) => l.id !== id),
      'Delete Layer'
    );
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
  };

  const mergeSelectedDown = (id: string) => {
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const lower = project.layers[idx - 1];
    const upper = project.layers[idx];
    const tmp = document.createElement('canvas');
    tmp.width = project.canvasWidth;
    tmp.height = project.canvasHeight;
    const subProj: ThumbnailProject = {
      ...project,
      layers: [lower, upper],
    };
    renderProjectToCanvas(tmp, subProj, { transparentBackground: true });
    const dataUrl = tmp.toDataURL('image/png');
    const merged: ImageLayer = {
      id: `merged-${Date.now()}`,
      name: `${upper.name} + ${lower.name}`,
      type: 'image',
      src: dataUrl,
      originalSrc: dataUrl,
      x: 0,
      y: 0,
      width: project.canvasWidth,
      height: project.canvasHeight,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
      fit: 'fill',
      cropX: 0,
      cropY: 0,
      cropZoom: 1,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const copy = [...project.layers];
    copy.splice(idx - 1, 2, merged);
    commitLayers(copy, 'Merge Layers');
    setSelectedIds([merged.id]);
  };

  const updateSelectedLayer = <T extends Layer>(patch: Partial<T>, label?: string) => {
    if (!primaryLayer) return;
    const next = project.layers.map((l) => (l.id === primaryLayer.id ? ({ ...l, ...patch } as Layer) : l));
    if (label) commitLayers(next, label);
    else updateProjectSoft(next);
  };

  const alignSelected = (mode: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
    if (!primaryLayer) return;
    let { x, y } = primaryLayer;
    if (mode === 'left') x = 0;
    if (mode === 'center-h') x = Math.round((project.canvasWidth - primaryLayer.width) / 2);
    if (mode === 'right') x = project.canvasWidth - primaryLayer.width;
    if (mode === 'top') y = 0;
    if (mode === 'center-v') y = Math.round((project.canvasHeight - primaryLayer.height) / 2);
    if (mode === 'bottom') y = project.canvasHeight - primaryLayer.height;
    updateSelectedLayer({ x, y }, `Align ${mode}`);
  };

  const generatedHeadlines = useMemo(
    () => generateOfflineHeadlines(headlineTopic, project.niche, true),
    [headlineTopic, project.niche]
  );

  const combinedFonts = useMemo(() => {
    const customMapped = customFonts.map((cf) => ({
      name: `${cf.name} (${cf.language})`,
      family: cf.family,
      category: 'Custom' as const,
      lang: cf.language,
    }));
    const all = [...customMapped, ...FONT_CATALOG];
    if (fontCategory === 'All') return all;
    if (fontCategory === 'Custom') return customMapped;
    if (fontCategory === 'Kurdish') {
      return all.filter((f) => f.category === 'Kurdish' || f.lang === 'Kurdish' || f.lang === 'Universal');
    }
    return all.filter((f) => f.category === fontCategory);
  }, [fontCategory, customFonts]);

  const inlineTextLayer = useMemo(
    () =>
      inlineEditTextId
        ? project.layers.find((l): l is TextLayer => l.id === inlineEditTextId && l.type === 'text')
        : null,
    [inlineEditTextId, project.layers]
  );

  return (
    <div className="flex flex-col h-[calc(100vh-57px)] overflow-hidden bg-slate-100 dark:bg-[#0B0E14]">
      {/* Hidden Quick Multi-Image Uploader */}
      <input
        ref={quickImageInputRef}
        type="file"
        accept="image/*,.svg"
        multiple
        className="hidden"
        onChange={handleUploadImages}
      />

      {/* Top Studio Context Toolbar */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] px-4 py-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={project.name}
            onChange={(e) => onUpdateProject({ ...project, name: e.target.value, updatedAt: Date.now() })}
            aria-label="Project title"
            title={project.name}
            className="w-40 sm:w-56 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-rose-500 bg-transparent px-2 py-1 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => quickImageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            + Add Image
          </button>
          <button
            type="button"
            onClick={onOpenOfflineAi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Offline AI
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIdx <= 0}
            aria-label="Undo"
            title="Undo"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIdx >= history.length - 1}
            aria-label="Redo"
            title="Redo"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

          <button
            type="button"
            onClick={() => onToggleSetting('showRulers')}
            aria-label="Toggle rulers"
            title="Rulers"
            className={`p-2 rounded-lg text-xs ${
              showRulers ? 'bg-rose-600/15 text-rose-500' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Ruler className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSetting('showGrid')}
            aria-label="Toggle grid"
            title="Grid & Rule of Thirds"
            className={`p-2 rounded-lg text-xs ${
              showGrid ? 'bg-rose-600/15 text-rose-500' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSetting('snapToGrid')}
            aria-label="Toggle smart snap"
            title="Smart Center Snap"
            className={`p-2 rounded-lg text-xs ${
              snapToGrid ? 'bg-rose-600/15 text-rose-500' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Magnet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSetting('showSafeZones')}
            aria-label="Toggle YouTube Safe Zones"
            title="YouTube Timestamp Safe-Zone Overlay"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              showSafeZones
                ? 'bg-rose-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Safe Zones</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              showHeatmap
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Heatmap</span>
          </button>

          <select
            value={colorBlindMode}
            onChange={(e) => setColorBlindMode(e.target.value as ColorBlindMode)}
            aria-label="Color blind simulation"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 hidden md:block"
          >
            <option value="none">Normal Vision</option>
            <option value="protanopia">Protanopia</option>
            <option value="deuteranopia">Deuteranopia</option>
            <option value="tritanopia">Tritanopia</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSmallPreview((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              showSmallPreview
                ? 'border-rose-500 text-rose-500 bg-rose-500/10'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            168×94
          </button>
          <button
            type="button"
            onClick={onOpenCtr}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            CTR Test
          </button>
          <button
            type="button"
            onClick={handleQuickExportJpg}
            title="1-Click Download YouTube JPG (<2MB)"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {quickExportMsg || 'Quick JPG'}
          </button>
        </div>
      </div>

      {/* Main 3-Pane Studio Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Asset & Tool Panel */}
        <aside className="w-full lg:w-76 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] flex flex-col shrink-0 max-h-64 lg:max-h-none">
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'media', label: 'Images', icon: ImageIcon },
                { id: 'text', label: 'Text', icon: Type },
                { id: 'assets', label: 'Stickers', icon: Shapes },
                { id: 'draw', label: 'Brush', icon: Brush },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition-colors ${
                    leftTab === t.id
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-rose-600/5'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {leftTab === 'media' && (
              <>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => quickImageInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <Upload className="w-4 h-4" />
                    Import Multiple Images / SVG
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteClipboardBtn}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-rose-500"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste from Clipboard (or Ctrl+V)
                  </button>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tip: Drag &amp; drop any image directly onto the canvas and move/resize freely.
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Offline Gaming Assets
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {GENERATED_MEDIA_ASSETS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => addImageLayerAt(m.src, m.label, { asSubject: m.id === 'media-creator' })}
                        className="group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-rose-500 text-left"
                      >
                        <img src={m.src} alt={m.label} className="w-full h-16 object-cover" />
                        <div className="px-2 py-1 text-[11px] text-slate-700 dark:text-slate-300 truncate">
                          {m.label}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Procedural Gaming Background
                  </h3>
                  <select
                    value={procStyle}
                    onChange={(e) => setProcStyle(e.target.value as ProceduralBgStyle)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  >
                    <option value="radial-burst">Radial Action Burst</option>
                    <option value="cyber-grid">Esports Cyber Grid</option>
                    <option value="speed-lines">Anime Speed Lines</option>
                    <option value="spotlight-studio">Spotlight Arena</option>
                    <option value="halftone-comic">Comic Halftone</option>
                    <option value="bokeh-night">Night Neon Bokeh</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={procColorA}
                      onChange={(e) => setProcColorA(e.target.value)}
                      aria-label="Primary background color"
                      className="h-8 w-12 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="color"
                      value={procColorB}
                      onChange={(e) => setProcColorB(e.target.value)}
                      aria-label="Accent background color"
                      className="h-8 w-12 rounded cursor-pointer bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addImageLayerAt(
                          buildProceduralBackgroundSvg(
                            procStyle,
                            procColorA,
                            procColorB,
                            project.canvasWidth,
                            project.canvasHeight
                          ),
                          `BG ${procStyle}`,
                          { asSubject: false }
                        )
                      }
                      className="flex-1 rounded-lg bg-slate-900 dark:bg-slate-800 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
                    >
                      Generate BG
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    Gameplay Video Frame Grabber
                  </h3>
                  <label className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer hover:border-rose-500">
                    <span>Load Gameplay Clip (.mp4/.webm)</span>
                    <input type="file" accept="video/*" className="hidden" onChange={handleUploadVideo} />
                  </label>
                  {videoUrl && (
                    <div className="space-y-2">
                      <video ref={videoRef} src={videoUrl} controls className="w-full rounded-lg bg-black" />
                      <button
                        type="button"
                        onClick={grabVideoFrame}
                        className="w-full rounded-lg bg-rose-600 py-1.5 text-xs font-semibold text-white"
                      >
                        Grab Frame as Layer
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {leftTab === 'text' && (
              <>
                <div>
                  <button
                    type="button"
                    onClick={() => addTextLayer('0.1% CLUTCH!', 'viral-yellow')}
                    className="w-full rounded-lg bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    + Add Gaming Headline
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextLayer('کلەچی مەحاڵ!', 'mrbeast-bold')}
                    className="mt-2 w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold hover:border-rose-500"
                  >
                    + تێکستی کوردی زیاد بکە (Kurdish Text)
                  </button>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Viral Text Styles
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {TEXT_STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addTextLayer(preset.label.toUpperCase(), preset.id)}
                        style={{ backgroundColor: preset.previewBg }}
                        className="rounded-lg border border-slate-700/80 px-2.5 py-2.5 text-center text-xs font-black tracking-tight text-white hover:border-rose-500"
                      >
                        <span style={{ color: preset.apply.color }}>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Offline Gaming Hook Generator (EN + کوردی)
                  </h3>
                  <input
                    type="text"
                    value={headlineTopic}
                    onChange={(e) => setHeadlineTopic(e.target.value)}
                    placeholder="Game or match (e.g. Valorant, Minecraft)..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-900 dark:text-white mb-2"
                  />
                  <div className="space-y-1.5">
                    {generatedHeadlines.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => addTextLayer(item.text, 'mrbeast-bold')}
                        className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-left text-xs hover:border-rose-500"
                      >
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {item.text}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">{item.tone}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {leftTab === 'assets' && (
              <>
                <div>
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Gaming Arrows & Callouts
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {SHAPE_CATALOG.map((item) => (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => addShapeLayer(item)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-rose-500"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Gaming Stickers & Reactions
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {STICKER_CATALOG.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        onClick={() => addStickerLayer(stk)}
                        title={stk.label}
                        aria-label={`Add ${stk.label} sticker`}
                        className="aspect-square rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-2xl hover:border-rose-500 bg-slate-50 dark:bg-[#0B0E14]"
                      >
                        {stk.glyph}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Esports Lighting & Overlay FX
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'light-leak', label: 'Light Leak' },
                        { id: 'speed-lines', label: 'Speed Lines' },
                        { id: 'sparks', label: 'Ember Sparks' },
                        { id: 'halftone', label: 'Halftone Dots' },
                        { id: 'bokeh', label: 'Bokeh Glow' },
                        { id: 'sunburst', label: 'Sunburst Rays' },
                      ] as const
                    ).map((fx) => (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => addEffectOverlayLayer(fx.id, fx.label)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:border-rose-500"
                      >
                        {fx.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {leftTab === 'draw' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Paint highlights, circles, or arrows directly onto the thumbnail or erase strokes.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBrushMode('draw')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                      brushMode === 'draw'
                        ? 'border-rose-600 bg-rose-600/10 text-rose-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Brush className="w-3.5 h-3.5" />
                    Paint Brush
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushMode('erase')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                      brushMode === 'erase'
                        ? 'border-rose-600 bg-rose-600/10 text-rose-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Eraser Mask
                  </button>
                </div>

                <div>
                  <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
                    <span>Brush Size</span>
                    <span className="tabular-nums">{brushSize}px</span>
                  </label>
                  <input
                    type="range"
                    min={4}
                    max={64}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600 dark:text-slate-300">Stroke Color</span>
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => setBrushColor(e.target.value)}
                    className="h-8 w-16 rounded cursor-pointer bg-transparent"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Canvas Stage (with Drag & Drop Image Dropzone) */}
        <main
          className="flex-1 relative flex flex-col overflow-hidden checkerboard-bg"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverStage(true);
          }}
          onDragLeave={() => setIsDragOverStage(false)}
          onDrop={handleStageDrop}
        >
          {showRulers && (
            <div className="h-5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between px-6 text-[10px] font-mono text-slate-400 tabular-nums select-none">
              <span>0px</span>
              <span>{Math.round(project.canvasWidth * 0.25)}px</span>
              <span>{Math.round(project.canvasWidth * 0.5)}px</span>
              <span>{Math.round(project.canvasWidth * 0.75)}px</span>
              <span>{project.canvasWidth}px</span>
            </div>
          )}

          <div
            className="flex-1 flex items-center justify-center overflow-auto p-6 relative"
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                setZoom((z) => Math.max(0.2, Math.min(2.2, Number((z - e.deltaY * 0.001).toFixed(2)))));
              }
            }}
          >
            {isDragOverStage && (
              <div className="pointer-events-none absolute inset-4 z-30 rounded-2xl border-2 border-dashed border-rose-500 bg-rose-500/15 flex items-center justify-center">
                <span className="rounded-lg bg-slate-950/90 px-4 py-2 text-xs font-semibold text-white">
                  Drop Image(s) Anywhere to Add Layer
                </span>
              </div>
            )}

            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px)`,
                width: `${project.canvasWidth * zoom}px`,
                height: `${project.canvasHeight * zoom}px`,
              }}
              className="relative shadow-2xl ring-1 ring-white/10 shrink-0"
            >
              <canvas
                ref={canvasRef}
                data-testid="studio-canvas"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onDoubleClick={handleCanvasDoubleClick}
                style={{ width: '100%', height: '100%', touchAction: 'none' }}
                className={leftTab === 'draw' ? 'cursor-crosshair block' : 'cursor-move block'}
              />

              {/* Inline Text Edit Overlay on Double Click */}
              {inlineTextLayer && (
                <div
                  style={{
                    left: `${(inlineTextLayer.x / project.canvasWidth) * 100}%`,
                    top: `${(inlineTextLayer.y / project.canvasHeight) * 100}%`,
                    width: `${(inlineTextLayer.width / project.canvasWidth) * 100}%`,
                  }}
                  className="absolute z-20"
                >
                  <input
                    type="text"
                    autoFocus
                    dir={inlineTextLayer.rtl ? 'rtl' : 'ltr'}
                    value={inlineTextLayer.text}
                    onChange={(e) =>
                      updateProjectSoft(
                        project.layers.map((l) =>
                          l.id === inlineTextLayer.id ? { ...l, text: e.target.value } : l
                        )
                      )
                    }
                    onBlur={() => {
                      commitLayers(project.layers, 'Edit Text');
                      setInlineEditTextId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        commitLayers(project.layers, 'Edit Text');
                        setInlineEditTextId(null);
                      }
                    }}
                    className="w-full rounded border-2 border-cyan-400 bg-slate-950/90 px-3 py-2 text-sm font-bold text-white shadow-xl focus:outline-none"
                  />
                </div>
              )}

              {/* Smart Center Alignment Snap Lines */}
              {snapGuide.x && (
                <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-cyan-400" />
              )}
              {snapGuide.y && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-cyan-400" />
              )}
            </div>

            {/* Floating 168x94 Small Readability Preview */}
            {showSmallPreview && (
              <div className="absolute bottom-14 right-4 z-20 rounded-xl border border-slate-700 bg-[#141820] p-3 shadow-2xl">
                <div className="text-[11px] font-medium text-slate-300 mb-1.5 flex items-center justify-between gap-4">
                  <span>Mobile Feed Readability (168×94)</span>
                  <button
                    type="button"
                    onClick={() => setShowSmallPreview(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    Hide
                  </button>
                </div>
                <canvas
                  ref={smallCanvasRef}
                  width={project.canvasWidth}
                  height={project.canvasHeight}
                  style={{ width: '168px', height: '94px' }}
                  className="rounded border border-slate-800 bg-black"
                />
              </div>
            )}
          </div>

          {/* Bottom Zoom Bar */}
          <div className="h-9 bg-white dark:bg-[#141820] border-t border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <div className="tabular-nums truncate">
              {project.layers.length} layers · {selectedIds.length} selected · Drag/Arrow keys move · Double-click text edits
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
                aria-label="Zoom out"
                className="p-1 hover:text-slate-900 dark:hover:text-white"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.1).toFixed(2))))}
                aria-label="Zoom in"
                className="p-1 hover:text-slate-900 dark:hover:text-white"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(0.58);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="Reset zoom and pan"
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Maximize2 className="w-3 h-3" />
                Fit
              </button>
            </div>
          </div>
        </main>

        {/* Right Layer Stack, Properties & History Panel */}
        <aside className="w-full lg:w-84 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] flex flex-col shrink-0 max-h-80 lg:max-h-none">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'properties', label: lang.strings.properties, icon: Sliders },
                { id: 'layers', label: lang.strings.layers, icon: LayersIcon },
                { id: 'history', label: lang.strings.history, icon: History },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                    rightTab === t.id
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-rose-600/5'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {rightTab === 'layers' && (
              <>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Drag rows to reorder stack, or use arrows.
                </p>
                <div className="space-y-1.5">
                  {[...project.layers].reverse().map((layer) => {
                    const isSelected = selectedIds.includes(layer.id);
                    return (
                      <div
                        key={layer.id}
                        draggable
                        onDragStart={() => setDragLayerId(layer.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragLayerId) reorderLayerByDrop(dragLayerId, layer.id);
                          setDragLayerId(null);
                        }}
                        className={`rounded-lg border p-2.5 transition-colors cursor-grab ${
                          isSelected
                            ? 'border-rose-600 bg-rose-600/10'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B0E14]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedIds([layer.id])}
                            className="flex-1 text-left text-xs font-semibold text-slate-900 dark:text-white truncate"
                          >
                            {layer.name}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                commitLayers(
                                  project.layers.map((l) =>
                                    l.id === layer.id ? { ...l, visible: !l.visible } : l
                                  ),
                                  'Toggle Visibility'
                                )
                              }
                              aria-label={`Toggle visibility for ${layer.name}`}
                              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            >
                              {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitLayers(
                                  project.layers.map((l) =>
                                    l.id === layer.id ? { ...l, locked: !l.locked } : l
                                  ),
                                  'Toggle Lock'
                                )
                              }
                              aria-label={`Toggle lock for ${layer.name}`}
                              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            >
                              {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveLayer(layer.id, 1)}
                                aria-label="Move layer up"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveLayer(layer.id, -1)}
                                aria-label="Move layer down"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateLayer(layer.id)}
                                aria-label="Duplicate layer"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => mergeSelectedDown(layer.id)}
                                aria-label="Merge layer down"
                                title="Merge Down"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <Merge className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteLayer(layer.id)}
                              aria-label={`Delete layer ${layer.name}`}
                              className="p-1 rounded text-rose-500 hover:bg-rose-500/15"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Canvas Background Quick Control */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Canvas Base Color
                  </span>
                  <input
                    type="color"
                    value={project.backgroundColor}
                    onChange={(e) =>
                      commitLayers(project.layers, 'Change Background', e.target.value, null)
                    }
                    aria-label="Canvas background color"
                    className="h-7 w-12 rounded cursor-pointer bg-transparent"
                  />
                </div>
              </>
            )}

            {rightTab === 'properties' && (
              <>
                {!primaryLayer ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select any layer on the canvas or add a new image/text layer to edit transforms, crops, cutouts, fonts, and LUT filters.
                    </p>
                    <button
                      type="button"
                      onClick={() => quickImageInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Add Image to Canvas
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Common Layer Name, Opacity, Blend Mode */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={primaryLayer.name}
                          onChange={(e) => updateSelectedLayer({ name: e.target.value })}
                          aria-label="Layer name"
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => duplicateLayer(primaryLayer.id)}
                          aria-label="Duplicate selected layer"
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-rose-500"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLayer(primaryLayer.id)}
                          aria-label="Delete selected layer"
                          className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Opacity ({Math.round(primaryLayer.opacity * 100)}%)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.02}
                            value={primaryLayer.opacity}
                            onChange={(e) => updateSelectedLayer({ opacity: Number(e.target.value) })}
                            className="w-full accent-rose-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Blend Mode</label>
                          <select
                            value={primaryLayer.blendMode}
                            onChange={(e) =>
                              updateSelectedLayer({ blendMode: e.target.value as BlendMode }, 'Blend Mode')
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                          >
                            <option value="source-over">Normal</option>
                            <option value="multiply">Multiply</option>
                            <option value="screen">Screen</option>
                            <option value="overlay">Overlay</option>
                            <option value="soft-light">Soft Light</option>
                            <option value="hard-light">Hard Light</option>
                            <option value="color-dodge">Color Dodge</option>
                            <option value="difference">Difference</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Alignment, Coordinates & Transform */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Position, Size & Transform
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ flipX: !primaryLayer.flipX }, 'Flip X')}
                            aria-label="Flip Horizontal"
                            className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:border-rose-500"
                          >
                            <FlipHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ flipY: !primaryLayer.flipY }, 'Flip Y')}
                            aria-label="Flip Vertical"
                            className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:border-rose-500"
                          >
                            <FlipVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                        <div>
                          <label className="text-slate-500">X</label>
                          <input
                            type="number"
                            value={Math.round(primaryLayer.x)}
                            onChange={(e) => updateSelectedLayer({ x: Number(e.target.value) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-slate-500">Y</label>
                          <input
                            type="number"
                            value={Math.round(primaryLayer.y)}
                            onChange={(e) => updateSelectedLayer({ y: Number(e.target.value) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-slate-500">W</label>
                          <input
                            type="number"
                            min={20}
                            value={Math.round(primaryLayer.width)}
                            onChange={(e) => updateSelectedLayer({ width: Math.max(20, Number(e.target.value)) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-slate-500">H</label>
                          <input
                            type="number"
                            min={20}
                            value={Math.round(primaryLayer.height)}
                            onChange={(e) => updateSelectedLayer({ height: Math.max(20, Number(e.target.value)) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => alignSelected('left')}
                          className="rounded border border-slate-300 dark:border-slate-700 py-1 hover:border-rose-500"
                        >
                          Left
                        </button>
                        <button
                          type="button"
                          onClick={() => alignSelected('center-h')}
                          className="rounded border border-slate-300 dark:border-slate-700 py-1 hover:border-rose-500"
                        >
                          Center
                        </button>
                        <button
                          type="button"
                          onClick={() => alignSelected('right')}
                          className="rounded border border-slate-300 dark:border-slate-700 py-1 hover:border-rose-500"
                        >
                          Right
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="text-[11px] text-slate-500">Rotate°</label>
                          <input
                            type="number"
                            value={primaryLayer.rotation}
                            onChange={(e) => updateSelectedLayer({ rotation: Number(e.target.value) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-500">Skew X</label>
                          <input
                            type="number"
                            min={-45}
                            max={45}
                            value={primaryLayer.skewX}
                            onChange={(e) => updateSelectedLayer({ skewX: Number(e.target.value) })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-500">Mask</label>
                          <select
                            value={primaryLayer.maskShape || 'none'}
                            onChange={(e) =>
                              updateSelectedLayer({
                                maskShape: e.target.value as Layer['maskShape'],
                              })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 text-xs"
                          >
                            <option value="none">None</option>
                            <option value="rounded">Rounded</option>
                            <option value="circle">Circle</option>
                            <option value="diagonal">Diagonal</option>
                            <option value="star">Star</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Text Layer Properties + Custom EN/KU Fonts */}
                    {primaryLayer.type === 'text' && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Text Engine (English & Kurdish)
                        </h4>
                        <textarea
                          rows={2}
                          dir={primaryLayer.rtl ? 'rtl' : 'ltr'}
                          value={primaryLayer.text}
                          onChange={(e) => updateSelectedLayer<TextLayer>({ text: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2 text-xs font-bold"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={fontCategory}
                            onChange={(e) => setFontCategory(e.target.value)}
                            aria-label="Font category"
                            className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                          >
                            <option value="All">All Fonts ({FONT_CATALOG.length + customFonts.length})</option>
                            <option value="Kurdish">Kurdish (کوردی)</option>
                            <option value="Custom">Custom ({customFonts.length})</option>
                            <option value="Impact">Impact</option>
                            <option value="Condensed">Condensed</option>
                            <option value="Geometric">Geometric</option>
                            <option value="Comic">Comic</option>
                            <option value="Futuristic">Futuristic</option>
                            <option value="Handwritten">Handwritten</option>
                            <option value="Serif">Serif</option>
                            <option value="Monospace">Monospace</option>
                          </select>
                          <select
                            value={primaryLayer.fontFamily}
                            onChange={(e) =>
                              updateSelectedLayer<TextLayer>({ fontFamily: e.target.value }, 'Change Font')
                            }
                            aria-label="Font family"
                            className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                          >
                            {combinedFonts.map((f) => (
                              <option key={f.name} value={f.family}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Inline Custom Font Importer */}
                        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-2 flex items-center gap-1.5">
                          <select
                            value={customFontLang}
                            onChange={(e) =>
                              setCustomFontLang(e.target.value as CustomFontRecord['language'])
                            }
                            aria-label="Custom font language"
                            className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-1 text-[11px]"
                          >
                            <option value="Kurdish">Kurdish</option>
                            <option value="English">English</option>
                          </select>
                          <label className="flex-1 text-center rounded bg-slate-900 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-600 cursor-pointer truncate">
                            + Import .TTF/.OTF Font
                            <input
                              type="file"
                              accept=".ttf,.otf,.woff,.woff2"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  await onAddCustomFont(file, customFontLang);
                                  setFontCategory('Custom');
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500">
                              Size ({primaryLayer.fontSize}px)
                            </label>
                            <input
                              type="range"
                              min={24}
                              max={260}
                              value={primaryLayer.fontSize}
                              onChange={(e) =>
                                updateSelectedLayer<TextLayer>({ fontSize: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500">
                              Arc Curve ({primaryLayer.curveRadius})
                            </label>
                            <input
                              type="range"
                              min={-300}
                              max={300}
                              step={10}
                              value={primaryLayer.curveRadius}
                              onChange={(e) =>
                                updateSelectedLayer<TextLayer>({ curveRadius: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500">
                              Stroke ({primaryLayer.strokeWidth}px)
                            </label>
                            <input
                              type="range"
                              min={0}
                              max={24}
                              value={primaryLayer.strokeWidth}
                              onChange={(e) =>
                                updateSelectedLayer<TextLayer>({ strokeWidth: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500">
                              3D Extrude ({primaryLayer.extrudeDepth})
                            </label>
                            <input
                              type="range"
                              min={0}
                              max={20}
                              value={primaryLayer.extrudeDepth}
                              onChange={(e) =>
                                updateSelectedLayer<TextLayer>({ extrudeDepth: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={primaryLayer.color}
                              onChange={(e) => updateSelectedLayer<TextLayer>({ color: e.target.value })}
                              aria-label="Text color"
                              className="h-7 w-9 rounded bg-transparent cursor-pointer"
                            />
                            <input
                              type="color"
                              value={primaryLayer.strokeColor}
                              onChange={(e) =>
                                updateSelectedLayer<TextLayer>({ strokeColor: e.target.value })
                              }
                              aria-label="Stroke color"
                              className="h-7 w-9 rounded bg-transparent cursor-pointer"
                            />
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateSelectedLayer<TextLayer>({ align: 'left' })}
                              aria-label="Align text left"
                              className={`p-1.5 rounded ${primaryLayer.align === 'left' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSelectedLayer<TextLayer>({ align: 'center' })}
                              aria-label="Align text center"
                              className={`p-1.5 rounded ${primaryLayer.align === 'center' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                            >
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSelectedLayer<TextLayer>({ align: 'right' })}
                              aria-label="Align text right"
                              className={`p-1.5 rounded ${primaryLayer.align === 'right' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                            >
                              <AlignRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedLayer<TextLayer>({ rtl: !primaryLayer.rtl })
                              }
                              className={`px-2 py-1 rounded text-[11px] font-semibold ${
                                primaryLayer.rtl
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800'
                              }`}
                            >
                              RTL
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Advanced Image Editing: Background Remover, Crop/Zoom, Glow Outline & LUT Adjustments */}
                    {primaryLayer.type === 'image' && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        {/* Offline Cutout / Background Removal */}
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-2.5 space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                            <span className="flex items-center gap-1.5">
                              <Scissors className="w-3.5 h-3.5 text-rose-500" />
                              Offline Cutout & Outline
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              Tol {bgTolerance}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={12}
                            max={95}
                            value={bgTolerance}
                            onChange={(e) => setBgTolerance(Number(e.target.value))}
                            className="w-full accent-rose-600"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={bgBusy}
                              onClick={() => handleRemoveImageBg(primaryLayer)}
                              className="flex-1 rounded bg-rose-600 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {bgBusy ? 'Cutting...' : 'Remove Background'}
                            </button>
                            {primaryLayer.originalSrc && primaryLayer.originalSrc !== primaryLayer.src && (
                              <button
                                type="button"
                                onClick={() => handleRestoreImageBg(primaryLayer)}
                                title="Restore original image"
                                className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px]"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Restore
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                            <label className="inline-flex items-center gap-1.5 text-[11px]">
                              <input
                                type="checkbox"
                                checked={!!primaryLayer.cutoutOutline?.enabled}
                                onChange={(e) =>
                                  updateSelectedLayer<ImageLayer>({
                                    cutoutOutline: {
                                      enabled: e.target.checked,
                                      color: primaryLayer.cutoutOutline?.color || '#FFFFFF',
                                      size: primaryLayer.cutoutOutline?.size || 8,
                                      glow: primaryLayer.cutoutOutline?.glow || 14,
                                    },
                                  })
                                }
                                className="accent-rose-600"
                              />
                              Glow Outline
                            </label>
                            <input
                              type="color"
                              value={primaryLayer.cutoutOutline?.color || '#FFFFFF'}
                              onChange={(e) =>
                                updateSelectedLayer<ImageLayer>({
                                  cutoutOutline: {
                                    enabled: true,
                                    color: e.target.value,
                                    size: primaryLayer.cutoutOutline?.size || 8,
                                    glow: primaryLayer.cutoutOutline?.glow || 14,
                                  },
                                })
                              }
                              aria-label="Outline glow color"
                              className="h-6 w-8 rounded cursor-pointer bg-transparent"
                            />
                          </div>
                        </div>

                        {/* Interactive Image Crop & Zoom inside Frame */}
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                            <span className="flex items-center gap-1.5">
                              <Crop className="w-3.5 h-3.5 text-sky-500" />
                              Crop & Framing
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedLayer<ImageLayer>({ cropZoom: 1, cropX: 0, cropY: 0 })
                              }
                              className="text-[11px] text-rose-500 hover:underline"
                            >
                              Reset
                            </button>
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>Crop Zoom</span>
                              <span className="tabular-nums">{(primaryLayer.cropZoom || 1).toFixed(2)}×</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={3}
                              step={0.05}
                              value={primaryLayer.cropZoom || 1}
                              onChange={(e) =>
                                updateSelectedLayer<ImageLayer>({ cropZoom: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] text-slate-500">Pan X</label>
                              <input
                                type="range"
                                min={-0.5}
                                max={0.5}
                                step={0.02}
                                value={primaryLayer.cropX || 0}
                                onChange={(e) =>
                                  updateSelectedLayer<ImageLayer>({ cropX: Number(e.target.value) })
                                }
                                className="w-full accent-rose-600"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-500">Pan Y</label>
                              <input
                                type="range"
                                min={-0.5}
                                max={0.5}
                                step={0.02}
                                value={primaryLayer.cropY || 0}
                                onChange={(e) =>
                                  updateSelectedLayer<ImageLayer>({ cropY: Number(e.target.value) })
                                }
                                className="w-full accent-rose-600"
                              />
                            </div>
                          </div>
                          <select
                            value={primaryLayer.fit}
                            onChange={(e) =>
                              updateSelectedLayer<ImageLayer>({ fit: e.target.value as ImageLayer['fit'] })
                            }
                            aria-label="Image fit mode"
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                          >
                            <option value="cover">Cover (Fill Frame)</option>
                            <option value="contain">Contain (No Crop)</option>
                            <option value="fill">Stretch Fit</option>
                          </select>
                        </div>

                        {/* LUT + Full Adjustments */}
                        <div>
                          <label className="text-[11px] text-slate-500">Gaming LUT Filter (30 Presets)</label>
                          <select
                            value={primaryLayer.adjustments.lutPreset}
                            onChange={(e) =>
                              updateSelectedLayer<ImageLayer>(
                                {
                                  adjustments: {
                                    ...primaryLayer.adjustments,
                                    lutPreset: e.target.value,
                                  },
                                },
                                'Apply LUT'
                              )
                            }
                            className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                          >
                            {LUT_PRESETS.map((lut) => (
                              <option key={lut.id} value={lut.id}>
                                {lut.name} ({lut.category})
                              </option>
                            ))}
                          </select>
                        </div>

                        {(
                          [
                            { key: 'exposure', label: 'Exposure', min: -80, max: 80 },
                            { key: 'brightness', label: 'Brightness', min: -80, max: 80 },
                            { key: 'contrast', label: 'Contrast', min: -80, max: 100 },
                            { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                            { key: 'vibrance', label: 'Vibrance', min: -80, max: 100 },
                            { key: 'highlights', label: 'Highlights', min: -80, max: 80 },
                            { key: 'shadows', label: 'Shadows', min: -80, max: 80 },
                            { key: 'temperature', label: 'Warmth / Temp', min: -100, max: 100 },
                            { key: 'sharpness', label: 'Sharpen / Crisp', min: 0, max: 100 },
                            { key: 'blur', label: 'Blur', min: 0, max: 24 },
                            { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                            { key: 'grain', label: 'Film Grain', min: 0, max: 100 },
                          ] as const
                        ).map((ctrl) => (
                          <div key={ctrl.key}>
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>{ctrl.label}</span>
                              <span className="tabular-nums">{primaryLayer.adjustments[ctrl.key] || 0}</span>
                            </div>
                            <input
                              type="range"
                              min={ctrl.min}
                              max={ctrl.max}
                              value={primaryLayer.adjustments[ctrl.key] || 0}
                              onChange={(e) =>
                                updateSelectedLayer<ImageLayer>({
                                  adjustments: {
                                    ...primaryLayer.adjustments,
                                    [ctrl.key]: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Shape Properties */}
                    {primaryLayer.type === 'shape' && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Shape Fill & Border
                        </h4>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs text-slate-500">Fill</label>
                          <input
                            type="color"
                            value={
                              primaryLayer.fillColor === 'transparent'
                                ? '#000000'
                                : primaryLayer.fillColor
                            }
                            onChange={(e) =>
                              updateSelectedLayer<ShapeLayer>({ fillColor: e.target.value })
                            }
                            className="h-7 w-12 rounded cursor-pointer bg-transparent"
                          />
                          <label className="text-xs text-slate-500">Border</label>
                          <input
                            type="color"
                            value={primaryLayer.strokeColor}
                            onChange={(e) =>
                              updateSelectedLayer<ShapeLayer>({ strokeColor: e.target.value })
                            }
                            className="h-7 w-12 rounded cursor-pointer bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-500">
                            Border Width ({primaryLayer.strokeWidth}px)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={20}
                            value={primaryLayer.strokeWidth}
                            onChange={(e) =>
                              updateSelectedLayer<ShapeLayer>({ strokeWidth: Number(e.target.value) })
                            }
                            className="w-full accent-rose-600"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {rightTab === 'history' && (
              <div className="space-y-1.5">
                {history.map((h, i) => (
                  <button
                    key={h.timestamp + '-' + i}
                    type="button"
                    onClick={() => jumpHistory(i)}
                    className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
                      i === historyIdx
                        ? 'border-rose-600 bg-rose-600/10 text-rose-500 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate">{h.label}</span>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                      {h.layers.length} layers
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
