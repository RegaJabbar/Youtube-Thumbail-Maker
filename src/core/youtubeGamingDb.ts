import {
  DEFAULT_ADJUSTMENTS,
  ImageLayer,
  Layer,
  NicheCategory,
  ShapeLayer,
  StickerLayer,
  TextLayer,
  ThumbnailProject,
  YoutubeKnowledgePack,
} from './types';
import { buildProceduralBackgroundSvg } from './offlineGenerator';

export const BUNDLED_YOUTUBE_GAMING_PACKS: YoutubeKnowledgePack[] = [
  {
    id: 'yt-pack-valorant',
    gameTitle: 'Valorant',
    genre: 'FPS / Shooter',
    referenceTitle: '0.1% RADIANT CLUTCH — IMPOSSIBLE 1v5 COMEBACK',
    channelName: 'Valorant Pro Highlights',
    viralHooksEn: ['0.1% CLUTCH', 'IMPOSSIBLE 1V5', 'RADIANT AIM', 'BROKEN AGENT'],
    viralHooksKu: ['کلەچی مەحاڵ!', 'باشترین ئامانج', 'پلەی ڕادیانت!', 'یاری سەرسوڕهێنەر'],
    colorPalette: ['#090D16', '#EF4444', '#FACC15'],
    layoutArchetype: 'clutch-hero',
    tags: ['valorant', 'radiant', '1v5 clutch', 'fps highlights', 'valorant ranked'],
    avgCtrBenchmark: 9.4,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-minecraft',
    gameTitle: 'Minecraft',
    genre: 'Minecraft',
    referenceTitle: 'I Survived 100 Days in Hardcore Nether Only',
    channelName: 'BlockCraft Survival',
    viralHooksEn: ['100 DAYS', 'HARDCORE ONLY', 'IMPOSSIBLE BASE', 'SECRET SEED'],
    viralHooksKu: ['١٠٠ ڕۆژ لە ژیان!', 'هاردکۆر مۆد', 'نهێنی ماینکرافت', 'بەهێزترین قەڵا'],
    colorPalette: ['#0B1912', '#22C55E', '#FACC15'],
    layoutArchetype: '100-days',
    tags: ['minecraft', '100 days', 'hardcore survival', 'minecraft build'],
    avgCtrBenchmark: 10.2,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-pubg-warzone',
    gameTitle: 'PUBG / Warzone',
    genre: 'Battle Royale',
    referenceTitle: '38 KILLS SOLO SQUAD — NEW META LOADOUT',
    channelName: 'DropZone Battle Royale',
    viralHooksEn: ['38 KILLS!', 'ZERO RECOIL', 'NEW META!', 'SOLO VS SQUAD'],
    viralHooksKu: ['٣٨ کوشتن!', 'باشترین چەک', 'تەنها دژی سکواد', 'بردنەوەی خێرا'],
    colorPalette: ['#140C08', '#F97316', '#FEF08A'],
    layoutArchetype: 'clutch-hero',
    tags: ['pubg mobile', 'warzone', 'meta loadout', 'solo squad'],
    avgCtrBenchmark: 8.9,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-elden-ring',
    gameTitle: 'Elden Ring / Souls',
    genre: 'RPG / Boss',
    referenceTitle: 'NO HIT LEVEL 1 BOSS FIGHT — 400 TRIES',
    channelName: 'Soulslike Archives',
    viralHooksEn: ['NO HIT RUN', 'LVL 1 ONLY', 'HIDDEN BOSS', '400 TRIES!'],
    viralHooksKu: ['بێ لێدان!', 'بۆسی نهێنی', 'ئاستی ١ تەنها', 'بەهێزترین شمشێر'],
    colorPalette: ['#120E08', '#F59E0B', '#FFFFFF'],
    layoutArchetype: 'boss-spotlight',
    tags: ['elden ring', 'no hit', 'boss fight', 'rpg guide'],
    avgCtrBenchmark: 9.1,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-gta-racing',
    gameTitle: 'GTA / Forza Racing',
    genre: 'Racing',
    referenceTitle: '0 TO $100M DRIFT EMPIRE IN 24 HOURS',
    channelName: 'Apex Velocity',
    viralHooksEn: ['999 MPH?!', '$0 TO $100M', 'FASTEST CAR', 'MAX TUNED'],
    viralHooksKu: ['خێراترین ئۆتۆمبێل', 'لە سفرەوە بۆ ملیۆن', 'پێشبڕکێی شێتانە', 'مۆدی نوێ'],
    colorPalette: ['#090D16', '#38BDF8', '#FACC15'],
    layoutArchetype: 'vs-clash',
    tags: ['gta', 'forza', 'drift', 'fastest car', 'racing'],
    avgCtrBenchmark: 8.7,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-horror',
    gameTitle: 'Horror / Phasmophobia',
    genre: 'Horror',
    referenceTitle: '3 AM CURSED MAP — NEVER PLAY THIS ALONE',
    channelName: 'NightShift Horror',
    viralHooksEn: ['DON’T PLAY!', '3 AM CURSED', 'TERRIFYING', 'LAST SURVIVOR'],
    viralHooksKu: ['بەتەنیا یاری مەکە!', 'شەوی ترسناک', 'بڕوا ناکەیت چی ڕوویدا', 'تەنها من مامەوە'],
    colorPalette: ['#07070A', '#DC2626', '#E2E8F0'],
    layoutArchetype: 'boss-spotlight',
    tags: ['horror game', 'phasmophobia', 'scary moments', 'coop horror'],
    avgCtrBenchmark: 9.6,
    downloadedAt: 1797000000000,
  },
  {
    id: 'yt-pack-fc-moba',
    gameTitle: 'FC 26 / League MOBA',
    genre: 'MOBA / Ranked',
    referenceTitle: 'BRONZE TO CHALLENGER — 1V9 BROKEN BUILD',
    channelName: 'Ranked Climb Lab',
    viralHooksEn: ['1V9 BROKEN', 'RANK #1', 'FREE ELO!', 'PATCH NERF'],
    viralHooksKu: ['پلەی یەکەم!', 'بەهێزترین بیڵد', 'ئەپدەیتی نوێ', 'بردنەوەی ڕانک'],
    colorPalette: ['#09131F', '#22D3EE', '#FACC15'],
    layoutArchetype: 'tier-list',
    tags: ['ranked climb', 'moba', 'broken build', 'tier list'],
    avgCtrBenchmark: 8.8,
    downloadedAt: 1797000000000,
  },
];

