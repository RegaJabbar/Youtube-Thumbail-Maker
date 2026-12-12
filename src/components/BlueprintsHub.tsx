import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  FileUp,
  LayoutTemplate,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import { CANVAS_PRESETS, NICHES, StudioTemplate, TEMPLATE_GALLERY } from '../core/catalog';
import { LanguagePack } from '../core/i18n';
import { NicheCategory, ThumbnailProject } from '../core/types';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface BlueprintsHubProps {
  projects: ThumbnailProject[];
  lang: LanguagePack;
  defaultWidth: number;
  defaultHeight: number;
  onOpenProject: (id: string) => void;
  onCreateProject: (opts: {
    name: string;
    width: number;
    height: number;
    niche: NicheCategory;
    folder: string;
  }) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onToggleFavorite: (id: string) => void;
  onImportProjectJson: (proj: ThumbnailProject) => void;
  onUseTemplate: (tpl: StudioTemplate) => void;
  onOpenQuickMode: () => void;
  onOpenOfflineAi: () => void;
}

export const BlueprintsHub: React.FC<BlueprintsHubProps> = ({
  projects,
  lang,
  defaultWidth,
  defaultHeight,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
  onToggleFavorite,
  onImportProjectJson,
  onUseTemplate,
  onOpenQuickMode,
  onOpenOfflineAi,
}) => {
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedNiche, setSelectedNiche] = useState<NicheCategory>('All');
  const [showNewModal, setShowNewModal] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  // New project form
  const [newName, setNewName] = useState('New Gaming Port Thumbnail');
  const [newPresetId, setNewPresetId] = useState('yt-720');
  const [newNiche, setNewNiche] = useState<NicheCategory>('Racing');

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (favoritesOnly && !p.favorite) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.niche.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [projects, search, favoritesOnly]);

  const filteredBlueprints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TEMPLATE_GALLERY.filter((t) => {
      if (selectedNiche !== 'All' && t.niche !== selectedNiche) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.niche.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [selectedNiche, search]);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as ThumbnailProject;
      if (parsed && Array.isArray(parsed.layers)) {
        onImportProjectJson({
          ...parsed,
          id: `proj-import-${Date.now()}`,
          updatedAt: Date.now(),
        });
      }
    } catch {
      // ignore invalid JSON
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = CANVAS_PRESETS.find((c) => c.id === newPresetId);
    onCreateProject({
      name: newName.trim() || 'Untitled Thumbnail',
      width: preset?.width || defaultWidth,
      height: preset?.height || defaultHeight,
      niche: newNiche,
      folder: 'Android Ports',
    });
    setShowNewModal(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-10">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Saved Thumbnails &amp; Channel Blueprints
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your offline gaming projects or remix 12 authentic mobile-port layouts in 1 tap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenOfflineAi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Offline AI Generator
          </button>
          <button
            type="button"
            onClick={onOpenQuickMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-rose-500"
          >
            <Zap className="w-3.5 h-3.5 text-rose-500" />
            {lang.strings.quickMode}
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold cursor-pointer hover:border-rose-500">
            <FileUp className="w-3.5 h-3.5" />
            Import .YTT
            <input type="file" accept=".json,.ytt" className="hidden" onChange={handleImportJson} />
          </label>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang.strings.newThumbnail}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang.strings.searchProjects}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => setFavoritesOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
            favoritesOnly
              ? 'border-amber-500 bg-amber-500/15 text-amber-500'
              : 'border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] text-slate-600 dark:text-slate-300'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          {lang.strings.favoritesOnly}
        </button>
      </div>

      {/* Section 1: Your Saved Thumbnails */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your Saved Projects ({filteredProjects.length})
          </h2>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No saved thumbnails match this view. Start a blank canvas, generate one offline with AI, or remix a channel blueprint below.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProjects.map((project) => (
              <div
                key={project.id}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden flex flex-col hover:border-rose-500/60 transition-colors"
              >
                <div
                  onClick={() => onOpenProject(project.id)}
                  className="aspect-video bg-[#090D16] cursor-pointer overflow-hidden relative"
                >
                  <ProjectThumbPreview project={project} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {renamingId === project.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (renameText.trim()) onRenameProject(project.id, renameText.trim());
                          setRenamingId(null);
                        }}
                      >
                        <input
                          autoFocus
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onBlur={() => {
                            if (renameText.trim()) onRenameProject(project.id, renameText.trim());
                            setRenamingId(null);
                          }}
                          className="w-full rounded border border-rose-500 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                        />
                      </form>
                    ) : (
                      <h3
                        onClick={() => onOpenProject(project.id)}
                        className="text-sm font-bold text-slate-900 dark:text-white truncate cursor-pointer hover:text-rose-500"
                      >
                        {project.name}
                      </h3>
                    )}
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {project.niche} · {project.canvasWidth}×{project.canvasHeight} · {project.layers.length} layers
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Open in Studio
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(project.id)}
                        aria-label={`Favorite ${project.name}`}
                        className={`p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                          project.favorite ? 'text-amber-400' : 'text-slate-400'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(project.id);
                          setRenameText(project.name);
                        }}
                        aria-label={`Rename ${project.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(project.id)}
                        aria-label={`Duplicate ${project.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        aria-label={`Delete ${project.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: 12 @iMobileGaming Channel Blueprints */}
      <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-rose-500" />
            Channel Port Blueprints ({filteredBlueprints.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {NICHES.slice(0, 8).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSelectedNiche(n)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  selectedNiche === n
                    ? 'bg-rose-600 text-white'
                    : 'bg-white dark:bg-[#141820] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBlueprints.map((tpl) => {
            const previewProj: ThumbnailProject = {
              id: tpl.id,
              name: tpl.name,
              folder: 'Blueprints',
              niche: tpl.niche,
              favorite: false,
              canvasWidth: tpl.canvasWidth,
              canvasHeight: tpl.canvasHeight,
              backgroundColor: tpl.backgroundColor,
              backgroundGradient: tpl.backgroundGradient,
              layers: tpl.layers,
              variants: [],
              calendarStatus: 'ready',
              seoTitle: tpl.name,
              seoDescription: '',
              seoTags: [],
              channelName: 'iMobileGaming',
              durationBadge: '12:40',
              updatedAt: 0,
              createdAt: 0,
            };

            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden flex flex-col hover:border-rose-500/60 transition-colors"
              >
                <div
                  onClick={() => onUseTemplate(tpl)}
                  className="aspect-video bg-[#090D16] cursor-pointer overflow-hidden"
                >
                  <ProjectThumbPreview project={previewProj} />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {tpl.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {tpl.niche} · {tpl.canvasWidth}×{tpl.canvasHeight} · {tpl.layers.length} layers
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="rounded-md bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 whitespace-nowrap shrink-0"
                  >
                    Remix
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* New Canvas Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Create Blank Gaming Canvas
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Project Title
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Canvas Resolution
                </label>
                <select
                  value={newPresetId}
                  onChange={(e) => setNewPresetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs"
                >
                  {CANVAS_PRESETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Genre
                </label>
                <select
                  value={newNiche}
                  onChange={(e) => setNewNiche(e.target.value as NicheCategory)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs"
                >
                  {NICHES.filter((n) => n !== 'All').map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Create &amp; Open Studio
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
