import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeThumbnailCtr, contrastRatio, overlapsDurationSafeZone } from './ctrAnalyzer';
import { createSeedProjects } from './catalog';

test('contrastRatio calculates high contrast for white on black', () => {
  const ratio = contrastRatio('#FFFFFF', '#000000');
  assert.ok(ratio > 20, `expected ratio > 20, got ${ratio}`);
});

test('overlapsDurationSafeZone detects bottom-right badge collision', () => {
  const seed = createSeedProjects()[0];
  const collidingLayer = {
    ...seed.layers[1],
    x: 1050,
    y: 600,
    width: 200,
    height: 100,
    visible: true,
  };
  assert.equal(overlapsDurationSafeZone(collidingLayer, 1280, 720), true);

  const safeLayer = {
    ...seed.layers[1],
    x: 60,
    y: 80,
    width: 300,
    height: 100,
    visible: true,
  };
  assert.equal(overlapsDurationSafeZone(safeLayer, 1280, 720), false);
});

test('analyzeThumbnailCtr scores well-designed seed project higher than empty project', () => {
  const seed = createSeedProjects()[0];
  const richResult = analyzeThumbnailCtr(seed, {
    avgLuminance: 110,
    contrastSpread: 58,
    saturationMean: 0.45,
  });
  assert.ok(richResult.overallScore >= 70, `expected score >= 70, got ${richResult.overallScore}`);

  const emptyProject = { ...seed, layers: [] };
  const emptyResult = analyzeThumbnailCtr(emptyProject, {
    avgLuminance: 40,
    contrastSpread: 12,
    saturationMean: 0.1,
  });
  assert.ok(emptyResult.overallScore < richResult.overallScore);
  assert.ok(emptyResult.suggestions.some((s) => s.id === 'no-text'));
});
