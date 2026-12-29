import React, { useState } from 'react';
import {
  Home,
  ShoppingBag,
  Layers,
  User,
  Settings,
  X,
  Volume2,
  VolumeX,
  Key,
  LogOut,
  Sparkles,
  Wallet,
  Shield,
  FileText,
  MessageSquare,
  ChevronRight,
  UserCheck,
  Bot,
  MessageCircle,
  Upload,
  Eye,
} from 'lucide-react';
import { User as UserType } from '../types';
import { ChibiAvatar, CHIBI_CHARACTERS } from './ChibiAvatars';
import { parseApiResponse } from '../utils/apiHelper';
import { soundManager } from '../utils/audio';
import { SiteTheme, THEMES } from '../utils/theme';

interface FloatingFooterNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: UserType | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onSelectAvatar?: (avatar: string) => void;
  onOpenAvatarEditor?: () => void;
  onPreviewUser?: (target: { username: string; avatarChibi?: string; role?: string }) => void;
  selectedTheme?: SiteTheme;
  onSelectTheme?: (theme: SiteTheme) => void;
  onApplyAiCustomColors?: (colors: {
    bgHex: string;
    cardBgHex: string;
    cardBorderHex: string;
    accentBorderHex: string;
    accentTextHex: string;
    gradientFromHex: string;
    gradientToHex: string;
    badgeBgHex: string;
    themeName: string;
  }) => void;
}

