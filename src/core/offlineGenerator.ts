import { NicheCategory } from './types';

export interface HeadlineSuggestion {
  text: string;
  tone: 'Curiosity' | 'Shock' | 'Urgency' | 'Number' | 'Kurdish';
}

export interface OfflineSeoPack {
  titles: string[];
  description: string;
  tags: string[];
  concepts: Array<{
    title: string;
    focalPoint: string;
    emotion: string;
    palette: [string, string, string];
  }>;
}

function cleanSubject(topic: string): string {
  const trimmed = topic.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'THIS';
  const words = trimmed.split(' ').slice(0, 3);
  return words.join(' ').toUpperCase();
}

export function generateOfflineHeadlines(
  topic: string,
  niche: NicheCategory,
  includeKurdish = true
): HeadlineSuggestion[] {
  const subject = cleanSubject(topic);
  const firstWord = subject.split(' ')[0] || 'THIS';

  const nicheTag: Record<NicheCategory, string> = {
    All: 'GOD MODE',
    'FPS / Shooter': '0.1% AIM',
    'Battle Royale': '38 KILLS',
    Minecraft: '100 DAYS',
    'MOBA / Ranked': '1V9 CARRY',
    'RPG / Boss': 'NO HIT',
    Horror: '3AM CURSED',
    Racing: '999 MPH',
    Esports: 'GRAND FINALS',
    'Setup & Gear': 'PRO SETUP',
    'Patch Notes': 'BROKEN NERF',
    Shorts: 'WAIT FOR IT',
  };

  const candidates: HeadlineSuggestion[] = [
    { text: `${nicheTag[niche]}!`, tone: 'Shock' },
    { text: `DON'T USE ${firstWord}`, tone: 'Urgency' },
    { text: `WHY ${firstWord} BROKE`, tone: 'Curiosity' },
    { text: `100% WIN RATE?`, tone: 'Curiosity' },
    { text: `RANK #1 IN 24H`, tone: 'Number' },
    { text: `IMPOSSIBLE 1V5!`, tone: 'Shock' },
    { text: `NEW META LOADOUT`, tone: 'Urgency' },
    { text: `DAY 1 VS DAY 100`, tone: 'Number' },
    { text: `SECRET OP BUILD`, tone: 'Curiosity' },
    { text: `STOP PLAYING WRONG`, tone: 'Urgency' },
  ];

  if (includeKurdish) {
    candidates.push(
      { text: `بڕوا ناکەیت!`, tone: 'Kurdish' },
      { text: `باشترین یاری!`, tone: 'Kurdish' },
      { text: `کلەچی مەحاڵ!`, tone: 'Kurdish' },
      { text: `پلەی یەکەم!`, tone: 'Kurdish' }
    );
  }

  return candidates.map((item) => ({
    ...item,
    text: item.text.split(/\s+/).slice(0, 5).join(' '),
  }));
}

export function generateOfflineSeoPack(topic: string, niche: NicheCategory): OfflineSeoPack {
  const rawTopic = topic.trim() || `${niche} Gameplay`;
  const cap = rawTopic.charAt(0).toUpperCase() + rawTopic.slice(1);

  const titles = [
    `I Tested the Most Broken ${cap} Loadout (0.1% Clutch)`,
    `100 Days Playing ${cap} Like a Pro — Full Highlights`,
    `Why Everyone Switched to ${cap} After the New Patch`,
    `7 Mistakes Keeping You Stuck in ${cap} Ranked`,
    `${cap}: Impossible Challenge Until I Hit #1`,
  ];

  const description = [
    `Full ${cap} gaming breakdown, best settings, and clutch moments in ${niche}.`,
    '',
    'Timestamps:',
    '00:00 Loadout & Settings',
    `01:30 Early Round ${cap} Strategy`,
    '05:45 Impossible Clutch Moment',
    '09:20 Final Rank & Takeaways',
    '',
    `#${niche.toLowerCase().replace(/[^a-z0-9]+/g, '')} #${rawTopic.toLowerCase().replace(/[^a-z0-9]+/g, '')} #gaming #youtube`,
  ].join('\n');

  const baseTag = rawTopic.toLowerCase();
  const tags = [
    baseTag,
    `${baseTag} gameplay`,
    `${baseTag} highlights`,
    `${baseTag} best settings`,
    `${niche.toLowerCase()} gaming`,
    `${baseTag} pro tips`,
    `${baseTag} clutch`,
    `${baseTag} kurdish gaming`,
  ];

  const concepts: OfflineSeoPack['concepts'] = [
    {
      title: '1v5 Clutch Spotlight',
      focalPoint: `Dramatic arena frame with glowing cutout gamer portrait and 3-word yellow hook`,
      emotion: 'Shock + Hype',
      palette: ['#090D16', '#EF4444', '#FACC15'],
    },
    {
      title: 'VS Split Clash',
      focalPoint: `Diagonal split comparing Old vs New Meta ${cap} with electric lightning divider`,
      emotion: 'Rivalry',
      palette: ['#0B132B', '#22D3EE', '#EF4444'],
    },
    {
      title: '100 Days Survival Counter',
      focalPoint: 'Oversized bold day badge top-left + dramatic boss silhouette center-right',
      emotion: 'Curiosity',
      palette: ['#0B1912', '#22C55E', '#FEF08A'],
    },
    {
      title: 'Nerf / Buff Tier Stamp',
      focalPoint: 'Weapon or character macro close-up with giant red arrow + BROKEN stamp',
      emotion: 'Urgency',
      palette: ['#18181B', '#E11D48', '#FFFFFF'],
    },
    {
      title: '3AM Horror Night Frame',
      focalPoint: 'Dark desaturated vignette with high-contrast eyes/monster highlight circle',
      emotion: 'Fear + Mystery',
      palette: ['#07070A', '#DC2626', '#E2E8F0'],
    },
  ];

  return { titles, description, tags, concepts };
}

