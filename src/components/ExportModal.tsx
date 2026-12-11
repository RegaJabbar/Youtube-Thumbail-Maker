import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileJson, Image as ImageIcon, Sparkles, X, Zap } from 'lucide-react';
import { ThumbnailProject } from '../core/types';
import { exportProjectBlob } from '../editor/canvasRenderer';

interface ExportModalProps {
  project: ThumbnailProject;
  defaultQuality: number;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  defaultQuality,
  onClose,
}) => {
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [resolution, setResolution] = useState<'project' | '720' | '1080' | '1440'>('project');
  const [quality, setQuality] = useState(defaultQuality);
  const [under2Mb, setUnder2Mb] = useState(true);
  const [transparentBg, setTransparentBg] = useState(false);
  const [estimatedSize, setEstimatedSize] = useState<{ bytes: number; finalQ: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  const dims = (() => {
    if (resolution === '720') return { w: 1280, h: 720 };
    if (resolution === '1080') return { w: 1920, h: 1080 };
    if (resolution === '1440') return { w: 2560, h: 1440 };
    return { w: project.canvasWidth, h: project.canvasHeight };
  })();

  useEffect(() => {
    let active = true;
    const calc = async () => {
      const res = await exportProjectBlob(
        project,
        format,
        quality,
        dims.w,
        dims.h,
        format === 'image/png' && transparentBg,
        under2Mb
      );
      if (active) setEstimatedSize({ bytes: res.blob.size, finalQ: res.finalQuality });
    };
    calc();
    return () => {
      active = false;
    };
  }, [project, format, quality, dims.w, dims.h, transparentBg, under2Mb]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const quickExport = async (mode: 'yt-jpg' | 'hd-png' | 'transparent-png') => {
    setExporting(true);
    setLastExportMsg(null);
    try {
      const slug = project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'thumbnail';
      if (mode === 'yt-jpg') {
        const res = await exportProjectBlob(
          project,
          'image/jpeg',
          94,
          project.canvasWidth,
          project.canvasHeight,
          false,
          true
        );
        triggerDownload(res.blob, `${slug}-${project.canvasWidth}x${project.canvasHeight}.jpg`);
        setLastExportMsg(
          `Downloaded YouTube JPG (${Math.round(res.blob.size / 1024)} KB · ${res.finalQuality}% quality)`
        );
      } else if (mode === 'hd-png') {
        const res = await exportProjectBlob(project, 'image/png', 100, 1920, 1080, false, false);
        triggerDownload(res.blob, `${slug}-1920x1080.png`);
        setLastExportMsg(`Downloaded Full HD 1920×1080 PNG (${Math.round(res.blob.size / 1024)} KB)`);
      } else {
        const res = await exportProjectBlob(
          project,
          'image/png',
          100,
          project.canvasWidth,
          project.canvasHeight,
          true,
          false
        );
        triggerDownload(res.blob, `${slug}-transparent.png`);
        setLastExportMsg(`Downloaded Transparent Cutout PNG`);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadImage = async () => {
    setExporting(true);
    setLastExportMsg(null);
    try {
      const res = await exportProjectBlob(
        project,
        format,
        quality,
        dims.w,
        dims.h,
        format === 'image/png' && transparentBg,
        under2Mb
      );
      const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
      const slug = project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'thumbnail';
      triggerDownload(res.blob, `${slug}-${dims.w}x${dims.h}.${ext}`);
      setLastExportMsg(`Downloaded ${ext.toUpperCase()} (${Math.round(res.blob.size / 1024)} KB)`);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    triggerDownload(
      blob,
      `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'project'}.ytt`
    );
    setLastExportMsg('Saved layered .YTT project file');
  };

  const kb = estimatedSize ? Math.round(estimatedSize.bytes / 1024) : 0;
  const mb = estimatedSize ? (estimatedSize.bytes / (1024 * 1024)).toFixed(2) : '0.00';
  const isYoutubeCompliant = estimatedSize ? estimatedSize.bytes <= 2 * 1024 * 1024 : true;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Quick & Custom Export
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              1-tap offline rendering for YouTube Gaming uploads
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* 1-Tap Instant Export Cards */}
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Instant 1-Tap Export
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => quickExport('yt-jpg')}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-600 px-2.5 py-3 text-center text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                <span className="text-xs font-bold leading-tight">YouTube JPG</span>
                <span className="text-[10px] opacity-85">&lt;2MB Auto</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => quickExport('hd-png')}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-3 text-center hover:border-rose-500 disabled:opacity-50"
              >
                <ImageIcon className="w-4 h-4 text-sky-500" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">1080p PNG</span>
                <span className="text-[10px] text-slate-500">Lossless HD</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => quickExport('transparent-png')}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-3 text-center hover:border-rose-500 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">Cutout PNG</span>
                <span className="text-[10px] text-slate-500">Transparent</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-3 text-center hover:border-rose-500"
              >
                <FileJson className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">Project .YTT</span>
                <span className="text-[10px] text-slate-500">All Layers</span>
              </button>
            </div>
          </div>

          {lastExportMsg && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
              {lastExportMsg}
            </div>
          )}

          {/* Custom Fine-Tune Controls */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
                >
                  <option value="image/jpeg">JPG (Best for YouTube &lt;2MB)</option>
                  <option value="image/png">PNG (Lossless / Transparent)</option>
                  <option value="image/webp">WEBP (High Efficiency)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Resolution
                </label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as 'project' | '720' | '1080' | '1440')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
                >
                  <option value="project">
                    Canvas Native ({project.canvasWidth}×{project.canvasHeight})
                  </option>
                  <option value="720">1280×720 (HD)</option>
                  <option value="1080">1920×1080 (Full HD)</option>
                  <option value="1440">2560×1440 (2K QHD)</option>
                </select>
              </div>
            </div>

            {format !== 'image/png' && (
              <div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
                  <span>Compression Quality</span>
                  <span className="tabular-nums">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>
            )}

            <div className="space-y-2 pt-1">
              {format !== 'image/png' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={under2Mb}
                    onChange={(e) => setUnder2Mb(e.target.checked)}
                    className="accent-rose-600"
                  />
                  Auto-optimize under 2MB YouTube upload limit
                </label>
              )}
              {format === 'image/png' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                    className="accent-rose-600"
                  />
                  Export Transparent PNG (omit background fill)
                </label>
              )}
            </div>

            {/* Real File Size Readout */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${isYoutubeCompliant ? 'text-emerald-500' : 'text-amber-500'}`}
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {isYoutubeCompliant ? 'YouTube <2MB Compliant' : 'Exceeds 2MB — switch to JPG'}
                </span>
              </div>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {kb < 1024 ? `${kb} KB` : `${mb} MB`}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadImage}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? 'Rendering...' : 'Download Custom Export'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
