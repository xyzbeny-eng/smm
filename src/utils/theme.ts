export type SiteTheme = 'sakura' | 'cyberpunk' | 'royal' | 'emerald' | 'amethyst' | 'oled' | 'light_pink' | 'pastel_kitty' | 'ai_custom';

export interface ThemeConfig {
  id: SiteTheme;
  name: string;
  icon: string;
  isLight?: boolean;
  bg: string;
  cardBg: string;
  cardBorder: string;
  accentText: string;
  accentBtn: string;
  accentBtnHover: string;
  accentBadge: string;
  accentGlow: string;
  selection: string;
  glowCircles: string[];
  // Hex Overrides for global custom style injection
  bgHex?: string;
  cardBgHex?: string;
  cardBorderHex?: string;
  accentBorderHex?: string;
  accentTextHex?: string;
  gradientFromHex?: string;
  gradientToHex?: string;
  badgeBgHex?: string;
}

export const THEMES: Record<SiteTheme, ThemeConfig> = {
  light_pink: {
    id: 'light_pink',
    name: 'Kitty Light Pink',
    icon: '🎀',
    isLight: true,
    bg: 'bg-[#fff0f6]',
    cardBg: 'bg-white/95 backdrop-blur-md border border-pink-200/90 shadow-md shadow-pink-200/40',
    cardBorder: 'border-pink-300/80',
    accentText: 'text-pink-600',
    accentBtn: 'bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:from-pink-400 hover:to-rose-400 shadow-lg shadow-pink-400/30 text-white font-black',
    accentBtnHover: 'hover:shadow-pink-400/40 hover:shadow-lg',
    accentBadge: 'bg-pink-100 text-pink-700 border border-pink-300',
    accentGlow: 'bg-pink-300/20',
    selection: 'selection:bg-pink-400 selection:text-white',
    glowCircles: ['from-pink-300/40 to-transparent', 'from-rose-300/30 to-transparent', 'from-pink-200/40 to-transparent'],
    bgHex: '#fff0f6',
    cardBgHex: 'rgba(255, 255, 255, 0.95)',
    cardBorderHex: 'rgba(244, 114, 182, 0.45)',
    accentBorderHex: 'rgba(236, 72, 153, 0.5)',
    accentTextHex: '#db2777',
    gradientFromHex: '#ec4899',
    gradientToHex: '#f43f5e',
    badgeBgHex: 'rgba(252, 231, 243, 0.95)'
  },
  pastel_kitty: {
    id: 'pastel_kitty',
    name: 'Pastel Dream Kitty',
    icon: '🌸',
    isLight: true,
    bg: 'bg-[#fdf2f8]',
    cardBg: 'bg-white/95 backdrop-blur-md border border-pink-200/90 shadow-sm',
    cardBorder: 'border-pink-200',
    accentText: 'text-rose-600',
    accentBtn: 'bg-gradient-to-r from-pink-500 to-fuchsia-600 hover:from-pink-400 hover:to-fuchsia-500 shadow-lg shadow-pink-500/25 text-white font-black',
    accentBtnHover: 'hover:shadow-pink-500/35 hover:shadow-lg',
    accentBadge: 'bg-rose-50 text-rose-700 border border-rose-200',
    accentGlow: 'bg-pink-200/20',
    selection: 'selection:bg-pink-400 selection:text-white',
    glowCircles: ['from-pink-200/50 to-transparent', 'from-purple-200/40 to-transparent', 'from-rose-200/50 to-transparent'],
    bgHex: '#fdf2f8',
    cardBgHex: 'rgba(255, 255, 255, 0.96)',
    cardBorderHex: 'rgba(249, 168, 212, 0.6)',
    accentBorderHex: 'rgba(244, 114, 182, 0.4)',
    accentTextHex: '#e11d48',
    gradientFromHex: '#f472b6',
    gradientToHex: '#c084fc',
    badgeBgHex: 'rgba(255, 241, 242, 0.95)'
  },
  sakura: {
    id: 'sakura',
    name: 'Sunset Sakura',
    icon: '🌸',
    bg: 'bg-[#0b0c15]',
    cardBg: 'bg-slate-900/80 backdrop-blur-md border border-slate-800/80',
    cardBorder: 'border-pink-500/30',
    accentText: 'text-pink-400',
    accentBtn: 'bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 shadow-lg shadow-pink-500/20 text-white',
    accentBtnHover: 'hover:shadow-pink-500/30 hover:shadow-lg',
    accentBadge: 'bg-pink-500/20 text-pink-300 border border-pink-500/40',
    accentGlow: 'bg-pink-500/5',
    selection: 'selection:bg-pink-500 selection:text-white',
    glowCircles: ['from-pink-500/10 to-transparent', 'from-purple-500/10 to-transparent', 'from-indigo-500/10 to-transparent'],
    bgHex: '#0b0c15',
    cardBgHex: 'rgba(15, 23, 42, 0.8)',
    cardBorderHex: 'rgba(30, 41, 59, 0.8)',
    accentBorderHex: 'rgba(236, 72, 153, 0.3)',
    accentTextHex: '#f472b6',
    gradientFromHex: '#ec4899',
    gradientToHex: '#9333ea',
    badgeBgHex: 'rgba(236, 72, 153, 0.15)'
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyber Neon',
    icon: '⚡',
    bg: 'bg-[#05070f]',
    cardBg: 'bg-[#090d1a]/90 backdrop-blur-md border border-slate-900',
    cardBorder: 'border-cyan-500/30',
    accentText: 'text-cyan-400',
    accentBtn: 'bg-gradient-to-r from-cyan-500 via-purple-600 to-fuchsia-500 hover:brightness-110 shadow-lg shadow-cyan-500/10 text-white',
    accentBtnHover: 'hover:shadow-cyan-500/20 hover:shadow-lg',
    accentBadge: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40',
    accentGlow: 'bg-cyan-500/5',
    selection: 'selection:bg-cyan-500 selection:text-black',
    glowCircles: ['from-cyan-500/10 to-transparent', 'from-fuchsia-500/10 to-transparent', 'from-purple-500/10 to-transparent'],
    bgHex: '#05070f',
    cardBgHex: 'rgba(9, 13, 26, 0.9)',
    cardBorderHex: 'rgba(15, 23, 42, 0.9)',
    accentBorderHex: 'rgba(6, 182, 212, 0.3)',
    accentTextHex: '#22d3ee',
    gradientFromHex: '#06b6d4',
    gradientToHex: '#d946ef',
    badgeBgHex: 'rgba(6, 182, 212, 0.15)'
  },
  royal: {
    id: 'royal',
    name: 'Luxury Royal Gold',
    icon: '👑',
    bg: 'bg-[#0c0b08]',
    cardBg: 'bg-[#14120e]/90 backdrop-blur-md border border-amber-950/40',
    cardBorder: 'border-amber-500/30',
    accentText: 'text-amber-400',
    accentBtn: 'bg-gradient-to-r from-amber-500 via-yellow-600 to-amber-700 hover:brightness-110 shadow-lg shadow-amber-500/15 text-white',
    accentBtnHover: 'hover:shadow-amber-500/25 hover:shadow-lg',
    accentBadge: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
    accentGlow: 'bg-amber-500/5',
    selection: 'selection:bg-amber-500 selection:text-black',
    glowCircles: ['from-amber-500/10 to-transparent', 'from-yellow-600/10 to-transparent', 'from-amber-700/10 to-transparent'],
    bgHex: '#0c0b08',
    cardBgHex: 'rgba(20, 18, 14, 0.9)',
    cardBorderHex: 'rgba(30, 27, 22, 0.9)',
    accentBorderHex: 'rgba(245, 158, 11, 0.3)',
    accentTextHex: '#fbbf24',
    gradientFromHex: '#f59e0b',
    gradientToHex: '#b45309',
    badgeBgHex: 'rgba(245, 158, 11, 0.15)'
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Forest',
    icon: '🍃',
    bg: 'bg-[#060a08]',
    cardBg: 'bg-[#0c1411]/90 backdrop-blur-md border border-emerald-950/40',
    cardBorder: 'border-emerald-500/30',
    accentText: 'text-emerald-400',
    accentBtn: 'bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-700 hover:brightness-110 shadow-lg shadow-emerald-500/15 text-white',
    accentBtnHover: 'hover:shadow-emerald-500/25 hover:shadow-lg',
    accentBadge: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
    accentGlow: 'bg-emerald-500/5',
    selection: 'selection:bg-emerald-500 selection:text-white',
    glowCircles: ['from-emerald-500/10 to-transparent', 'from-teal-600/10 to-transparent', 'from-emerald-600/10 to-transparent'],
    bgHex: '#060a08',
    cardBgHex: 'rgba(12, 20, 17, 0.9)',
    cardBorderHex: 'rgba(20, 32, 27, 0.9)',
    accentBorderHex: 'rgba(16, 185, 129, 0.3)',
    accentTextHex: '#34d399',
    gradientFromHex: '#10b981',
    gradientToHex: '#047857',
    badgeBgHex: 'rgba(16, 185, 129, 0.15)'
  },
  amethyst: {
    id: 'amethyst',
    name: 'Royal Amethyst Anime',
    icon: '🦋',
    bg: 'bg-[#06040a]',
    cardBg: 'bg-[#0e081a]/92 backdrop-blur-md border border-purple-500/30',
    cardBorder: 'border-purple-500/35',
    accentText: 'text-purple-300',
    accentBtn: 'bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 hover:brightness-110 shadow-lg shadow-purple-600/30 text-white',
    accentBtnHover: 'hover:shadow-purple-500/35 hover:shadow-lg',
    accentBadge: 'bg-purple-500/20 text-purple-200 border border-purple-400/40',
    accentGlow: 'bg-purple-500/10',
    selection: 'selection:bg-purple-500 selection:text-white',
    glowCircles: ['from-purple-600/20 to-transparent', 'from-violet-500/15 to-transparent', 'from-fuchsia-600/15 to-transparent'],
    bgHex: '#06040a',
    cardBgHex: 'rgba(14, 8, 26, 0.92)',
    cardBorderHex: 'rgba(147, 51, 234, 0.28)',
    accentBorderHex: 'rgba(168, 85, 247, 0.45)',
    accentTextHex: '#c084fc',
    gradientFromHex: '#9333ea',
    gradientToHex: '#6366f1',
    badgeBgHex: 'rgba(147, 51, 234, 0.18)'
  },
  oled: {
    id: 'oled',
    name: 'Absolute OLED Dark',
    icon: '🕶️',
    bg: 'bg-black',
    cardBg: 'bg-[#09090b] backdrop-blur-md border border-slate-800',
    cardBorder: 'border-slate-800',
    accentText: 'text-white',
    accentBtn: 'bg-white hover:bg-slate-100 text-black shadow-lg shadow-white/5',
    accentBtnHover: 'hover:shadow-white/10 hover:shadow-lg',
    accentBadge: 'bg-slate-800 text-slate-100 border border-slate-700',
    accentGlow: 'bg-white/2',
    selection: 'selection:bg-white selection:text-black',
    glowCircles: ['from-slate-800/10 to-transparent', 'from-slate-900/10 to-transparent', 'from-slate-950/10 to-transparent'],
    bgHex: '#000000',
    cardBgHex: '#09090b',
    cardBorderHex: '#18181b',
    accentBorderHex: '#27272a',
    accentTextHex: '#ffffff',
    gradientFromHex: '#ffffff',
    gradientToHex: '#27272a',
    badgeBgHex: 'rgba(255, 255, 255, 0.1)'
  },
  ai_custom: {
    id: 'ai_custom',
    name: 'AI Aura Designer',
    icon: '🤖',
    bg: 'bg-[#070b19]',
    cardBg: 'bg-[#0f172a]/95 backdrop-blur-md border border-indigo-500/20',
    cardBorder: 'border-indigo-500/30',
    accentText: 'text-indigo-400',
    accentBtn: 'bg-gradient-to-r from-indigo-500 to-purple-600 hover:brightness-110 shadow-lg text-white',
    accentBtnHover: 'hover:shadow-indigo-500/25',
    accentBadge: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40',
    accentGlow: 'bg-indigo-500/5',
    selection: 'selection:bg-indigo-500 selection:text-white',
    glowCircles: ['from-indigo-500/10 to-transparent', 'from-purple-500/10 to-transparent', 'from-cyan-500/10 to-transparent'],
    bgHex: '#070b19',
    cardBgHex: 'rgba(15, 23, 42, 0.95)',
    cardBorderHex: 'rgba(30, 41, 59, 0.95)',
    accentBorderHex: 'rgba(99, 102, 241, 0.3)',
    accentTextHex: '#818cf8',
    gradientFromHex: '#6366f1',
    gradientToHex: '#a855f7',
    badgeBgHex: 'rgba(99, 102, 241, 0.15)'
  }
};
