import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandAndCalendar } from './components/BrandAndCalendar';
import { CtrSuite } from './components/CtrSuite';
import { ExportModal } from './components/ExportModal';
import { OfflineAiGeneratorModal } from './components/OfflineAiGeneratorModal';
import { ProjectsDashboard } from './components/ProjectsDashboard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuickModeModal } from './components/QuickModeModal';
import { SettingsView } from './components/SettingsModal';
import { StudioEditor } from './components/StudioEditor';
import { TemplatesGallery } from './components/TemplatesGallery';
import { createSeedProjects, StudioTemplate } from './core/catalog';
import {
  loadCustomFonts,
  loadSavedYoutubePacks,
  registerAllSavedCustomFonts,
  registerCustomFontFace,
  saveCustomFonts,
  saveYoutubePacks,
} from './core/customFonts';
import { LANGUAGES } from './core/i18n';
import {
  DEFAULT_BRANDS,
  DEFAULT_SETTINGS,
  hydrateProjectsFromIdb,
  isUsingIdbOnly,
  loadBrands,
  loadProjects,
  loadSettings,
  removeCrashRecoveryIfMatches,
  resetAllStudioData,
  saveBrands,
  saveCrashRecoverySnapshot,
  saveProjects,
  saveSettings,
} from './core/storage';
import {
  AppSettings,
  AppView,
  BrandProfile,
  CustomFontRecord,
  NicheCategory,
  ThumbnailProject,
  YoutubeKnowledgePack,
} from './core/types';
import { BUNDLED_YOUTUBE_GAMING_PACKS } from './core/youtubeGamingDb';

