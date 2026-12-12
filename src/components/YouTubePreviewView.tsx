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
} from 'lucide-react';
import { GENERATED_MEDIA_ASSETS } from '../core/catalog';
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

interface YouTubePreviewViewProps {
  project: ThumbnailProject;
  lang: LanguagePack;
  onUpdateProject: (updated: ThumbnailProject) => void;
  onBackToStudio: () => void;
}

const REFERENCE_FEED_CARDS = [
  {
    title: 'Burnout Paradise Remastered - Native Android Port Gameplay!',
    channel: 'iMobileGaming',
    views: '48K views · 2 days ago',
    duration: '14:22',
    img: GENERATED_MEDIA_ASSETS[0].src,
  },
  {
    title: 'Cyberpunk 2077 - Gamehub 6.3.2 - Redmagic Astra 2 - 60+ FPS!',
    channel: 'iMobileGaming',
    views: '92K views · 5 days ago',
    duration: '18:05',
    img: GENERATED_MEDIA_ASSETS[2].src,
  },
  {
    title: 'Call Of Duty MW4 - Original Version - Native Android Port!',
    channel: 'iMobileGaming',
    views: '64K views · 1 week ago',
    duration: '11:48',
    img: GENERATED_MEDIA_ASSETS[1].src,
  },
];