export const FloatingFooterNav: React.FC<FloatingFooterNavProps> = ({
  activeTab,
  setActiveTab,
  user,
  onOpenAuth,
  onLogout,
  onSelectAvatar,
  onOpenAvatarEditor,
  onPreviewUser,
  selectedTheme = 'amethyst',
  onSelectTheme,
  onApplyAiCustomColors,
}) => {
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(soundManager.enabled);

  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiDesigning, setIsAiDesigning] = useState(false);
  const [aiMessage, setAiMessage] = useState('');

  const toggleAudio = () => {
    soundManager.enabled = !audioEnabled;
    setAudioEnabled(!audioEnabled);
    if (!audioEnabled) soundManager.playPop();
  };

  const handleGenerateAiTheme = async () => {
    if (!aiPrompt.trim()) return;
    soundManager.playPop();
    setIsAiDesigning(true);
    setAiMessage('');
    try {
      const res = await fetch('/api/theme-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const { ok, data } = await parseApiResponse(res);
      if (ok && data?.success && data?.theme) {
        setAiMessage(data.theme.message);
        if (onApplyAiCustomColors) {
          onApplyAiCustomColors(data.theme);
        }
        if (onSelectTheme) {
          onSelectTheme('ai_custom');
        }
      } else {
        setAiMessage(`❌ ${data.error || 'Failed to design custom aura theme.'}`);
      }
    } catch (e: any) {
      setAiMessage(`❌ Error: ${e.message || e}`);
    } finally {
      setIsAiDesigning(false);
    }
  };

  const isSuperAdmin = user?.role === 'admin' || ['admin', 'anon', 'owner'].includes(user?.username?.toLowerCase() || '');

  const handleNavClick = (tabId: string) => {
    soundManager.playPop();
    if (tabId === 'profile') {
      if (!user) {
        onOpenAuth();
      } else {
        setIsProfileModalOpen(true);
      }
    } else if (tabId === 'settings') {
      if (isSuperAdmin) {
        setIsSettingsModalOpen(true);
      } else {
        setActiveTab('tickets');
      }
    } else {
      setActiveTab(tabId);
    }
  };

  const isLightDock = THEMES[selectedTheme]?.isLight ?? false;

  return (
    <>
      {/* Floating Bottom Navigation Bar */}
      <div className="fixed bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-lg w-[96vw] sm:w-auto">
        <nav
          className={`border rounded-2xl p-1 sm:px-2.5 sm:py-1.5 flex items-center justify-around gap-0.5 sm:gap-1.5 ${
            isLightDock
              ? 'glass-bar-light border-pink-200/80'
              : 'glass-bar border-white/15'
          }`}
        >
          {/* 1. HOME */}
          <button
            onClick={() => handleNavClick('new-order')}
            className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'new-order'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
            }`}
          >
            <Home className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">Home</span>
          </button>

          {/* 2. ORDER */}
          <button
            onClick={() => handleNavClick('orders')}
            className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'orders' || activeTab === 'mass-order'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
            }`}
          >
            <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">Orders</span>
          </button>

          {/* 3. CHATWORLD */}
          <button
            onClick={() => handleNavClick('chatworld')}
            className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'chatworld'
                ? 'bg-gradient-to-r from-fuchsia-600 to-cyan-500 text-white shadow-lg shadow-purple-500/30 scale-105 font-black'
                : 'text-cyan-300 hover:text-white hover:bg-slate-800/60 font-medium'
            }`}
          >
            <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">ChatWorld</span>
          </button>

          {/* 4. SERVICES */}
          <button
            onClick={() => handleNavClick('services')}
            className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'services'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
            }`}
          >
            <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">Services</span>
          </button>

          {/* 5. PROFILE */}
          <button
            onClick={() => handleNavClick('profile')}
            className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isProfileModalOpen
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
            }`}
          >
            {user ? (
              <ChibiAvatar type={(user.avatarChibi as any) || 'neko'} size="xs" />
            ) : (
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
            <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">{user ? 'Profile' : 'Login'}</span>
          </button>

          {/* 6. SETTINGS (Super Admin Only) or SUPPORT */}
          {isSuperAdmin ? (
            <button
              onClick={() => handleNavClick('settings')}
              className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isSettingsModalOpen || activeTab === 'terms' || activeTab === 'admin' || activeTab === 'api'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
              }`}
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">Settings</span>
            </button>
          ) : (
            <button
              onClick={() => handleNavClick('tickets')}
              className={`flex-1 sm:flex-initial flex flex-col items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tickets'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 scale-105 font-black'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
              }`}
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[9px] sm:text-[10px] mt-0.5 font-bold tracking-tight whitespace-nowrap">Support</span>
            </button>
          )}
        </nav>
      </div>

      {/* PROFILE MODAL */}
      {isProfileModalOpen && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06040a]/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="bg-[#0e081a] border border-purple-500/35 rounded-3xl p-6 max-w-md w-full shadow-2xl relative space-y-6 my-8 max-h-[90vh] overflow-y-auto scrollbar-thin">
            {/* Close Button */}
            <button
              onClick={() => setIsProfileModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Profile Info Header */}
            <div className="flex items-center gap-4 border-b border-slate-800 pb-4">
              <button
                type="button"
                onClick={() => {
                  if (onPreviewUser) {
                    setIsProfileModalOpen(false);
                    onPreviewUser({
                      username: user.username,
                      avatarChibi: user.avatarChibi,
                      role: user.role,
                    });
                  }
                }}
                title="Preview full avatar"
                className="relative group cursor-pointer"
              >
                <ChibiAvatar type={(user.avatarChibi as any) || 'sakura'} size="lg" />
                <span className="absolute -bottom-1 -right-1 p-1 rounded-full bg-purple-600 text-white border border-[#0e081a]">
                  <Eye className="w-3 h-3" />
                </span>
              </button>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-black text-white">{user.username}</h3>
                  {user.role === 'admin' ? (
                    <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Admin
                    </span>
                  ) : (
                    <span className="bg-pink-500/20 text-pink-300 border border-pink-500/40 text-[10px] font-black px-2 py-0.5 rounded-full">
                      VIP Member
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    Balance:{' '}
                    <strong className="text-emerald-400 font-bold">
                      ₱{(user.balance || 0).toFixed(2)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Change Avatar Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-300">Avatar & GIF</label>
                {onOpenAvatarEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setIsProfileModalOpen(false);
                      onOpenAvatarEditor();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-[11px] font-bold text-purple-200 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload / GIF / URL</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {CHIBI_CHARACTERS.map((chibi) => (
                  <button
                    key={chibi.id}
                    onClick={() => {
                      soundManager.playPop();
                      if (onSelectAvatar) onSelectAvatar(chibi.id);
                    }}
                    className={`p-2 rounded-2xl border transition flex flex-col items-center gap-1 cursor-pointer ${
                      user.avatarChibi === chibi.id
                        ? 'bg-pink-500/20 border-pink-500 shadow-md scale-105'
                        : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-700/80'
                    }`}
                  >
                    <ChibiAvatar type={chibi.id} size="sm" />
                    <span className="text-[9px] font-bold text-slate-300 truncate w-full text-center">
                      {chibi.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Change Theme Selector */}
            <div className="space-y-2 border-t border-slate-800/60 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Sparkles className="w-4 h-4 text-pink-400 animate-pulse-slow" />
                <span>Choose Platform Theme Style:</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {Object.values(THEMES).map((th) => {
                  const isSelected = selectedTheme === th.id;
                  let previewGradient = 'from-pink-500 to-purple-600';
                  if (th.id === 'light_pink') previewGradient = 'from-pink-400 via-rose-300 to-pink-200';
                  if (th.id === 'pastel_kitty') previewGradient = 'from-pink-300 via-purple-200 to-rose-200';
                  if (th.id === 'cyberpunk') previewGradient = 'from-cyan-500 via-purple-600 to-fuchsia-500';
                  if (th.id === 'royal') previewGradient = 'from-amber-500 to-yellow-600';
                  if (th.id === 'emerald') previewGradient = 'from-emerald-500 to-teal-600';
                  if (th.id === 'amethyst') previewGradient = 'from-purple-600 to-indigo-600';
                  if (th.id === 'oled') previewGradient = 'from-white to-slate-400';

                  return (
                    <button
                      key={th.id}
                      onClick={() => {
                        soundManager.playPop();
                        if (onSelectTheme) onSelectTheme(th.id);
                      }}
                      className={`p-2 rounded-2xl border transition-all text-left flex flex-col justify-between h-14 relative overflow-hidden group cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800 border-pink-500 shadow-md scale-[1.02] ring-1 ring-pink-500/30'
                          : 'bg-slate-900/50 border-slate-800/80 hover:bg-slate-800/50 hover:border-slate-700/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9.5px] font-black text-slate-200 group-hover:text-white transition-colors truncate">
                          {th.icon} {th.name.replace('Sunset ', '').replace('Luxury ', '').replace('Absolute ', '')}
                        </span>
                        {th.isLight && (
                          <span className="text-[8px] px-1 py-0.2 bg-pink-500/20 text-pink-300 font-bold rounded">
                            LIGHT
                          </span>
                        )}
                      </div>
                      <div className={`w-full h-1.5 rounded-full bg-gradient-to-r ${previewGradient}`} />
                      
                      {isSelected && (
                        <span className="absolute top-1.5 right-1.5 flex h-1.5 w-1.5 rounded-full bg-pink-500 animate-ping-slow" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* AI Custom Aura Prompting Section */}
              <div className="mt-4 p-4 rounded-3xl bg-slate-900/40 border border-indigo-500/10 space-y-3">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-indigo-400 animate-pulse-slow" />
                  <span className="text-xs font-black text-indigo-300">AI Design & Vibe Assistant</span>
                  <span className="bg-indigo-500/20 text-indigo-300 text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase">FREE & UNLIMITED</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Describe your design preference (e.g. <em>"midnight cherry pink"</em>, <em>"soft ocean breeze"</em>, <em>"neon retro purple"</em>) to build your unique layout & design!
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type a design prompt..."
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={handleGenerateAiTheme}
                    disabled={isAiDesigning || !aiPrompt.trim()}
                    className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1 shrink-0"
                  >
                    {isAiDesigning ? (
                      <span className="flex h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    )}
                    <span>Apply Vibe</span>
                  </button>
                </div>
                {aiMessage && (
                  <div className="p-3 bg-indigo-950/20 border border-indigo-500/10 rounded-2xl text-[10px] text-indigo-200 leading-relaxed">
                    {aiMessage}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              {(isSuperAdmin || user.role === 'admin') && (
                <button
                  onClick={() => {
                    soundManager.playPop();
                    setIsProfileModalOpen(false);
                    setActiveTab('admin');
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-xs flex items-center justify-between border border-amber-500/35 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
                    <span>{isSuperAdmin ? 'Super Admin Control Panel' : 'Admin Control Panel'}</span>
                  </div>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={() => {
                  soundManager.playPop();
                  setIsProfileModalOpen(false);
                  setActiveTab('add-funds');
                }}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-between shadow-lg shadow-emerald-950/40 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  <span>Add Funds / Top-Up</span>
                </div>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  soundManager.playPop();
                  setIsProfileModalOpen(false);
                  setActiveTab('tickets');
                }}
                className="w-full py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-between border border-slate-700 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-pink-400" />
                  <span>Support Tickets & Help</span>
                </div>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  soundManager.playPop();
                  setIsProfileModalOpen(false);
                  onLogout();
                }}
                className="w-full py-3 px-4 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold text-xs flex items-center justify-center gap-2 border border-rose-500/30 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-pink-500/30 rounded-3xl p-6 max-w-md w-full shadow-2xl relative space-y-6">
            {/* Close Button */}
            <button
              onClick={() => setIsSettingsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Settings className="w-5 h-5 text-pink-400" />
              <h3 className="text-lg font-black text-white">App Settings & Preferences</h3>
            </div>

            {/* Options List */}
            <div className="space-y-3">
              {/* Sound Effects Toggle */}
              <div className="flex items-center justify-between p-3.5 bg-slate-800/60 rounded-2xl border border-slate-700/80">
                <div className="flex items-center gap-3">
                  {audioEnabled ? (
                    <Volume2 className="w-5 h-5 text-pink-400" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-500" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-white">Anime Sound Effects</div>
                    <div className="text-[10px] text-slate-400">Audio chimes & SFX on click</div>
                  </div>
                </div>
                <button
                  onClick={toggleAudio}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    audioEnabled ? 'bg-pink-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                      audioEnabled ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Super Admin: Site API Provider & Admin Controls */}
              {isSuperAdmin && (
                <>
                  <button
                    onClick={() => {
                      soundManager.playPop();
                      setIsSettingsModalOpen(false);
                      setActiveTab('api');
                    }}
                    className="w-full p-3.5 bg-pink-500/10 hover:bg-pink-500/20 rounded-2xl border border-pink-500/30 flex items-center justify-between transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Key className="w-5 h-5 text-pink-400" />
                      <div>
                        <div className="text-xs font-bold text-pink-200">Site API Provider & SMM Master</div>
                        <div className="text-[10px] text-pink-300/70">Connect SMM API URL & Key</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-pink-400" />
                  </button>

                  <button
                    onClick={() => {
                      soundManager.playPop();
                      setIsSettingsModalOpen(false);
                      setActiveTab('admin');
                    }}
                    className="w-full p-3.5 bg-amber-500/10 hover:bg-amber-500/20 rounded-2xl border border-amber-500/30 flex items-center justify-between transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Shield className="w-5 h-5 text-amber-400" />
                      <div>
                        <div className="text-xs font-bold text-amber-300">Super Admin Control Panel</div>
                        <div className="text-[10px] text-amber-400/80">Manage API providers & users</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-amber-400" />
                  </button>
                </>
              )}

              {/* Terms & Policies */}
              <button
                onClick={() => {
                  soundManager.playPop();
                  setIsSettingsModalOpen(false);
                  setActiveTab('terms');
                }}
                className="w-full p-3.5 bg-slate-800/60 hover:bg-slate-700/70 rounded-2xl border border-slate-700/80 flex items-center justify-between transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-purple-400" />
                  <div>
                    <div className="text-xs font-bold text-white">Terms of Service & Policy</div>
                    <div className="text-[10px] text-slate-400">Read refund & service guarantees</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* App Footer Info */}
            <div className="text-center pt-2 border-t border-slate-800">
              <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-bold">
                <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                <span>ChibiBoost SMM Platform v2.5</span>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">High Performance Social Growth Engine</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
