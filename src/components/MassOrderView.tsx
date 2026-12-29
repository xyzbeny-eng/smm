import React, { useState, useMemo, useDeferredValue } from 'react';
import {
  Layers,
  Sparkles,
  Zap,
  CheckCircle2,
  AlertCircle,
  FileText,
  Copy,
  Trash2,
  HelpCircle,
  Flame,
} from 'lucide-react';
import { User, SMMService } from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface MassOrderViewProps {
  user: User | null;
  services: SMMService[];
  onMassSubmit?: (massData: string) => Promise<any>;
  onPlaceMassOrders?: (items: { serviceId: number; link: string; quantity: number }[]) => Promise<any>;
  onOpenAuth?: () => void;
  themeConfig?: any;
}

export const MassOrderView: React.FC<MassOrderViewProps> = ({
  user,
  services = [],
  onMassSubmit,
  onPlaceMassOrders,
  onOpenAuth,
  themeConfig,
}) => {
  const [massText, setMassText] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultData, setResultData] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const isLight = themeConfig?.isLight ?? false;

  // Sample bulk orders template
  const sampleTemplate = `101|https://instagram.com/chibiboost_official|2000\n201|https://www.tiktok.com/@chibiboost/video/73918239102|10000\n301|https://youtu.be/dQw4w9WgXcQ|1000`;

  const handlePasteSample = () => {
    soundManager.playPop();
    setMassText(sampleTemplate);
  };

  const handleClear = () => {
    soundManager.playPop();
    setMassText('');
    setResultData(null);
    setErrorMsg('');
  };

  const deferredMassText = useDeferredValue(massText);

  const serviceById = useMemo(() => {
    const map = new Map<number, SMMService>();
    (services || []).forEach((serv) => map.set(serv.id, serv));
    return map;
  }, [services]);

  // Parse lines for live estimation
  const { parsedLines, estimatedCharge } = useMemo(() => {
    const lines = deferredMassText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    let total = 0;
    const discountPercent =
      user?.role === 'admin'
        ? Math.max(user?.customDiscount || 0, 15)
        : user?.customDiscount || 0;

    lines.forEach((line) => {
      const parts = line.split('|');
      if (parts.length >= 3) {
        const sId = parseInt(parts[0], 10);
        const qty = parseInt(parts[2], 10);
        const s = serviceById.get(sId);
        if (s && !isNaN(qty)) {
          const rate = discountPercent > 0 ? s.ratePer1000 * (1 - discountPercent / 100) : s.ratePer1000;
          total += (qty / 1000) * rate;
        }
      }
    });

    return { parsedLines: lines, estimatedCharge: total };
  }, [deferredMassText, serviceById, user?.role, user?.customDiscount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResultData(null);

    if (!user) {
      if (onOpenAuth) onOpenAuth();
      setErrorMsg('Please login to submit mass orders.');
      return;
    }

    const submitLines = massText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (submitLines.length === 0) {
      setErrorMsg('Please enter at least one bulk order line.');
      return;
    }

    setLoading(true);
    soundManager.playPop();

    try {
      if (onPlaceMassOrders) {
        const items: { serviceId: number; link: string; quantity: number }[] = [];
        submitLines.forEach((line) => {
          const parts = line.split('|');
          if (parts.length >= 3) {
            const sId = parseInt(parts[0], 10);
            const l = parts[1].trim();
            const q = parseInt(parts[2], 10);
            if (!isNaN(sId) && l && !isNaN(q)) {
              items.push({ serviceId: sId, link: l, quantity: q });
            }
          }
        });
        if (items.length === 0) {
          setErrorMsg('No valid order lines found in format service_id|link|quantity');
          setLoading(false);
          return;
        }
        const ok = await onPlaceMassOrders(items);
        if (ok) {
          soundManager.playSuccessChime();
          setResultData({ success: true, count: items.length });
          setMassText('');
        } else {
          setErrorMsg('Failed to process bulk order.');
        }
      } else if (onMassSubmit) {
        const res = await onMassSubmit(massText);
        if (res.success) {
          soundManager.playSuccessChime();
          setResultData(res);
          setMassText('');
        } else {
          setErrorMsg(res.error || 'Failed to process mass order.');
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error executing mass order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Anime Banner */}
      <div className={`relative overflow-hidden chamfer-panel ${
        isLight
          ? 'bg-gradient-to-br from-purple-50 via-white to-violet-100 border-purple-200/90 shadow-xl text-slate-800'
          : 'bg-gradient-to-br from-[#0e081a] via-[#150a28] to-[#080410] border-purple-500/35 shadow-2xl text-white'
      } border p-6 transition-all`}>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <ChibiAvatar type="dragon" size="hero" animated />
            <div>
              <div className={`inline-flex items-center gap-2 ${
                isLight ? 'bg-purple-100 text-purple-800 border-purple-300' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'
              } border px-3 py-1 rounded-xl text-xs font-bold mb-2`}>
                <Flame className="w-3.5 h-3.5 text-purple-400" />
                <span>BULK MASS ORDER MODE</span>
              </div>
              <h1 className={`font-display text-2xl sm:text-3xl font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Mass / Bulk Orders (Multiple Links)
              </h1>
              <p className={`text-xs sm:text-sm ${isLight ? 'text-slate-600' : 'text-slate-300'} mt-1 max-w-xl`}>
                Place hundreds of orders at once using line-by-line format: <code className={`${
                  isLight ? 'text-purple-700 bg-purple-100 border border-purple-200' : 'text-purple-300 bg-[#080511]'
                } px-1.5 py-0.5 rounded font-mono`}>service_id|link|quantity</code>
              </p>
            </div>
          </div>

          <div className={`${
            isLight ? 'bg-white/90 border-purple-200 shadow-sm' : 'bg-[#080511]/90 border-purple-500/30'
          } border p-4 rounded-2xl text-center shrink-0 w-full md:w-auto`}>
            <div className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'} font-bold uppercase`}>Estimated Lines</div>
            <div className="text-2xl font-black text-purple-400 tabular-nums">{parsedLines.length} Orders</div>
            <div className={`text-xs ${isLight ? 'text-slate-700' : 'text-slate-300'} font-bold mt-1 tabular-nums`}>
              Est. Charge: ₱{estimatedCharge.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* Input Box */}
        <div className={`lg:col-span-8 ${
          isLight ? 'bg-white/95 border-purple-200/90 text-slate-800 shadow-sm' : 'bg-[#0e081a]/92 border-purple-500/30 text-slate-100 shadow-xl'
        } chamfer-panel border p-4 sm:p-6 space-y-4`}>
          <div className="flex items-center justify-between">
            <label className={`text-xs font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'} uppercase tracking-wider flex items-center gap-2`}>
              <FileText className="w-4 h-4 text-purple-400" />
              <span>Enter Bulk Orders (One Per Line)</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePasteSample}
                className={`text-xs font-bold ${
                  isLight
                    ? 'text-purple-700 hover:text-purple-800 bg-purple-100 border border-purple-300'
                    : 'text-purple-300 hover:text-purple-200 bg-purple-500/20 border border-purple-500/35'
                } px-3 py-1 rounded-xl transition flex items-center gap-1 cursor-pointer`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Insert Sample</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className={`text-xs font-bold ${
                  isLight ? 'text-slate-600 hover:text-rose-600 bg-slate-100 border border-slate-200' : 'text-slate-400 hover:text-rose-400 bg-[#140c26]'
                } px-2.5 py-1 rounded-xl transition flex items-center gap-1 cursor-pointer`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <textarea
            rows={10}
            value={massText}
            onChange={(e) => setMassText(e.target.value)}
            placeholder={`101|https://instagram.com/user|2000\n201|https://tiktok.com/@user/video/123|10000\n301|https://youtube.com/watch?v=xxx|1000`}
            className={`w-full border rounded-2xl p-4 text-xs font-mono transition leading-relaxed focus:outline-none focus:border-purple-400 ${
              isLight
                ? 'bg-white border-purple-200 text-slate-800 placeholder-slate-400'
                : 'bg-[#080511] border-purple-500/25 text-purple-100 placeholder-slate-500'
            }`}
          />

          {errorMsg && (
            <div className={`${
              isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            } text-xs p-3.5 rounded-2xl border flex items-center gap-2`}>
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || parsedLines.length === 0}
            className={`w-full py-4 rounded-2xl font-black text-base transition-all flex items-center justify-center gap-2 shadow-xl ${
              parsedLines.length > 0
                ? 'bg-gradient-to-r from-amber-500 via-purple-600 to-indigo-600 hover:from-amber-400 text-white shadow-purple-500/25 cursor-pointer'
                : isLight
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
            }`}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Zap className="w-5 h-5 animate-spin text-amber-300" />
                <span>Processing Mass Orders...</span>
              </span>
            ) : (
              <>
                <Layers className="w-5 h-5" />
                <span>Submit {parsedLines.length} Mass Orders (Est. ₱{estimatedCharge.toFixed(2)})</span>
              </>
            )}
          </button>

          {/* Results Summary Box */}
          {resultData && (
            <div className={`${
              isLight ? 'bg-white border-purple-200 shadow-sm' : 'bg-[#080511] border-purple-500/35'
            } border rounded-2xl p-5 space-y-3`}>
              <div className={`flex items-center justify-between border-b ${isLight ? 'border-slate-100' : 'border-purple-500/20'} pb-2`}>
                <h4 className={`text-sm font-extrabold ${isLight ? 'text-slate-900' : 'text-white'} flex items-center gap-2`}>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Mass Order Execution Report</span>
                </h4>
                <span className={`text-xs ${isLight ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-500/20 text-emerald-300'} px-2 py-0.5 rounded font-bold tabular-nums`}>
                  {resultData.successfulCount ?? resultData.count ?? 0} / {resultData.totalLines ?? resultData.count ?? 0} Submitted
                </span>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 font-mono text-xs">
                {resultData.results?.map((res: any, idx: number) => (
                  <div
                    key={idx}
                    className={`p-2 rounded-xl border flex items-center justify-between ${
                      res.success
                        ? isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : isLight ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <span className="truncate max-w-md">{res.line}</span>
                    <span className="font-bold shrink-0 ml-2">
                      {res.success ? `SUCCESS #${res.orderId}` : `FAILED: ${res.error}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Format Guide */}
        <div className={`lg:col-span-4 ${
          isLight ? 'bg-white/95 border-purple-200/90 text-slate-800 shadow-sm' : 'bg-[#0e081a]/92 border-purple-500/30 text-slate-100 shadow-xl'
        } chamfer-panel border p-4 sm:p-6 space-y-4`}>
          <h3 className={`text-sm font-black ${isLight ? 'text-slate-900' : 'text-white'} uppercase tracking-wider flex items-center gap-2`}>
            <HelpCircle className="w-4 h-4 text-purple-400" />
            <span>Mass Order Rules & Format</span>
          </h3>

          <div className={`text-xs space-y-3 ${isLight ? 'text-slate-600' : 'text-slate-300'} leading-relaxed`}>
            <p>
              Each line must strictly follow the pipe delimiter format:
            </p>
            <div className={`${
              isLight ? 'bg-pink-50 text-pink-900 border-pink-200' : 'bg-slate-800 text-cyan-300 border-slate-700'
            } p-3 rounded-2xl font-mono border text-[11px]`}>
              service_id|link|quantity
            </div>

            <div className={`space-y-2 border-t ${isLight ? 'border-pink-100' : 'border-slate-800'} pt-3`}>
              <div className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>Examples:</div>
              <ul className={`list-disc list-inside space-y-1 ${isLight ? 'text-slate-600' : 'text-slate-400'} text-[11px]`}>
                <li><code className={isLight ? 'text-pink-600' : 'text-pink-300'}>101|https://instagram.com/user|1000</code></li>
                <li><code className={isLight ? 'text-pink-600' : 'text-pink-300'}>201|https://tiktok.com/@user/video/12|5000</code></li>
              </ul>
            </div>

            <div className={`${
              isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
            } border p-3 rounded-2xl text-[11px] leading-relaxed`}>
              <strong>Tip:</strong> Ensure you have sufficient balance before running bulk mass orders. Each successful order line will automatically deduct balance.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