export const YouTubePreviewView: React.FC<YouTubePreviewViewProps> = ({
  project,
  lang,
  onUpdateProject,
  onBackToStudio,
}) => {
  const [ytTheme, setYtTheme] = useState<'dark' | 'light'>('dark');
  const [feedMode, setFeedMode] = useState<'channel' | 'mobile'>('channel');
  const [pixelMetrics, setPixelMetrics] = useState<PixelMetrics | undefined>(undefined);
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
          ? { ...l, fontSize: Math.max(l.fontSize, Math.round(project.canvasHeight * 0.14)) }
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
        l.type !== 'image' &&
        l.x + l.width > project.canvasWidth * 0.78 &&
        l.y + l.height > project.canvasHeight * 0.8
          ? { ...l, y: Math.max(40, Math.round(project.canvasHeight * 0.6 - l.height)) }
          : l
      );
    } else if (fixAction === 'boost-contrast') {
      nextLayers = nextLayers.map((l) =>
        l.type === 'image'
          ? {
              ...l,
              adjustments: {
                ...l.adjustments,
                contrast: Math.min(45, l.adjustments.contrast + 18),
                vignette: Math.max(l.adjustments.vignette, 34),
              },
            }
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
          gradientColors: ['#FFFFFF', altColors[idx % altColors.length]] as [string, string],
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
      notes: 'Color hook variant',
    };
    onUpdateProject({
      ...project,
      variants: [...project.variants, variant],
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
      for (const v of project.variants) {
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
      a.download = `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-ab-pack.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang.strings.youtubePreview} &amp; CTR Check
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Test your thumbnail side-by-side inside a realistic YouTube gaming feed, check small mobile legibility, and generate titles.
          </p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-xs shrink-0">
            <button
              type="button"
              onClick={() => setFeedMode('channel')}
              className={`px-3 py-1.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
                feedMode === 'channel' ? 'bg-rose-600 text-white' : ''
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Channel Grid
            </button>
            <button
              type="button"
              onClick={() => setFeedMode('mobile')}
              className={`px-3 py-1.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
                feedMode === 'mobile' ? 'bg-rose-600 text-white' : ''
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mobile 168×94
            </button>
          </div>
          <button
            type="button"
            onClick={() => setYtTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            YouTube: {ytTheme === 'dark' ? 'Dark' : 'Light'}
          </button>
          <button
            type="button"
            onClick={onBackToStudio}
            className="rounded-lg bg-slate-900 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 whitespace-nowrap shrink-0"
          >
            Back to Studio
          </button>
        </div>
      </div>

      {/* Live YouTube Feed Simulator */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          ytTheme === 'dark'
            ? 'bg-[#0F0F0F] border-slate-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Editable Preview Metadata Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-5 mb-5 border-b border-slate-700/30">
          <input
            type="text"
            value={project.seoTitle}
            onChange={(e) => onUpdateProject({ ...project, seoTitle: e.target.value })}
            placeholder="Video Title in YouTube Feed"
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              ytTheme === 'dark' ? 'border-slate-700 bg-[#181818] text-white' : 'border-slate-300 bg-slate-50'
            }`}
          />
          <input
            type="text"
            value={project.channelName}
            onChange={(e) => onUpdateProject({ ...project, channelName: e.target.value })}
            placeholder="Channel Name"
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              ytTheme === 'dark' ? 'border-slate-700 bg-[#181818] text-white' : 'border-slate-300 bg-slate-50'
            }`}
          />
          <input
            type="text"
            value={project.durationBadge}
            onChange={(e) => onUpdateProject({ ...project, durationBadge: e.target.value })}
            placeholder="Duration (e.g. 14:22)"
            className={`rounded-lg border px-3 py-1.5 text-xs font-mono ${
              ytTheme === 'dark' ? 'border-slate-700 bg-[#181818] text-white' : 'border-slate-300 bg-slate-50'
            }`}
          />
        </div>

        {feedMode === 'channel' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Active User Thumbnail Card */}
            <div className="space-y-2">
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black ring-2 ring-rose-500">
                <ProjectThumbPreview project={project} />
                <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  {project.durationBadge || '12:40'}
                </span>
              </div>
              <div className="text-sm font-semibold leading-snug line-clamp-2">
                {project.seoTitle || project.name}
              </div>
              <div className="text-xs opacity-65">
                {project.channelName || 'Rega Gaming'} · Your Live Draft
              </div>
            </div>

            {/* Channel Reference Feed Cards */}
            {REFERENCE_FEED_CARDS.map((card, i) => (
              <div key={i} className="space-y-2 opacity-90">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
                  <img src={card.img} alt={card.title} className="w-full h-full object-cover" />
                  <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                    {card.duration}
                  </span>
                </div>
                <div className="text-sm font-semibold leading-snug line-clamp-2">{card.title}</div>
                <div className="text-xs opacity-65">
                  {card.channel} · {card.views}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="max-w-sm mx-auto space-y-4">
            <div className="flex gap-3 items-start">
              <div className="w-[168px] aspect-video rounded-lg overflow-hidden bg-black relative shrink-0 ring-2 ring-rose-500">
                <ProjectThumbPreview project={project} />
                <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 text-[10px] font-bold text-white">
                  {project.durationBadge || '12:40'}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-semibold leading-snug line-clamp-2">
                  {project.seoTitle || project.name}
                </div>
                <div className="text-[11px] opacity-65">{project.channelName} · Just now</div>
              </div>
            </div>
            {REFERENCE_FEED_CARDS.slice(0, 2).map((c, idx) => (
              <div key={idx} className="flex gap-3 items-start opacity-80">
                <div className="w-[168px] aspect-video rounded-lg overflow-hidden bg-black relative shrink-0">
                  <img src={c.img} alt="" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 text-[10px] font-bold text-white">
                    {c.duration}
                  </span>
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold leading-snug line-clamp-2">{c.title}</div>
                  <div className="text-[11px] opacity-65">{c.views}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Two Columns: CTR Score + 1-Click Fixes | A/B Variants & SEO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CTR Score Breakdown */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Offline CTR Score
              </h2>
              <p className="text-xs text-slate-500">
                Contrast, mobile readability, focal clarity &amp; timestamp safety
              </p>
            </div>
            <div className="text-3xl font-extrabold font-display text-rose-500 tabular-nums">
              {analysis.overallScore}
              <span className="text-xs text-slate-400 font-normal">/100</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {(
              [
                ['Readability', analysis.breakdown.readability],
                ['Contrast', analysis.breakdown.contrast],
                ['Composition', analysis.breakdown.composition],
                ['Hook Energy', analysis.breakdown.emotionAndFocus],
                ['Clean Focus', analysis.breakdown.clutterControl],
                ['Safe Zone', analysis.breakdown.safeZoneSafety],
              ] as const
            ).map(([label, val]) => (
              <div
                key={label}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"
              >
                <div className="flex justify-between text-slate-500">
                  <span>{label}</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">{val}</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-rose-600" style={{ width: `${val}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2">
            {analysis.suggestions.map((s) => (
              <div
                key={s.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs"
              >
                <div className="flex items-start gap-2">
                  {s.severity === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{s.title}</div>
                    <div className="text-slate-500 mt-0.5">{s.detail}</div>
                  </div>
                </div>
                {s.fixAction && (
                  <button
                    type="button"
                    onClick={() => applyQuickFix(s.fixAction)}
                    className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 shrink-0"
                  >
                    Auto-Fix
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* A/B Variants & Offline Title/SEO */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                A/B Color Variants ({project.variants.length}/4)
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={zipBusy}
                  onClick={downloadAbZip}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  {zipBusy ? 'Packing...' : 'ZIP All'}
                </button>
                <button
                  type="button"
                  disabled={project.variants.length >= 4}
                  onClick={createVariant}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Variant
                </button>
              </div>
            </div>

            {project.variants.length === 0 ? (
              <p className="text-xs text-slate-500">
                Generate quick color hook variants to compare side-by-side or export together as a YouTube A/B test ZIP.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {project.variants.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 space-y-2"
                  >
                    <div className="aspect-video rounded overflow-hidden bg-black">
                      <ProjectThumbPreview
                        project={{
                          ...project,
                          layers: v.layers,
                          backgroundColor: v.backgroundColor,
                          backgroundGradient: v.backgroundGradient,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{v.label}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject({
                              ...project,
                              variants: project.variants.map((item) =>
                                item.id === v.id ? { ...item, votes: item.votes + 1 } : item
                              ),
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px]"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {v.votes}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject({
                              ...project,
                              layers: structuredClone(v.layers),
                              updatedAt: Date.now(),
                            })
                          }
                          className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-rose-500" />
              Offline Title &amp; Tag Ideas
            </h2>
            <input
              type="text"
              value={seoTopic}
              onChange={(e) => setSeoTopic(e.target.value)}
              placeholder="Video game / topic..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <div className="space-y-1.5">
              {seoPack.titles.slice(0, 3).map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onUpdateProject({ ...project, seoTitle: t })}
                  className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs hover:border-rose-500"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
