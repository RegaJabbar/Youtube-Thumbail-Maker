import { AppSettings, BrandProfile, ThumbnailProject } from './types';
import { createSeedProjects, FONT_CATALOG } from './catalog';

const KEYS = {
  PROJECTS: 'ytt_maker_gaming_projects_v010',
  INITIALIZED: 'ytt_maker_gaming_initialized_v010',
  USE_IDB_ONLY: 'ytt_maker_gaming_use_idb_v010',
  AUTOSAVE: 'ytt_maker_autosave_crash_v010',
  BRANDS: 'ytt_maker_gaming_brands_v010',
  SETTINGS: 'ytt_maker_settings_v010',
};

const IDB_NAME = 'ytt_maker_offline_db';
const IDB_STORE = 'kv';

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

let idbWriteChain: Promise<void> = Promise.resolve();

function idbSet(key: string, value: unknown): Promise<void> {
  idbWriteChain = idbWriteChain.then(async () => {
    const db = await openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  });
  return idbWriteChain;
}

async function idbGet<T>(key: string): Promise<T | null> {
  await idbWriteChain;
  const db = await openIdb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function isUsingIdbOnly(): boolean {
  try {
    return localStorage.getItem(KEYS.USE_IDB_ONLY) === '1';
  } catch {
    return false;
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'en',
  defaultWidth: 1280,
  defaultHeight: 720,
  autoSaveSeconds: 4,
  exportQuality: 92,
  showGrid: false,
  snapToGrid: true,
  showRulers: true,
  showSafeZones: false,
};

export const DEFAULT_BRANDS: BrandProfile[] = [
  {
    id: 'brand-1',
    channelName: 'Rega Gaming',
    handle: '@regagaming',
    primaryColor: '#E11D48',
    secondaryColor: '#090D16',
    accentColor: '#FACC15',
    defaultFont: FONT_CATALOG[0].family,
    watermarkText: 'REGA GAMING',
    episodePrefix: 'MATCH #',
    nextEpisodeNumber: 14,
  },
  {
    id: 'brand-2',
    channelName: 'Kurdish Clutch Lab',
    handle: '@kurdishclutch',
    primaryColor: '#22D3EE',
    secondaryColor: '#090D16',
    accentColor: '#FACC15',
    defaultFont: FONT_CATALOG.find((f) => f.lang === 'Kurdish')?.family || FONT_CATALOG[0].family,
    watermarkText: 'KCL ESPORTS',
    episodePrefix: 'EP #',
    nextEpisodeNumber: 42,
  },
];

export function loadProjects(): ThumbnailProject[] {
  try {
    const initialized = localStorage.getItem(KEYS.INITIALIZED) === '1';
    const useIdbOnly = localStorage.getItem(KEYS.USE_IDB_ONLY) === '1';
    if (useIdbOnly) {
      // IndexedDB hydration will populate immediately after mount
      return [];
    }

    const raw = localStorage.getItem(KEYS.PROJECTS);
    if (!raw) {
      if (initialized) {
        return [];
      }
      const seed = createSeedProjects();
      localStorage.setItem(KEYS.INITIALIZED, '1');
      saveProjects(seed);
      return seed;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (!initialized) localStorage.setItem(KEYS.INITIALIZED, '1');
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

export async function hydrateProjectsFromIdb(): Promise<ThumbnailProject[] | null> {
  try {
    if (localStorage.getItem(KEYS.USE_IDB_ONLY) !== '1') return null;
    const stored = await idbGet<ThumbnailProject[]>(KEYS.PROJECTS);
    return Array.isArray(stored) ? stored : [];
  } catch {
    return null;
  }
}

export function saveProjects(projects: ThumbnailProject[]): void {
  try {
    localStorage.setItem(KEYS.INITIALIZED, '1');
  } catch {
    // ignore
  }

  // Always write full copy to IndexedDB (handles large images cleanly)
  void idbSet(KEYS.PROJECTS, projects);

  try {
    localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
    localStorage.removeItem(KEYS.USE_IDB_ONLY);
  } catch {
    // Quota exceeded on localStorage (e.g. large custom photos):
    // Switch reads to IndexedDB and clear stale localStorage PROJECTS copy so deleted items never reappear!
    try {
      localStorage.removeItem(KEYS.PROJECTS);
      localStorage.setItem(KEYS.USE_IDB_ONLY, '1');
    } catch {
      // ignore
    }
  }
}

export function saveCrashRecoverySnapshot(project: ThumbnailProject): void {
  try {
    localStorage.setItem(
      KEYS.AUTOSAVE,
      JSON.stringify({ projectId: project.id, updatedAt: Date.now(), project })
    );
  } catch {
    // Ignore quota limits on backup snapshot
  }
}

export function removeCrashRecoveryIfMatches(projectId: string): void {
  try {
    const raw = localStorage.getItem(KEYS.AUTOSAVE);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed?.projectId === projectId) {
      localStorage.removeItem(KEYS.AUTOSAVE);
    }
  } catch {
    // ignore
  }
}

export function loadCrashRecoverySnapshot(): { projectId: string; updatedAt: number; project: ThumbnailProject } | null {
  try {
    const raw = localStorage.getItem(KEYS.AUTOSAVE);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadBrands(): BrandProfile[] {
  try {
    const raw = localStorage.getItem(KEYS.BRANDS);
    if (!raw) {
      saveBrands(DEFAULT_BRANDS);
      return DEFAULT_BRANDS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BRANDS;
  } catch {
    return DEFAULT_BRANDS;
  }
}

export function saveBrands(brands: BrandProfile[]): void {
  try {
    localStorage.setItem(KEYS.BRANDS, JSON.stringify(brands));
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) {
      saveSettings(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function estimateStorageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('ytt_maker_')) {
        total += (localStorage.getItem(k)?.length || 0) * 2;
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export function resetAllStudioData(): void {
  try {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    void idbSet(KEYS.PROJECTS, null);
  } catch {
    // ignore
  }
}
