import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Edit3,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { CANVAS_PRESETS, NICHES } from '../core/catalog';
import { analyzeThumbnailCtr } from '../core/ctrAnalyzer';
import { LanguagePack } from '../core/i18n';
import { NicheCategory, ThumbnailProject } from '../core/types';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface ProjectsDashboardProps {
  projects: ThumbnailProject[];
  lang: LanguagePack;
  defaultWidth: number;
  defaultHeight: number;
  onOpenProject: (projectId: string) => void;
  onCreateProject: (opts: {
    name: string;
    width: number;
    height: number;
    niche: NicheCategory;
    folder: string;
  }) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRenameProject: (projectId: string, name: string) => void;
  onToggleFavorite: (projectId: string) => void;
  onImportProjectJson: (project: ThumbnailProject) => void;
  onOpenQuickMode: () => void;
  onOpenOfflineAi: () => void;
  onBrowseTemplates: () => void;
}

export const ProjectsDashboard: React.FC<ProjectsDashboardProps> = ({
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
  onOpenQuickMode,
  onOpenOfflineAi,
  onBrowseTemplates,
}) => {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'ctr'>('updated');
  const [showNewModal, setShowNewModal] = useState(false);

  const [newName, setNewName] = useState('Untitled Gaming Thumbnail');
  const [newNiche, setNewNiche] = useState<NicheCategory>('FPS / Shooter');
  const [newFolder, setNewFolder] = useState('Gaming');
  const [presetId, setPresetId] = useState('yt-720');
  const [customW, setCustomW] = useState(defaultWidth);
  const [customH, setCustomH] = useState(defaultHeight);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const folders = useMemo(() => {
    const set = new Set<string>(['Gaming']);
    projects.forEach((p) => {
      if (p.folder) set.add(p.folder);
    });
    return Array.from(set);
  }, [projects]);

  const ctrById = useMemo(() => {
    const map = new Map<string, number>();
    projects.forEach((p) => {
      map.set(p.id, analyzeThumbnailCtr(p).overallScore);
    });
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (onlyFavorites && !p.favorite) return false;
        if (folderFilter !== 'ALL' && p.folder !== folderFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.niche.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'ctr') return (ctrById.get(b.id) || 0) - (ctrById.get(a.id) || 0);
        return b.updatedAt - a.updatedAt;
      });
  }, [projects, onlyFavorites, folderFilter, search, sortBy, ctrById]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = CANVAS_PRESETS.find((c) => c.id === presetId);
    const w = presetId === 'custom' ? Math.max(320, customW) : preset?.width || 1280;
    const h = presetId === 'custom' ? Math.max(320, customH) : preset?.height || 720;
    onCreateProject({
      name: newName.trim() || 'Untitled Gaming Thumbnail',
      width: w,
      height: h,
      niche: newNiche,
      folder: newFolder.trim() || 'Gaming',
    });
    setShowNewModal(false);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ThumbnailProject;
      if (parsed && Array.isArray(parsed.layers) && parsed.canvasWidth) {
        onImportProjectJson({
          ...parsed,
          id: `proj-${Date.now()}`,
          name: `${parsed.name || 'Imported'} (Copy)`,
          updatedAt: Date.now(),
          createdAt: Date.now(),
        });
      }
    } catch {
      // Ignore malformed files
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      {/* Studio Workspace Header */}
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Gaming Thumbnail Workspace
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {projects.length} local gaming projects · 100% offline auto-save & YouTube AI generator
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.ytt"
            className="hidden"
            onChange={handleImportFile}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141820] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Import .YTT
          </button>
          <button
            type="button"
            onClick={onOpenOfflineAi}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Offline AI Generator
          </button>
          <button
            type="button"
            onClick={onOpenQuickMode}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141820] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            {lang.strings.quickMode}
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {lang.strings.newThumbnail}
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang.strings.searchProjects}
              aria-label={lang.strings.searchProjects}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            aria-label="Filter by folder"
            className="rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="ALL">{lang.strings.allFolders}</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyFavorites
                ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] text-slate-700 dark:text-slate-300'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-amber-400 text-amber-400' : ''}`} />
            {lang.strings.favoritesOnly}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">Sort by</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'ctr')}
            aria-label="Sort projects"
            className="rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#141820] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="updated">Last Modified</option>
            <option value="ctr">Highest CTR Score</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Project Cards Grid */}
      {filtered.length === 0 ? (
        <div className="mt-12 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-[#141820]/60 p-12 text-center">
          <FolderPlus className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            {projects.length === 0 ? 'No saved thumbnails yet' : 'No matching thumbnails'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {projects.length === 0
              ? 'Your workspace is empty. Create a blank canvas, generate one offline with AI, or pick a template.'
              : 'Try clearing your search or filters, or start a new thumbnail.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBrowseTemplates}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Browse Templates
            </button>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Create Blank Canvas
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((proj) => {
            const ctr = ctrById.get(proj.id) || 0;
            const dateStr = new Date(proj.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            return (
              <div
                key={proj.id}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden transition-colors hover:border-slate-400 dark:hover:border-slate-600"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(proj.id)}
                  className="block w-full aspect-video bg-[#0B0E14] relative overflow-hidden text-left"
                  aria-label={`Open ${proj.name} in editor`}
                >
                  <ProjectThumbPreview project={proj} />
                </button>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    {renamingId === proj.id ? (
                      <form
                        className="flex-1 flex items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (renameText.trim()) onRenameProject(proj.id, renameText.trim());
                          setRenamingId(null);
                        }}
                      >
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          autoFocus
                          aria-label="New project name"
                          className="w-full rounded border border-rose-500 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-sm text-slate-900 dark:text-white"
                        />
                        <button
                          type="submit"
                          className="rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="text-left font-semibold text-sm text-slate-900 dark:text-white hover:text-rose-500 truncate flex-1"
                      >
                        {proj.name}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(proj.id)}
                      aria-label={`Favorite ${proj.name}`}
                      className="p-1 text-slate-400 hover:text-amber-400 shrink-0"
                    >
                      <Star className={`w-4 h-4 ${proj.favorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>
                  </div>

                  {/* Zero-pill clean metadata row */}
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{proj.niche}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {proj.canvasWidth}×{proj.canvasHeight}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>CTR {ctr}/100</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {proj.folder}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(proj.id);
                          setRenameText(proj.name);
                        }}
                        aria-label={`Rename ${proj.name}`}
                        className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(proj.id)}
                        aria-label={`Duplicate ${proj.name}`}
                        className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        aria-label={`Delete ${proj.name}`}
                        className="p-1.5 rounded text-slate-500 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Canvas Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create New Thumbnail</h2>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Canvas Resolution Preset
                </label>
                <select
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {CANVAS_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Custom Dimensions</option>
                </select>
              </div>

              {presetId === 'custom' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Width (px)</label>
                    <input
                      type="number"
                      min={320}
                      max={4096}
                      value={customW}
                      onChange={(e) => setCustomW(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Height (px)</label>
                    <input
                      type="number"
                      min={320}
                      max={4096}
                      value={customH}
                      onChange={(e) => setCustomH(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Niche
                  </label>
                  <select
                    value={newNiche}
                    onChange={(e) => setNewNiche(e.target.value as NicheCategory)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {NICHES.filter((n) => n !== 'All').map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Folder
                  </label>
                  <input
                    type="text"
                    value={newFolder}
                    onChange={(e) => setNewFolder(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Open in Studio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
