import {
  ChecklistLayer,
  DEFAULT_ADJUSTMENTS,
  DeviceFrameLayer,
  GamingBadgeLayer,
  ImageLayer,
  Layer,
  TextLayer,
  ThumbnailProject,
  YoutubeKnowledgePack,
} from './types';

export const BUNDLED_YOUTUBE_GAMING_PACKS: YoutubeKnowledgePack[] = [
  {
    id: 'yt-pack-burnout-port',
    gameTitle: 'Burnout Paradise Remastered',
    genre: 'Racing',
    referenceTitle: 'Burnout Paradise Remastered — Native Android Port Gameplay (60FPS)',
    channelName: 'iMobileGaming',
    viralHooksEn: ['BURNOUT PARADISE', 'SMOOTH GAMEPLAY', 'MAX GRAPHICS', '60FPS ANDROID'],
    viralHooksKu: ['پۆرتی ئەندرۆید!', 'گرافیکی بەرز', '٦٠ FPS خێرا', 'باشترین یاری پێشبڕکێ'],
    colorPalette: ['#0A0D16', '#DC2626', '#FACC15'],
    layoutArchetype: 'vs-clash',
    tags: ['burnout', 'burnout paradise', 'android port', 'switch port', '60fps'],
    avgCtrBenchmark: 10.6,
    downloadedAt: 1797086000000,
  },
  {
    id: 'yt-pack-cod-mw4',
    gameTitle: 'Call Of Duty MW4 / Black Ops 3',
    genre: 'FPS / Shooter',
    referenceTitle: 'Call Of Duty MW4 — Original Version Native Android Port (60FPS)',
    channelName: 'iMobileGaming',
    viralHooksEn: ['CALL OF DUTY MW4', 'HIGH GRAPHICS', '60FPS PORT', 'MULTIPLAYER'],
    viralHooksKu: ['کۆڵ ئۆف دیوتی!', 'گرافیکی بەرز', 'مەلتی پلەیەر', 'پۆرتی فەرمی'],
    colorPalette: ['#0A0D12', '#16A34A', '#FACC15'],
    layoutArchetype: 'clutch-hero',
    tags: ['call of duty', 'cod', 'mw4', 'black ops 3', 'zombies', 'android port'],
    avgCtrBenchmark: 10.4,
    downloadedAt: 1797086000000,
  },
  {
    id: 'yt-pack-cyberpunk-gamehub',
    gameTitle: 'Cyberpunk 2077 (GameHub)',
    genre: 'RPG / Boss',
    referenceTitle: 'Cyberpunk 2077 — GameHub 6.3.2 on Redmagic Astra 2 (60+ FPS)',
    channelName: 'iMobileGaming',
    viralHooksEn: ['CYBERPUNK 2077', '60+ FPS', 'GAMEHUB 6.3', 'FRAME GEN ON'],
    viralHooksKu: ['سایبەرپەنک ٢٠٧٧', 'گەیم هەب ٦٠ FPS', 'ڕێدمەجیک ئەسترا ٢', 'فڕەیم جێن'],
    colorPalette: ['#080C18', '#2563EB', '#FACC15'],
    layoutArchetype: 'boss-spotlight',
    tags: ['cyberpunk', 'gamehub', 'redmagic', 'winlator', 'frame gen', '60fps'],
    avgCtrBenchmark: 11.1,
    downloadedAt: 1797086000000,
  },
  {
    id: 'yt-pack-fifa-fc27',
    gameTitle: 'FIFA 18 / EA FC 27',
    genre: 'Esports',
    referenceTitle: 'FIFA 18 Real Madrid vs Barcelona — GameHub Redmagic Astra 2',
    channelName: 'iMobileGaming',
    viralHooksEn: ['FC 27 MANAGER', 'PC VERSION', '60FPS ANDROID', 'FULL GAME'],
    viralHooksKu: ['فیفا ١٨ مۆبایل', 'ڤێرژنی پیسی', 'مۆدی ڕاهێنەر', 'بە ٦٠ FPS'],
    colorPalette: ['#07140E', '#16A34A', '#FACC15'],
    layoutArchetype: 'vs-clash',
    tags: ['fifa', 'fc 27', 'pes 2018', 'football', 'xbox 360', 'manager mode'],
    avgCtrBenchmark: 9.8,
    downloadedAt: 1797086000000,
  },
  {
    id: 'yt-pack-nms-openworld',
    gameTitle: 'No Man’s Sky',
    genre: 'Battle Royale',
    referenceTitle: 'No Man’s Sky — Native Android Port Open World Gameplay',
    channelName: 'iMobileGaming',
    viralHooksEn: ['NO MAN’S SKY', 'OPEN WORLD', 'NATIVE PORT', 'FULL GAME'],
    viralHooksKu: ['جیهانی کراوە!', 'پۆرتی ئەندرۆید', 'یاری تەواو', 'گەڕان لە بۆشایی'],
    colorPalette: ['#09121F', '#0284C7', '#FACC15'],
    layoutArchetype: 'tier-list',
    tags: ['no mans sky', 'open world', 'native port', 'switch port'],
    avgCtrBenchmark: 9.7,
    downloadedAt: 1797086000000,
  },
  {
    id: 'yt-pack-spiderman-gtavi',
    gameTitle: 'Spider-Man / GTA VI',
    genre: 'Racing',
    referenceTitle: 'The Amazing Spider-Man PC Version — Native Android Port Gameplay',
    channelName: 'iMobileGaming',
    viralHooksEn: ['PC VERSION', 'ON ANDROID', '1 HOUR STORY', '60FPS SMOOTH'],
    viralHooksKu: ['ڤێرژنی پیسی', 'لەسەر ئەندرۆید', 'گیمپلەی ١ کاتژمێر', 'بە تەواوی ساف'],
    colorPalette: ['#0A0D18', '#DC2626', '#FACC15'],
    layoutArchetype: 'clutch-hero',
    tags: ['spider-man', 'gta 6', 'gta vi', 'pc version', 'android port'],
    avgCtrBenchmark: 10.1,
    downloadedAt: 1797086000000,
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
    id: 'yt-pack-valorant',
    gameTitle: 'Valorant Mobile',
    genre: 'FPS / Shooter',
    referenceTitle: 'Valorant Mobile 120FPS — High Graphics Native Android Gameplay',
    channelName: 'Rega Gaming',
    viralHooksEn: ['120FPS PORT', 'RADIANT CLUTCH', 'MAX GRAPHICS', 'IMPOSSIBLE 1V5'],
    viralHooksKu: ['کلەچی مەحاڵ!', 'ڤالۆرانت مۆبایل', '١٢٠ FPS!', 'باشترین ئامانج'],
    colorPalette: ['#090D16', '#EF4444', '#FACC15'],
    layoutArchetype: 'clutch-hero',
    tags: ['valorant', 'radiant', '1v5 clutch', 'fps highlights', 'valorant mobile'],
    avgCtrBenchmark: 9.4,
    downloadedAt: 1797000000000,
  },
];

