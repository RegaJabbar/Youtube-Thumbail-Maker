import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Brush,
  CheckSquare,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal,
  FlipVertical,
  Grid,
  History,
  ImagePlus,
  Layers as LayersIcon,
  LayoutTemplate,
  Lock,
  Magnet,
  Maximize2,
  Redo2,
  RotateCcw,
  Ruler,
  Scissors,
  ShieldAlert,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Youtube,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CHECKLIST_PRESETS,
  DEVICE_FRAME_PRESETS,
  FONT_CATALOG,
  GAMING_BADGE_PRESETS,
  GENERATED_MEDIA_ASSETS,
  LUT_PRESETS,
  SHAPE_CATALOG,
  STICKER_CATALOG,
  StudioTemplate,
  TEMPLATE_GALLERY,
  TEXT_STYLE_PRESETS,
} from '../core/catalog';
import { LanguagePack } from '../core/i18n';
import { generateOfflineHeadlines } from '../core/offlineGenerator';
import {
  BlendMode,
  ChecklistLayer,
  ColorBlindMode,
  CustomFontRecord,
  DEFAULT_ADJUSTMENTS,
  DeviceFrameLayer,
  DrawingLayer,
  GamingBadgeIcon,
  GamingBadgeLayer,
  ImageLayer,
  Layer,
  ShapeLayer,
  StickerLayer,
  TextLayer,
  TextPresetId,
  ThumbnailProject,
  YoutubeKnowledgePack,
} from '../core/types';
import { gatherYoutubePack, generateOfflineAiThumbnail } from '../core/youtubeGamingDb';
import {
  exportProjectBlob,
  preloadProjectImages,
  removeBackgroundOffline,
  renderProjectToCanvas,
} from '../editor/canvasRenderer';

interface StudioEditorProps {
  project: ThumbnailProject;
  projects: ThumbnailProject[];
  lang: LanguagePack;
  customFonts: CustomFontRecord[];
  ytPacks: YoutubeKnowledgePack[];
  showGrid: boolean;
  snapToGrid: boolean;
  showRulers: boolean;
  showSafeZones: boolean;
  onUpdateProject: (updated: ThumbnailProject) => void;
  onSelectProject: (id: string) => void;
  onToggleSetting: (key: 'showGrid' | 'snapToGrid' | 'showRulers' | 'showSafeZones') => void;
  onAddCustomFont: (file: File, language: CustomFontRecord['language']) => Promise<boolean>;
  onSavePacks: (packs: YoutubeKnowledgePack[]) => void;
  onOpenPreview: () => void;
  onOpenOfflineAi: () => void;
  onOpenExportModal: () => void;
}