export default function App() {
  const [projects, setProjects] = useState<ThumbnailProject[]>(() => loadProjects());
  const [brands, setBrands] = useState<BrandProfile[]>(() => loadBrands());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>(() => loadCustomFonts());
  const [ytPacks, setYtPacks] = useState<YoutubeKnowledgePack[]>(() =>
    loadSavedYoutubePacks(BUNDLED_YOUTUBE_GAMING_PACKS)
  );

  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'editor';
    }
    return 'projects';
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const loaded = loadProjects();
    return loaded[0]?.id || '';
  });

  const [showQuickMode, setShowQuickMode] = useState(false);
  const [showOfflineAi, setShowOfflineAi] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const lang = LANGUAGES[settings.language] || LANGUAGES.en;

  const hydratingIdbRef = useRef<boolean>(isUsingIdbOnly());

  // Register custom uploaded English/Kurdish FontFace objects & hydrate IDB if overflowed localStorage
  useEffect(() => {
    registerAllSavedCustomFonts();
    hydrateProjectsFromIdb().then((idbProjects) => {
      hydratingIdbRef.current = false;
      if (idbProjects) {
        setProjects(idbProjects);
        setActiveProjectId((curr) => curr || idbProjects[0]?.id || '');
      }
    });
  }, []);

  // Sync dark mode class and RTL direction cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('dir', lang.rtl ? 'rtl' : 'ltr');
    root.setAttribute('lang', lang.code);
  }, [settings.theme, lang]);

  // Persist projects, brands, settings, custom fonts, and YouTube knowledge packs locally
  useEffect(() => {
    if (hydratingIdbRef.current) return;
    saveProjects(projects);
  }, [projects]);

  // Keep activeProjectId pointing to a valid existing project (or '' when empty)
  useEffect(() => {
    if (hydratingIdbRef.current) return;
    if (activeProjectId && !projects.some((p) => p.id === activeProjectId)) {
      setActiveProjectId(projects[0]?.id || '');
    } else if (!activeProjectId && projects.length > 0) {
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  useEffect(() => {
    saveBrands(brands);
  }, [brands]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveCustomFonts(customFonts);
  }, [customFonts]);

  useEffect(() => {
    saveYoutubePacks(ytPacks);
  }, [ytPacks]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  // Periodic crash recovery autosave
  useEffect(() => {
    if (!activeProject) return;
    const timer = window.setInterval(() => {
      saveCrashRecoverySnapshot(activeProject);
    }, settings.autoSaveSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [activeProject, settings.autoSaveSeconds]);

  const handleUpdateProject = useCallback((updated: ThumbnailProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const handleOpenProject = (id: string) => {
    setActiveProjectId(id);
    setView('editor');
  };

  const handleCreateProject = (opts: {
    name: string;
    width: number;
    height: number;
    niche: NicheCategory;
    folder: string;
  }) => {
    const now = Date.now();
    const created: ThumbnailProject = {
      id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: opts.name,
      folder: opts.folder,
      niche: opts.niche,
      favorite: false,
      canvasWidth: opts.width,
      canvasHeight: opts.height,
      backgroundColor: '#0B0E14',
      layers: [],
      variants: [],
      calendarDate: new Date().toISOString().slice(0, 10),
      calendarStatus: 'drafting',
      seoTitle: opts.name,
      seoDescription: '',
      seoTags: [],
      channelName: brands[0]?.channelName || 'Rega Gaming',
      durationBadge: '10:00',
      updatedAt: now,
      createdAt: now,
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setView('editor');
  };

  const handleDuplicateProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    const now = Date.now();
    const copy: ThumbnailProject = {
      ...structuredClone(target),
      id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${target.name} (Copy)`,
      updatedAt: now,
      createdAt: now,
    };
    setProjects((prev) => [copy, ...prev]);
  };

  const handleDeleteProject = (id: string) => {
    hydratingIdbRef.current = false;
    removeCrashRecoveryIfMatches(id);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveProjects(next);
      return next;
    });
  };

  const handleRenameProject = (id: string, name: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name, updatedAt: Date.now() } : p))
    );
  };

  const handleToggleFavorite = (id: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p))
    );
  };

  const handleUseTemplate = (tpl: StudioTemplate) => {
    const now = Date.now();
    const proj: ThumbnailProject = {
      id: `proj-tpl-${now}`,
      name: tpl.name,
      folder: 'From Templates',
      niche: tpl.niche,
      favorite: false,
      canvasWidth: tpl.canvasWidth,
      canvasHeight: tpl.canvasHeight,
      backgroundColor: tpl.backgroundColor,
      backgroundGradient: tpl.backgroundGradient,
      layers: structuredClone(tpl.layers),
      variants: [],
      calendarDate: new Date().toISOString().slice(0, 10),
      calendarStatus: 'drafting',
      seoTitle: tpl.name,
      seoDescription: '',
      seoTags: [tpl.niche.toLowerCase()],
      channelName: brands[0]?.channelName || 'Rega Gaming',
      durationBadge: '11:20',
      updatedAt: now,
      createdAt: now,
    };
    setProjects((prev) => [proj, ...prev]);
    setActiveProjectId(proj.id);
    setView('editor');
  };

  const handleAddCustomFont = async (
    file: File,
    language: CustomFontRecord['language']
  ): Promise<boolean> => {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const family = `Custom_${cleanName.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now().toString(36)}`;
      const record: CustomFontRecord = {
        id: `font-${Date.now()}-${Math.round(Math.random() * 999)}`,
        name: cleanName,
        family: `"${family}", sans-serif`,
        language,
        dataUrl,
        createdAt: Date.now(),
      };
      const loaded = await registerCustomFontFace(record);
      if (!loaded) return false;
      setCustomFonts((prev) => [record, ...prev]);
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteCustomFont = (id: string) => {
    setCustomFonts((prev) => prev.filter((f) => f.id !== id));
  };

  const handleResetAllData = () => {
    resetAllStudioData();
    const seed = createSeedProjects();
    setProjects(seed);
    setBrands(DEFAULT_BRANDS);
    setSettings(DEFAULT_SETTINGS);
    setCustomFonts([]);
    setYtPacks(BUNDLED_YOUTUBE_GAMING_PACKS);
    setActiveProjectId(seed[0].id);
  };

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'projects', label: lang.strings.navProjects },
    { id: 'templates', label: lang.strings.navTemplates },
    { id: 'editor', label: lang.strings.navEditor },
    { id: 'ctr', label: lang.strings.navCtr },
    { id: 'brand', label: lang.strings.navBrand },
    { id: 'settings', label: lang.strings.navSettings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0E14] dark:text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#141820]/95 backdrop-blur px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark + Attached App Icon */}
        <button
          type="button"
          onClick={() => setView('projects')}
          className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <img
            src="/app-icon.png"
            alt="YTT Maker"
            className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
          />
          <span>YTT Maker</span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`py-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                view === item.id
                  ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action (+ optional PWA install button) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => (view === 'editor' ? setShowExportModal(true) : setShowQuickMode(true))}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            {view === 'editor' ? lang.strings.exportBtn : lang.strings.quickMode}
          </button>
        </div>
      </header>

      {/* Mobile Secondary Nav for <768px */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden flex flex-wrap items-center justify-center gap-1 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] px-2 py-1.5"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
              view === item.id
                ? 'bg-rose-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Active Workspace Viewport */}
      <div className="flex-1">
        {view === 'projects' && (
          <ProjectsDashboard
            projects={projects}
            lang={lang}
            defaultWidth={settings.defaultWidth}
            defaultHeight={settings.defaultHeight}
            onOpenProject={handleOpenProject}
            onCreateProject={handleCreateProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onRenameProject={handleRenameProject}
            onToggleFavorite={handleToggleFavorite}
            onImportProjectJson={(imported) => {
              setProjects((prev) => [imported, ...prev]);
              setActiveProjectId(imported.id);
              setView('editor');
            }}
            onOpenQuickMode={() => setShowQuickMode(true)}
            onOpenOfflineAi={() => setShowOfflineAi(true)}
            onBrowseTemplates={() => setView('templates')}
          />
        )}

        {view === 'templates' && (
          <TemplatesGallery lang={lang} onUseTemplate={handleUseTemplate} />
        )}

        {(view === 'editor' || view === 'ctr' || view === 'brand') && !activeProject && (
          <div className="mx-auto max-w-lg px-6 py-20 text-center space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              No Active Thumbnail Project
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create a new canvas, pick a gaming template, or generate one offline with AI.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowOfflineAi(true)}
                className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300"
              >
                Offline AI Generator
              </button>
              <button
                type="button"
                onClick={() => setView('templates')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Browse Templates
              </button>
              <button
                type="button"
                onClick={() => setView('projects')}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Go to Projects
              </button>
            </div>
          </div>
        )}

        {view === 'editor' && activeProject && (
          <StudioEditor
            project={activeProject}
            lang={lang}
            customFonts={customFonts}
            showGrid={settings.showGrid}
            snapToGrid={settings.snapToGrid}
            showRulers={settings.showRulers}
            showSafeZones={settings.showSafeZones}
            onUpdateProject={handleUpdateProject}
            onToggleSetting={(key) =>
              setSettings((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onAddCustomFont={handleAddCustomFont}
            onOpenCtr={() => setView('ctr')}
            onOpenOfflineAi={() => setShowOfflineAi(true)}
          />
        )}

        {view === 'ctr' && activeProject && (
          <CtrSuite
            project={activeProject}
            lang={lang}
            onUpdateProject={handleUpdateProject}
          />
        )}

        {view === 'brand' && activeProject && (
          <BrandAndCalendar
            brands={brands}
            projects={projects}
            activeProject={activeProject}
            lang={lang}
            onUpdateBrands={setBrands}
            onUpdateProject={handleUpdateProject}
            onOpenProject={handleOpenProject}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            customFonts={customFonts}
            onUpdateSettings={setSettings}
            onAddCustomFont={handleAddCustomFont}
            onDeleteCustomFont={handleDeleteCustomFont}
            onResetAllData={handleResetAllData}
          />
        )}
      </div>

      {/* Modals */}
      {showQuickMode && (
        <QuickModeModal
          onClose={() => setShowQuickMode(false)}
          onCreateQuickProject={(proj) => {
            setProjects((prev) => [proj, ...prev]);
            setActiveProjectId(proj.id);
            setShowQuickMode(false);
            setView('editor');
          }}
        />
      )}

      {showOfflineAi && (
        <OfflineAiGeneratorModal
          packs={ytPacks}
          customFonts={customFonts}
          onSavePacks={setYtPacks}
          onGenerateProject={(proj) => {
            setProjects((prev) => [proj, ...prev]);
            setActiveProjectId(proj.id);
            setShowOfflineAi(false);
            setView('editor');
          }}
          onClose={() => setShowOfflineAi(false)}
        />
      )}

      {showExportModal && activeProject && (
        <ExportModal
          project={activeProject}
          defaultQuality={settings.exportQuality}
          onClose={() => setShowExportModal(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
