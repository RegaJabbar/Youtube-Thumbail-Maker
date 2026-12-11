import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  isUsingIdbOnly,
  loadCrashRecoverySnapshot,
  loadProjects,
  removeCrashRecoveryIfMatches,
  resetAllStudioData,
  saveCrashRecoverySnapshot,
  saveProjects,
} from './storage.ts';

function installMockLocalStorage(opts?: { maxBytes?: number }) {
  const store = new Map<string, string>();
  const mock = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      if (opts?.maxBytes && key === 'ytt_maker_gaming_projects_v010' && value.length > opts.maxBytes) {
        throw new Error('QuotaExceededError');
      }
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
  return store;
}

describe('storage persistence and deletion', () => {
  beforeEach(() => {
    installMockLocalStorage();
  });

  it('seeds initial projects only once on first launch', () => {
    const initial = loadProjects();
    assert.ok(initial.length > 0, 'Expected starter projects on fresh install');
    assert.equal(localStorage.getItem('ytt_maker_gaming_initialized_v010'), '1');
  });

  it('keeps deleted projects deleted even when deleting the very last project', () => {
    const initial = loadProjects();
    assert.ok(initial.length >= 1);

    // Delete every project until 0 remain
    saveProjects([]);
    const reloaded = loadProjects();
    assert.equal(reloaded.length, 0, 'Empty project list must stay empty after reload');
  });

  it('deletes the most recently modified project cleanly', () => {
    const initial = loadProjects();
    const sorted = [...initial].sort((a, b) => b.updatedAt - a.updatedAt);
    const lastModified = sorted[0];

    const remaining = sorted.filter((p) => p.id !== lastModified.id);
    saveProjects(remaining);

    const reloaded = loadProjects();
    assert.equal(reloaded.some((p) => p.id === lastModified.id), false);
    assert.equal(reloaded.length, initial.length - 1);
  });

  it('removes crash recovery snapshot only when projectId matches', () => {
    const initial = loadProjects();
    const target = initial[0];
    saveCrashRecoverySnapshot(target);
    assert.equal(loadCrashRecoverySnapshot()?.projectId, target.id);

    removeCrashRecoveryIfMatches('other-id');
    assert.equal(loadCrashRecoverySnapshot()?.projectId, target.id);

    removeCrashRecoveryIfMatches(target.id);
    assert.equal(loadCrashRecoverySnapshot(), null);
  });

  it('clears stale localStorage projects copy and flags IDB mode when quota is exceeded', () => {
    const store = installMockLocalStorage({ maxBytes: 120 });
    store.set('ytt_maker_gaming_projects_v010', '[{"id":"stale"}]');

    const initial = createOversizedProjectSample();
    saveProjects(initial);

    assert.equal(isUsingIdbOnly(), true);
    assert.equal(store.get('ytt_maker_gaming_projects_v010'), undefined);
    assert.deepEqual(loadProjects(), []);
  });

  it('resetAllStudioData re-enables first-launch seed projects', () => {
    loadProjects();
    saveProjects([]);
    assert.equal(loadProjects().length, 0);

    resetAllStudioData();
    const reseeded = loadProjects();
    assert.ok(reseeded.length > 0);
  });
});

function createOversizedProjectSample() {
  return [
    {
      id: 'big-1',
      name: 'Oversized Project '.repeat(20),
      folder: 'Gaming',
      niche: 'FPS / Shooter' as const,
      favorite: false,
      canvasWidth: 1280,
      canvasHeight: 720,
      backgroundColor: '#000000',
      layers: [],
      variants: [],
      calendarDate: '2026-12-11',
      calendarStatus: 'drafting' as const,
      seoTitle: 'Test',
      seoDescription: '',
      seoTags: [],
      channelName: 'Test',
      durationBadge: '10:00',
      updatedAt: Date.now(),
      createdAt: Date.now(),
    },
  ];
}