export type ProceduralBgStyle =
  | 'radial-burst'
  | 'cyber-grid'
  | 'spotlight-studio'
  | 'halftone-comic'
  | 'speed-lines'
  | 'bokeh-night';

export function buildProceduralBackgroundSvg(
  style: ProceduralBgStyle,
  primary: string,
  secondary: string,
  width = 1280,
  height = 720
): string {
  let shapes = '';
  if (style === 'radial-burst') {
    const cx = width * 0.65;
    const cy = height * 0.5;
    for (let i = 0; i < 24; i += 2) {
      const a1 = (i / 24) * Math.PI * 2;
      const a2 = ((i + 1) / 24) * Math.PI * 2;
      const r = Math.max(width, height) * 1.3;
      const x1 = cx + Math.cos(a1) * r;
      const y1 = cy + Math.sin(a1) * r;
      const x2 = cx + Math.cos(a2) * r;
      const y2 = cy + Math.sin(a2) * r;
      shapes += `<polygon points="${cx},${cy} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="${secondary}" fill-opacity="0.18"/>`;
    }
  } else if (style === 'cyber-grid') {
    for (let x = 0; x <= width; x += 64) {
      shapes += `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${secondary}" stroke-opacity="0.2" stroke-width="1"/>`;
    }
    for (let y = 0; y <= height; y += 64) {
      shapes += `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${secondary}" stroke-opacity="0.2" stroke-width="1"/>`;
    }
  } else if (style === 'speed-lines') {
    const cx = width * 0.5;
    const cy = height * 0.5;
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const r1 = 220 + (i % 3) * 40;
      const r2 = Math.max(width, height);
      shapes += `<line x1="${(cx + Math.cos(angle) * r1).toFixed(1)}" y1="${(cy + Math.sin(angle) * r1).toFixed(1)}" x2="${(cx + Math.cos(angle) * r2).toFixed(1)}" y2="${(cy + Math.sin(angle) * r2).toFixed(1)}" stroke="${secondary}" stroke-opacity="0.3" stroke-width="${i % 2 === 0 ? 4 : 2}"/>`;
    }
  } else if (style === 'halftone-comic') {
    for (let y = 36; y < height; y += 48) {
      for (let x = 36; x < width; x += 48) {
        const r = 4 + ((x + y) % 7);
        shapes += `<circle cx="${x}" cy="${y}" r="${r}" fill="${secondary}" fill-opacity="0.18"/>`;
      }
    }
  } else if (style === 'bokeh-night') {
    for (let i = 0; i < 18; i++) {
      const bx = ((i * 197) % (width - 120)) + 60;
      const by = ((i * 131) % (height - 120)) + 60;
      const br = 28 + (i % 5) * 18;
      shapes += `<circle cx="${bx}" cy="${by}" r="${br}" fill="${secondary}" fill-opacity="0.16"/>`;
    }
  } else {
    shapes = `<ellipse cx="${width * 0.68}" cy="${height * 0.45}" rx="${width * 0.45}" ry="${height * 0.55}" fill="${secondary}" fill-opacity="0.24"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${primary}"/>
        <stop offset="100%" stop-color="#07090E"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>
    ${shapes}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
