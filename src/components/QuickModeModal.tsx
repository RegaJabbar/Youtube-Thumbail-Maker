import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { GENERATED_MEDIA_ASSETS, TEMPLATE_GALLERY } from '../core/catalog';
import { DEFAULT_ADJUSTMENTS, ImageLayer, TextLayer, ThumbnailProject } from '../core/types';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface QuickModeModalProps {
  onClose: () => void;
  onCreateQuickProject: (project: ThumbnailProject) => void;
}

export const QuickModeModal: React.FC<QuickModeModalProps> = ({
  onClose,
  onCreateQuickProject,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [templateIdx, setTemplateIdx] = useState(0);
  const [photoSrc, setPhotoSrc] = useState(GENERATED_MEDIA_ASSETS[1].src);
  const [enableOutline, setEnableOutline] = useState(true);
  const [headline, setHeadline] = useState('0.1% CLUTCH!');

  const buildPreviewProject = (): ThumbnailProject => {
    const tpl = TEMPLATE_GALLERY[templateIdx];
    const now = Date.now();
    const layers = structuredClone(tpl.layers).map((l) => {
      if (l.type === 'text' && l.fontSize >= 70) {
        return { ...l, text: headline || 'YOUR HOOK' } as TextLayer;
      }
      if (l.type === 'image' && l.width < tpl.canvasWidth) {
        return {
          ...l,
          src: photoSrc,
          cutoutOutline: { enabled: enableOutline, color: '#FFFFFF', size: 10, glow: 16 },
        } as ImageLayer;
      }
      return l;
    });

    // If template had no secondary portrait layer, add subject cutout on right
    const hasSubject = layers.some((l) => l.type === 'image' && l.width < tpl.canvasWidth);
    if (!hasSubject && photoSrc) {
      layers.splice(1, 0, {
        id: `quick-subj-${now}`,
        name: 'Subject Photo',
        type: 'image',
        src: photoSrc,
        x: tpl.canvasWidth * 0.56,
        y: tpl.canvasHeight * 0.08,
        width: tpl.canvasWidth * 0.4,
        height: tpl.canvasHeight * 0.88,
        rotation: 0,
        flipX: false,
        flipY: false,
        skewX: 0,
        skewY: 0,
        opacity: 1,
        blendMode: 'source-over',
        visible: true,
        locked: false,
        fit: 'cover',
        maskShape: 'rounded',
        cutoutOutline: { enabled: enableOutline, color: '#FFFFFF', size: 10, glow: 16 },
        adjustments: {
          ...DEFAULT_ADJUSTMENTS,
          contrast: 12,
          saturation: 8,
        },
      });
    }

    return {
      id: `proj-quick-${now}`,
      name: headline ? `Quick: ${headline.slice(0, 24)}` : 'Quick Gaming Thumbnail',
      folder: 'Quick Mode',
      niche: tpl.niche,
      favorite: false,
      canvasWidth: tpl.canvasWidth,
      canvasHeight: tpl.canvasHeight,
      backgroundColor: tpl.backgroundColor,
      backgroundGradient: tpl.backgroundGradient,
      layers,
      variants: [],
      calendarStatus: 'drafting',
      seoTitle: headline,
      seoDescription: '',
      seoTags: [],
      channelName: 'Rega Gaming',
      durationBadge: '10:24',
      updatedAt: now,
      createdAt: now,
    };
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoSrc(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const preview = buildPreviewProject();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Quick 3-Tap Thumbnail Mode
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step {step} of 3 · Pick layout, drop photo, type hook
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Mode"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          <div className="aspect-video rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B0E14]">
            <ProjectThumbPreview project={preview} />
          </div>

          <div className="flex flex-col justify-between gap-4">
            {step === 1 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  1. Pick Base Style
                </h3>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {TEMPLATE_GALLERY.slice(0, 8).map((tpl, idx) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateIdx(idx)}
                      className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                        templateIdx === idx
                          ? 'border-rose-600 bg-rose-600/10 text-rose-500 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="truncate">{tpl.name}</div>
                      <div className="text-[11px] text-slate-500">{tpl.niche}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  2. Drop Subject Photo
                </h3>
                <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-4 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer hover:border-rose-500">
                  <Upload className="w-4 h-4" />
                  <span>Upload Image from Device</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {GENERATED_MEDIA_ASSETS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPhotoSrc(m.src)}
                      className={`aspect-square rounded overflow-hidden border-2 ${
                        photoSrc === m.src ? 'border-rose-600' : 'border-transparent'
                      }`}
                    >
                      <img src={m.src} alt={m.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
                  <input
                    type="checkbox"
                    checked={enableOutline}
                    onChange={(e) => setEnableOutline(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  Auto Subject Glow Outline
                </label>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  3. Type Viral Headline
                </h3>
                <textarea
                  rows={3}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-sm font-bold text-slate-900 dark:text-white"
                  placeholder="Enter 2–5 words..."
                />
                <div className="flex flex-wrap gap-1.5">
                  {['0.1% CLUTCH!', '100 DAYS HARDCORE', 'BROKEN META!', 'کلەچی مەحاڵ!'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setHeadline(preset)}
                      className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:border-rose-500"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 disabled:opacity-40"
              >
                Back
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3))}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onCreateQuickProject(preview)}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Open in Studio Editor
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
