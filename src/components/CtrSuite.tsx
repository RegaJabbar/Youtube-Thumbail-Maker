import JSZip from 'jszip';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Monitor,
  Plus,
  Smartphone,
  ThumbsUp,
  Tv,
  Upload,
} from 'lucide-react';
import { analyzeThumbnailCtr, PixelMetrics } from '../core/ctrAnalyzer';
import { LanguagePack } from '../core/i18n';
import { generateOfflineSeoPack } from '../core/offlineGenerator';
import { AbVariant, TextLayer, ThumbnailProject } from '../core/types';
import {
  exportProjectBlob,
  extractPixelMetrics,
  preloadProjectImages,
  renderProjectToCanvas,
} from '../editor/canvasRenderer';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface CtrSuiteProps {
  project: ThumbnailProject;
  lang: LanguagePack;
  onUpdateProject: (updated: ThumbnailProject) => void;
}

export const CtrSuite: React.FC<CtrSuiteProps> = ({ project, lang, onUpdateProject }) => {
  const [subTab, setSubTab] = useState<'score' | 'preview' | 'ab' | 'seo'>('score');
  const [pixelMetrics, setPixelMetrics] = useState<PixelMetrics | undefined>(undefined);
  const [ytSurface, setYtSurface] = useState<'home' | 'search' | 'sidebar' | 'shorts' | 'tv'>('home');
  const [ytTheme, setYtTheme] = useState<'dark' | 'light'>('dark');
  const [competitorImg, setCompetitorImg] = useState<string | null>(null);
  const [seoTopic, setSeoTopic] = useState(project.seoTitle || project.name);
  const [zipBusy, setZipBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const measure = async () => {
      await preloadProjectImages(project);
      if (!active) return;
      const c = document.createElement('canvas');
      renderProjectToCanvas(c, project);
      setPixelMetrics(extractPixelMetrics(c));
    };
    measure();
    return () => {
      active = false;
    };
  }, [project]);

  const analysis = useMemo(
    () => analyzeThumbnailCtr(project, pixelMetrics),
    [project, pixelMetrics]
  );

  const seoPack = useMemo(
    () => generateOfflineSeoPack(seoTopic, project.niche),
    [seoTopic, project.niche]
  );

  const applyQuickFix = (fixAction?: string) => {
    if (!fixAction) return;
    let nextLayers = structuredClone(project.layers);
    if (fixAction === 'boost-text-size') {
      nextLayers = nextLayers.map((l) =>
        l.type === 'text'
          ? { ...l, fontSize: Math.max(l.fontSize, Math.round(project.canvasHeight * 0.145)) }
          : l
      );
    } else if (fixAction === 'add-stroke') {
      nextLayers = nextLayers.map((l) =>
        l.type === 'text'
          ? { ...l, strokeWidth: Math.max(l.strokeWidth, 10), shadowBlur: Math.max(l.shadowBlur, 16) }
          : l
      );
    } else if (fixAction === 'move-out-of-safezone') {
      nextLayers = nextLayers.map((l) =>
        l.type !== 'image' && l.x + l.width > project.canvasWidth * 0.78 && l.y + l.height > project.canvasHeight * 0.8
          ? { ...l, y: Math.max(40, Math.round(project.canvasHeight * 0.62 - l.height)) }
          : l
      );
    } else if (fixAction === 'boost-contrast') {
      nextLayers = nextLayers.map((l) =>
        l.type === 'image'
          ? { ...l, adjustments: { ...l.adjustments, contrast: Math.min(45, l.adjustments.contrast + 20), vignette: Math.max(l.adjustments.vignette, 30) } }
          : l
      );
    }
    onUpdateProject({ ...project, layers: nextLayers, updatedAt: Date.now() });
  };

  const createVariant = () => {
    if (project.variants.length >= 4) return;
    const labels = ['Variant A', 'Variant B', 'Variant C', 'Variant D'];
    const idx = project.variants.length;
    const altColors = ['#FACC15', '#22D3EE', '#EF4444', '#4ADE80'];
    const clonedLayers = structuredClone(project.layers).map((l) => {
      if (l.type === 'text' && l.fontSize >= 70) {
        return {
          ...l,
          color: altColors[idx % altColors.length],
          gradientColors: [altColors[idx % altColors.length], '#FFFFFF'] as [string, string],
        } as TextLayer;
      }
      return l;
    });

    const variant: AbVariant = {
      id: `var-${Date.now()}`,
      label: labels[idx] || `Variant ${idx + 1}`,
      layers: clonedLayers,
      backgroundColor: project.backgroundColor,
      backgroundGradient: project.backgroundGradient,
      votes: 0,
      notes: 'Color/hook variation',
    };
    onUpdateProject({
      ...project,
      variants: [...project.variants, variant],
      updatedAt: Date.now(),
    });
  };

  const voteVariant = (id: string) => {
    onUpdateProject({
      ...project,
      variants: project.variants.map((v) => (v.id === id ? { ...v, votes: v.votes + 1 } : v)),
    });
  };

  const promoteVariant = (variant: AbVariant) => {
    onUpdateProject({
      ...project,
      layers: structuredClone(variant.layers),
      backgroundColor: variant.backgroundColor,
      backgroundGradient: variant.backgroundGradient,
      updatedAt: Date.now(),
    });
  };

  const downloadAbZip = async () => {
    setZipBusy(true);
    try {
      const zip = new JSZip();
      const baseBlob = await exportProjectBlob(
        project,
        'image/jpeg',
        92,
        project.canvasWidth,
        project.canvasHeight,
        false,
        true
      );
      zip.file('primary-thumbnail.jpg', baseBlob.blob);
      for (let i = 0; i < project.variants.length; i++) {
        const v = project.variants[i];
        const vProj: ThumbnailProject = {
          ...project,
          layers: v.layers,
          backgroundColor: v.backgroundColor,
          backgroundGradient: v.backgroundGradient,
        };
        const res = await exportProjectBlob(
          vProj,
          'image/jpeg',
          92,
          project.canvasWidth,
          project.canvasHeight,
          false,
          true
        );
        zip.file(`${v.label.toLowerCase().replace(/\s+/g, '-')}.jpg`, res.blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-ab-variants.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipBusy(false);
    }
  };

  const handleCompetitorUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCompetitorImg(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const downloadSeoTxt = () => {
    const body = [
      `PROJECT: ${project.name}`,
      `CHANNEL: ${project.channelName}`,
      '',
      'RECOMMENDED TITLES:',
      ...seoPack.titles.map((t, i) => `${i + 1}. ${t}`),
      '',
      'DESCRIPTION:',
      seoPack.description,
      '',
      'TAGS:',
      seoPack.tags.join(', '),
    ].join('\n');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-seo.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            CTR Optimization Suite
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Offline pixel analysis, YouTube feed simulator, A/B testing, and packaging SEO for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">{project.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 bg-slate-100 dark:bg-[#141820] p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'score', label: lang.strings.ctrScore },
              { id: 'preview', label: lang.strings.youtubePreview },
              { id: 'ab', label: lang.strings.abTesting },
              { id: 'seo', label: lang.strings.seoAssistant },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                subTab === tab.id
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. CTR Score & Suggestions */}
      {subTab === 'score' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-4">
              <div className="aspect-video rounded-lg overflow-hidden bg-[#0B0E14]">
                <ProjectThumbPreview project={project} showSafeZones />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Calculated Offline CTR Score</div>
                  <div className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {analysis.overallScore} <span className="text-sm font-normal text-slate-500">/ 100</span>
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500 tabular-nums">
                  {project.layers.filter((l) => l.visible).length} active layers
                </div>
              </div>
            </div>

            {/* 168x94 Mobile Feed Readability Check */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-4 flex items-center gap-4">
              <div className="w-[168px] h-[94px] rounded overflow-hidden border border-slate-300 dark:border-slate-700 shrink-0 bg-black">
                <ProjectThumbPreview project={project} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  168×94 Mobile Scale Test
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Actual size inside YouTube mobile suggested sidebar. Verify your main hook reads effortlessly.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {/* Breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                Signal Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    { label: 'Text Readability', val: analysis.breakdown.readability },
                    { label: 'Visual Contrast', val: analysis.breakdown.contrast },
                    { label: 'Subject Composition', val: analysis.breakdown.composition },
                    { label: 'Emotion & Focus', val: analysis.breakdown.emotionAndFocus },
                    { label: 'Clutter Control', val: analysis.breakdown.clutterControl },
                    { label: 'Safe-Zone Clearance', val: analysis.breakdown.safeZoneSafety },
                  ] as const
                ).map((m) => (
                  <div key={m.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 dark:text-slate-300">{m.label}</span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {m.val}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          m.val >= 75 ? 'bg-emerald-500' : m.val >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${m.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Actionable Fix List */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Optimization Suggestions
              </h2>
              <div className="space-y-3">
                {analysis.suggestions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                  >
                    <div className="flex items-start gap-2.5">
                      {s.severity === 'good' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            s.severity === 'high' ? 'text-rose-500' : 'text-amber-500'
                          }`}
                        />
                      )}
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {s.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {s.detail}
                        </div>
                      </div>
                    </div>
                    {s.fixAction && (
                      <button
                        type="button"
                        onClick={() => applyQuickFix(s.fixAction)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                      >
                        Auto-Fix
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. YouTube Preview Simulator */}
      {subTab === 'preview' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'home', label: 'Home Feed', icon: Monitor },
                  { id: 'search', label: 'Search Results', icon: Monitor },
                  { id: 'sidebar', label: 'Suggested Sidebar', icon: Smartphone },
                  { id: 'shorts', label: 'Shorts Shelf', icon: Smartphone },
                  { id: 'tv', label: 'Smart TV', icon: Tv },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setYtSurface(v.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                      ytSurface === v.id
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {v.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setYtTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
              >
                YouTube {ytTheme === 'dark' ? 'Dark' : 'Light'} Mode
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Simulate Listing Metadata
              </h3>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Video Title</label>
                <input
                  type="text"
                  value={project.seoTitle}
                  onChange={(e) => onUpdateProject({ ...project, seoTitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Channel Name</label>
                  <input
                    type="text"
                    value={project.channelName}
                    onChange={(e) => onUpdateProject({ ...project, channelName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Duration Badge</label>
                  <input
                    type="text"
                    value={project.durationBadge}
                    onChange={(e) => onUpdateProject({ ...project, durationBadge: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div
              className={`lg:col-span-8 rounded-xl border p-6 ${
                ytTheme === 'dark'
                  ? 'bg-[#0F0F0F] text-white border-slate-800'
                  : 'bg-white text-[#0F0F0F] border-slate-200'
              }`}
            >
              {ytSurface === 'home' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
                      <ProjectThumbPreview project={project} />
                      <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                        {project.durationBadge || '12:45'}
                      </span>
                    </div>
                    <div className="mt-3 flex gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {project.channelName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold line-clamp-2 leading-snug">
                          {project.seoTitle || project.name}
                        </div>
                        <div
                          className={`mt-1 text-xs ${
                            ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                          }`}
                        >
                          {project.channelName} · 142K views · 3 hours ago
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Neighboring feed comparison card */}
                  <div className="opacity-75">
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-neutral-800">
                      <img
                        src="/src/assets/images/bg_gaming_arena_1797006481905.jpg"
                        alt="Competing gaming feed video"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                        14:20
                      </span>
                    </div>
                    <div className="mt-3 flex gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-600 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold line-clamp-2">
                          Competing Gaming Highlight in Home Feed
                        </div>
                        <div
                          className={`mt-1 text-xs ${
                            ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                          }`}
                        >
                          Esports Benchmarks · 98K views · 1 day ago
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {ytSurface === 'search' && (
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="relative w-full sm:w-80 aspect-video rounded-xl overflow-hidden bg-black shrink-0">
                    <ProjectThumbPreview project={project} />
                    <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {project.durationBadge || '12:45'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-semibold leading-snug">
                      {project.seoTitle || project.name}
                    </div>
                    <div
                      className={`mt-1 text-xs ${
                        ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                      }`}
                    >
                      142K views · 3 hours ago
                    </div>
                    <div className="mt-2.5 flex items-center gap-2 text-xs">
                      <span className="w-6 h-6 rounded-full bg-rose-600 inline-flex items-center justify-center text-[10px] font-bold text-white">
                        {project.channelName.slice(0, 1)}
                      </span>
                      <span>{project.channelName}</span>
                    </div>
                    <p
                      className={`mt-2 text-xs line-clamp-2 ${
                        ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                      }`}
                    >
                      {project.seoDescription || 'Complete breakdown and real-world test results.'}
                    </p>
                  </div>
                </div>
              )}

              {ytSurface === 'sidebar' && (
                <div className="max-w-sm space-y-3">
                  <div className="flex gap-2.5">
                    <div className="relative w-42 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                      <ProjectThumbPreview project={project} />
                      <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                        {project.durationBadge || '12:45'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold line-clamp-2">
                        {project.seoTitle || project.name}
                      </div>
                      <div
                        className={`mt-1 text-[11px] ${
                          ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                        }`}
                      >
                        {project.channelName}
                      </div>
                      <div
                        className={`text-[11px] ${
                          ytTheme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                        }`}
                      >
                        142K views · 3 hours ago
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {ytSurface === 'shorts' && (
                <div className="flex justify-center">
                  <div className="relative w-56 aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-slate-700">
                    <ProjectThumbPreview project={project} />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 text-white">
                      <div className="text-xs font-semibold line-clamp-2">
                        {project.seoTitle || project.name}
                      </div>
                      <div className="text-[11px] text-neutral-300 mt-0.5">142K views</div>
                    </div>
                  </div>
                </div>
              )}

              {ytSurface === 'tv' && (
                <div className="max-w-xl mx-auto">
                  <div className="relative aspect-video rounded-xl overflow-hidden ring-4 ring-white/80 bg-black">
                    <ProjectThumbPreview project={project} />
                    <span className="absolute bottom-3 right-3 rounded bg-black/85 px-2 py-1 text-xs font-semibold text-white tabular-nums">
                      {project.durationBadge || '12:45'}
                    </span>
                  </div>
                  <div className="mt-3 text-lg font-bold">{project.seoTitle || project.name}</div>
                  <div className="text-xs opacity-75">
                    {project.channelName} · 142K views
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. A/B Variant Maker & Competitor Comparison */}
      {subTab === 'ab' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                A/B Variant Comparison ({project.variants.length}/4 Variants)
              </h2>
              <p className="text-xs text-slate-500">
                Create up to 4 color/headline variations, vote locally, or export all variants as a ZIP bundle.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={createVariant}
                disabled={project.variants.length >= 4}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Variant
              </button>
              <button
                type="button"
                onClick={downloadAbZip}
                disabled={zipBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                {zipBusy ? 'Packing ZIP...' : 'Export A/B ZIP'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Primary */}
            <div className="rounded-xl border border-rose-500/60 bg-white dark:bg-[#141820] p-3">
              <div className="aspect-video rounded-lg overflow-hidden bg-black">
                <ProjectThumbPreview project={project} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">Primary (Active)</span>
                <span className="text-slate-500 tabular-nums">
                  CTR {analysis.overallScore}/100
                </span>
              </div>
            </div>

            {project.variants.map((v) => {
              const vProj: ThumbnailProject = {
                ...project,
                layers: v.layers,
                backgroundColor: v.backgroundColor,
                backgroundGradient: v.backgroundGradient,
              };
              const vScore = analyzeThumbnailCtr(vProj).overallScore;
              return (
                <div
                  key={v.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-3"
                >
                  <div className="aspect-video rounded-lg overflow-hidden bg-black">
                    <ProjectThumbPreview project={vProj} />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {v.label}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        CTR {vScore}/100 · {v.votes} votes
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => voteVariant(v.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs hover:border-rose-500"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        Vote
                      </button>
                      <button
                        type="button"
                        onClick={() => promoteVariant(v)}
                        className="rounded bg-slate-900 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-600"
                      >
                        Make Active
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Competitor Comparison */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Side-by-Side Competitor Comparison
                </h3>
                <p className="text-xs text-slate-500">
                  Import a competitor thumbnail locally to compare visual contrast and focal pull.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium cursor-pointer hover:border-rose-500">
                <Upload className="w-3.5 h-3.5" />
                Upload Competitor Thumbnail
                <input type="file" accept="image/*" className="hidden" onChange={handleCompetitorUpload} />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="aspect-video rounded-lg overflow-hidden bg-black">
                <ProjectThumbPreview project={project} />
              </div>
              <div className="aspect-video rounded-lg overflow-hidden border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center bg-slate-50 dark:bg-[#0B0E14]">
                {competitorImg ? (
                  <img
                    src={competitorImg}
                    alt="Competitor thumbnail"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Upload a competitor image to compare</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Offline SEO & Concept Assistant */}
      {subTab === 'seo' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Offline Title, Description & Tags
              </h2>
              <button
                type="button"
                onClick={downloadSeoTxt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <FileText className="w-3.5 h-3.5" />
                Export .TXT
              </button>
            </div>
            <input
              type="text"
              value={seoTopic}
              onChange={(e) => setSeoTopic(e.target.value)}
              placeholder="Enter video subject..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
            />
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">5 High-CTR Title Options</div>
              {seoPack.titles.map((t, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onUpdateProject({ ...project, seoTitle: t })}
                  className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium hover:border-rose-500"
                >
                  {t}
                </button>
              ))}
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">Generated Description</div>
              <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-sans text-slate-700 dark:text-slate-300">
                {seoPack.description}
              </pre>
            </div>
            <div className="text-xs text-slate-500">
              Tags: <span className="text-slate-700 dark:text-slate-300">{seoPack.tags.join(', ')}</span>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              5 Thumbnail Layout & Emotion Concepts
            </h2>
            {seoPack.concepts.map((c, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    0{idx + 1}. {c.title}
                  </span>
                  <div className="flex items-center gap-1">
                    {c.palette.map((hex) => (
                      <span
                        key={hex}
                        className="w-4 h-4 rounded border border-white/20"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{c.focalPoint}</p>
                <div className="text-[11px] text-slate-500">Target Emotion: {c.emotion}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
