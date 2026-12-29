import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Sparkles,
  CheckCircle2,
  Copy,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Check,
  Clock,
  Send,
  XCircle,
  History,
  BookOpen,
  UserCheck,
  Search,
} from 'lucide-react';
import { User, PaymentDeposit, SiteConfig } from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface AddFundsViewProps {
  user: User | null;
  deposits: PaymentDeposit[];
  siteConfig?: SiteConfig | null;
  onDeposit?: (
    amount: number,
    method: 'gcash' | 'paymaya' | 'crypto' | 'paypal' | 'bank',
    referenceNo: string,
    targetUsername?: string
  ) => Promise<PaymentDeposit | boolean | null>;
  onCreateDeposit?: (
    amount: number,
    method: 'gcash' | 'paymaya' | 'crypto' | 'paypal' | 'bank',
    referenceNo: string,
    targetUsername?: string
  ) => Promise<PaymentDeposit | boolean | null>;
  onVerifyUsername?: (username: string) => Promise<{
    exists: boolean;
    user?: { id: string; username: string; avatarChibi?: string };
    error?: string;
  }>;
  onOpenAuth?: () => void;
  themeConfig?: any;
}

export const AddFundsView: React.FC<AddFundsViewProps> = ({
  user,
  deposits,
  siteConfig,
  onDeposit,
  onCreateDeposit,
  onVerifyUsername,
  onOpenAuth,
  themeConfig,
}) => {
  const handleDepositFunc = onDeposit || onCreateDeposit;
  const [activeTab, setActiveTab] = useState<'submit' | 'accounts' | 'history'>('submit');
  const [paymentMethod, setPaymentMethod] = useState<'gcash' | 'paymaya'>('gcash');
  const [targetUsername, setTargetUsername] = useState(user?.username || '');
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'checking' | 'verified' | 'error';
    username?: string;
    avatarChibi?: string;
    message?: string;
  }>({ status: 'idle' });
  const [referenceNo, setReferenceNo] = useState('');
  const [amountInput, setAmountInput] = useState('100');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedDeposit, setSubmittedDeposit] = useState<PaymentDeposit | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  useEffect(() => {
    if (user?.username && !targetUsername) {
      setTargetUsername(user.username);
    }
  }, [user?.username]);

  const isLight = themeConfig?.isLight ?? false;

  const gcashNum = siteConfig?.gcashNumber || '09918273645';
  const gcashName = siteConfig?.gcashAccountName || 'SITE OWNER / CHIBIBOOST';
  const mayaNum = siteConfig?.mayaNumber || '09918273645';
  const mayaName = siteConfig?.mayaAccountName || 'SITE OWNER / CHIBIBOOST';

  const numAmount = parseFloat(amountInput) || 0;
  const bonusPreview = numAmount >= 500 ? Math.round(numAmount * 0.1 * 100) / 100 : 0;

  const pendingCount = deposits.filter((d) => d.status === 'Pending').length;

  const copyToClipboard = (text: string, targetKey: string) => {
    soundManager.playPop();
    navigator.clipboard.writeText(text);
    setCopiedTarget(targetKey);
    setTimeout(() => setCopiedTarget(null), 2000);
  };

  const handleVerifyAccount = async () => {
    const clean = targetUsername.trim();
    if (!clean) {
      setVerifyState({ status: 'error', message: 'Ilagay muna ang username na i-ve-verify.' });
      return;
    }
    if (!user) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    if (!onVerifyUsername) return;
    soundManager.playPop();
    setVerifyState({ status: 'checking' });
    const res = await onVerifyUsername(clean);
    if (res.exists && res.user) {
      soundManager.playSuccessChime();
      setTargetUsername(res.user.username);
      setVerifyState({
        status: 'verified',
        username: res.user.username,
        avatarChibi: res.user.avatarChibi,
        message: `Verified account: @${res.user.username}`,
      });
    } else {
      setVerifyState({
        status: 'error',
        message: res.error || `Account "@${clean}" not found.`,
      });
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmittedDeposit(null);

    if (!user) {
      setErrorMsg('Mangyaring mag-login muna para makapag-cash in.');
      if (onOpenAuth) onOpenAuth();
      return;
    }

    const cleanTargetUsername = targetUsername.trim() || user.username;

    if (!referenceNo.trim()) {
      setErrorMsg('Pakilagay ang Reference Number mula sa iyong GCash o Maya resibo.');
      return;
    }

    if (numAmount <= 0 || isNaN(numAmount)) {
      setErrorMsg('Pakilagay ang wastong halaga na hihigit sa ₱0 (kahit anong amount).');
      return;
    }

    setLoading(true);
    soundManager.playPop();

    try {
      if (!handleDepositFunc) {
        setErrorMsg('Deposit service unavailable.');
        setLoading(false);
        return;
      }
      const dep = await handleDepositFunc(
        numAmount,
        paymentMethod,
        referenceNo.trim(),
        cleanTargetUsername
      );
      if (dep) {
        soundManager.playSuccessChime();
        const preview: PaymentDeposit =
          typeof dep === 'object'
            ? dep
            : {
                id: 'PENDING',
                userId: user.id,
                username: cleanTargetUsername,
                amount: numAmount,
                bonusAmount: bonusPreview,
                method: paymentMethod,
                referenceNo: referenceNo.trim(),
                status: 'Pending',
                createdAt: new Date().toISOString(),
                receiptNumber: `REC-${paymentMethod.toUpperCase()}`,
              };
        setSubmittedDeposit(preview);
        setReferenceNo('');
      } else {
        setErrorMsg('Failed to submit deposit request. Please check the username & reference number.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error processing deposit request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner (Compact & Clean) */}
      <div
        className={`relative overflow-hidden chamfer-panel ${
          isLight
            ? 'bg-gradient-to-br from-purple-50 via-white to-violet-100 border-purple-200/90 shadow-lg text-slate-800'
            : 'bg-gradient-to-br from-[#0e081a] via-[#150a28] to-[#080410] border-purple-500/35 shadow-xl text-white'
        } border p-4 sm:p-5 transition-all`}
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <ChibiAvatar type="bunny" size="md" animated />
            <div>
              <div
                className={`inline-flex items-center gap-1.5 ${
                  isLight
                    ? 'bg-purple-100 text-purple-800 border-purple-300'
                    : 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                } border px-2.5 py-0.5 rounded-xl text-[11px] font-bold mb-1`}
              >
                <ShieldCheck className="w-3 h-3 text-purple-400" />
                <span>ANY AMOUNT · USERNAME VERIFICATION</span>
              </div>
              <h1 className={`font-display text-xl sm:text-2xl font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Add Funds (Cash-in)
              </h1>
            </div>
          </div>

          <div
            className={`${
              isLight ? 'bg-white/90 border-purple-200 shadow-sm' : 'bg-[#080511]/90 border-purple-500/35'
            } border px-4 py-2 rounded-2xl text-center shrink-0 w-full sm:w-auto flex sm:flex-col items-center justify-between sm:justify-center gap-1`}
          >
            <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'} font-bold uppercase tracking-wider`}>
              Current Balance
            </span>
            <span className="text-xl sm:text-2xl font-black text-emerald-400 font-mono tabular-nums">
              ₱ {user ? user.balance.toFixed(2) : '0.00'}
            </span>
          </div>
        </div>
      </div>

      {/* Modern Navigation Tabs */}
      <div className={`${isLight ? 'bg-white border-purple-200' : 'bg-[#0e081a]/90 border-purple-500/30'} border rounded-2xl p-1.5 flex items-center gap-1 shadow-md`}>
        {[
          { id: 'submit', label: 'Cash-In (Submit Ref)', icon: Send, emoji: '💳' },
          { id: 'accounts', label: 'Owner Accounts & Guide', icon: BookOpen, emoji: '📱' },
          {
            id: 'history',
            label: 'Deposit History',
            icon: History,
            emoji: '📜',
            badge: pendingCount > 0 ? pendingCount : undefined,
          },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundManager.playPop();
                setActiveTab(tab.id as any);
              }}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer relative ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <span>{tab.emoji}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.id === 'submit' ? 'Cash-In' : tab.id === 'accounts' ? 'Accounts' : 'History'}</span>
              {Boolean(tab.badge && tab.badge > 0) && (
                <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-1.5 py-0.2 rounded-full font-mono animate-pulse">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUBMIT REFERENCE NUMBER */}
      {activeTab === 'submit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Main Form */}
          <form
            onSubmit={handleDepositSubmit}
            className={`lg:col-span-7 chamfer-panel ${
              isLight
                ? 'bg-white/95 border-purple-200/90 text-slate-800 shadow-sm'
                : 'bg-[#0e081a]/92 border-purple-500/30 text-slate-100 shadow-xl'
            } border p-5 sm:p-6 space-y-4`}
          >
            <div className={`border-b ${isLight ? 'border-purple-100' : 'border-purple-500/20'} pb-3`}>
              <h2 className={`text-base font-black ${isLight ? 'text-slate-900' : 'text-white'} flex items-center gap-2`}>
                <Send className="w-4 h-4 text-purple-400" />
                <span>Submit Cash-In & Verify Username</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pwedeng mag-cash in ng kahit anong amount. Ilagay ang target username at reference number para ma-verify at ma-approve ng Admin.
              </p>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'gcash' as const, label: 'GCash', sub: gcashNum },
                  { id: 'paymaya' as const, label: 'Maya', sub: mayaNum },
                ].map((m) => {
                  const selected = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setPaymentMethod(m.id);
                      }}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300 shadow-md'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-purple-300'
                          : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black uppercase">{m.label}</div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">{m.sub}</div>
                      </div>
                      {selected && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Username + Verify */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Target Account Username
                </label>
                <span className="text-[10px] text-cyan-400 font-bold">
                  Pwedeng sarili or ibang user
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-purple-400 font-mono">
                    @
                  </span>
                  <input
                    type="text"
                    id="deposit-target-username"
                    placeholder="username na lalagyan ng balance"
                    value={targetUsername}
                    onChange={(e) => {
                      setTargetUsername(e.target.value);
                      setVerifyState({ status: 'idle' });
                    }}
                    className={`w-full border rounded-2xl pl-8 pr-3 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                        : 'bg-slate-800/90 border-slate-700 text-slate-100 placeholder-slate-500'
                    }`}
                  />
                </div>
                {onVerifyUsername && (
                  <button
                    type="button"
                    onClick={handleVerifyAccount}
                    disabled={verifyState.status === 'checking' || !targetUsername.trim()}
                    className="px-4 py-3 rounded-2xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-purple-200 text-xs font-black transition flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{verifyState.status === 'checking' ? 'Checking...' : 'Verify'}</span>
                  </button>
                )}
              </div>

              {verifyState.status === 'verified' && (
                <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-xl font-bold">
                  <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{verifyState.message}</span>
                </div>
              )}
              {verifyState.status === 'error' && (
                <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-2 rounded-xl font-bold">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{verifyState.message}</span>
                </div>
              )}
            </div>

            {/* Reference Number Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>{paymentMethod === 'paymaya' ? 'Maya' : 'GCash'} Reference Number</span>
                <span className="text-[10px] text-pink-400 font-bold">* Required</span>
              </label>
              <input
                type="text"
                id="deposit-reference-number"
                placeholder="e.g. 100293848192 o REF-849201"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className={`w-full border rounded-2xl px-4 py-3 text-sm font-mono font-bold focus:outline-none focus:border-emerald-500 transition ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                    : 'bg-slate-800/90 border-slate-700 text-slate-100 placeholder-slate-500'
                }`}
              />
            </div>

            {/* Amount Input (Any Positive Amount) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Amount Sent (PHP)
                </label>
                <span className="text-[11px] text-emerald-400 font-bold font-mono">
                  Any Amount (No Minimum · Decimals OK)
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400 font-mono">
                  ₱
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  id="deposit-amount-input"
                  placeholder="Enter any amount e.g. 5, 25.50, 500"
                  value={amountInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^\d*\.?\d{0,2}$/.test(val)) {
                      setAmountInput(val);
                    }
                  }}
                  className={`w-full border rounded-2xl pl-9 pr-4 py-3 text-xl font-black font-mono focus:outline-none focus:border-emerald-500 transition ${
                    isLight
                      ? 'bg-white border-slate-300 text-emerald-700'
                      : 'bg-slate-800/90 border-slate-700 text-emerald-300'
                  }`}
                />
              </div>

              {/* Quick Amount Pills */}
              <div className="flex items-center gap-1.5 pt-1 overflow-x-auto pb-1">
                {['10', '20', '50', '100', '300', '500', '1000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setAmountInput(preset);
                    }}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                      amountInput === preset
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    ₱{preset}
                  </button>
                ))}
              </div>
              {bonusPreview > 0 && (
                <div className="text-[11px] text-emerald-300 font-mono font-bold">
                  +10% Promo Bonus included on approval: +₱{bonusPreview.toFixed(2)} (Total credit: ₱{(numAmount + bonusPreview).toFixed(2)})
                </div>
              )}
            </div>

            {/* Admin Approval Notice Callout */}
            <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-2xl flex items-start gap-2 text-xs text-amber-200">
              <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <strong className="block font-black text-amber-300 text-xs">
                  Admin Verification Queue
                </strong>
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  I-ve-verify ng Admin ang username at Reference Number bago ma-credit ang balance.
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs p-3 rounded-2xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              id="btn-submit-deposit-reference"
              disabled={loading || numAmount <= 0 || !referenceNo.trim()}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 hover:from-emerald-400 text-white font-black text-sm sm:text-base rounded-2xl shadow-xl shadow-emerald-500/25 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span>Ipinapadala sa Admin Queue...</span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>
                    Submit ₱{numAmount.toFixed(2)} for @{targetUsername.trim() || user?.username || 'user'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Payment Accounts Box (Side) */}
          <div className="lg:col-span-5 space-y-3">
            <div className={`${isLight ? 'bg-white border-purple-200 text-slate-800' : 'bg-[#0e081a]/92 border-purple-500/35 text-slate-100'} border rounded-3xl p-5 space-y-3 shadow-xl`}>
              <div className={`flex items-center justify-between border-b ${isLight ? 'border-purple-100' : 'border-purple-500/20'} pb-2.5`}>
                <h3 className={`text-xs font-black ${isLight ? 'text-slate-900' : 'text-white'} uppercase tracking-wider flex items-center gap-1.5`}>
                  <Wallet className="w-3.5 h-3.5 text-purple-400" />
                  <span>Owner Payment Accounts</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('accounts')}
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold underline"
                >
                  View Full Guide
                </button>
              </div>

              {/* GCash */}
              <div className="bg-slate-800/90 border border-blue-500/30 p-3 rounded-2xl text-left space-y-1">
                <div className="flex items-center justify-between text-[11px] text-blue-400 font-bold uppercase">
                  <span>📱 GCash</span>
                  <span className="text-[9px] text-slate-400">{gcashName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-950/80 p-2 rounded-xl border border-slate-800">
                  <span className="font-mono font-black text-emerald-400 text-sm">{gcashNum}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(gcashNum, 'gcash')}
                    className="px-2.5 py-0.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-lg border border-emerald-500/40 text-xs transition flex items-center gap-1 cursor-pointer font-bold"
                  >
                    {copiedTarget === 'gcash' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'gcash' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Maya */}
              <div className="bg-slate-800/90 border border-emerald-500/30 p-3 rounded-2xl text-left space-y-1">
                <div className="flex items-center justify-between text-[11px] text-emerald-400 font-bold uppercase">
                  <span>💳 Maya</span>
                  <span className="text-[9px] text-slate-400">{mayaName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-950/80 p-2 rounded-xl border border-slate-800">
                  <span className="font-mono font-black text-emerald-400 text-sm">{mayaNum}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(mayaNum, 'maya')}
                    className="px-2.5 py-0.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-lg border border-emerald-500/40 text-xs transition flex items-center gap-1 cursor-pointer font-bold"
                  >
                    {copiedTarget === 'maya' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'maya' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Step preview */}
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-[11px] text-slate-300 space-y-1">
                <div className="font-bold text-amber-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-yellow-400" />
                  <span>Paalala:</span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  I-send ang pondo sa alinman sa mga numero sa itaas, kopyahin ang Ref No., at i-submit.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OWNER ACCOUNTS & FULL GUIDE */}
      {activeTab === 'accounts' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 space-y-5 shadow-xl">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              <span>Owner Payment Accounts & Step-by-Step Guide</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Gamitin ang mga verified payment accounts sa ibaba para sa inyong manual cash-in transfer.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* GCash Full Card */}
            <div className="bg-slate-950 border border-blue-500/40 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📱</span>
                  <div>
                    <h4 className="font-black text-white text-sm">GCash Manual Transfer</h4>
                    <span className="text-[10px] text-blue-400 font-bold">Recommended</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Account Number:</span>
                  <span className="font-mono font-black text-emerald-400 text-sm">{gcashNum}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Account Name:</span>
                  <span className="font-bold text-white text-xs">{gcashName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(gcashNum, 'gcash-full')}
                className="w-full py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedTarget === 'gcash-full' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTarget === 'gcash-full' ? 'Copied GCash Number' : 'Copy GCash Number'}</span>
              </button>
            </div>

            {/* Maya Full Card */}
            <div className="bg-slate-950 border border-emerald-500/40 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💳</span>
                  <div>
                    <h4 className="font-black text-white text-sm">Maya Manual Transfer</h4>
                    <span className="text-[10px] text-emerald-400 font-bold">Fast Approval</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Account Number:</span>
                  <span className="font-mono font-black text-emerald-400 text-sm">{mayaNum}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Account Name:</span>
                  <span className="font-bold text-white text-xs">{mayaName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(mayaNum, 'maya-full')}
                className="w-full py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedTarget === 'maya-full' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTarget === 'maya-full' ? 'Copied Maya Number' : 'Copy Maya Number'}</span>
              </button>
            </div>
          </div>

          {/* Instructions Box */}
          <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3 text-xs">
            <h4 className="font-bold text-emerald-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span>Detalyadong Hakbang:</span>
            </h4>
            {siteConfig?.manualPaymentInstructions ? (
              <p className="text-slate-300 leading-relaxed whitespace-pre-line">
                {siteConfig.manualPaymentInstructions}
              </p>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-slate-300 leading-relaxed">
                <li>Buksan ang inyong <strong>GCash</strong> o <strong>Maya</strong> app.</li>
                <li>I-send ang ninanais na halaga (kahit anong amount, walang minimum) sa mga numerong nakasaad sa itaas.</li>
                <li>I-screenshot o kopyahin ang <strong>Reference Number</strong> mula sa inyong confirmation SMS / resibo.</li>
                <li>Bumalik sa tab na <strong>Cash-In (Submit Ref)</strong>, i-paste ang Ref No. at Amount, saka i-click ang Submit.</li>
                <li>I-ve-verify at ia-approve ng Super Admin ang pondo sa lalong madaling panahon.</li>
              </ol>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setActiveTab('submit');
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Pumunta sa Submit Ref Page</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DEPOSIT HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-400" />
                <span>Cash-In Transaction History</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Subaybayan ang status ng inyong submitted reference numbers.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700">
              {deposits.length} Records
            </span>
          </div>

          {deposits.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-500 bg-slate-950/40 rounded-2xl border border-slate-800/60 space-y-2">
              <Clock className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="font-bold text-slate-400">Wala pang cash-in requests na naitala.</p>
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setActiveTab('submit');
                }}
                className="text-emerald-400 hover:underline font-bold text-xs"
              >
                Mag-submit ng bagong cash-in dito →
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-800/80 text-slate-400 font-bold uppercase border-b border-slate-700">
                  <tr>
                    <th className="p-3">Account</th>
                    <th className="p-3">Reference No</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Date Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {deposits.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-800/50 transition">
                      <td className="p-3 font-bold text-purple-300">
                        <div>@{d.username}</div>
                        <div className="text-[10px] text-slate-500 uppercase font-mono">{d.method}</div>
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-200">
                        {d.referenceNo}
                      </td>
                      <td className="p-3 font-mono font-black text-emerald-400 text-sm">
                        ₱{d.amount.toFixed(2)}
                      </td>
                      <td className="p-3">
                        {d.status === 'Completed' ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-bold border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            Approved & Credited
                          </span>
                        ) : d.status === 'Rejected' ? (
                          <span className="inline-flex items-center gap-1 bg-rose-500/20 text-rose-300 px-2.5 py-1 rounded-full text-[10px] font-bold border border-rose-500/30">
                            <XCircle className="w-3 h-3 text-rose-400" />
                            Rejected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-full text-[10px] font-bold border border-amber-500/30 animate-pulse">
                            <Clock className="w-3 h-3 text-amber-400" />
                            Pending Approval
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-[11px] text-slate-400 font-mono">
                        {new Date(d.createdAt).toLocaleDateString()}{' '}
                        {new Date(d.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Submitted Deposit Pending Modal */}
      {submittedDeposit && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-amber-500/40 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto border border-amber-500/40 animate-pulse">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-black text-white">Deposit Request Submitted!</h3>
              <p className="text-xs text-amber-300 font-bold">
                Pending Admin Verification & Approval
              </p>
            </div>

            <div className="bg-slate-800/80 rounded-2xl p-4 space-y-2 text-xs font-mono border border-slate-700">
              <div className="flex justify-between text-slate-400">
                <span>Target Account:</span>
                <span className="text-purple-300 font-bold">@{submittedDeposit.username}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Method:</span>
                <span className="text-slate-200 font-bold uppercase">{submittedDeposit.method}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Reference No:</span>
                <span className="text-amber-300 font-bold">{submittedDeposit.referenceNo}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Amount:</span>
                <span className="text-white font-bold">₱{submittedDeposit.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Status:</span>
                <span className="text-amber-400 font-black uppercase">Pending Approval</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              Naipadala na sa Admin ang request para kay @{submittedDeposit.username}. Pagkatapos ma-verify ang reference number, papasok ang pondo sa balance.
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  soundManager.playPop();
                  setSubmittedDeposit(null);
                  setActiveTab('history');
                }}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl transition text-xs cursor-pointer"
              >
                View History
              </button>
              <button
                onClick={() => {
                  soundManager.playPop();
                  setSubmittedDeposit(null);
                }}
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-2xl transition text-xs cursor-pointer"
              >
                OK, Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
