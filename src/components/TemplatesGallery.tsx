import React, { useMemo, useState } from 'react';
import { NICHES, StudioTemplate, TEMPLATE_GALLERY } from '../core/catalog';
import { LanguagePack } from '../core/i18n';
import { NicheCategory, ThumbnailProject } from '../core/types';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface TemplatesGalleryProps {
  lang: LanguagePack;
  onUseTemplate: (template: StudioTemplate) => void;
}

export const TemplatesGallery: React.FC<TemplatesGalleryProps> = ({ lang, onUseTemplate }) => {
  const [selectedNiche, setSelectedNiche] = useState<NicheCategory>('All');

  const templates = useMemo(() => {
    if (selectedNiche === 'All') return TEMPLATE_GALLERY;
    return TEMPLATE_GALLERY.filter((t) => t.niche === selectedNiche);
  }, [selectedNiche]);

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Niche Template Gallery
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          12 editable multi-layer templates designed for YouTube click-through clarity
        </p>
      </div>

      {/* Niche Filter Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-[#141820] p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
        {NICHES.map((niche) => (
          <button
            key={niche}
            type="button"
            onClick={() => setSelectedNiche(niche)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              selectedNiche === niche
                ? 'bg-rose-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            {niche}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates.map((tpl) => {
          const previewProject: ThumbnailProject = {
            id: tpl.id,
            name: tpl.name,
            folder: 'Templates',
            niche: tpl.niche,
            favorite: false,
            canvasWidth: tpl.canvasWidth,
            canvasHeight: tpl.canvasHeight,
            backgroundColor: tpl.backgroundColor,
            backgroundGradient: tpl.backgroundGradient,
            layers: tpl.layers,
            variants: [],
            calendarStatus: 'drafting',
            seoTitle: tpl.name,
            seoDescription: '',
            seoTags: [],
            channelName: 'YTT Maker',
            durationBadge: '10:00',
            updatedAt: 0,
            createdAt: 0,
          };

          return (
            <div
              key={tpl.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-[#0B0E14] overflow-hidden">
                <ProjectThumbPreview project={previewProject} />
              </div>
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {tpl.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {tpl.niche} · {tpl.canvasWidth}×{tpl.canvasHeight} · {tpl.layers.length} layers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                >
                  {lang.strings.useTemplate}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
