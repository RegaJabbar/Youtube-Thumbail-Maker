export type AppView = 'studio' | 'blueprints' | 'preview' | 'settings';

export type NicheCategory =
  | 'All'
  | 'FPS / Shooter'
  | 'Battle Royale'
  | 'Minecraft'
  | 'MOBA / Ranked'
  | 'RPG / Boss'
  | 'Horror'
  | 'Racing'
  | 'Esports'
  | 'Setup & Gear'
  | 'Patch Notes'
  | 'Shorts';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'color-dodge'
  | 'difference';

export type ColorBlindMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export type CalendarStatus = 'idea' | 'drafting' | 'ready' | 'published';

export type LayerType =
  | 'image'
  | 'text'
  | 'shape'
  | 'sticker'
  | 'badge'
  | 'checklist'
  | 'device'
  | 'drawing'
  | 'adjustment'
  | 'group';

export type GamingBadgeIcon =
  | 'android'
  | 'fps'
  | 'switch'
  | 'xbox'
  | 'pc'
  | 'gamehub'
  | 'redmagic'
  | 'fire'
  | 'trophy'
  | 'none';

export interface GamingBadgeLayer extends BaseLayer {
  type: 'badge';
  label: string;
  subLabel?: string;
  icon: GamingBadgeIcon;
  bgColor: string;
  bgColorEnd?: string;
  textColor: string;
  borderColor: string;
  variant: 'pill' | 'ribbon' | 'tag' | 'fps-gauge';
}

export interface ChecklistLayer extends BaseLayer {
  type: 'checklist';
  title?: string;
  items: string[];
  bgColor: string;
  checkColor: string;
  textColor: string;
  borderColor: string;
}

export interface DeviceFrameLayer extends BaseLayer {
  type: 'device';
  frameStyle: 'redmagic-tablet' | 'android-phone' | 'handheld-console';
  screenSrc: string;
  bezelColor: string;
  glowColor: string;
  fpsOverlay?: string;
}

export interface ImageAdjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  vibrance: number; // -100 to 100
  exposure: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  sharpness: number; // 0 to 100
  blur: number; // 0 to 40
  vignette: number; // 0 to 100
  grain: number; // 0 to 100
  lutPreset: string;
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  vibrance: 0,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  tint: 0,
  sharpness: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
  lutPreset: 'none',
};

export interface BaseLayer {
  id: string;
  name: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  flipX: boolean;
  flipY: boolean;
  skewX: number; // degrees -45 to 45
  skewY: number; // degrees -45 to 45
  opacity: number; // 0 to 1
  blendMode: BlendMode;
  visible: boolean;
  locked: boolean;
  groupId?: string | null;
  maskShape?: 'none' | 'circle' | 'rounded' | 'diagonal' | 'star';
  cutoutOutline?: {
    enabled: boolean;
    color: string;
    size: number;
    glow: number;
  };
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  originalSrc?: string; // preserved when background removal is applied
  fit: 'cover' | 'contain' | 'fill';
  cropX?: number; // -0.5 to 0.5 pan offset inside crop frame
  cropY?: number; // -0.5 to 0.5
  cropZoom?: number; // 1 to 3
  adjustments: ImageAdjustments;
  removeBgThreshold?: number;
}

export type TextPresetId =
  | 'custom'
  | 'viral-yellow'
  | 'mrbeast-bold'
  | 'neon-cyan'
  | 'chrome-3d'
  | 'glitch-rgb'
  | 'fire-gradient'
  | 'metallic-gold'
  | 'comic-pop';

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  color: string;
  useGradient: boolean;
  gradientColors: [string, string];
  strokeColor: string;
  strokeWidth: number;
  stroke2Color: string;
  stroke2Width: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  glowColor: string;
  glowBlur: number;
  extrudeDepth: number;
  extrudeColor: string;
  letterSpacing: number;
  lineHeight: number;
  curveRadius: number; // 0 = straight, -300..300 = arc
  align: 'left' | 'center' | 'right';
  uppercase: boolean;
  rtl: boolean;
  presetId: TextPresetId;
}

