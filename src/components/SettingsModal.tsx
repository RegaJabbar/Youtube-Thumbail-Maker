import React, { useState } from 'react';
import {
  HardDrive,
  Keyboard,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { CANVAS_PRESETS, FONT_CATALOG } from '../core/catalog';
import { LANGUAGES } from '../core/i18n';
import { estimateStorageBytes } from '../core/storage';
import { AppSettings, CustomFontRecord, SupportedLanguage } from '../core/types';

interface SettingsViewProps {
  settings: AppSettings;
  customFonts: CustomFontRecord[];
  onUpdateSettings: (next: AppSettings) => void;
  onAddCustomFont: (file: File, language: CustomFontRecord['language']) => Promise<boolean>;
  onDeleteCustomFont: (id: string) => void;
  onResetAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  customFonts,
  onUpdateSettings,
  onAddCustomFont,
  onDeleteCustomFont,
  onResetAllData,
}) => {
  const storageKb = Math.round(estimateStorageBytes() / 1024);
  const [fontLangTag, setFontLangTag] = useState<'English' | 'Kurdish' | 'Universal'>('Kurdish');
  const [fontStatus, setFontStatus] = useState<string | null>(null);

  const handleFontFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    let added = 0;
    for (const file of files) {
      const ok = await onAddCustomFont(file, fontLangTag);
      if (ok) added++;
    }
    setFontStatus(
      added > 0
        ? `Installed ${added} ${fontLangTag} custom font(s) offline.`
        : 'Could not load font file. Use .ttf, .otf, .woff, or .woff2.'
    );
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
      {/* Studio Brand & Creator Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src="/app-icon.png"
            alt="YTT Maker app icon"
            className="w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-700 object-cover shrink-0 shadow-lg"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              YTT Maker · Gaming Thumbnail Studio
            </h1>
            <p className="mt-1 text-sm font-medium text-rose-600 dark:text-rose-400">
              Created by Rega Jabbar · Version 0.1.0
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              100% Offline PWA & Android APK Engine · {FONT_CATALOG.length + customFonts.length} English & Kurdish Fonts Ready
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right">
          <div>Dedicated for Gaming Creators</div>
          <div className="font-mono mt-0.5">com.regajabbar.yttmaker</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Theme & Language */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Appearance & Language (RTL Supported)
          </h2>

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-600 dark:text-slate-300">Studio Theme</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium ${
                  settings.theme === 'dark'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Interface Language
            </label>
            <select
              value={settings.language}
              onChange={(e) =>
                onUpdateSettings({ ...settings, language: e.target.value as SupportedLanguage })
              }
              aria-label="Interface Language"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {Object.values(LANGUAGES).map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name}) {l.rtl ? '— RTL' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom English & Kurdish Fonts Manager */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Type className="w-4 h-4 text-rose-500" />
            Custom Fonts (English & Kurdish .TTF / .OTF)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Import your own English or Kurdish (کوردی) display fonts offline. Saved fonts are immediately selectable inside the Studio Text Engine.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={fontLangTag}
              onChange={(e) =>
                setFontLangTag(e.target.value as 'English' | 'Kurdish' | 'Universal')
              }
              aria-label="Custom font language tag"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs"
            >
              <option value="Kurdish">Kurdish (کوردی)</option>
              <option value="English">English</option>
              <option value="Universal">Universal (Both)</option>
            </select>

            <label className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Import Font File(s)
              <input
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                multiple
                className="hidden"
                onChange={handleFontFileChange}
              />
            </label>
          </div>

          {fontStatus && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400">{fontStatus}</div>
          )}

          {customFonts.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {customFonts.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs"
                >
                  <span style={{ fontFamily: f.family }} className="font-semibold truncate">
                    {f.name} · {f.language}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomFont(f.id)}
                    aria-label={`Remove font ${f.name}`}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Canvas & Export Defaults */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Canvas & Auto-Save Defaults
          </h2>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Default New Canvas Size
            </label>
            <select
              value={`${settings.defaultWidth}x${settings.defaultHeight}`}
              onChange={(e) => {
                const [w, h] = e.target.value.split('x').map(Number);
                onUpdateSettings({ ...settings, defaultWidth: w, defaultHeight: h });
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {CANVAS_PRESETS.map((p) => (
                <option key={p.id} value={`${p.width}x${p.height}`}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
              <span>Auto-Save Interval</span>
              <span className="tabular-nums">{settings.autoSaveSeconds}s</span>
            </div>
            <input
              type="range"
              min={2}
              max={15}
              value={settings.autoSaveSeconds}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoSaveSeconds: Number(e.target.value) })
              }
              className="w-full accent-rose-600"
            />
          </div>
        </div>

        {/* Gesture & Shortcut Cheat-Sheet */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-rose-500" />
            Canvas Gestures & Shortcuts
          </h2>
          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <li className="flex justify-between">
              <span>Move / 8-Handle Resize / Rotate</span>
              <span className="font-mono text-slate-400">Drag layer or handles</span>
            </li>
            <li className="flex justify-between">
              <span>Add Image Fast</span>
              <span className="font-mono text-slate-400">Drag-Drop or Ctrl/Cmd + V</span>
            </li>
            <li className="flex justify-between">
              <span>Nudge Selected Layer</span>
              <span className="font-mono text-slate-400">Arrow Keys (+ Shift 10px)</span>
            </li>
            <li className="flex justify-between">
              <span>Pan / Zoom Viewport</span>
              <span className="font-mono text-slate-400">Alt+Drag / Ctrl+Wheel</span>
            </li>
          </ul>
        </div>

        {/* Offline Privacy & Storage */}
        <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141820] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Offline Storage & Privacy
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            All projects, YouTube knowledge packs, custom fonts, images, and exports are processed locally on your device. Zero cloud uploads required.
          </p>
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <HardDrive className="w-3.5 h-3.5" />
              Local Cache Used
            </span>
            <span className="font-mono tabular-nums font-semibold">{storageKb} KB</span>
          </div>
          <button
            type="button"
            onClick={onResetAllData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/20"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reset Local Studio Data
          </button>
        </div>
      </div>
    </div>
  );
};