export function parseYoutubeInput(raw: string): { videoId?: string; cleanTopic: string; isUrl: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { cleanTopic: 'Native Android Port', isUrl: false };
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

function pickSceneForPack(pack: YoutubeKnowledgePack): string {
  if (pack.genre === 'Racing') return '/src/assets/images/scene_racing_highway_1797086507729.jpg';
  if (pack.genre === 'FPS / Shooter') return '/src/assets/images/scene_tactical_shooter_1797086506829.jpg';
  if (pack.genre === 'Esports') return '/src/assets/images/scene_stadium_football_1797086506888.jpg';
  if (pack.genre === 'Battle Royale') return '/src/assets/images/scene_scifi_frozen_world_1797086510050.jpg';
  return '/src/assets/images/scene_cyber_neon_city_1797086506684.jpg';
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

  const rawHeadline = isKurdish
    ? pack.viralHooksKu[0] || 'بۆ ئەندرۆید!'
    : pack.viralHooksEn[0] || pack.gameTitle.toUpperCase();
  const headlineParts = rawHeadline.trim().split(/\s+/);
  const headlineText =
    !isKurdish && rawHeadline.length > 12 && headlineParts.length >= 2 && !rawHeadline.includes('\n')
      ? `${headlineParts.slice(0, Math.ceil(headlineParts.length / 2)).join(' ')}\n${headlineParts
          .slice(Math.ceil(headlineParts.length / 2))
          .join(' ')}`
      : rawHeadline;

  const bottomText = isKurdish
    ? pack.viralHooksKu[1] || '٦٠ FPS · گرافیکی بەرز'
    : `${pack.viralHooksEn[1] || 'SMOOTH GAMEPLAY'} ON ANDROID`;

  const bgSrc = opts.customBgSrc || pickSceneForPack(pack);

  const layers: Layer[] = [];

  // 1. High-contrast Gameplay Scene Backdrop
  const bgLayer: ImageLayer = {
    id: `ai-bg-${now}`,
    name: `${pack.gameTitle} Backdrop`,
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
      contrast: 20,
      saturation: 22,
      vignette: 38,
      lutPreset: 'mrbeast-pop',
    },
  };
  layers.push(bgLayer);

  // 2. Game Masthead Title
  const mainHeadline: TextLayer = {
    id: `ai-head-${now}`,
    name: 'Game Masthead',
    type: 'text',
    text: headlineText,
    x: isKurdish ? Math.round(w * 0.44) : Math.round(w * 0.04),
    y: Math.round(h * 0.055),
    width: Math.round(w * 0.54),
    height: Math.round(h * 0.24),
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
    fontSize: Math.round(h * 0.105),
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
    shadowOffsetY: 8,
    glowColor: cAccent,
    glowBlur: 8,
    extrudeDepth: 7,
    extrudeColor: '#090D16',
    letterSpacing: isKurdish ? 0 : 1,
    lineHeight: 1.06,
    curveRadius: 0,
    align: isKurdish ? 'right' : 'left',
    uppercase: !isKurdish,
    rtl: isKurdish,
    presetId: 'viral-yellow',
  };
  layers.push(mainHeadline);

  // 3. Handheld Showcase OR Custom Subject Cutout
  if (opts.customSubjectSrc) {
    const subjLayer: ImageLayer = {
      id: `ai-subj-${now}`,
      name: 'Gameplay Cutout',
      type: 'image',
      src: opts.customSubjectSrc,
      x: isKurdish ? Math.round(w * 0.04) : Math.round(w * 0.04),
      y: Math.round(h * 0.32),
      width: Math.round(w * 0.42),
      height: Math.round(h * 0.46),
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
      maskShape: 'rounded',
      cutoutOutline: { enabled: true, color: cAccent, size: 8, glow: 14 },
      adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 14, saturation: 12 },
    };
    layers.push(subjLayer);
  } else {
    const devLayer: DeviceFrameLayer = {
      id: `ai-dev-${now}`,
      name: 'Handheld Gameplay Preview',
      type: 'device',
      frameStyle: 'redmagic-tablet',
      screenSrc: bgSrc,
      bezelColor: '#111827',
      glowColor: cPrimary,
      fpsOverlay: '60 FPS',
      x: isKurdish ? Math.round(w * 0.04) : Math.round(w * 0.25),
      y: Math.round(h * 0.25),
      width: Math.round(w * 0.42),
      height: Math.round(h * 0.48),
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
    layers.push(devLayer);
  }

  // 4. Native Port Android Pill Badge
  const androidBadge: GamingBadgeLayer = {
    id: `ai-badge-port-${now}`,
    name: 'Native Port Pill',
    type: 'badge',
    label: isKurdish ? 'پۆرتی ئەندرۆید' : 'NATIVE PORT',
    subLabel: 'ON ANDROID',
    icon: 'android',
    bgColor: '#16A34A',
    bgColorEnd: '#15803D',
    textColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    variant: 'pill',
    x: isKurdish ? Math.round(w * 0.05) : Math.round(w * 0.67),
    y: Math.round(h * 0.055),
    width: Math.round(w * 0.29),
    height: Math.round(h * 0.115),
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
  layers.push(androidBadge);

  // 5. 60FPS Gauge Badge
  const fpsBadge: GamingBadgeLayer = {
    id: `ai-badge-fps-${now}`,
    name: '60FPS Gauge',
    type: 'badge',
    label: '60FPS',
    subLabel: 'MAX GRAPHICS',
    icon: 'fps',
    bgColor: '#0F172A',
    bgColorEnd: '#1E293B',
    textColor: '#FACC15',
    borderColor: '#FACC15',
    variant: 'fps-gauge',
    x: Math.round(w * 0.04),
    y: Math.round(h * 0.45),
    width: Math.round(w * 0.18),
    height: Math.round(h * 0.21),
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
  layers.push(fpsBadge);

  // 6. Spec Checklist Card (Right side, safe-zone clear)
  const checklist: ChecklistLayer = {
    id: `ai-chk-${now}`,
    name: 'Port Checklist',
    type: 'checklist',
    title: isKurdish ? 'تایبەتمەندییەکان' : 'PORT SPECS',
    items: isKurdish
      ? ['بێ کێشە و ساف', '٦٠ FPS جێگیر', 'گرافیکی بەرز']
      : ['Smooth Gameplay', '60FPS Locked', 'High Graphics'],
    bgColor: 'rgba(11, 14, 20, 0.90)',
    checkColor: '#22C55E',
    textColor: '#FFFFFF',
    borderColor: cPrimary,
    x: Math.round(w * 0.69),
    y: Math.round(h * 0.22),
    width: Math.round(w * 0.27),
    height: Math.round(h * 0.38),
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
  layers.push(checklist);

  // 7. Bottom Punch Banner
  const bottomHook: TextLayer = {
    id: `ai-bot-${now}`,
    name: 'Bottom Gameplay Hook',
    type: 'text',
    text: bottomText,
    x: Math.round(w * 0.04),
    y: Math.round(h * 0.8),
    width: Math.round(w * 0.7),
    height: Math.round(h * 0.13),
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
    fontSize: Math.round(h * 0.078),
    color: '#FACC15',
    useGradient: true,
    gradientColors: ['#FEF08A', '#F59E0B'],
    strokeColor: '#000000',
    strokeWidth: 9,
    stroke2Color: '#000000',
    stroke2Width: 0,
    shadowColor: 'rgba(0,0,0,0.9)',
    shadowBlur: 12,
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    glowColor: '#FACC15',
    glowBlur: 0,
    extrudeDepth: 4,
    extrudeColor: '#090D16',
    letterSpacing: isKurdish ? 0 : 1,
    lineHeight: 1.05,
    curveRadius: 0,
    align: isKurdish ? 'right' : 'left',
    uppercase: !isKurdish,
    rtl: isKurdish,
    presetId: 'viral-yellow',
  };
  layers.push(bottomHook);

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
    durationBadge: '14:20',
    updatedAt: now,
    createdAt: now,
  };
}