export function parseYoutubeInput(raw: string): { videoId?: string; cleanTopic: string; isUrl: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { cleanTopic: 'Gaming Highlight', isUrl: false };
  const ytRegex =
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i;
  const match = trimmed.match(ytRegex);
  if (match) {
    return { videoId: match[1], cleanTopic: `YouTube Video ${match[1]}`, isUrl: true };
  }
  return { cleanTopic: trimmed, isUrl: false };
}

export function matchOfflinePackByTopic(topic: string): YoutubeKnowledgePack {
  const lower = topic.toLowerCase();
  const found = BUNDLED_YOUTUBE_GAMING_PACKS.find((p) => {
    if (lower.includes(p.gameTitle.toLowerCase().split(' ')[0])) return true;
    return p.tags.some((t) => lower.includes(t.split(' ')[0]));
  });
  return found || BUNDLED_YOUTUBE_GAMING_PACKS[0];
}

export async function gatherYoutubePack(input: string): Promise<YoutubeKnowledgePack> {
  const parsed = parseYoutubeInput(input);
  let fetchedTitle = '';
  let fetchedAuthor = '';

  // Optional online oEmbed enrichment when internet is available; gracefully ignored when offline
  if (parsed.isUrl && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(input.trim())}&format=json`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as { title?: string; author_name?: string };
        fetchedTitle = json.title || '';
        fetchedAuthor = json.author_name || '';
      }
    } catch {
      // Offline fallback proceeds seamlessly
    }
  }

  const basePack = matchOfflinePackByTopic(fetchedTitle || parsed.cleanTopic);
  const topicWords = (fetchedTitle || parsed.cleanTopic)
    .replace(/[^a-zA-Z0-9\u0600-\u06FF\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const shortHook = topicWords.slice(0, 3).join(' ').toUpperCase() || basePack.viralHooksEn[0];

  return {
    ...basePack,
    id: `yt-pack-${Date.now()}`,
    gameTitle: parsed.isUrl && !fetchedTitle ? basePack.gameTitle : fetchedTitle || parsed.cleanTopic,
    sourceUrl: parsed.isUrl ? input.trim() : undefined,
    videoId: parsed.videoId,
    referenceTitle: fetchedTitle || `${parsed.cleanTopic} — ${basePack.referenceTitle}`,
    channelName: fetchedAuthor || basePack.channelName,
    viralHooksEn: [shortHook, ...basePack.viralHooksEn.slice(0, 3)],
    downloadedAt: Date.now(),
  };
}

export function generateOfflineAiThumbnail(
  pack: YoutubeKnowledgePack,
  opts: {
    language: 'English' | 'Kurdish';
    fontFamily: string;
    customBgSrc?: string;
    customSubjectSrc?: string;
    canvasWidth?: number;
    canvasHeight?: number;
  }
): ThumbnailProject {
  const w = opts.canvasWidth || 1280;
  const h = opts.canvasHeight || 720;
  const now = Date.now();
  const [cBg, cPrimary, cAccent] = pack.colorPalette;
  const isKurdish = opts.language === 'Kurdish';

  const headlineText = isKurdish
    ? pack.viralHooksKu[0] || 'باشترین یاری!'
    : pack.viralHooksEn[0] || 'IMPOSSIBLE WIN!';

  const subText = isKurdish
    ? pack.viralHooksKu[1] || 'تاقیکردنەوەی نوێ'
    : pack.viralHooksEn[1] || 'PRO GAMEPLAY';

  const bgSrc =
    opts.customBgSrc ||
    (pack.genre === 'FPS / Shooter' || pack.genre === 'Battle Royale'
      ? '/src/assets/images/bg_gaming_arena_1797006481905.jpg'
      : buildProceduralBackgroundSvg(
          pack.layoutArchetype === 'vs-clash' ? 'speed-lines' : 'radial-burst',
          cBg,
          cPrimary,
          w,
          h
        ));

  const subjectSrc = opts.customSubjectSrc || '/src/assets/images/subject_creator_shock_1797006482484.jpg';

  const layers: Layer[] = [];

  // 1. Background Layer
  const bgLayer: ImageLayer = {
    id: `ai-bg-${now}`,
    name: `${pack.gameTitle} Arena BG`,
    type: 'image',
    src: bgSrc,
    x: 0,
    y: 0,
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
    adjustments: {
      ...DEFAULT_ADJUSTMENTS,
      contrast: 18,
      saturation: 22,
      vignette: 35,
      lutPreset: pack.genre === 'Horror' ? 'film-noir' : 'mrbeast-pop',
    },
  };
  layers.push(bgLayer);

  // 2. Subject Portrait / Focal Layer
  const subjLayer: ImageLayer = {
    id: `ai-subj-${now}`,
    name: 'Gamer Focal Subject',
    type: 'image',
    src: subjectSrc,
    x: isKurdish ? Math.round(w * 0.05) : Math.round(w * 0.54),
    y: Math.round(h * 0.06),
    width: Math.round(w * 0.42),
    height: Math.round(h * 0.9),
    rotation: 0,
    flipX: isKurdish,
    flipY: false,
    skewX: 0,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
    fit: 'cover',
    maskShape: 'rounded',
    cutoutOutline: {
      enabled: true,
      color: cAccent,
      size: 10,
      glow: 18,
    },
    adjustments: {
      ...DEFAULT_ADJUSTMENTS,
      contrast: 14,
      saturation: 12,
    },
  };
  layers.push(subjLayer);

  // 3. Kicker Pill Backing + Text
  const kickerShape: ShapeLayer = {
    id: `ai-kick-bg-${now}`,
    name: 'Tag Backing',
    type: 'shape',
    shapeKind: 'rounded-rect',
    x: isKurdish ? Math.round(w * 0.52) : Math.round(w * 0.05),
    y: Math.round(h * 0.11),
    width: Math.round(w * 0.34),
    height: Math.round(h * 0.095),
    rotation: 0,
    flipX: false,
    flipY: false,
    skewX: -6,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
    fillColor: cPrimary,
    strokeColor: '#FFFFFF',
    strokeWidth: 3,
    cornerRadius: 12,
    shadowBlur: 12,
    shadowColor: 'rgba(0,0,0,0.7)',
  };
  layers.push(kickerShape);

  const kickerText: TextLayer = {
    id: `ai-kick-txt-${now}`,
    name: 'Sub Hook',
    type: 'text',
    text: subText,
    x: isKurdish ? Math.round(w * 0.53) : Math.round(w * 0.06),
    y: Math.round(h * 0.125),
    width: Math.round(w * 0.32),
    height: Math.round(h * 0.08),
    rotation: 0,
    flipX: false,
    flipY: false,
    skewX: 0,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
    fontFamily: opts.fontFamily,
    fontWeight: 900,
    fontSize: Math.round(h * 0.052),
    color: '#FFFFFF',
    useGradient: false,
    gradientColors: ['#FFFFFF', '#E2E8F0'],
    strokeColor: '#000000',
    strokeWidth: 4,
    stroke2Color: cPrimary,
    stroke2Width: 0,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 6,
    shadowOffsetX: 0,
    shadowOffsetY: 3,
    glowColor: '#FFFFFF',
    glowBlur: 0,
    extrudeDepth: 0,
    extrudeColor: '#000000',
    letterSpacing: isKurdish ? 0 : 1,
    lineHeight: 1.1,
    curveRadius: 0,
    align: 'center',
    uppercase: !isKurdish,
    rtl: isKurdish,
    presetId: 'custom',
  };
  layers.push(kickerText);

  // 4. Primary Viral Gaming Headline
  const mainHeadline: TextLayer = {
    id: `ai-head-${now}`,
    name: 'AI Viral Headline',
    type: 'text',
    text: headlineText,
    x: isKurdish ? Math.round(w * 0.48) : Math.round(w * 0.05),
    y: Math.round(h * 0.27),
    width: Math.round(w * 0.48),
    height: Math.round(h * 0.38),
    rotation: isKurdish ? 2 : -3,
    flipX: false,
    flipY: false,
    skewX: 0,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
    fontFamily: opts.fontFamily,
    fontWeight: 900,
    fontSize: Math.round(h * 0.145),
    color: cAccent,
    useGradient: true,
    gradientColors: ['#FFFFFF', cAccent],
    strokeColor: '#000000',
    strokeWidth: 12,
    stroke2Color: cPrimary,
    stroke2Width: 4,
    shadowColor: 'rgba(0,0,0,0.9)',
    shadowBlur: 18,
    shadowOffsetX: 0,
    shadowOffsetY: 10,
    glowColor: cAccent,
    glowBlur: 12,
    extrudeDepth: 8,
    extrudeColor: '#090D16',
    letterSpacing: isKurdish ? 0 : 1,
    lineHeight: 1.08,
    curveRadius: 0,
    align: isKurdish ? 'right' : 'left',
    uppercase: !isKurdish,
    rtl: isKurdish,
    presetId: 'viral-yellow',
  };
  layers.push(mainHeadline);

  // 5. Directional Arrow + Fire Sticker
  const arrow: ShapeLayer = {
    id: `ai-arrow-${now}`,
    name: 'Focus Arrow',
    type: 'shape',
    shapeKind: 'arrow-curved',
    x: isKurdish ? Math.round(w * 0.42) : Math.round(w * 0.34),
    y: Math.round(h * 0.64),
    width: Math.round(w * 0.17),
    height: Math.round(h * 0.18),
    rotation: isKurdish ? 170 : -15,
    flipX: false,
    flipY: false,
    skewX: 0,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
    fillColor: cPrimary,
    strokeColor: '#FFFFFF',
    strokeWidth: 5,
    cornerRadius: 12,
    shadowBlur: 16,
    shadowColor: 'rgba(0,0,0,0.8)',
  };
  layers.push(arrow);

  const badge: StickerLayer = {
    id: `ai-stk-${now}`,
    name: 'Gaming Energy Badge',
    type: 'sticker',
    stickerId: 'stk-fire',
    glyph: pack.genre === 'Horror' ? '💀' : pack.genre === 'Esports' ? '🏆' : '🔥',
    label: 'Energy',
    accentColor: cAccent,
    style: 'emoji',
    x: isKurdish ? Math.round(w * 0.82) : Math.round(w * 0.06),
    y: Math.round(h * 0.68),
    width: Math.round(w * 0.1),
    height: Math.round(w * 0.18),
    rotation: -8,
    flipX: false,
    flipY: false,
    skewX: 0,
    skewY: 0,
    opacity: 1,
    blendMode: 'source-over',
    visible: true,
    locked: false,
  };
  layers.push(badge);

  return {
    id: `proj-ai-${now}`,
    name: `AI: ${pack.gameTitle}`,
    folder: 'Offline AI Generated',
    niche: pack.genre,
    favorite: false,
    canvasWidth: w,
    canvasHeight: h,
    backgroundColor: cBg,
    layers,
    variants: [],
    calendarStatus: 'drafting',
    seoTitle: pack.referenceTitle,
    seoDescription: `Generated offline from YouTube Gaming Pack (${pack.gameTitle}).`,
    seoTags: pack.tags,
    channelName: pack.channelName,
    durationBadge: '10:42',
    updatedAt: now,
    createdAt: now,
  };
}
