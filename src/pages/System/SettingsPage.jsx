import React, { useState } from 'react';
import {
  Settings,
  Save,
  RotateCcw,
  ShieldCheck,
  Bell,
  Sliders,
  DollarSign,
  Sun,
  Moon,
  Monitor,
  Check,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { NoTechWordmarkEst2022, LocalMechanicalBadge } from '../../assets/logos';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';

export const SettingsPage = () => {
  const { addToast, themeMode, setThemeMode } = useApp();
  const [settings, setSettings] = useState(() => MockService.getSettings());

  const THEME_OPTIONS = [
    {
      id: 'light',
      label: 'Light',
      description: 'Clean bright interface for well-lit workspaces',
      icon: Sun,
      previewClass: 'bg-[#F6F8F5] border-slate-200',
      barClass: 'bg-white border-slate-200/80',
      dotClass: 'bg-[#5A633C]',
    },
    {
      id: 'dark',
      label: 'Dark',
      description: 'Low-glare dark interface for comfortable viewing',
      icon: Moon,
      previewClass: 'bg-[#121417] border-[#2B3037]',
      barClass: 'bg-[#1E2227] border-[#383E47]',
      dotClass: 'bg-[#A4A77E]',
    },
    {
      id: 'system',
      label: 'System Default',
      description: 'Automatically matches your device appearance',
      icon: Monitor,
      previewClass: 'bg-gradient-to-r from-[#F6F8F5] via-[#F6F8F5] to-[#121417] border-slate-300 dark:border-[#383E47]',
      barClass: 'bg-white/80 dark:bg-[#1E2227]/80 border-slate-200/70 dark:border-[#383E47]',
      dotClass: 'bg-[#73784F] dark:bg-[#A4A77E]',
    },
  ];

  const handleSave = (e) => {
    e.preventDefault();
    MockService.updateSettings(settings);
    addToast('Console configuration and brand settings saved!', 'success');
  };

  const handleResetFactory = () => {
    if (window.confirm('Reset all mock data, batches, and approvals to initial demo defaults?')) {
      MockService.resetAll();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        icon={Settings}
        title="Settings"
        subtitle="Console configuration, brand tokens, and regional quota limits."
      />

      <form onSubmit={handleSave} className="space-y-6 text-xs w-full">
        {/* Brand & Wordmark Identity */}
        <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100/90 dark:border-white/5">
            <div>
              <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white">
                Brand & Regulatory Entity Identity
              </h3>
              <p className="text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                Prescribed logos and brand identity assets
              </p>
            </div>
            <NoTechWordmarkEst2022 />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                System Brand Name
              </label>
              <input
                type="text"
                value={settings.brandName}
                onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                Parent Company
              </label>
              <input
                type="text"
                value={settings.parentCompany}
                onChange={(e) => setSettings({ ...settings, parentCompany: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Reservation Fee & Quotas */}
        <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-4">
          <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white">
            Reservation Fees & Regional Quotas
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                Reservation Fee Amount ($)
              </label>
              <input
                type="number"
                value={settings.reservationFeeAmount}
                onChange={(e) => setSettings({ ...settings, reservationFeeAmount: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                NorCal Hub Monthly Quota
              </label>
              <input
                type="number"
                value={settings.regionalHubQuota}
                onChange={(e) => setSettings({ ...settings, regionalHubQuota: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                Assessment Pass Threshold
              </label>
              <input
                type="number"
                value={settings.minPassScoreQuestionnaire}
                onChange={(e) => setSettings({ ...settings, minPassScoreQuestionnaire: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* No-Tech HVAC Compliance Toggles */}
        <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white">
              No-Tech HVAC Compliance Rules
            </h3>
            <LocalMechanicalBadge />
          </div>

          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireCoILocalMechanicalListed}
                onChange={(e) => setSettings({ ...settings, requireCoILocalMechanicalListed: e.target.checked })}
                className="rounded text-[#A4A77E] focus:ring-[#A4A77E] w-4 h-4"
              />
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Require Certificate of Insurance to list No-Tech HVAC Systems before approval
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoDisallowUnregisteredRFID}
                onChange={(e) => setSettings({ ...settings, autoDisallowUnregisteredRFID: e.target.checked })}
                className="rounded text-[#A4A77E] focus:ring-[#A4A77E] w-4 h-4"
              />
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Enforce RFID dual-scan completion before job certificate sign-off
              </span>
            </label>
          </div>
        </div>

        {/* Appearance & Theme */}
        <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100/90 dark:border-white/5 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Appearance &amp; Theme
              </h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                Choose how the dashboard looks for your workspace
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0]">
              Active: {THEME_OPTIONS.find((t) => t.id === themeMode)?.label || 'System Default'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setThemeMode(opt.id);
                    addToast(`Theme switched to ${opt.label}`, 'info');
                  }}
                  className={`group text-left p-4 rounded-2xl border transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-[#5A633C] dark:border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E241E] shadow-xs ring-1 ring-[#5A633C]/20 dark:ring-[#A4A77E]/25'
                      : 'border-slate-200/80 dark:border-[#383E47] bg-white/60 dark:bg-[#1A1D21]/60 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  {/* Mini Theme Preview */}
                  <div className={`h-16 rounded-xl border p-2.5 mb-3 flex flex-col justify-between ${opt.previewClass}`}>
                    <div className="flex items-center justify-between">
                      <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                      <span className="w-8 h-1.5 rounded-full bg-slate-400/35" />
                    </div>
                    <div className={`h-6 rounded-lg border px-2 flex items-center gap-1.5 ${opt.barClass}`}>
                      <span className={`w-2.5 h-2.5 rounded ${opt.dotClass}`} />
                      <span className="w-12 h-1.5 rounded-full bg-slate-400/40" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`w-4 h-4 ${
                          isSelected
                            ? 'text-[#5A633C] dark:text-[#A4A77E]'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {opt.label}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-1 leading-relaxed">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={handleResetFactory}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data</span>
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl clean-pill-active font-semibold shadow-sm"
          >
            <Save className="w-4 h-4" />
            <span>Save Configuration</span>
          </button>
        </div>
      </form>
    </div>
  );
};