export type ShapeKind =
  | 'rectangle'
  | 'rounded-rect'
  | 'circle'
  | 'arrow-right'
  | 'arrow-curved'
  | 'star'
  | 'burst'
  | 'speech-bubble'
  | 'banner'
  | 'highlight-frame';

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeKind: ShapeKind;
  fillColor: string;
  fillGradientEnd?: string;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
  shadowBlur: number;
  shadowColor: string;
}

export interface StickerLayer extends BaseLayer {
  type: 'sticker';
  stickerId: string;
  glyph: string;
  label: string;
  accentColor: string;
  style: 'badge' | 'emoji' | 'vector';
}

export interface DrawingStroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  size: number;
  mode: 'draw' | 'erase';
}

export interface DrawingLayer extends BaseLayer {
  type: 'drawing';
  strokes: DrawingStroke[];
}

export interface AdjustmentLayer extends BaseLayer {
  type: 'adjustment';
  adjustments: ImageAdjustments;
  effectOverlay: 'none' | 'light-leak' | 'speed-lines' | 'halftone' | 'rgb-split' | 'sparks' | 'bokeh' | 'sunburst';
  effectIntensity: number; // 0 to 100
}

export interface GroupLayer extends BaseLayer {
  type: 'group';
  childIds: string[];
}

export type Layer =
  | ImageLayer
  | TextLayer
  | ShapeLayer
  | StickerLayer
  | GamingBadgeLayer
  | ChecklistLayer
  | DeviceFrameLayer
  | DrawingLayer
  | AdjustmentLayer
  | GroupLayer;

export interface AbVariant {
  id: string;
  label: string;
  layers: Layer[];
  backgroundColor: string;
  backgroundGradient?: [string, string] | null;
  votes: number;
  notes: string;
}

export interface ThumbnailProject {
  id: string;
  name: string;
  folder: string;
  niche: NicheCategory;
  favorite: boolean;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  backgroundGradient?: [string, string] | null;
  layers: Layer[];
  variants: AbVariant[];
  activeVariantId?: string;
  calendarDate?: string;
  calendarStatus: CalendarStatus;
  seoTitle: string;
  seoDescription: string;
  seoTags: string[];
  channelName: string;
  durationBadge: string;
  updatedAt: number;
  createdAt: number;
}

export interface BrandProfile {
  id: string;
  channelName: string;
  handle: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  defaultFont: string;
  watermarkText: string;
  episodePrefix: string;
  nextEpisodeNumber: number;
}

export interface CustomFontRecord {
  id: string;
  name: string;
  family: string;
  language: 'English' | 'Kurdish' | 'Universal';
  dataUrl: string;
  createdAt: number;
}

export interface YoutubeKnowledgePack {
  id: string;
  gameTitle: string;
  genre: NicheCategory;
  sourceUrl?: string;
  videoId?: string;
  referenceTitle: string;
  channelName: string;
  viralHooksEn: string[];
  viralHooksKu: string[];
  colorPalette: [string, string, string];
  layoutArchetype: 'clutch-hero' | 'vs-clash' | '100-days' | 'boss-spotlight' | 'tier-list';
  tags: string[];
  avgCtrBenchmark: number;
  downloadedAt: number;
}

export type SupportedLanguage = 'en' | 'ar' | 'ckb' | 'es' | 'fr' | 'hi' | 'tr';

export interface AppSettings {
  theme: 'dark' | 'light';
  language: SupportedLanguage;
  defaultWidth: number;
  defaultHeight: number;
  autoSaveSeconds: number;
  exportQuality: number;
  showGrid: boolean;
  snapToGrid: boolean;
  showRulers: boolean;
  showSafeZones: boolean;
}

export interface CtrBreakdown {
  contrast: number;
  readability: number;
  composition: number;
  emotionAndFocus: number;
  clutterControl: number;
  safeZoneSafety: number;
}

export interface CtrAnalysisResult {
  overallScore: number;
  breakdown: CtrBreakdown;
  suggestions: Array<{
    id: string;
    severity: 'high' | 'medium' | 'good';
    title: string;
    detail: string;
    fixAction?: 'boost-text-size' | 'add-stroke' | 'move-out-of-safezone' | 'boost-contrast';
  }>;
}
