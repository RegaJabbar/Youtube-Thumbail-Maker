import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Gamepad2,
  Sparkles,
  Upload,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { FONT_CATALOG, GENERATED_MEDIA_ASSETS } from '../core/catalog';
import { CustomFontRecord, ThumbnailProject, YoutubeKnowledgePack } from '../core/types';
import { gatherYoutubePack, generateOfflineAiThumbnail } from '../core/youtubeGamingDb';
import { ProjectThumbPreview } from './ProjectThumbPreview';

interface OfflineAiGeneratorModalProps {
  packs: YoutubeKnowledgePack[];
  customFonts: CustomFontRecord[];
  onSavePacks: (next: YoutubeKnowledgePack[]) => void;
  onGenerateProject: (project: ThumbnailProject) => void;
  onClose: () => void;
}

export const OfflineAiGeneratorModal: React.FC<OfflineAiGeneratorModalProps> = ({
  packs,
  customFonts,
  onSavePacks,
  onGenerateProject,
  onClose,
}) => {
  const [ytInput, setYtInput] = useState('');
  const [selectedPackId, setSelectedPackId] = useState<string>(packs[0]?.id || '');
  const [language, setLanguage] = useState<'English' | 'Kurdish'>('English');
  const [selectedFont, setSelectedFont] = useState<string>(() => FONT_CATALOG[0].family);
  const [customBgSrc, setCustomBgSrc] = useState<string>('');
  const [customSubjectSrc, setCustomSubjectSrc] = useState<string>('');
  const [harvestBusy, setHarvestBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activePack = useMemo(
    () => packs.find((p) => p.id === selectedPackId) || packs[0],
    [packs, selectedPackId]
  );

  const availableFonts = useMemo(() => {
    const builtIn = FONT_CATALOG.filter((f) =>
      language === 'Kurdish' ? f.lang === 'Kurdish' : f.category === 'Impact' || f.category === 'Condensed' || f.category === 'Futuristic'
    );
    const matchingCustom = customFonts
      .filter((c) => language === 'Kurdish' ? c.language !== 'English' : c.language !== 'Kurdish')
      .map((c) => ({ name: `${c.name} (Custom ${c.language})`, family: c.family }));
    return [...matchingCustom, ...builtIn];
  }, [language, customFonts]);

  const handleLanguageSwitch = (nextLang: 'English' | 'Kurdish') => {
    setLanguage(nextLang);
    const preferred =
      nextLang === 'Kurdish'
        ? customFonts.find((c) => c.language === 'Kurdish')?.family ||
          FONT_CATALOG.find((f) => f.lang === 'Kurdish')?.family ||
          FONT_CATALOG[0].family
        : customFonts.find((c) => c.language === 'English')?.family || FONT_CATALOG[0].family;
    setSelectedFont(preferred);
  };

  const handleGatherPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytInput.trim()) return;
    setHarvestBusy(true);
    setStatusMessage(null);
    try {
      const gathered = await gatherYoutubePack(ytInput);
      const nextPacks = [gathered, ...packs.filter((p) => p.id !== gathered.id)];
      onSavePacks(nextPacks);
      setSelectedPackId(gathered.id);
      setStatusMessage(
        `Gathered & saved "${gathered.gameTitle}" YouTube gaming pack offline (${gathered.viralHooksEn.length + gathered.viralHooksKu.length} viral hooks, tags & palette).`
      );
      setYtInput('');
    } finally {
      setHarvestBusy(false);
    }
  };

  const handleDownloadPackBundle = () => {
    const data = JSON.stringify(packs, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ytt-maker-youtube-gaming-packs.ytt-pack.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded complete offline YouTube Gaming Knowledge Pack (.ytt-pack.json).');
  };

  const handleImportPackBundle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming: YoutubeKnowledgePack[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid = incoming.filter((p) => p && p.gameTitle && Array.isArray(p.viralHooksEn));
      if (valid.length > 0) {
        const merged = [...valid, ...packs.filter((old) => !valid.some((v) => v.id === old.id))];
        onSavePacks(merged);
        setSelectedPackId(valid[0].id);
        setStatusMessage(`Imported ${valid.length} YouTube gaming knowledge pack(s) offline.`);
      }
    } catch {
      setStatusMessage('Invalid .ytt-pack.json file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadImageForAi = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'bg' | 'subject'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'bg') setCustomBgSrc(reader.result);
        else setCustomSubjectSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const previewProject = useMemo(
    () =>
      generateOfflineAiThumbnail(activePack, {
        language,
        fontFamily: selectedFont,
        customBgSrc: customBgSrc || undefined,
        customSubjectSrc: customSubjectSrc || undefined,
      }),
    [activePack, language, selectedFont, customBgSrc, customSubjectSrc]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-500" />
              Offline AI YouTube Gaming Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gather YouTube video & game metadata, download knowledge packs offline, and synthesize layered gaming thumbnails
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Offline AI Generator"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: YouTube Harvester & Knowledge Packs */}
          <div className="lg:col-span-6 space-y-5">
            <form onSubmit={handleGatherPack} className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                1. Gather Info from YouTube URL or Game Topic
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Youtube className="w-4 h-4 text-rose-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    placeholder="Paste YouTube link or game name (e.g. Valorant, PUBG, Minecraft)..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={harvestBusy || !ytInput.trim()}
                  className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {harvestBusy ? 'Gathering...' : 'Gather & Save Offline'}
                </button>
              </div>
            </form>

            {statusMessage && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Download / Import Offline YouTube Knowledge DB */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <WifiOff className="w-3.5 h-3.5 text-emerald-500" />
                  Offline YouTube Gaming Packs ({packs.length} stored locally)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadPackBundle}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:border-rose-500 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    Download DB
                  </button>
                  <label className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium cursor-pointer hover:border-rose-500 whitespace-nowrap shrink-0">
                    <Upload className="w-3 h-3" />
                    Import Pack
                    <input
                      type="file"
                      accept=".json,.ytt-pack.json"
                      className="hidden"
                      onChange={handleImportPackBundle}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {packs.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPackId(pack.id)}
                    className={`text-left rounded-lg border p-2.5 transition-colors ${
                      activePack.id === pack.id
                        ? 'border-rose-600 bg-rose-600/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {pack.gameTitle}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-500 tabular-nums shrink-0">
                        {pack.avgCtrBenchmark}% CTR
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{pack.genre}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Pack Telemetry Details */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5 text-rose-500" />
                Gathered Metadata: {activePack.gameTitle}
              </div>
              <div className="text-slate-600 dark:text-slate-400">
                Reference: <span className="text-slate-900 dark:text-slate-200">{activePack.referenceTitle}</span>
              </div>
              <div className="text-slate-600 dark:text-slate-400">
                Tags: <span className="text-slate-700 dark:text-slate-300">{activePack.tags.join(', ')}</span>
              </div>
            </div>
          </div>

          {/* Right: AI Generator Controls & Live Thumbnail Preview */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B0E14]">
              <ProjectThumbPreview project={previewProject} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  2. Headline Language
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['English', 'Kurdish'] as const).map((langOpt) => (
                    <button
                      key={langOpt}
                      type="button"
                      onClick={() => handleLanguageSwitch(langOpt)}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        language === langOpt
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {langOpt === 'Kurdish' ? 'Kurdish (کوردی)' : 'English'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  3. Font Style ({language})
                </label>
                <select
                  value={selectedFont}
                  onChange={(e) => setSelectedFont(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs"
                >
                  {availableFonts.map((f) => (
                    <option key={f.name} value={f.family}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Custom Photo Overrides */}
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-2.5 px-2 text-xs font-medium cursor-pointer hover:border-rose-500">
                <Upload className="w-3.5 h-3.5" />
                <span>{customBgSrc ? 'Custom BG Set' : 'Custom Scene Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImageForAi(e, 'bg')}
                />
              </label>
              <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-2.5 px-2 text-xs font-medium cursor-pointer hover:border-rose-500">
                <Upload className="w-3.5 h-3.5" />
                <span>{customSubjectSrc ? 'Custom Player Set' : 'Custom Face / Character'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImageForAi(e, 'subject')}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {GENERATED_MEDIA_ASSETS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    m.id === 'media-creator' ? setCustomSubjectSrc(m.src) : setCustomBgSrc(m.src)
                  }
                  className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-800 px-2 py-1 text-[11px] hover:border-rose-500"
                >
                  <img src={m.src} alt="" className="w-4 h-4 rounded object-cover" />
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onGenerateProject(previewProject)}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate & Edit in Studio
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
