import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Palette,
  Code2,
  Sliders,
  RotateCcw,
  Download,
  Upload,
  Check,
  Bot,
  Zap,
  Info,
  Layers,
  Wand2,
  Copy
} from 'lucide-react';
import { parseApiResponse } from '../utils/apiHelper';
import { soundManager } from '../utils/audio';
import { SiteTheme, THEMES } from '../utils/theme';

export interface CustomThemeState {
  bgHex: string;
  cardBgHex: string;
  cardBorderHex: string;
  accentBorderHex: string;
  accentTextHex: string;
  gradientFromHex: string;
  gradientToHex: string;
  badgeBgHex: string;
  borderRadius: number; // in px, e.g. 16
  blurStrength: number; // in px, e.g. 12
  customCss: string;
  themeName: string;
}

interface SiteDesignStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: SiteTheme;
  onSelectPresetTheme: (theme: SiteTheme) => void;
  customTheme: CustomThemeState;
  onUpdateCustomTheme: (updated: Partial<CustomThemeState>) => void;
  onResetTheme: () => void;
}

export const SiteDesignStudioModal: React.FC<SiteDesignStudioModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectPresetTheme,
  customTheme,
  onUpdateCustomTheme,
  onResetTheme,
}) => {
  const [activeTab, setActiveTab] = useState<'colors' | 'layout' | 'css' | 'ai' | 'presets'>('colors');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [copiedStatus, setCopiedStatus] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');

  if (!isOpen) return null;

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    soundManager.playPop();
    setIsAiLoading(true);
    setAiMessage('');
    try {
      const res = await fetch('/api/theme-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const { ok, data } = await parseApiResponse(res);
      if (ok && data?.success && data?.theme) {
        onUpdateCustomTheme({
          bgHex: data.theme.bgHex,
          cardBgHex: data.theme.cardBgHex,
          cardBorderHex: data.theme.cardBorderHex,
          accentBorderHex: data.theme.accentBorderHex,
          accentTextHex: data.theme.accentTextHex,
          gradientFromHex: data.theme.gradientFromHex,
          gradientToHex: data.theme.gradientToHex,
          badgeBgHex: data.theme.badgeBgHex,
          themeName: data.theme.themeName || 'AI Custom Aura',
        });
        onSelectPresetTheme('ai_custom');
        setAiMessage(data.theme.message || 'Custom theme generated and applied successfully! ✨');
      } else {
        setAiMessage(`❌ ${data.error || 'Failed to design custom aura theme.'}`);
      }
    } catch (e: any) {
      setAiMessage(`❌ Error: ${e.message || e}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleCopyJson = () => {
    soundManager.playPop();
    navigator.clipboard.writeText(JSON.stringify(customTheme, null, 2));
    setCopiedStatus(true);
    setTimeout(() => setCopiedStatus(false), 2000);
  };

  const handleImportJson = () => {
    try {
      setImportError('');
      const parsed = JSON.parse(importJsonText);
      if (typeof parsed === 'object' && parsed !== null) {
        onUpdateCustomTheme(parsed);
        onSelectPresetTheme('ai_custom');
        soundManager.playSuccessChime();
        setImportJsonText('');
        setAiMessage('✨ Theme JSON imported and applied successfully!');
      } else {
        setImportError('Invalid theme JSON structure.');
      }
    } catch (e: any) {
      setImportError('Invalid JSON format. Please check syntax.');
    }
  };

  const insertCssSnippet = (snippet: string) => {
    soundManager.playPop();
    const updated = (customTheme.customCss || '') + '\n' + snippet;
    onUpdateCustomTheme({ customCss: updated.trim() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900/95 border border-pink-500/30 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl shadow-pink-950/60 overflow-hidden relative backdrop-blur-2xl">
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-pink-500/20 text-pink-400 border border-pink-500/30">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">Live Site Design & CSS Studio</h3>
                <span className="bg-gradient-to-r from-pink-500 to-purple-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
                  100% Frontend
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Customize site colors, glassmorphism, border curves, and inject custom CSS in real-time.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundManager.playPop();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 sm:px-5 pt-3 pb-2 border-b border-slate-800/80 bg-slate-950/40 overflow-x-auto">
          {[
            { id: 'colors', label: 'Palette & Colors', icon: Palette },
            { id: 'layout', label: 'Layout & Glass', icon: Sliders },
            { id: 'css', label: 'Custom CSS Editor', icon: Code2 },
            { id: 'ai', label: 'AI Vibe Generator', icon: Wand2, badge: 'Free' },
            { id: 'presets', label: 'Presets & Backup', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  soundManager.playPop();
                  setActiveTab(tab.id as any);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="bg-emerald-500/20 text-emerald-300 text-[9px] px-1.5 py-0.2 rounded-full font-black border border-emerald-500/30">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: PALETTE & COLORS */}
          {activeTab === 'colors' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-300 uppercase tracking-wider">
                  Color Controls (Instant Live Preview)
                </span>
                <span className="text-[11px] text-pink-400 font-bold">
                  Active Style: {customTheme.themeName || 'Custom'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* 1. Background Hex */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Site Background</label>
                    <span className="text-[10px] text-slate-500">Dark canvas backdrop</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customTheme.bgHex}
                      onChange={(e) => onUpdateCustomTheme({ bgHex: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customTheme.bgHex}
                      onChange={(e) => onUpdateCustomTheme({ bgHex: e.target.value })}
                      className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                {/* 2. Accent Text Hex */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Accent Text Color</label>
                    <span className="text-[10px] text-slate-500">Highlighted labels & titles</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customTheme.accentTextHex}
                      onChange={(e) => onUpdateCustomTheme({ accentTextHex: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customTheme.accentTextHex}
                      onChange={(e) => onUpdateCustomTheme({ accentTextHex: e.target.value })}
                      className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                {/* 3. Gradient Button Start */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Gradient From (Primary)</label>
                    <span className="text-[10px] text-slate-500">Buttons & badge glows</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customTheme.gradientFromHex}
                      onChange={(e) => onUpdateCustomTheme({ gradientFromHex: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customTheme.gradientFromHex}
                      onChange={(e) => onUpdateCustomTheme({ gradientFromHex: e.target.value })}
                      className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                {/* 4. Gradient Button End */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Gradient To (Secondary)</label>
                    <span className="text-[10px] text-slate-500">Gradient ending color</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customTheme.gradientToHex}
                      onChange={(e) => onUpdateCustomTheme({ gradientToHex: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customTheme.gradientToHex}
                      onChange={(e) => onUpdateCustomTheme({ gradientToHex: e.target.value })}
                      className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                {/* 5. Card Border Glow */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Glow Border Highlight</label>
                    <span className="text-[10px] text-slate-500">Neon card border stroke</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. rgba(236,72,153,0.4)"
                      value={customTheme.accentBorderHex}
                      onChange={(e) => onUpdateCustomTheme({ accentBorderHex: e.target.value })}
                      className="w-36 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                {/* 6. Badge Background */}
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Badge & Pill Fill</label>
                    <span className="text-[10px] text-slate-500">Subtle badge tint</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. rgba(236,72,153,0.15)"
                      value={customTheme.badgeBgHex}
                      onChange={(e) => onUpdateCustomTheme({ badgeBgHex: e.target.value })}
                      className="w-36 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LAYOUT & GLASSMORPHISM */}
          {activeTab === 'layout' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Border Corner Radius (Curve)</label>
                    <span className="text-[10px] text-slate-400">Controls how rounded or sharp containers look</span>
                  </div>
                  <span className="text-xs font-black text-pink-400 font-mono">
                    {customTheme.borderRadius || 16}px
                  </span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="32"
                  step="2"
                  value={customTheme.borderRadius || 16}
                  onChange={(e) => onUpdateCustomTheme({ borderRadius: Number(e.target.value) })}
                  className="w-full accent-pink-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                  <span>Sharp (4px)</span>
                  <span>Modern (16px)</span>
                  <span>Bubbly (24px)</span>
                  <span>Pill (32px)</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">Glassmorphism Backdrop Blur</label>
                    <span className="text-[10px] text-slate-400">Frost glass strength on cards & modals</span>
                  </div>
                  <span className="text-xs font-black text-purple-400 font-mono">
                    {customTheme.blurStrength || 12}px
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="24"
                  step="2"
                  value={customTheme.blurStrength || 12}
                  onChange={(e) => onUpdateCustomTheme({ blurStrength: Number(e.target.value) })}
                  className="w-full accent-purple-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                  <span>Crisp (0px)</span>
                  <span>Subtle (8px)</span>
                  <span>Frosted (16px)</span>
                  <span>Deep Glass (24px)</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CUSTOM CSS EDITOR */}
          {activeTab === 'css' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-emerald-400" />
                    <span>Live Raw Custom CSS Injector</span>
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    Write any custom CSS rules. They are injected live into the site and saved in your browser!
                  </p>
                </div>
              </div>

              {/* Quick Snippet Helpers */}
              <div className="flex flex-wrap gap-1.5">
                <span className="text-[10px] text-slate-400 font-bold py-1">Quick Snippets:</span>
                <button
                  onClick={() => insertCssSnippet('/* Rainbow Animated Border */\n.border-pink-500\\/30 { border-image: linear-gradient(to right, #ec4899, #8b5cf6, #06b6d4) 1; }')}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-pink-300 rounded-lg border border-pink-500/20 transition"
                >
                  + Rainbow Borders
                </button>
                <button
                  onClick={() => insertCssSnippet('/* Glowing Neon Buttons */\nbutton:hover { filter: drop-shadow(0 0 8px rgba(236,72,153,0.6)); }')}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-300 rounded-lg border border-cyan-500/20 transition"
                >
                  + Neon Glow Buttons
                </button>
                <button
                  onClick={() => insertCssSnippet('/* Custom Cute Scrollbar */\n::-webkit-scrollbar { width: 6px; }\n::-webkit-scrollbar-thumb { background: #ec4899; border-radius: 999px; }')}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 rounded-lg border border-amber-500/20 transition"
                >
                  + Pink Scrollbar
                </button>
              </div>

              <textarea
                value={customTheme.customCss || ''}
                onChange={(e) => onUpdateCustomTheme({ customCss: e.target.value })}
                placeholder="/* Enter custom CSS rules here. E.g.: */
header {
  box-shadow: 0 4px 20px rgba(236, 72, 153, 0.25) !important;
}

button {
  letter-spacing: 0.05em;
}"
                className="w-full h-44 p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500 leading-relaxed resize-none"
              />
            </div>
          )}

          {/* TAB 4: AI VIBE GENERATOR & FREE AI ALTERNATIVES */}
          {activeTab === 'ai' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-purple-950/40 border border-indigo-500/20 space-y-3">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-indigo-400 animate-pulse" />
                  <h4 className="text-xs font-black text-white">Smart Aesthetic Vibe Generator</h4>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[9px] font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Unlimited & Zero-503
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Type any aesthetic vibe or keyword (e.g. <em>"midnight cherry pink"</em>, <em>"tokyo neon cyberpunk"</em>, <em>"luxury royal champagne gold"</em>) and our resilient multi-model AI & procedural engine will instantly generate matching CSS colors!
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter vibe (e.g. emerald matrix hacker, soft pastel lavender)..."
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={handleGenerateAi}
                    disabled={isAiLoading || !aiPrompt.trim()}
                    className="px-4 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 shadow-lg shadow-indigo-950/50 cursor-pointer"
                  >
                    {isAiLoading ? (
                      <span className="flex h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-yellow-300" />
                    )}
                    <span>Generate Vibe</span>
                  </button>
                </div>

                {aiMessage && (
                  <div className="p-3 bg-slate-900/90 border border-indigo-500/30 rounded-xl text-xs text-indigo-200 leading-relaxed flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
                    <span>{aiMessage}</span>
                  </div>
                )}
              </div>

              {/* Free AI Options Reference Guide */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-cyan-400" />
                  <h5 className="text-xs font-black text-white">Recommended Free AI with Unlimited/High Token Limits</h5>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div className="p-2.5 bg-slate-900/70 rounded-xl border border-slate-800">
                    <span className="font-black text-emerald-400 block">1. Google AI Studio (Gemini 2.5/2.0 Flash)</span>
                    <span className="text-slate-400 text-[10px]">Free tier: 15 RPM, 1M Tokens/minute, 1,500 requests/day for 100% free with your own key.</span>
                  </div>
                  <div className="p-2.5 bg-slate-900/70 rounded-xl border border-slate-800">
                    <span className="font-black text-cyan-400 block">2. Groq Cloud (Llama 3.3 70B)</span>
                    <span className="text-slate-400 text-[10px]">Blazing fast 500+ tokens/sec, generous free tier limits for developers.</span>
                  </div>
                  <div className="p-2.5 bg-slate-900/70 rounded-xl border border-slate-800">
                    <span className="font-black text-purple-400 block">3. Ollama / LM Studio (Local AI)</span>
                    <span className="text-slate-400 text-[10px]">100% Free, offline, and truly UNLIMITED tokens running on your own PC.</span>
                  </div>
                  <div className="p-2.5 bg-slate-900/70 rounded-xl border border-slate-800">
                    <span className="font-black text-amber-400 block">4. Built-in Smart Procedural Engine</span>
                    <span className="text-slate-400 text-[10px]">Instant 0ms response, zero API bills, unlimited design generation.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PRESETS & BACKUP */}
          {activeTab === 'presets' && (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-black text-slate-300 uppercase tracking-wider block mb-2">
                  1-Click Preset Styles
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.values(THEMES).map((th) => {
                    const isSelected = currentTheme === th.id;
                    return (
                      <button
                        key={th.id}
                        onClick={() => {
                          soundManager.playPop();
                          onSelectPresetTheme(th.id);
                        }}
                        className={`p-3 rounded-2xl border transition-all text-left flex flex-col justify-between h-16 relative overflow-hidden ${
                          isSelected
                            ? 'bg-slate-800 border-pink-500 shadow-md ring-2 ring-pink-500/40'
                            : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="text-xs font-black text-slate-100 flex items-center gap-1.5">
                          <span>{th.icon}</span>
                          <span>{th.name}</span>
                        </span>
                        <div className="w-full h-2 rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500" />
                        {isSelected && (
                          <span className="absolute top-2 right-2 flex h-2 w-2 rounded-full bg-pink-400 animate-ping" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export & Import JSON */}
              <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-xs font-black text-white">Export / Import Theme Backup (JSON)</h5>
                    <p className="text-[10px] text-slate-400">Share your custom CSS & layout settings</p>
                  </div>
                  <button
                    onClick={handleCopyJson}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {copiedStatus ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedStatus ? 'Copied JSON!' : 'Copy Theme JSON'}</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Paste Theme JSON to import..."
                    value={importJsonText}
                    onChange={(e) => setImportJsonText(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  />
                  <button
                    onClick={handleImportJson}
                    disabled={!importJsonText.trim()}
                    className="px-4 py-2 bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import</span>
                  </button>
                </div>
                {importError && <p className="text-[10px] text-rose-400">{importError}</p>}
              </div>

              {/* Reset to Factory Defaults */}
              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => {
                    soundManager.playPop();
                    onResetTheme();
                  }}
                  className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All Theme & CSS Customizations</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Close Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-yellow-300" />
            <span>Changes are automatically saved live to browser storage.</span>
          </div>
          <button
            onClick={() => {
              soundManager.playPop();
              onClose();
            }}
            className="px-5 py-2 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/20 cursor-pointer"
          >
            Done & Apply
          </button>
        </div>
      </div>
    </div>
  );
};
