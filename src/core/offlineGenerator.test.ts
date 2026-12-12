import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProceduralBackgroundSvg,
  generateOfflineHeadlines,
  generateOfflineSeoPack,
} from './offlineGenerator';
import { FONT_CATALOG, LUT_PRESETS, TEMPLATE_GALLERY } from './catalog';
import {
  BUNDLED_YOUTUBE_GAMING_PACKS,
  generateOfflineAiThumbnail,
  matchOfflinePackByTopic,
  parseYoutubeInput,
} from './youtubeGamingDb';

test('generateOfflineHeadlines returns English + Kurdish gaming hooks (max 5 words each)', () => {
  const headlines = generateOfflineHeadlines('Valorant Ranked', 'FPS / Shooter', true);
  assert.ok(headlines.length >= 12);
  assert.ok(headlines.some((h) => h.tone === 'Kurdish'));
  for (const h of headlines) {
    const wordCount = h.text.trim().split(/\s+/).length;
    assert.ok(wordCount <= 5, `Headline "${h.text}" exceeded 5 words (${wordCount})`);
  }
});

test('generateOfflineSeoPack returns 5 titles, tags, and 5 gaming layout concepts', () => {
  const pack = generateOfflineSeoPack('Minecraft Hardcore', 'Minecraft');
  assert.equal(pack.titles.length, 5);
  assert.equal(pack.concepts.length, 5);
  assert.ok(pack.tags.length >= 5);
  assert.ok(pack.description.includes('Timestamps:'));
});

test('buildProceduralBackgroundSvg outputs valid data URI SVG', () => {
  const uri = buildProceduralBackgroundSvg('radial-burst', '#090D16', '#E11D48', 1280, 720);
  assert.ok(uri.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(decodeURIComponent(uri).includes('<polygon'));
});

test('catalog includes 110+ fonts with Kurdish fonts, 30+ LUTs, and 12 gaming templates', () => {
  assert.ok(FONT_CATALOG.length >= 110, `Expected 110+ fonts, got ${FONT_CATALOG.length}`);
  assert.ok(FONT_CATALOG.some((f) => f.category === 'Kurdish' && f.lang === 'Kurdish'));
  assert.ok(LUT_PRESETS.length >= 30, `Expected 30+ LUTs, got ${LUT_PRESETS.length}`);
  assert.equal(TEMPLATE_GALLERY.length, 12);
});

test('youtubeGamingDb parses URLs, matches offline packs, and generates EN/KU AI thumbnails', () => {
  const parsed = parseYoutubeInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(parsed.isUrl, true);
  assert.equal(parsed.videoId, 'dQw4w9WgXcQ');

  const mcPack = matchOfflinePackByTopic('100 Days Minecraft Nether');
  assert.equal(mcPack.genre, 'Minecraft');
  assert.ok(BUNDLED_YOUTUBE_GAMING_PACKS.length >= 6);

  const kuProj = generateOfflineAiThumbnail(mcPack, {
    language: 'Kurdish',
    fontFamily: FONT_CATALOG.find((f) => f.lang === 'Kurdish')!.family,
  });
  assert.equal(kuProj.canvasWidth, 1280);
  assert.equal(kuProj.canvasHeight, 720);
  assert.ok(kuProj.layers.some((l) => l.type === 'text' && l.rtl === true));
  assert.ok(kuProj.layers.some((l) => l.type === 'image'));
  assert.ok(kuProj.layers.some((l) => l.type === 'badge'));
  assert.ok(kuProj.layers.some((l) => l.type === 'checklist'));
  assert.ok(kuProj.layers.some((l) => l.type === 'device'));
  assert.ok(TEMPLATE_GALLERY.some((t) => t.layers.some((l) => l.type === 'badge')));
  assert.ok(TEMPLATE_GALLERY.some((t) => t.layers.some((l) => l.type === 'checklist')));
  assert.ok(TEMPLATE_GALLERY.some((t) => t.layers.some((l) => l.type === 'device')));
});
