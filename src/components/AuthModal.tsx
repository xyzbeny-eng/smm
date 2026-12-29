import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { User, Lock, Sparkles, LogIn, UserPlus, AlertCircle, Eye, EyeOff, X } from 'lucide-react';
import { ChibiAvatar, ChibiType } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  onRegister: (
    username: string,
    password: string,
    avatarChibi?: ChibiType
  ) => Promise<{ success: boolean; error?: string }>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onLogin,
  onRegister,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState(() => localStorage.getItem('chibi_saved_login_user') || '');
  const [password, setPassword] = useState(() => localStorage.getItem('chibi_saved_login_pass') || '');
  const [rememberMe, setRememberMe] = useState(true);
  const [selectedAvatar, setSelectedAvatar] = useState<ChibiType>('neko');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync mode, clear errors, and hydrate saved credentials when opening modal
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      const savedU = localStorage.getItem('chibi_saved_login_user');
      const savedP = localStorage.getItem('chibi_saved_login_pass');
      if (savedU && !username) setUsername(savedU);
      if (savedP && !password) setPassword(savedP);
    }
  }, [isOpen, initialMode]);

  const avatarsList: { id: ChibiType; name: string }[] = [
    { id: 'neko', name: 'Neko' },
    { id: 'sakura', name: 'Sakura' },
    { id: 'mecha', name: 'Mecha' },
    { id: 'dragon', name: 'Dragon' },
    { id: 'bunny', name: 'Bunny' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;

    setErrorMsg(null);
    setLoading(true);
    soundManager.playPop();

    try {
      const res =
        mode === 'login'
          ? await onLogin(username.trim(), password.trim())
          : await onRegister(username.trim(), password.trim(), selectedAvatar);

      if (res.success) {
        soundManager.playSuccessChime();
        if (rememberMe) {
          localStorage.setItem('chibi_saved_login_user', username.trim());
          localStorage.setItem('chibi_saved_login_pass', password.trim());
        } else {
          localStorage.removeItem('chibi_saved_login_user');
          localStorage.removeItem('chibi_saved_login_pass');
        }
        onClose();
      } else {
        soundManager.playError();
        setErrorMsg(res.error || 'Authentication failed. Please check credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[140] bg-[#04020a]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.div
            key="auth-modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative bg-[#0e081a]/95 border border-purple-500/40 rounded-3xl max-w-md w-full p-6 shadow-[0_24px_80px_rgba(147,51,234,0.38)] overflow-hidden space-y-5 my-auto"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication modal"
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-2 rounded-full hover:bg-purple-500/20 transition z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Decorative Neon Auras */}
            <div className="absolute -top-12 -right-12 w-40 h-40 bg-purple-600/25 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-cyan-500/15 rounded-full blur-2xl pointer-events-none" />

            {/* Header Avatar */}
            <div className="flex flex-col items-center text-center space-y-2 relative">
              <motion.div
                key={mode === 'login' ? 'login-avatar' : selectedAvatar}
                initial={{ scale: 0.9, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              >
                <ChibiAvatar type={mode === 'login' ? 'sakura' : selectedAvatar} size="hero" animated />
              </motion.div>
              <div className="inline-flex items-center gap-1.5 bg-purple-500/20 text-purple-200 border border-purple-400/40 px-3 py-1 rounded-xl text-[11px] font-bold">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span>FAST MEMBER ACCESS</span>
              </div>
              <h2 className="font-display text-2xl font-black text-white">
                {mode === 'login' ? 'Welcome Back' : 'Create Account'}
              </h2>
              <p className="text-xs text-slate-300">
                {mode === 'login'
                  ? 'Sign in with your username and password to open your panel.'
                  : 'Pick your username, password, and chibi avatar to start boosting.'}
              </p>
            </div>

            {/* Tab Switcher */}
            <div className="grid grid-cols-2 bg-[#07040f] p-1 rounded-2xl border border-purple-500/30 relative">
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`relative py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer z-10 ${
                  mode === 'login' ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'login' && (
                  <motion.div
                    layoutId="authTabHighlight"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 shadow-md -z-10"
                  />
                )}
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setMode('register');
                  setErrorMsg(null);
                }}
                className={`relative py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer z-10 ${
                  mode === 'register' ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'register' && (
                  <motion.div
                    layoutId="authTabHighlight"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 shadow-md -z-10"
                  />
                )}
                <UserPlus className="w-3.5 h-3.5" />
                <span>Sign Up</span>
              </button>
            </div>

            {/* Error Alert */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, y: -6, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="bg-rose-500/20 border border-rose-500/45 text-rose-200 px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-2 overflow-hidden"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Auth Form */}
            <form onSubmit={handleSubmit} className="space-y-4 text-xs relative">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-purple-300/70 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="Enter username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-[#130b24] border border-purple-500/30 rounded-2xl pl-10 pr-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-medium transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-purple-300/70 absolute left-3.5 top-3.5" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#130b24] border border-purple-500/30 rounded-2xl pl-10 pr-10 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-medium transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Avatar Selector in Register Mode */}
              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <label className="block text-slate-300 font-bold mb-1">Choose Chibi Avatar</label>
                    <div className="flex items-center justify-around bg-[#130b24]/90 p-2 rounded-2xl border border-purple-500/25">
                      {avatarsList.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            soundManager.playPop();
                            setSelectedAvatar(av.id);
                          }}
                          className={`p-1.5 rounded-xl transition flex flex-col items-center cursor-pointer ${
                            selectedAvatar === av.id
                              ? 'bg-purple-500/30 border border-cyan-400 ring-2 ring-cyan-400/40'
                              : 'hover:bg-purple-500/15 border border-transparent'
                          }`}
                        >
                          <ChibiAvatar type={av.id} size="sm" />
                          <span className="text-[10px] text-slate-300 mt-0.5">{av.name}</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Remember Credentials Option */}
              <div className="flex items-center justify-between py-1 px-1">
                <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-purple-500/40 bg-[#130b24] text-purple-500 focus:ring-cyan-400 focus:ring-offset-0"
                  />
                  <span className="text-xs font-semibold">Tandaan ang login (Auto-save)</span>
                </label>
                <span className="text-[10px] text-cyan-300 font-bold bg-cyan-500/10 px-2.5 py-0.5 rounded-lg border border-cyan-400/25">
                  Safe & Fast
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || !username || !password}
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:brightness-110 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-purple-600/30 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {loading
                    ? 'Processing...'
                    : mode === 'login'
                    ? 'Log In Now'
                    : 'Create Account & Access Dashboard'}
                </span>
              </button>
            </form>

            {/* Clean Info Footer */}
            <div className="bg-[#130b24]/70 p-3 rounded-2xl border border-purple-500/20 text-[11px] text-slate-300 text-center">
              Instant access to live SMM order dispatch, rate cards, and wallet tools.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