type LeftKitTab = 'scenes' | 'badges' | 'text' | 'blueprints';
type RightTab = 'inspector' | 'layers' | 'history';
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
  projects,
  lang,
  customFonts,
  ytPacks,
  showGrid,
  snapToGrid,
  showRulers,
  showSafeZones,
  onUpdateProject,
  onSelectProject,
  onToggleSetting,
  onAddCustomFont,
  onSavePacks,
  onOpenPreview,
  onOpenOfflineAi,
  onOpenExportModal,
}) => {
  const [leftTab, setLeftTab] = useState<LeftKitTab>('scenes');
  const [rightTab, setRightTab] = useState<RightTab>('inspector');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    project.layers.length > 0 ? [project.layers[project.layers.length - 1].id] : []
  );

  // History timeline
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      label: 'Opened Canvas',
      layers: structuredClone(project.layers),
      backgroundColor: project.backgroundColor,
      backgroundGradient: project.backgroundGradient,
      timestamp: Date.now(),
    },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Viewport & Canvas controls
  const [zoom, setZoom] = useState(0.62);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [colorBlindMode, setColorBlindMode] = useState<ColorBlindMode>('none');
  const [showSmallPreview, setShowSmallPreview] = useState(false);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [isDragOverStage, setIsDragOverStage] = useState(false);
  const [inlineEditLayerId, setInlineEditLayerId] = useState<string | null>(null);

  // Creation Kit states
  const [aiQuickTopic, setAiQuickTopic] = useState('');
  const [aiQuickLang, setAiQuickLang] = useState<'English' | 'Kurdish'>('English');
  const [aiQuickBusy, setAiQuickBusy] = useState(false);
  const [headlineTopic, setHeadlineTopic] = useState(project.name);
  const [fontCategory, setFontCategory] = useState<string>('All');
  const [customFontLang, setCustomFontLang] = useState<CustomFontRecord['language']>('Kurdish');

  // Image / Brush / Video / Feedback states
  const [bgTolerance, setBgTolerance] = useState(38);
  const [bgBusy, setBgBusy] = useState(false);
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [brushMode, setBrushMode] = useState<'draw' | 'erase'>('draw');
  const [brushColor, setBrushColor] = useState('#FACC15');
  const [brushSize, setBrushSize] = useState(14);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smallCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const quickImageInputRef = useRef<HTMLInputElement | null>(null);
  const deviceScreenInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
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

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  // Reset local editor history when switching projects
  useEffect(() => {
    setHistory([
      {
        label: 'Opened Canvas',
        layers: structuredClone(project.layers),
        backgroundColor: project.backgroundColor,
        backgroundGradient: project.backgroundGradient,
        timestamp: Date.now(),
      },
    ]);
    setHistoryIdx(0);
    setSelectedIds(project.layers.length > 0 ? [project.layers[project.layers.length - 1].id] : []);
    setInlineEditLayerId(null);
    setHeadlineTopic(project.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // Responsive initial & resize zoom so 1280x720 fits comfortably on laptop/mobile screens
  useEffect(() => {
    const computeFitZoom = () => {
      const w = window.innerWidth;
      const availableW = w >= 1280 ? w - 640 : w >= 1024 ? w - 590 : w - 68;
      const target = Math.max(0.22, Math.min(0.78, availableW / Math.max(project.canvasWidth, 720)));
      setZoom(Number(target.toFixed(2)));
    };
    computeFitZoom();
    window.addEventListener('resize', computeFitZoom);
    return () => window.removeEventListener('resize', computeFitZoom);
  }, [project.canvasWidth]);

  const primarySelected = useMemo(
    () => project.layers.find((l) => l.id === selectedIds[0]) || null,
    [project.layers, selectedIds]
  );

  const commitChange = useCallback(
    (
      label: string,
      nextLayers: Layer[],
      bgOverride?: { backgroundColor?: string; backgroundGradient?: [string, string] | null },
      recordHistory = true
    ) => {
      const updated: ThumbnailProject = {
        ...projectRef.current,
        layers: nextLayers,
        backgroundColor: bgOverride?.backgroundColor ?? projectRef.current.backgroundColor,
        backgroundGradient:
          bgOverride && 'backgroundGradient' in bgOverride
            ? bgOverride.backgroundGradient
            : projectRef.current.backgroundGradient,
        updatedAt: Date.now(),
      };
      onUpdateProject(updated);

      if (recordHistory) {
        setHistory((prev) => {
          const sliced = prev.slice(0, historyIdx + 1);
          const entry: HistoryEntry = {
            label,
            layers: structuredClone(nextLayers),
            backgroundColor: updated.backgroundColor,
            backgroundGradient: updated.backgroundGradient,
            timestamp: Date.now(),
          };
          const next = [...sliced, entry].slice(-40);
          setHistoryIdx(next.length - 1);
          return next;
        });
      }
    },
    [historyIdx, onUpdateProject]
  );

  const undo = useCallback(() => {
    if (historyIdx <= 0) return;
    const targetIdx = historyIdx - 1;
    const target = history[targetIdx];
    setHistoryIdx(targetIdx);
    onUpdateProject({
      ...projectRef.current,
      layers: structuredClone(target.layers),
      backgroundColor: target.backgroundColor,
      backgroundGradient: target.backgroundGradient,
      updatedAt: Date.now(),
    });
  }, [history, historyIdx, onUpdateProject]);

  const redo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const targetIdx = historyIdx + 1;
    const target = history[targetIdx];
    setHistoryIdx(targetIdx);
    onUpdateProject({
      ...projectRef.current,
      layers: structuredClone(target.layers),
      backgroundColor: target.backgroundColor,
      backgroundGradient: target.backgroundGradient,
      updatedAt: Date.now(),
    });
  }, [history, historyIdx, onUpdateProject]);

  // Render main & mini 168x94 feed check canvases
  useEffect(() => {
    let active = true;
    const draw = async () => {
      await preloadProjectImages(project);
      if (!active) return;
      if (canvasRef.current) {
        renderProjectToCanvas(canvasRef.current, project, {
          selectedLayerIds: inlineEditLayerId ? [] : selectedIds,
          showGrid,
          showSafeZones,
          showHeatmap,
          colorBlindMode,
          snapGuide,
        });
      }
      if (smallCanvasRef.current && showSmallPreview) {
        renderProjectToCanvas(smallCanvasRef.current, project, { colorBlindMode });
      }
    };
    draw();
    return () => {
      active = false;
    };
  }, [
    project,
    selectedIds,
    inlineEditLayerId,
    showGrid,
    showSafeZones,
    showHeatmap,
    colorBlindMode,
    snapGuide,
    showSmallPreview,
  ]);

  const updateLayer = useCallback(
    (id: string, patch: Partial<Layer>, historyLabel?: string) => {
      const next = projectRef.current.layers.map((l) =>
        l.id === id ? ({ ...l, ...patch } as Layer) : l
      );
      commitChange(historyLabel || 'Edit Layer', next, undefined, Boolean(historyLabel));
    },
    [commitChange]
  );

  const addLayer = useCallback(
    (layer: Layer, label: string) => {
      const next = [...projectRef.current.layers, layer];
      commitChange(label, next);
      setSelectedIds([layer.id]);
      setRightTab('inspector');
    },
    [commitChange]
  );

  const deleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = projectRef.current.layers.filter((l) => !selectedIds.includes(l.id));
    commitChange('Delete Layer', next);
    setSelectedIds(next.length > 0 ? [next[next.length - 1].id] : []);
  }, [commitChange, selectedIds]);

  const duplicateSelected = useCallback(() => {
    if (!primarySelected) return;
    const clone: Layer = {
      ...structuredClone(primarySelected),
      id: `lyr-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: `${primarySelected.name} Copy`,
      x: primarySelected.x + 28,
      y: primarySelected.y + 28,
    };
    addLayer(clone, 'Duplicate Layer');
  }, [addLayer, primarySelected]);

  const moveLayerOrder = (id: string, dir: 'up' | 'down') => {
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= project.layers.length) return;
    const next = [...project.layers];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    commitChange('Reorder Layers', next);
  };

  const addImageFromSrc = useCallback(
    async (src: string, name: string, asFullBackdrop = false) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = src;
      });

      const cw = projectRef.current.canvasWidth;
      const ch = projectRef.current.canvasHeight;

      if (asFullBackdrop) {
        const layers = structuredClone(projectRef.current.layers);
        const existingBgIdx = layers.findIndex(
          (l) => l.type === 'image' && l.width >= cw * 0.9 && l.height >= ch * 0.9 && l.x <= 20
        );
        if (existingBgIdx >= 0) {
          layers[existingBgIdx] = {
            ...(layers[existingBgIdx] as ImageLayer),
            src,
            name,
          };
          commitChange(`Swap Backdrop: ${name}`, layers);
          setSelectedIds([layers[existingBgIdx].id]);
          setStatusToast(`Backdrop swapped to ${name}`);
          return;
        }
        const bgLayer: ImageLayer = {
          id: `img-bg-${Date.now()}`,
          name,
          type: 'image',
          src,
          x: 0,
          y: 0,
          width: cw,
          height: ch,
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
          adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 18, saturation: 18, vignette: 32 },
        };
        commitChange(`Add Backdrop: ${name}`, [bgLayer, ...layers]);
        setSelectedIds([bgLayer.id]);
        setStatusToast(`Added backdrop: ${name}`);
        return;
      }

      const natW = img.naturalWidth || 640;
      const natH = img.naturalHeight || 480;
      const maxW = Math.round(cw * 0.56);
      const maxH = Math.round(ch * 0.68);
      const scale = Math.min(maxW / natW, maxH / natH, 1.4);
      const w = Math.max(120, Math.round(natW * scale));
      const h = Math.max(90, Math.round(natH * scale));

      const layer: ImageLayer = {
        id: `img-${Date.now()}-${Math.round(Math.random() * 999)}`,
        name,
        type: 'image',
        src,
        originalSrc: src,
        x: Math.round((cw - w) / 2),
        y: Math.round((ch - h) / 2),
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
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      addLayer(layer, `Add Image: ${name}`);
      setStatusToast(`Added image "${name}"`);
    },
    [addLayer, commitChange]
  );

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleImageFiles = useCallback(
    async (files: FileList | File[], targetDeviceId?: string) => {
      const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (arr.length === 0) return;

      if (targetDeviceId) {
        const dataUrl = await readFileAsDataUrl(arr[0]);
        if (dataUrl) {
          updateLayer(targetDeviceId, { screenSrc: dataUrl }, 'Update Device Screen');
          setStatusToast('Updated handheld device screenshot');
        }
        return;
      }

      for (const file of arr) {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl) {
          await addImageFromSrc(dataUrl, file.name.replace(/\.[^.]+$/, ''));
        }
      }
    },
    [addImageFromSrc, updateLayer]
  );

  // Global clipboard image paste + keyboard shortcuts
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imgFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (imgFiles.length > 0) {
        e.preventDefault();
        void handleImageFiles(imgFiles);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && primarySelected && !primarySelected.locked) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateLayer(primarySelected.id, { x: primarySelected.x + dx, y: primarySelected.y + dy });
      }
    };

    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [deleteSelected, duplicateSelected, handleImageFiles, primarySelected, redo, selectedIds.length, undo, updateLayer]);

  // Coordinate conversions & hit testing
  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * project.canvasWidth,
      y: ((clientY - rect.top) / rect.height) * project.canvasHeight,
    };
  };

  const getResizeHandleAt = (layer: Layer, cx: number, cy: number): ResizeHandle | null => {
    const centerX = layer.x + layer.width / 2;
    const centerY = layer.y + layer.height / 2;
    const rad = (-layer.rotation * Math.PI) / 180;
    const dx = cx - centerX;
    const dy = cy - centerY;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad) + layer.width / 2;
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad) + layer.height / 2;

    const tol = 22;
    const handles: Array<{ name: ResizeHandle; hx: number; hy: number }> = [
      { name: 'nw', hx: 0, hy: 0 },
      { name: 'n', hx: layer.width / 2, hy: 0 },
      { name: 'ne', hx: layer.width, hy: 0 },
      { name: 'e', hx: layer.width, hy: layer.height / 2 },
      { name: 'se', hx: layer.width, hy: layer.height },
      { name: 's', hx: layer.width / 2, hy: layer.height },
      { name: 'sw', hx: 0, hy: layer.height },
      { name: 'w', hx: 0, hy: layer.height / 2 },
    ];
    for (const h of handles) {
      if (Math.hypot(lx - h.hx, ly - h.hy) <= tol) return h.name;
    }
    return null;
  };

  const isOnRotationHandle = (layer: Layer, cx: number, cy: number): boolean => {
    const centerX = layer.x + layer.width / 2;
    const centerY = layer.y + layer.height / 2;
    const rad = (-layer.rotation * Math.PI) / 180;
    const dx = cx - centerX;
    const dy = cy - centerY;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad) + layer.width / 2;
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad) + layer.height / 2;
    return Math.hypot(lx - layer.width / 2, ly - -40) <= 24;
  };

  const hitTestLayer = (cx: number, cy: number): Layer | null => {
    for (let i = project.layers.length - 1; i >= 0; i--) {
      const l = project.layers[i];
      if (!l.visible || l.type === 'adjustment') continue;
      if (cx >= l.x - 10 && cx <= l.x + l.width + 10 && cy >= l.y - 10 && cy <= l.y + l.height + 10) {
        return l;
      }
    }
    return null;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.altKey || e.button === 1) {
      dragStateRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
        origW: 0,
        origH: 0,
        origRot: 0,
      };
      return;
    }

    const { x, y } = toCanvasCoords(e.clientX, e.clientY);

    // Drawing brush mode if a drawing layer is active
    if (primarySelected?.type === 'drawing' && !primarySelected.locked) {
      dragStateRef.current = {
        mode: 'draw',
        layerId: primarySelected.id,
        startX: x,
        startY: y,
        origX: 0,
        origY: 0,
        origW: 0,
        origH: 0,
        origRot: 0,
        drawPoints: [{ x, y }],
      };
      return;
    }

    if (primarySelected && !primarySelected.locked) {
      if (isOnRotationHandle(primarySelected, x, y)) {
        dragStateRef.current = {
          mode: 'rotate',
          layerId: primarySelected.id,
          startX: x,
          startY: y,
          origX: primarySelected.x,
          origY: primarySelected.y,
          origW: primarySelected.width,
          origH: primarySelected.height,
          origRot: primarySelected.rotation,
        };
        return;
      }
      const handle = getResizeHandleAt(primarySelected, x, y);
      if (handle) {
        dragStateRef.current = {
          mode: 'resize',
          handle,
          layerId: primarySelected.id,
          startX: x,
          startY: y,
          origX: primarySelected.x,
          origY: primarySelected.y,
          origW: primarySelected.width,
          origH: primarySelected.height,
          origRot: primarySelected.rotation,
        };
        return;
      }
    }

    const hit = hitTestLayer(x, y);
    if (hit) {
      if (e.shiftKey) {
        setSelectedIds((prev) =>
          prev.includes(hit.id) ? prev.filter((id) => id !== hit.id) : [...prev, hit.id]
        );
      } else {
        setSelectedIds([hit.id]);
      }
      if (!hit.locked) {
        dragStateRef.current = {
          mode: 'move',
          layerId: hit.id,
          startX: x,
          startY: y,
          origX: hit.x,
          origY: hit.y,
          origW: hit.width,
          origH: hit.height,
          origRot: hit.rotation,
        };
      }
    } else {
      setSelectedIds([]);
      setInlineEditLayerId(null);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    if (!st.mode) return;

    if (st.mode === 'pan') {
      setPan({ x: st.origX + (e.clientX - st.startX), y: st.origY + (e.clientY - st.startY) });
      return;
    }

    const { x, y } = toCanvasCoords(e.clientX, e.clientY);

    if (st.mode === 'draw' && st.layerId && st.drawPoints) {
      st.drawPoints.push({ x, y });
      const dl = projectRef.current.layers.find((l) => l.id === st.layerId) as DrawingLayer | undefined;
      if (!dl) return;
      const baseStrokes = dl.strokes.slice();
      if (st.drawPoints.length === 2) {
        baseStrokes.push({ points: [...st.drawPoints], color: brushColor, size: brushSize, mode: brushMode });
      } else if (baseStrokes.length > 0) {
        baseStrokes[baseStrokes.length - 1] = {
          ...baseStrokes[baseStrokes.length - 1],
          points: [...st.drawPoints],
        };
      }
      updateLayer(st.layerId, { strokes: baseStrokes });
      return;
    }

    if (!st.layerId) return;
    const dx = x - st.startX;
    const dy = y - st.startY;

    if (st.mode === 'move') {
      let nx = Math.round(st.origX + dx);
      let ny = Math.round(st.origY + dy);
      let guideX = false;
      let guideY = false;

      if (snapToGrid) {
        const cx = nx + st.origW / 2;
        const cy = ny + st.origH / 2;
        const midX = project.canvasWidth / 2;
        const midY = project.canvasHeight / 2;
        if (Math.abs(cx - midX) < 14) {
          nx = Math.round(midX - st.origW / 2);
          guideX = true;
        }
        if (Math.abs(cy - midY) < 14) {
          ny = Math.round(midY - st.origH / 2);
          guideY = true;
        }
      }
      setSnapGuide({ x: guideX, y: guideY });
      updateLayer(st.layerId, { x: nx, y: ny });
    } else if (st.mode === 'resize' && st.handle) {
      let nx = st.origX;
      let ny = st.origY;
      let nw = st.origW;
      let nh = st.origH;
      const minSize = 36;
      if (st.handle.includes('e')) nw = Math.max(minSize, Math.round(st.origW + dx));
      if (st.handle.includes('s')) nh = Math.max(minSize, Math.round(st.origH + dy));
      if (st.handle.includes('w')) {
        nw = Math.max(minSize, Math.round(st.origW - dx));
        nx = Math.round(st.origX + (st.origW - nw));
      }
      if (st.handle.includes('n')) {
        nh = Math.max(minSize, Math.round(st.origH - dy));
        ny = Math.round(st.origY + (st.origH - nh));
      }
      updateLayer(st.layerId, { x: nx, y: ny, width: nw, height: nh });
    } else if (st.mode === 'rotate') {
      const cx = st.origX + st.origW / 2;
      const cy = st.origY + st.origH / 2;
      const angle = Math.round((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90);
      updateLayer(st.layerId, { rotation: angle });
    }
  };

  const handleCanvasPointerUp = () => {
    const st = dragStateRef.current;
    if (st.mode && st.mode !== 'pan') {
      setSnapGuide({ x: false, y: false });
      const label =
        st.mode === 'move'
          ? 'Move Layer'
          : st.mode === 'resize'
          ? 'Resize Layer'
          : st.mode === 'rotate'
          ? 'Rotate Layer'
          : 'Brush Stroke';
      commitChange(label, projectRef.current.layers);
    }
    dragStateRef.current.mode = null;
  };

  const handleCanvasDoubleClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    const hit = hitTestLayer(x, y);
    if (hit && (hit.type === 'text' || hit.type === 'badge')) {
      setSelectedIds([hit.id]);
      setInlineEditLayerId(hit.id);
    }
  };

  // Creation Helpers
  const handleAddTextPreset = (presetId: TextPresetId, customLabel?: string) => {
    const preset = TEXT_STYLE_PRESETS.find((p) => p.id === presetId) || TEXT_STYLE_PRESETS[0];
    const apply = preset.apply;
    const textLayer: TextLayer = {
      id: `txt-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: customLabel || 'Port Headline',
      type: 'text',
      text: customLabel || 'SMOOTH GAMEPLAY!',
      x: 70,
      y: 110,
      width: 680,
      height: 165,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
      fontFamily: FONT_CATALOG[0].family,
      fontWeight: 900,
      fontSize: 98,
      color: apply.color ?? '#FFFFFF',
      useGradient: apply.useGradient ?? false,
      gradientColors: apply.gradientColors ?? ['#FFFFFF', '#FACC15'],
      strokeColor: apply.strokeColor ?? '#000000',
      strokeWidth: apply.strokeWidth ?? 10,
      stroke2Color: apply.stroke2Color ?? '#000000',
      stroke2Width: apply.stroke2Width ?? 0,
      shadowColor: apply.shadowColor ?? 'rgba(0,0,0,0.88)',
      shadowBlur: apply.shadowBlur ?? 18,
      shadowOffsetX: apply.shadowOffsetX ?? 0,
      shadowOffsetY: apply.shadowOffsetY ?? 8,
      glowColor: apply.glowColor ?? '#FACC15',
      glowBlur: apply.glowBlur ?? 0,
      extrudeDepth: apply.extrudeDepth ?? 4,
      extrudeColor: apply.extrudeColor ?? '#090D16',
      letterSpacing: 1,
      lineHeight: 1.06,
      curveRadius: 0,
      align: 'left',
      uppercase: !/[\u0600-\u06FF]/.test(customLabel || ''),
      rtl: /[\u0600-\u06FF]/.test(customLabel || ''),
      presetId: preset.id,
    };
    addLayer(textLayer, 'Add Headline');
  };

  const handleAddBadgePreset = (preset: (typeof GAMING_BADGE_PRESETS)[number]) => {
    const existingBadges = projectRef.current.layers.filter((l) => l.type === 'badge').length;
    const staggeredY = Math.min(
      Math.max(40, projectRef.current.canvasHeight - preset.height - 40),
      48 + (existingBadges % 4) * 105
    );
    const layer: GamingBadgeLayer = {
      id: `bdg-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: preset.name,
      type: 'badge',
      label: preset.label,
      subLabel: preset.subLabel,
      icon: preset.icon,
      bgColor: preset.bgColor,
      bgColorEnd: preset.bgColorEnd,
      textColor: preset.textColor,
      borderColor: preset.borderColor,
      variant: preset.variant,
      x: Math.round(project.canvasWidth * 0.62),
      y: staggeredY,
      width: preset.width,
      height: preset.height,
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
    addLayer(layer, `Add Badge: ${preset.name}`);
  };

  const handleAddChecklistPreset = (preset: (typeof CHECKLIST_PRESETS)[number]) => {
    const layer: ChecklistLayer = {
      id: `chk-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: preset.name,
      type: 'checklist',
      title: preset.title,
      items: [...preset.items],
      bgColor: preset.bgColor,
      checkColor: preset.checkColor,
      textColor: preset.textColor,
      borderColor: preset.borderColor,
      x: Math.round(project.canvasWidth * 0.66),
      y: 185,
      width: 390,
      height: 295,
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
    addLayer(layer, `Add Checklist: ${preset.name}`);
  };

  const handleAddDevicePreset = (preset: (typeof DEVICE_FRAME_PRESETS)[number]) => {
    const fallbackScreen =
      (project.layers.find((l) => l.type === 'image') as ImageLayer | undefined)?.src ||
      GENERATED_MEDIA_ASSETS[0].src;
    const layer: DeviceFrameLayer = {
      id: `dev-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: preset.name,
      type: 'device',
      frameStyle: preset.frameStyle,
      screenSrc: fallbackScreen,
      bezelColor: preset.bezelColor,
      glowColor: preset.glowColor,
      fpsOverlay: preset.fpsOverlay,
      x: Math.round((project.canvasWidth - 720) / 2),
      y: Math.round((project.canvasHeight - 405) / 2),
      width: 720,
      height: 405,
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
    addLayer(layer, `Add Device Frame: ${preset.name}`);
  };

  const handleAddShape = (kind: ShapeLayer['shapeKind'], label: string) => {
    const layer: ShapeLayer = {
      id: `shp-${Date.now()}`,
      name: label,
      type: 'shape',
      shapeKind: kind,
      x: 420,
      y: 260,
      width: 240,
      height: 130,
      rotation: 0,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      opacity: 1,
      blendMode: 'source-over',
      visible: true,
      locked: false,
      fillColor: kind === 'highlight-frame' ? 'transparent' : '#EF4444',
      strokeColor: '#FACC15',
      strokeWidth: kind === 'highlight-frame' ? 8 : 3,
      cornerRadius: 16,
      shadowBlur: 14,
      shadowColor: 'rgba(0,0,0,0.65)',
    };
    addLayer(layer, `Add ${label}`);
  };

  const handleAddSticker = (glyph: string, label: string, accent: string) => {
    const layer: StickerLayer = {
      id: `stk-${Date.now()}`,
      name: label,
      type: 'sticker',
      stickerId: label,
      glyph,
      label,
      accentColor: accent,
      style: 'emoji',
      x: 540,
      y: 280,
      width: 120,
      height: 120,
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
    addLayer(layer, `Add Sticker`);
  };

  const handleAddDrawingLayer = () => {
    const existing = project.layers.find((l) => l.type === 'drawing');
    if (existing) {
      setSelectedIds([existing.id]);
      setStatusToast('Brush layer active — paint directly on the canvas');
      return;
    }
    const layer: DrawingLayer = {
      id: `draw-${Date.now()}`,
      name: 'Brush Highlights',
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
      strokes: [],
    };
    addLayer(layer, 'Add Brush Layer');
  };

  const handleRemoveBg = async (layer: ImageLayer) => {
    setBgBusy(true);
    try {
      const baseSrc = layer.originalSrc || layer.src;
      const cutout = await removeBackgroundOffline(baseSrc, bgTolerance);
      updateLayer(
        layer.id,
        {
          src: cutout,
          originalSrc: baseSrc,
          removeBgThreshold: bgTolerance,
          cutoutOutline: layer.cutoutOutline || { enabled: true, color: '#FACC15', size: 8, glow: 14 },
        },
        'Remove Background'
      );
    } finally {
      setBgBusy(false);
    }
  };

  const captureVideoFrame = (target: 'backdrop' | 'device' | 'floating') => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.92);

    if (target === 'device') {
      const dev =
        primarySelected?.type === 'device'
          ? primarySelected
          : (project.layers.find((l) => l.type === 'device') as DeviceFrameLayer | undefined);
      if (dev) {
        updateLayer(dev.id, { screenSrc: dataUrl }, 'Capture Video to Handheld Screen');
        setSelectedIds([dev.id]);
        setStatusToast('Captured video frame into handheld screen');
        return;
      }
    }
    void addImageFromSrc(dataUrl, 'Video Frame', target === 'backdrop');
  };

  const handleInlineAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuickTopic.trim()) return;
    setAiQuickBusy(true);
    try {
      const gathered = await gatherYoutubePack(aiQuickTopic);
      onSavePacks([gathered, ...ytPacks.filter((p) => p.id !== gathered.id)]);
      const preferredFont =
        aiQuickLang === 'Kurdish'
          ? customFonts.find((c) => c.language === 'Kurdish')?.family ||
            FONT_CATALOG.find((f) => f.lang === 'Kurdish')?.family ||
            FONT_CATALOG[0].family
          : customFonts.find((c) => c.language === 'English')?.family || FONT_CATALOG[0].family;

      const generated = generateOfflineAiThumbnail(gathered, {
        language: aiQuickLang,
        fontFamily: preferredFont,
        canvasWidth: project.canvasWidth,
        canvasHeight: project.canvasHeight,
      });

      commitChange(`Offline AI: ${gathered.gameTitle}`, generated.layers, {
        backgroundColor: generated.backgroundColor,
      });
      setSelectedIds(generated.layers.length > 0 ? [generated.layers[1]?.id || generated.layers[0].id] : []);
      setAiQuickTopic('');
      setStatusToast(`Generated offline port thumbnail for "${gathered.gameTitle}"`);
    } finally {
      setAiQuickBusy(false);
    }
  };

  const applyBlueprintLayout = (tpl: StudioTemplate) => {
    commitChange(`Load Blueprint: ${tpl.name}`, structuredClone(tpl.layers), {
      backgroundColor: tpl.backgroundColor,
      backgroundGradient: tpl.backgroundGradient ?? null,
    });
    setSelectedIds(tpl.layers.length > 0 ? [tpl.layers[tpl.layers.length - 1].id] : []);
    setStatusToast(`Loaded "${tpl.name}" layout`);
  };

  const handleQuickExportJpg = async () => {
    const res = await exportProjectBlob(
      project,
      'image/jpeg',
      94,
      project.canvasWidth,
      project.canvasHeight,
      false,
      true
    );
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'thumbnail'}.jpg`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusToast(`Saved JPG (${Math.round(res.blob.size / 1024)} KB · YouTube ready)`);
  };

  const allFonts = useMemo(() => {
    const customMapped = customFonts.map((c) => ({
      name: `${c.name} (${c.language})`,
      family: c.family,
      category: 'Custom',
      lang: c.language,
    }));
    const merged = [...customMapped, ...FONT_CATALOG];
    if (fontCategory === 'All') return merged;
    if (fontCategory === 'Custom') return customMapped;
    return merged.filter((f) => f.category === fontCategory);
  }, [customFonts, fontCategory]);

  const generatedHeadlines = useMemo(
    () => generateOfflineHeadlines(headlineTopic || project.name, project.niche, true),
    [headlineTopic, project.name, project.niche]
  );

  const inlineEditLayer = project.layers.find((l) => l.id === inlineEditLayerId);

  return (
    <div className="flex flex-col lg:h-[calc(100vh-3.5rem)] bg-slate-100 dark:bg-[#090C12] text-slate-900 dark:text-slate-100">
      {/* Studio Sub-Toolbar */}
      <div className="border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#11151E] px-4 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Project Switcher & Quick Rename */}
        <div className="flex items-center gap-2 min-w-0">
          <select
            aria-label="Active thumbnail project"
            value={project.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className="max-w-[210px] truncate rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-semibold"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={undo}
            disabled={historyIdx <= 0}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:border-rose-500"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={historyIdx >= history.length - 1}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:border-rose-500"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onToggleSetting('showSafeZones')}
              title="Toggle YouTube Timestamp Safe Zone"
              className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                showSafeZones
                  ? 'bg-rose-600/15 text-rose-500 border border-rose-500/40'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Safe Zone
            </button>
            <button
              type="button"
              onClick={() => onToggleSetting('showGrid')}
              title="Toggle Grid"
              className={`p-1.5 rounded text-xs ${showGrid ? 'bg-rose-600 text-white' : 'text-slate-500'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSetting('snapToGrid')}
              title="Snap to Center Guides"
              className={`p-1.5 rounded text-xs ${snapToGrid ? 'bg-rose-600 text-white' : 'text-slate-500'}`}
            >
              <Magnet className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSetting('showRulers')}
              title="Toggle Rulers"
              className={`p-1.5 rounded text-xs ${showRulers ? 'bg-rose-600 text-white' : 'text-slate-500'}`}
            >
              <Ruler className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center/Right Quick Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => quickImageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-600 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 text-rose-400" />
            Add Photo
          </button>

          <button
            type="button"
            onClick={onOpenOfflineAi}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Pack
          </button>

          <div className="hidden md:flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.22, Number((z - 0.08).toFixed(2))))}
              aria-label="Zoom out"
              className="p-1.5 hover:text-rose-500"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.08).toFixed(2))))}
              aria-label="Zoom in"
              className="p-1.5 hover:text-rose-500"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(0.58);
                setPan({ x: 0, y: 0 });
              }}
              className="px-2 py-1 text-[10px] font-semibold border-l border-slate-200 dark:border-slate-700"
            >
              Fit
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSmallPreview((v) => !v)}
            className={`px-2 py-1.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${
              showSmallPreview
                ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            168×94 Check
          </button>

          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold hover:border-rose-500 whitespace-nowrap"
          >
            <Youtube className="w-3.5 h-3.5 text-rose-500" />
            Feed Preview
          </button>

          <button
            type="button"
            onClick={handleQuickExportJpg}
            className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            JPG &lt;2MB
          </button>
        </div>

        {/* Hidden File Inputs */}
        <input
          ref={quickImageInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void handleImageFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={deviceScreenInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && primarySelected?.type === 'device') {
              void handleImageFiles(e.target.files, primarySelected.id);
            }
            e.target.value = '';
          }}
        />
      </div>

      {/* Main Three-Column Darkroom Stage */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* LEFT: Port Creation Kit */}
        <aside className="order-2 lg:order-1 w-full lg:w-[292px] border-t lg:border-t-0 lg:border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#11151E] flex flex-col shrink-0">
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800/90 text-[11px] font-semibold">
            {(
              [
                { id: 'scenes', label: 'Scenes', icon: ImagePlus },
                { id: 'badges', label: 'Badges', icon: BadgeCheck },
                { id: 'text', label: 'Text & AI', icon: Type },
                { id: 'blueprints', label: 'Swap', icon: LayoutTemplate },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition-colors ${
                    leftTab === t.id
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

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {/* TAB 1: SCENES, BACKDROPS, HANDHELDS & VIDEO GRAB */}
            {leftTab === 'scenes' && (
              <>
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Quick Add Media
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 py-2.5 px-2 text-xs font-semibold text-white cursor-pointer hover:bg-rose-700">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Cutout
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) void handleImageFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <label className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 px-2 text-xs font-semibold cursor-pointer hover:border-rose-500">
                      <ImagePlus className="w-3.5 h-3.5 text-sky-500" />
                      Set Backdrop
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const url = await readFileAsDataUrl(file);
                            if (url) await addImageFromSrc(url, file.name, true);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tip: Drag &amp; drop photos directly on the canvas or press <span className="font-mono">Ctrl+V</span>.
                  </p>
                </div>

                {/* Handheld Device Frames */}
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-rose-500" />
                    Handheld Device Frames
                  </div>
                  <div className="space-y-1.5">
                    {DEVICE_FRAME_PRESETS.map((dev) => (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => handleAddDevicePreset(dev)}
                        className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-left text-xs hover:border-rose-500 transition-colors"
                      >
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{dev.name}</span>
                        <span className="font-mono text-[10px] text-emerald-500">{dev.fpsOverlay}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Built-in 16:9 Game Scenes */}
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    16:9 Game Scenes (Click to Swap Backdrop)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {GENERATED_MEDIA_ASSETS.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => void addImageFromSrc(asset.src, asset.label, asset.id !== 'media-creator')}
                        className="group relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-rose-500 text-left"
                      >
                        <img src={asset.src} alt={asset.label} className="w-full h-16 object-cover" />
                        <div className="px-1.5 py-1 text-[10px] font-medium truncate bg-slate-900/90 text-slate-100">
                          {asset.label}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gameplay Video Frame Grabber */}
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-rose-500" />
                    Gameplay Video Frame Grabber
                  </div>
                  <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-2 text-xs cursor-pointer hover:border-rose-500">
                    <Upload className="w-3.5 h-3.5" />
                    Load Local MP4 / WebM
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setVideoUrl(URL.createObjectURL(f));
                      }}
                    />
                  </label>
                  {videoUrl && (
                    <div className="space-y-2">
                      <video
                        ref={videoRef}
                        src={videoUrl}
                        controls
                        className="w-full rounded-lg border border-slate-700"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => captureVideoFrame('backdrop')}
                          className="rounded-md bg-rose-600 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Use as Backdrop
                        </button>
                        <button
                          type="button"
                          onClick={() => captureVideoFrame('device')}
                          className="rounded-md bg-slate-800 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-700"
                        >
                          Send to Handheld
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: @iMobileGaming PORT BADGES, CHECKLISTS & DRAWING */}
            {leftTab === 'badges' && (
              <>
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    1-Tap Port &amp; FPS Badges
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {GAMING_BADGE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleAddBadgePreset(preset)}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-left hover:border-rose-500 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {preset.name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {preset.label} {preset.subLabel ? `· ${preset.subLabel}` : ''}
                          </div>
                        </div>
                        <span
                          className="w-4 h-4 rounded-sm shrink-0 border border-white/25"
                          style={{ backgroundColor: preset.bgColor }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
                    Spec Checklists
                  </div>
                  <div className="space-y-1.5">
                    {CHECKLIST_PRESETS.map((chk) => (
                      <button
                        key={chk.id}
                        type="button"
                        onClick={() => handleAddChecklistPreset(chk)}
                        className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 hover:border-emerald-500 transition-colors"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{chk.name}</div>
                        <div className="text-[10px] text-emerald-500 truncate">
                          ✔ {chk.items.join(' · ')}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Arrows, Highlights &amp; Stickers
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHAPE_CATALOG.slice(0, 6).map((s) => (
                      <button
                        key={s.kind}
                        type="button"
                        onClick={() => handleAddShape(s.kind, s.label)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2 py-1.5 text-[11px] font-medium hover:border-rose-500 text-left truncate"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-6 gap-1 pt-1">
                    {STICKER_CATALOG.slice(0, 12).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleAddSticker(st.glyph, st.label, st.accent)}
                        title={st.label}
                        className="rounded border border-slate-200 dark:border-slate-800 py-1.5 text-base hover:border-rose-500"
                      >
                        {st.glyph}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Brush Annotation
                    </span>
                    <button
                      type="button"
                      onClick={handleAddDrawingLayer}
                      className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Brush className="w-3 h-3" />
                      Paint
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBrushMode('draw')}
                      className={`flex-1 py-1 rounded text-[11px] border ${
                        brushMode === 'draw' ? 'border-rose-500 bg-rose-500/15 text-rose-400' : 'border-slate-700'
                      }`}
                    >
                      Draw
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode('erase')}
                      className={`flex-1 py-1 rounded text-[11px] border inline-flex items-center justify-center gap-1 ${
                        brushMode === 'erase' ? 'border-rose-500 bg-rose-500/15 text-rose-400' : 'border-slate-700'
                      }`}
                    >
                      <Eraser className="w-3 h-3" />
                      Erase
                    </button>
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => setBrushColor(e.target.value)}
                      className="w-8 h-7 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: TEXT, INLINE OFFLINE AI & KURDISH/ENGLISH FONTS */}
            {leftTab === 'text' && (
              <>
                {/* Inline Quick Offline AI Port Synth */}
                <form
                  onSubmit={handleInlineAiGenerate}
                  className="rounded-lg border border-amber-500/35 bg-amber-500/5 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-500 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Offline AI Port Composer
                    </span>
                    <button
                      type="button"
                      onClick={onOpenOfflineAi}
                      className="text-[10px] underline text-slate-400 hover:text-white"
                    >
                      Full AI Studio
                    </button>
                  </div>
                  <input
                    type="text"
                    value={aiQuickTopic}
                    onChange={(e) => setAiQuickTopic(e.target.value)}
                    placeholder="Game or YouTube URL (e.g. Cyberpunk, GTA)..."
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-1.5">
                    {(['English', 'Kurdish'] as const).map((lOpt) => (
                      <button
                        key={lOpt}
                        type="button"
                        onClick={() => setAiQuickLang(lOpt)}
                        className={`flex-1 rounded py-1 text-[11px] font-semibold border ${
                          aiQuickLang === lOpt
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {lOpt === 'Kurdish' ? 'کوردی' : 'English'}
                      </button>
                    ))}
                    <button
                      type="submit"
                      disabled={aiQuickBusy || !aiQuickTopic.trim()}
                      className="rounded bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
                    >
                      {aiQuickBusy ? '...' : 'Generate'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Viral Headline Styles
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEXT_STYLE_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleAddTextPreset(preset.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-left hover:border-rose-500"
                      >
                        <div className="text-xs font-extrabold" style={{ color: preset.apply.color || '#FACC15' }}>
                          {preset.label}
                        </div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddTextPreset('viral-yellow', 'بۆ ئەندرۆید · 60FPS')}
                    className="w-full rounded-lg border border-rose-500/40 bg-rose-600/10 py-2 text-xs font-bold text-rose-500 dark:text-rose-300"
                  >
                    + Add Kurdish Title (کوردی RTL)
                  </button>
                </div>

                {/* Offline Hook Chips */}
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={headlineTopic}
                    onChange={(e) => setHeadlineTopic(e.target.value)}
                    placeholder="Topic for offline hooks..."
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {generatedHeadlines.slice(0, 8).map((h, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAddTextPreset('viral-yellow', h.text)}
                        className="w-full flex items-center justify-between gap-2 rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-left text-xs hover:border-rose-500"
                      >
                        <span className="font-bold truncate">{h.text}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{h.tone}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Font Upload + Font Browser */}
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Fonts ({allFonts.length})
                    </span>
                    <select
                      value={customFontLang}
                      onChange={(e) => setCustomFontLang(e.target.value as CustomFontRecord['language'])}
                      aria-label="Custom font language"
                      className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-1.5 py-0.5 text-[10px]"
                    >
                      <option value="Kurdish">Kurdish</option>
                      <option value="English">English</option>
                      <option value="Universal">Both</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-1.5 text-[11px] font-medium cursor-pointer hover:border-rose-500">
                    <Upload className="w-3 h-3" />
                    Import Custom Font (.ttf / .otf)
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const ok = await onAddCustomFont(f, customFontLang);
                          setStatusToast(ok ? `Installed ${f.name}` : 'Invalid font file');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <select
                    value={fontCategory}
                    onChange={(e) => setFontCategory(e.target.value)}
                    aria-label="Filter font category"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                  >
                    {['All', 'Custom', 'Impact', 'Condensed', 'Geometric', 'Comic', 'Futuristic', 'Kurdish'].map((c) => (
                      <option key={c} value={c}>
                        {c === 'Kurdish' ? 'Kurdish (کوردی)' : `${c} Fonts`}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* TAB 4: INSTANT @iMobileGaming BLUEPRINT SWITCHER */}
            {leftTab === 'blueprints' && (
              <div className="space-y-2.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click any channel blueprint to swap your current layout in 1 tap.
                </div>
                <div className="space-y-2">
                  {TEMPLATE_GALLERY.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyBlueprintLayout(tpl)}
                      className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-rose-500 transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {tpl.niche} · {tpl.canvasWidth}×{tpl.canvasHeight} · {tpl.layers.length} layers
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* CENTER: DARKROOM CANVAS WORKSPACE */}
        <main
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverStage(true);
          }}
          onDragLeave={() => setIsDragOverStage(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOverStage(false);
            if (e.dataTransfer.files?.length) {
              void handleImageFiles(
                e.dataTransfer.files,
                primarySelected?.type === 'device' ? primarySelected.id : undefined
              );
            }
          }}
          className={`order-1 lg:order-2 flex-1 min-h-[290px] relative studio-stage-grid flex flex-col items-center justify-center overflow-auto pl-10 pr-6 py-6 ${
            isDragOverStage ? 'ring-2 ring-inset ring-rose-500 bg-rose-500/5' : ''
          }`}
        >
          {/* Status Toast */}
          {statusToast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-lg border border-emerald-500/40 bg-slate-950/95 px-3.5 py-1.5 text-xs font-medium text-emerald-300 shadow-lg">
              {statusToast}
            </div>
          )}

          {/* Quick Selection Action Bar */}
          {primarySelected && (
            <div className={`${showRulers ? 'mb-7' : 'mb-3'} flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#11151E]/95 px-2.5 py-1 text-[11px] text-slate-200 shadow-lg z-20`}>
              <span className="font-bold text-rose-400 px-1.5 max-w-[160px] truncate">
                {primarySelected.name}
              </span>
              <button
                type="button"
                onClick={duplicateSelected}
                className="px-2 py-1 rounded hover:bg-slate-800 inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLayer(
                    primarySelected.id,
                    {
                      x: Math.round((project.canvasWidth - primarySelected.width) / 2),
                      y: Math.round((project.canvasHeight - primarySelected.height) / 2),
                    },
                    'Center Layer'
                  )
                }
                className="px-2 py-1 rounded hover:bg-slate-800 inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3 h-3" />
                Center
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLayer(primarySelected.id, { flipX: !primarySelected.flipX }, 'Flip Layer')
                }
                className="px-2 py-1 rounded hover:bg-slate-800 inline-flex items-center gap-1"
              >
                <FlipHorizontal className="w-3 h-3" />
                Flip
              </button>
              <button
                type="button"
                onClick={() => moveLayerOrder(primarySelected.id, 'up')}
                className="p-1 rounded hover:bg-slate-800"
                title="Bring Forward"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => moveLayerOrder(primarySelected.id, 'down')}
                className="p-1 rounded hover:bg-slate-800"
                title="Send Backward"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                className="px-2 py-1 rounded text-rose-400 hover:bg-rose-500/20 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            </div>
          )}

          {/* Canvas Container with Optional Rulers */}
          <div
            className="relative shadow-2xl border border-slate-700/80"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px)`,
              width: project.canvasWidth * zoom,
              height: project.canvasHeight * zoom,
            }}
          >
            {showRulers && (
              <>
                <div className="absolute -top-6 left-0 right-0 h-5 bg-[#141820] border-b border-slate-700 text-[9px] font-mono text-slate-400 flex justify-between px-2 items-center pointer-events-none">
                  <span>0px</span>
                  <span>{Math.round(project.canvasWidth / 2)}px</span>
                  <span>{project.canvasWidth}px</span>
                </div>
                <div className="absolute -left-8 top-0 bottom-0 w-7 bg-[#141820] border-r border-slate-700 text-[9px] font-mono text-slate-400 flex flex-col justify-between py-2 pr-1 items-end pointer-events-none">
                  <span>0</span>
                  <span>{project.canvasHeight}</span>
                </div>
              </>
            )}

            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onDoubleClick={handleCanvasDoubleClick}
              onWheel={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  setZoom((z) =>
                    Math.max(0.22, Math.min(1.5, Number((z - e.deltaY * 0.001).toFixed(2))))
                  );
                }
              }}
              style={{
                width: project.canvasWidth * zoom,
                height: project.canvasHeight * zoom,
                touchAction: 'none',
              }}
              className="block rounded-sm cursor-crosshair"
            />

            {/* Inline Double-Click Editor for Text & Badges */}
            {inlineEditLayer && (inlineEditLayer.type === 'text' || inlineEditLayer.type === 'badge') && (
              <div
                style={{
                  left: inlineEditLayer.x * zoom,
                  top: inlineEditLayer.y * zoom,
                  width: Math.max(180, inlineEditLayer.width * zoom),
                  minHeight: Math.max(48, inlineEditLayer.height * zoom),
                }}
                className="absolute z-30"
              >
                {inlineEditLayer.type === 'text' ? (
                  <textarea
                    autoFocus
                    dir={inlineEditLayer.rtl ? 'rtl' : 'ltr'}
                    value={inlineEditLayer.text}
                    onChange={(e) => updateLayer(inlineEditLayer.id, { text: e.target.value })}
                    onBlur={() => {
                      commitChange('Edit Text', projectRef.current.layers);
                      setInlineEditLayerId(null);
                    }}
                    className="w-full h-full rounded border-2 border-sky-400 bg-black/85 p-2 text-white text-base font-bold resize-none focus:outline-none"
                  />
                ) : (
                  <input
                    autoFocus
                    type="text"
                    value={inlineEditLayer.label}
                    onChange={(e) => updateLayer(inlineEditLayer.id, { label: e.target.value })}
                    onBlur={() => {
                      commitChange('Edit Badge Label', projectRef.current.layers);
                      setInlineEditLayerId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitChange('Edit Badge Label', projectRef.current.layers);
                        setInlineEditLayerId(null);
                      }
                    }}
                    className="w-full rounded border-2 border-sky-400 bg-black/90 px-3 py-2 text-white text-sm font-bold focus:outline-none"
                  />
                )}
              </div>
            )}

            {/* 168x94 Small Feed Readability Overlay */}
            {showSmallPreview && (
              <div className="absolute bottom-3 left-3 z-20 rounded-lg border border-slate-700 bg-[#0B0E14]/95 p-2 shadow-2xl">
                <div className="text-[10px] font-semibold text-slate-300 mb-1">
                  Mobile Feed Scale (168×94)
                </div>
                <canvas
                  ref={smallCanvasRef}
                  style={{ width: 168, height: 94 }}
                  className="rounded border border-slate-700"
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
            <span>{project.canvasWidth}×{project.canvasHeight}</span>
            <span>·</span>
            <span>Double-click text or badge to edit</span>
            <span>·</span>
            <button
              type="button"
              onClick={onOpenExportModal}
              className="text-rose-400 hover:underline font-medium"
            >
              Export Options (1080p / 2K / .YTT)
            </button>
          </div>
        </main>

        {/* RIGHT: CONTEXT-AWARE INSPECTOR & LAYERS */}
        <aside className="order-3 w-full lg:w-[310px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#11151E] flex flex-col shrink-0">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800/90 text-[11px] font-semibold">
            {(
              [
                { id: 'inspector', label: lang.strings.properties, icon: Sliders },
                { id: 'layers', label: `${lang.strings.layers} (${project.layers.length})`, icon: LayersIcon },
                { id: 'history', label: lang.strings.history, icon: History },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
                    rightTab === t.id
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {/* INSPECTOR TAB */}
            {rightTab === 'inspector' && (
              <>
                {!primarySelected ? (
                  <div className="space-y-4 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Canvas Settings ({project.canvasWidth}×{project.canvasHeight})
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Project Title</label>
                      <input
                        type="text"
                        value={project.name}
                        onChange={(e) =>
                          onUpdateProject({ ...project, name: e.target.value, updatedAt: Date.now() })
                        }
                        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Canvas Background</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={project.backgroundColor}
                          onChange={(e) =>
                            commitChange('Background Color', project.layers, {
                              backgroundColor: e.target.value,
                            })
                          }
                          className="w-10 h-8 rounded cursor-pointer"
                        />
                        <span className="font-mono text-[11px] text-slate-400">{project.backgroundColor}</span>
                      </div>
                    </div>
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <label className="flex items-center justify-between text-xs">
                        <span>Saliency Heatmap</span>
                        <input
                          type="checkbox"
                          checked={showHeatmap}
                          onChange={(e) => setShowHeatmap(e.target.checked)}
                          className="accent-rose-600"
                        />
                      </label>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">Colorblind Check</label>
                        <select
                          value={colorBlindMode}
                          onChange={(e) => setColorBlindMode(e.target.value as ColorBlindMode)}
                          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                        >
                          <option value="none">Normal Vision</option>
                          <option value="protanopia">Protanopia</option>
                          <option value="deuteranopia">Deuteranopia</option>
                          <option value="tritanopia">Tritanopia</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    {/* Common Layer Header + Transform */}
                    <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={primarySelected.name}
                          onChange={(e) => updateLayer(primarySelected.id, { name: e.target.value })}
                          className="font-semibold text-xs bg-transparent border-b border-transparent focus:border-rose-500 focus:outline-none w-full"
                        />
                        <button
                          type="button"
                          onClick={() => updateLayer(primarySelected.id, { rotation: 0 }, 'Reset Rotation')}
                          title="Reset Rotation"
                          className="p-1 text-slate-400 hover:text-white"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Opacity</span>
                            <span>{Math.round(primarySelected.opacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round(primarySelected.opacity * 100)}
                            onChange={(e) =>
                              updateLayer(primarySelected.id, { opacity: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-rose-600"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Rotate</span>
                            <span>{primarySelected.rotation}°</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            value={primarySelected.rotation}
                            onChange={(e) =>
                              updateLayer(primarySelected.id, { rotation: Number(e.target.value) })
                            }
                            className="w-full accent-rose-600"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={primarySelected.blendMode}
                          onChange={(e) =>
                            updateLayer(
                              primarySelected.id,
                              { blendMode: e.target.value as BlendMode },
                              'Change Blend Mode'
                            )
                          }
                          aria-label="Blend mode"
                          className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-[11px]"
                        >
                          {['source-over', 'multiply', 'screen', 'overlay', 'soft-light', 'hard-light'].map(
                            (m) => (
                              <option key={m} value={m}>
                                Blend: {m}
                              </option>
                            )
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={() => updateLayer(primarySelected.id, { flipY: !primarySelected.flipY }, 'Flip V')}
                          title="Flip Vertical"
                          className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                        >
                          <FlipVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* BADGE LAYER INSPECTOR */}
                    {primarySelected.type === 'badge' && (
                      <div className="space-y-3">
                        <div className="font-semibold text-rose-500">Port Badge Controls</div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Main Label</label>
                          <input
                            type="text"
                            value={primarySelected.label}
                            onChange={(e) => updateLayer(primarySelected.id, { label: e.target.value })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Sub-label (Optional)</label>
                          <input
                            type="text"
                            value={primarySelected.subLabel || ''}
                            onChange={(e) => updateLayer(primarySelected.id, { subLabel: e.target.value })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Icon</label>
                            <select
                              value={primarySelected.icon}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  { icon: e.target.value as GamingBadgeIcon },
                                  'Badge Icon'
                                )
                              }
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                            >
                              {['android', 'fps', 'switch', 'xbox', 'pc', 'gamehub', 'redmagic', 'fire', 'trophy', 'none'].map(
                                (ic) => (
                                  <option key={ic} value={ic}>
                                    {ic}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Style</label>
                            <select
                              value={primarySelected.variant}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  { variant: e.target.value as GamingBadgeLayer['variant'] },
                                  'Badge Style'
                                )
                              }
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                            >
                              <option value="pill">Pill</option>
                              <option value="ribbon">Ribbon</option>
                              <option value="tag">Tag</option>
                              <option value="fps-gauge">FPS Gauge</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] text-slate-400">
                            Fill
                            <input
                              type="color"
                              value={primarySelected.bgColor}
                              onChange={(e) => updateLayer(primarySelected.id, { bgColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Text
                            <input
                              type="color"
                              value={primarySelected.textColor}
                              onChange={(e) => updateLayer(primarySelected.id, { textColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Border
                            <input
                              type="color"
                              value={primarySelected.borderColor}
                              onChange={(e) => updateLayer(primarySelected.id, { borderColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* CHECKLIST LAYER INSPECTOR */}
                    {primarySelected.type === 'checklist' && (
                      <div className="space-y-3">
                        <div className="font-semibold text-emerald-500">Spec Checklist Controls</div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Header Title</label>
                          <input
                            type="text"
                            value={primarySelected.title || ''}
                            onChange={(e) => updateLayer(primarySelected.id, { title: e.target.value })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            Specs (One per line)
                          </label>
                          <textarea
                            rows={4}
                            value={primarySelected.items.join('\n')}
                            onChange={(e) =>
                              updateLayer(primarySelected.id, {
                                items: e.target.value.split('\n'),
                              })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] text-slate-400">
                            Check
                            <input
                              type="color"
                              value={primarySelected.checkColor}
                              onChange={(e) => updateLayer(primarySelected.id, { checkColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Text
                            <input
                              type="color"
                              value={primarySelected.textColor}
                              onChange={(e) => updateLayer(primarySelected.id, { textColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Border
                            <input
                              type="color"
                              value={primarySelected.borderColor}
                              onChange={(e) => updateLayer(primarySelected.id, { borderColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* DEVICE FRAME INSPECTOR */}
                    {primarySelected.type === 'device' && (
                      <div className="space-y-3">
                        <div className="font-semibold text-sky-500">Handheld Frame Controls</div>
                        <button
                          type="button"
                          onClick={() => deviceScreenInputRef.current?.click()}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload Gameplay Screenshot
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Frame Style</label>
                            <select
                              value={primarySelected.frameStyle}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  { frameStyle: e.target.value as DeviceFrameLayer['frameStyle'] },
                                  'Device Style'
                                )
                              }
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                            >
                              <option value="redmagic-tablet">Redmagic Astra 2</option>
                              <option value="android-phone">Android Phone</option>
                              <option value="handheld-console">Handheld Console</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">FPS Counter</label>
                            <input
                              type="text"
                              value={primarySelected.fpsOverlay || ''}
                              placeholder="60 FPS"
                              onChange={(e) => updateLayer(primarySelected.id, { fpsOverlay: e.target.value })}
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs font-mono"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[10px] text-slate-400">
                            Bezel Glow
                            <input
                              type="color"
                              value={primarySelected.glowColor}
                              onChange={(e) => updateLayer(primarySelected.id, { glowColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Bezel Color
                            <input
                              type="color"
                              value={primarySelected.bezelColor}
                              onChange={(e) => updateLayer(primarySelected.id, { bezelColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 mb-1">Quick Screen Scene</div>
                          <div className="grid grid-cols-4 gap-1">
                            {GENERATED_MEDIA_ASSETS.slice(0, 4).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() =>
                                  updateLayer(primarySelected.id, { screenSrc: m.src }, 'Swap Screen')
                                }
                                className="rounded overflow-hidden border border-slate-700 hover:border-rose-500"
                              >
                                <img src={m.src} alt={m.label} className="w-full h-8 object-cover" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* IMAGE LAYER INSPECTOR */}
                    {primarySelected.type === 'image' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateLayer(
                                primarySelected.id,
                                { x: 0, y: 0, width: project.canvasWidth, height: project.canvasHeight, rotation: 0 },
                                'Fit Backdrop'
                              )
                            }
                            className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 py-1.5 text-[11px] font-semibold hover:border-rose-500"
                          >
                            Fit Full Canvas
                          </button>
                          <button
                            type="button"
                            disabled={bgBusy}
                            onClick={() => void handleRemoveBg(primarySelected)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-rose-600 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <Scissors className="w-3 h-3" />
                            {bgBusy ? 'Cutting...' : 'Remove BG'}
                          </button>
                        </div>

                        {primarySelected.originalSrc && primarySelected.src !== primarySelected.originalSrc && (
                          <button
                            type="button"
                            onClick={() =>
                              updateLayer(primarySelected.id, { src: primarySelected.originalSrc }, 'Restore BG')
                            }
                            className="w-full rounded border border-slate-700 py-1 text-[11px]"
                          >
                            Restore Original Background
                          </button>
                        )}

                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>BG Edge Tolerance</span>
                            <span>{bgTolerance}</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={90}
                            value={bgTolerance}
                            onChange={(e) => setBgTolerance(Number(e.target.value))}
                            className="w-full accent-rose-600"
                          />
                        </div>

                        {/* Cutout Outline */}
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                          <label className="flex items-center justify-between font-medium">
                            <span>Cutout Outline Glow</span>
                            <input
                              type="checkbox"
                              checked={Boolean(primarySelected.cutoutOutline?.enabled)}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  {
                                    cutoutOutline: {
                                      enabled: e.target.checked,
                                      color: primarySelected.cutoutOutline?.color || '#FACC15',
                                      size: primarySelected.cutoutOutline?.size || 8,
                                      glow: primarySelected.cutoutOutline?.glow || 16,
                                    },
                                  },
                                  'Cutout Outline'
                                )
                              }
                              className="accent-rose-600"
                            />
                          </label>
                          {primarySelected.cutoutOutline?.enabled && (
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={primarySelected.cutoutOutline.color}
                                onChange={(e) =>
                                  updateLayer(primarySelected.id, {
                                    cutoutOutline: { ...primarySelected.cutoutOutline!, color: e.target.value },
                                  })
                                }
                                className="w-8 h-7 rounded"
                              />
                              <input
                                type="range"
                                min={2}
                                max={24}
                                value={primarySelected.cutoutOutline.size}
                                onChange={(e) =>
                                  updateLayer(primarySelected.id, {
                                    cutoutOutline: {
                                      ...primarySelected.cutoutOutline!,
                                      size: Number(e.target.value),
                                    },
                                  })
                                }
                                className="flex-1 accent-rose-600"
                              />
                            </div>
                          )}
                        </div>

                        {/* Mask & Crop Frame */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Mask Shape</label>
                            <select
                              value={primarySelected.maskShape || 'none'}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  { maskShape: e.target.value as ImageLayer['maskShape'] },
                                  'Mask Shape'
                                )
                              }
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-[11px]"
                            >
                              <option value="none">None</option>
                              <option value="rounded">Rounded</option>
                              <option value="circle">Circle</option>
                              <option value="diagonal">Diagonal Split</option>
                              <option value="star">Star</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Crop Zoom</label>
                            <input
                              type="range"
                              min={100}
                              max={250}
                              value={Math.round((primarySelected.cropZoom || 1) * 100)}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { cropZoom: Number(e.target.value) / 100 })
                              }
                              className="w-full accent-rose-600 mt-1"
                            />
                          </div>
                        </div>

                        {/* Color Grading & LUT */}
                        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                          <label className="block text-[10px] text-slate-400">Color LUT Preset</label>
                          <select
                            value={primarySelected.adjustments.lutPreset}
                            onChange={(e) =>
                              updateLayer(
                                primarySelected.id,
                                {
                                  adjustments: { ...primarySelected.adjustments, lutPreset: e.target.value },
                                },
                                'LUT Preset'
                              )
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-[11px]"
                          >
                            {LUT_PRESETS.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                          {(
                            [
                              ['contrast', 'Contrast', -60, 80],
                              ['saturation', 'Saturation', -80, 100],
                              ['brightness', 'Brightness', -60, 60],
                              ['vignette', 'Vignette', 0, 100],
                            ] as const
                          ).map(([key, label, min, max]) => (
                            <div key={key}>
                              <div className="flex justify-between text-[10px] text-slate-400">
                                <span>{label}</span>
                                <span>{primarySelected.adjustments[key]}</span>
                              </div>
                              <input
                                type="range"
                                min={min}
                                max={max}
                                value={primarySelected.adjustments[key]}
                                onChange={(e) =>
                                  updateLayer(primarySelected.id, {
                                    adjustments: {
                                      ...primarySelected.adjustments,
                                      [key]: Number(e.target.value),
                                    },
                                  })
                                }
                                className="w-full accent-rose-600"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* TEXT LAYER INSPECTOR */}
                    {primarySelected.type === 'text' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Headline Copy</label>
                          <textarea
                            rows={2}
                            dir={primarySelected.rtl ? 'rtl' : 'ltr'}
                            value={primarySelected.text}
                            onChange={(e) => updateLayer(primarySelected.id, { text: e.target.value })}
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-bold"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 text-[11px]">
                            <input
                              type="checkbox"
                              checked={primarySelected.rtl}
                              onChange={(e) =>
                                updateLayer(
                                  primarySelected.id,
                                  {
                                    rtl: e.target.checked,
                                    uppercase: !e.target.checked,
                                    align: e.target.checked ? 'right' : 'left',
                                  },
                                  'Toggle RTL'
                                )
                              }
                              className="accent-rose-600"
                            />
                            Kurdish RTL
                          </label>
                          <div className="flex items-center gap-1">
                            {(['left', 'center', 'right'] as const).map((a) => (
                              <button
                                key={a}
                                type="button"
                                onClick={() => updateLayer(primarySelected.id, { align: a }, 'Align Text')}
                                className={`p-1 rounded border ${
                                  primarySelected.align === a
                                    ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                                    : 'border-slate-700'
                                }`}
                              >
                                {a === 'left' && <AlignLeft className="w-3 h-3" />}
                                {a === 'center' && <AlignCenter className="w-3 h-3" />}
                                {a === 'right' && <AlignRight className="w-3 h-3" />}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Font Family</label>
                          <select
                            value={primarySelected.fontFamily}
                            onChange={(e) =>
                              updateLayer(primarySelected.id, { fontFamily: e.target.value }, 'Change Font')
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                          >
                            {allFonts.map((f) => (
                              <option key={f.name} value={f.family}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Size</span>
                              <span>{primarySelected.fontSize}px</span>
                            </div>
                            <input
                              type="range"
                              min={24}
                              max={220}
                              value={primarySelected.fontSize}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { fontSize: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Outline</span>
                              <span>{primarySelected.strokeWidth}px</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={24}
                              value={primarySelected.strokeWidth}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { strokeWidth: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] text-slate-400">
                            Text Color
                            <input
                              type="color"
                              value={primarySelected.color}
                              onChange={(e) => updateLayer(primarySelected.id, { color: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Grad End
                            <input
                              type="color"
                              value={primarySelected.gradientColors[1]}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, {
                                  useGradient: true,
                                  gradientColors: [primarySelected.gradientColors[0], e.target.value],
                                })
                              }
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Stroke
                            <input
                              type="color"
                              value={primarySelected.strokeColor}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { strokeColor: e.target.value })
                              }
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>3D Depth</span>
                              <span>{primarySelected.extrudeDepth}</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={18}
                              value={primarySelected.extrudeDepth}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { extrudeDepth: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Curve Arc</span>
                              <span>{primarySelected.curveRadius}</span>
                            </div>
                            <input
                              type="range"
                              min={-250}
                              max={250}
                              value={primarySelected.curveRadius}
                              onChange={(e) =>
                                updateLayer(primarySelected.id, { curveRadius: Number(e.target.value) })
                              }
                              className="w-full accent-rose-600"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SHAPE INSPECTOR */}
                    {primarySelected.type === 'shape' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[10px] text-slate-400">
                            Fill Color
                            <input
                              type="color"
                              value={
                                primarySelected.fillColor === 'transparent' ? '#EF4444' : primarySelected.fillColor
                              }
                              onChange={(e) => updateLayer(primarySelected.id, { fillColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400">
                            Stroke Color
                            <input
                              type="color"
                              value={primarySelected.strokeColor}
                              onChange={(e) => updateLayer(primarySelected.id, { strokeColor: e.target.value })}
                              className="w-full h-7 mt-1 rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* LAYERS TAB */}
            {rightTab === 'layers' && (
              <div className="space-y-1.5">
                {[...project.layers].reverse().map((layer) => {
                  const selected = selectedIds.includes(layer.id);
                  return (
                    <div
                      key={layer.id}
                      draggable
                      onDragStart={() => setDragLayerId(layer.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragLayerId || dragLayerId === layer.id) return;
                        const next = [...project.layers];
                        const from = next.findIndex((l) => l.id === dragLayerId);
                        const to = next.findIndex((l) => l.id === layer.id);
                        if (from >= 0 && to >= 0) {
                          const [item] = next.splice(from, 1);
                          next.splice(to, 0, item);
                          commitChange('Reorder Layers', next);
                        }
                        setDragLayerId(null);
                      }}
                      onClick={() => setSelectedIds([layer.id])}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${
                        selected
                          ? 'border-rose-600 bg-rose-600/10'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-500'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate text-slate-900 dark:text-slate-100">
                          {layer.name}
                        </div>
                        <div className="text-[10px] text-slate-400 uppercase">{layer.type}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateLayer(layer.id, { visible: !layer.visible }, 'Toggle Visibility');
                          }}
                          className="p-1 text-slate-400 hover:text-white"
                          title="Toggle Visibility"
                        >
                          {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateLayer(layer.id, { locked: !layer.locked }, 'Toggle Lock');
                          }}
                          className="p-1 text-slate-400 hover:text-white"
                          title="Toggle Lock"
                        >
                          {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* HISTORY TAB */}
            {rightTab === 'history' && (
              <div className="space-y-1.5">
                {history.map((h, i) => (
                  <button
                    key={`${h.timestamp}-${i}`}
                    type="button"
                    onClick={() => {
                      setHistoryIdx(i);
                      onUpdateProject({
                        ...project,
                        layers: structuredClone(h.layers),
                        backgroundColor: h.backgroundColor,
                        backgroundGradient: h.backgroundGradient,
                      });
                    }}
                    className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
                      i === historyIdx
                        ? 'border-rose-600 bg-rose-600/10 text-rose-400 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="truncate">{h.label}</span>
                    <span className="font-mono text-[10px] shrink-0">#{i + 1}</span>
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
