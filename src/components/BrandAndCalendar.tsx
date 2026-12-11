import JSZip from 'jszip';
import React, { useState } from 'react';
import { Calendar, Layers, Palette, Plus } from 'lucide-react';
import { FONT_CATALOG, TEMPLATE_GALLERY } from '../core/catalog';
import { LanguagePack } from '../core/i18n';
import { BrandProfile, CalendarStatus, TextLayer, ThumbnailProject } from '../core/types';
import { exportProjectBlob } from '../editor/canvasRenderer';

interface BrandAndCalendarProps {
  brands: BrandProfile[];
  projects: ThumbnailProject[];
  activeProject: ThumbnailProject;
  lang: LanguagePack;
  onUpdateBrands: (brands: BrandProfile[]) => void;
  onUpdateProject: (updated: ThumbnailProject) => void;
  onOpenProject: (id: string) => void;
}

export const BrandAndCalendar: React.FC<BrandAndCalendarProps> = ({
  brands,
  projects,
  activeProject,
  lang,
  onUpdateBrands,
  onUpdateProject,
  onOpenProject,
}) => {
  const [subTab, setSubTab] = useState<'brand' | 'calendar' | 'batch'>('brand');
  const [newChannel, setNewChannel] = useState('');
  const [batchTemplateIdx, setBatchTemplateIdx] = useState(0);
  const [batchLines, setBatchLines] = useState('EPISODE 01\nEPISODE 02\nEPISODE 03');
  const [batchBusy, setBatchBusy] = useState(false);

  const addBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannel.trim()) return;
    const brand: BrandProfile = {
      id: `brand-${Date.now()}`,
      channelName: newChannel.trim(),
      handle: `@${newChannel.trim().toLowerCase().replace(/\s+/g, '')}`,
      primaryColor: '#E11D48',
      secondaryColor: '#0F172A',
      accentColor: '#FACC15',
      defaultFont: FONT_CATALOG[0].family,
      watermarkText: newChannel.trim().toUpperCase().slice(0, 12),
      episodePrefix: 'EP #',
      nextEpisodeNumber: 1,
    };
    onUpdateBrands([...brands, brand]);
    setNewChannel('');
  };

  const applyBrandToActive = (brand: BrandProfile) => {
    const updatedLayers = activeProject.layers.map((l) => {
      if (l.type === 'text') {
        return {
          ...l,
          fontFamily: brand.defaultFont,
          color: brand.accentColor,
        } as TextLayer;
      }
      return l;
    });
    // Add or update episode watermark stamp
    const episodeText = `${brand.episodePrefix}${brand.nextEpisodeNumber}`;
    const hasWatermark = updatedLayers.some((l) => l.id === 'brand-watermark');
    if (!hasWatermark) {
      updatedLayers.push({
        id: 'brand-watermark',
        name: `${brand.channelName} Stamp`,
        type: 'text',
        x: activeProject.canvasWidth - 280,
        y: 36,
        width: 240,
        height: 54,
        rotation: 0,
        flipX: false,
        flipY: false,
        skewX: 0,
        skewY: 0,
        opacity: 0.9,
        blendMode: 'source-over',
        visible: true,
        locked: false,
        text: `${brand.watermarkText} · ${episodeText}`,
        fontFamily: brand.defaultFont,
        fontWeight: 800,
        fontSize: 28,
        color: '#FFFFFF',
        useGradient: false,
        gradientColors: ['#FFFFFF', '#E2E8F0'],
        strokeColor: '#000000',
        strokeWidth: 4,
        stroke2Color: brand.primaryColor,
        stroke2Width: 0,
        shadowColor: 'rgba(0,0,0,0.8)',
        shadowBlur: 8,
        shadowOffsetX: 0,
        shadowOffsetY: 3,
        glowColor: brand.primaryColor,
        glowBlur: 0,
        extrudeDepth: 0,
        extrudeColor: '#000000',
        letterSpacing: 1,
        lineHeight: 1.1,
        curveRadius: 0,
        align: 'right',
        uppercase: true,
        rtl: false,
        presetId: 'custom',
      });
    }
    onUpdateProject({
      ...activeProject,
      channelName: brand.channelName,
      layers: updatedLayers,
      updatedAt: Date.now(),
    });
    onUpdateBrands(
      brands.map((b) =>
        b.id === brand.id ? { ...b, nextEpisodeNumber: b.nextEpisodeNumber + 1 } : b
      )
    );
  };

  const runBatchZip = async () => {
    const headlines = batchLines
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (headlines.length === 0) return;
    setBatchBusy(true);
    try {
      const tpl = TEMPLATE_GALLERY[batchTemplateIdx];
      const zip = new JSZip();
      for (let i = 0; i < headlines.length; i++) {
        const line = headlines[i];
        const layers = structuredClone(tpl.layers).map((l) =>
          l.type === 'text' && l.fontSize >= 70 ? { ...l, text: line } : l
        );
        const batchProj: ThumbnailProject = {
          ...activeProject,
          canvasWidth: tpl.canvasWidth,
          canvasHeight: tpl.canvasHeight,
          backgroundColor: tpl.backgroundColor,
          backgroundGradient: tpl.backgroundGradient,
          layers,
        };
        const res = await exportProjectBlob(
          batchProj,
          'image/jpeg',
          92,
          tpl.canvasWidth,
          tpl.canvasHeight,
          false,
          true
        );
        zip.file(`batch-${i + 1}-${line.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`, res.blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ytt-maker-batch-${headlines.length}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Branding Kit, Calendar & Batch
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Channel identity presets, upload schedule tracking, and multi-episode batch exports
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#141820] p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('brand')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'brand' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            {lang.strings.brandKit}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'calendar' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            {lang.strings.contentCalendar}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('batch')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'batch' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {lang.strings.batchGenerator}
          </button>
        </div>
      </div>

      {subTab === 'brand' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addBrand} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              placeholder="New channel profile name..."
              className="w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141820] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Channel Kit
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {brands.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {b.channelName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {b.handle} · Next Series Stamp: {b.episodePrefix}
                      {b.nextEpisodeNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyBrandToActive(b)}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                  >
                    Apply to Current
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">Primary</label>
                    <input
                      type="color"
                      value={b.primaryColor}
                      onChange={(e) =>
                        onUpdateBrands(
                          brands.map((x) => (x.id === b.id ? { ...x, primaryColor: e.target.value } : x))
                        )
                      }
                      className="h-8 w-full rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">Accent Text</label>
                    <input
                      type="color"
                      value={b.accentColor}
                      onChange={(e) =>
                        onUpdateBrands(
                          brands.map((x) => (x.id === b.id ? { ...x, accentColor: e.target.value } : x))
                        )
                      }
                      className="h-8 w-full rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">Next Ep #</label>
                    <input
                      type="number"
                      min={1}
                      value={b.nextEpisodeNumber}
                      onChange={(e) =>
                        onUpdateBrands(
                          brands.map((x) =>
                            x.id === b.id ? { ...x, nextEpisodeNumber: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="h-8 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'calendar' && (
        <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Thumbnail Project</th>
                <th className="py-3 px-4 font-semibold">Channel</th>
                <th className="py-3 px-4 font-semibold">Publish Date</th>
                <th className="py-3 px-4 font-semibold">Workflow Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                    {p.name}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.channelName}</td>
                  <td className="py-3 px-4 tabular-nums">
                    <input
                      type="date"
                      value={p.calendarDate || '2026-12-20'}
                      onChange={(e) => onUpdateProject({ ...p, calendarDate: e.target.value })}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={p.calendarStatus}
                      onChange={(e) =>
                        onUpdateProject({ ...p, calendarStatus: e.target.value as CalendarStatus })
                      }
                      className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-medium"
                    >
                      <option value="idea">Idea</option>
                      <option value="drafting">Drafting</option>
                      <option value="ready">Ready</option>
                      <option value="published">Published</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className="text-rose-600 dark:text-rose-400 font-semibold hover:underline"
                    >
                      Open Editor
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'batch' && (
        <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-6 max-w-2xl space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Batch Thumbnail Series Exporter
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Apply one template across multiple headlines or episode titles and download all YouTube-ready JPGs in a single ZIP.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Base Template
            </label>
            <select
              value={batchTemplateIdx}
              onChange={(e) => setBatchTemplateIdx(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {TEMPLATE_GALLERY.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.name} ({t.niche})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Headlines (One per line)
            </label>
            <textarea
              rows={5}
              value={batchLines}
              onChange={(e) => setBatchLines(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-mono"
            />
          </div>
          <button
            type="button"
            disabled={batchBusy}
            onClick={runBatchZip}
            className="rounded-lg bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {batchBusy ? 'Rendering Batch ZIP...' : 'Render & Download Batch ZIP'}
          </button>
        </div>
      )}
    </div>
  );
};
