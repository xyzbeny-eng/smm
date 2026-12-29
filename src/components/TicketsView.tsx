import React, { useState } from 'react';
import { MessageSquare, Plus, Send, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { Ticket, User } from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface TicketsViewProps {
  user: User | null;
  tickets: Ticket[];
  onCreateTicket: (
    subject: string,
    category: Ticket['category'],
    message: string,
    orderId?: string
  ) => Promise<boolean>;
  onReplyTicket: (ticketId: string, message: string) => Promise<boolean>;
  themeConfig?: any;
}

export const TicketsView: React.FC<TicketsViewProps> = ({
  user,
  tickets,
  onCreateTicket,
  onReplyTicket,
  themeConfig,
}) => {
  const isLight = themeConfig?.isLight ?? false;
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(tickets[0] || null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<Ticket['category']>('Order Issue');
  const [orderId, setOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;

    setLoading(true);
    soundManager.playPop();

    try {
      const ok = await onCreateTicket(subject, category, message, orderId);
      if (ok) {
        soundManager.playSuccessChime();
        setShowNewModal(false);
        setSubject('');
        setMessage('');
        setOrderId('');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    soundManager.playPop();
    const ok = await onReplyTicket(selectedTicket.id, replyText);
    if (ok) {
      soundManager.playSuccessChime();
      setReplyText('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden chamfer-panel bg-gradient-to-br from-[#0e081a] via-[#150a28] to-[#080410] border border-purple-500/35 p-4 sm:p-6 shadow-2xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-4">
            <ChibiAvatar type="neko" size="hero" animated />
            <div>
              <div className="inline-flex items-center gap-2 bg-purple-500/20 text-purple-300 border border-purple-500/40 px-3 py-1 rounded-xl text-xs font-bold mb-2">
                <Sparkles className="w-3.5 h-3.5 text-purple-300" />
                <span>24/7 CHIBI SUPPORT</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
                Customer Support & Tickets
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Have questions about orders, payments or API? Send us a message!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setShowNewModal(true);
            }}
            className="px-5 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-purple-600/25 transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Open New Ticket</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* Ticket List (Left 5 Cols) */}
        <div className={`lg:col-span-5 ${
          isLight ? 'bg-white/95 border-purple-200/90 text-slate-800 shadow-sm' : 'bg-[#0e081a]/92 border-purple-500/30 text-slate-100 shadow-xl'
        } border rounded-3xl p-4 sm:p-5 space-y-3`}>
          <h3 className={`text-xs font-black ${isLight ? 'text-slate-700' : 'text-slate-300'} uppercase tracking-wider mb-2`}>
            Your Support Tickets ({tickets.length})
          </h3>

          {tickets.length === 0 ? (
            <div className={`text-center py-8 text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>No support tickets found.</div>
          ) : (
            <div className="space-y-2">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setSelectedTicket(t);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    selectedTicket?.id === t.id
                      ? isLight
                        ? 'bg-purple-100 border-purple-400 text-slate-900 font-bold shadow-sm'
                        : 'bg-purple-600/25 border-purple-400 text-white font-bold shadow-sm'
                      : isLight
                        ? 'bg-purple-50/50 border-purple-200 text-slate-700 hover:bg-purple-100'
                        : 'bg-[#140c26] border-purple-500/20 text-slate-300 hover:border-purple-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-purple-400 font-bold text-xs">{t.id}</span>
                    <span
                      className={`text-[10px] font-bold ${
                        t.status === 'Answered'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className={`font-extrabold text-xs truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{t.subject}</div>
                  <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'} mt-1 flex justify-between`}>
                    <span>{t.category}</span>
                    <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Ticket Thread (Right 7 Cols) */}
        <div className={`lg:col-span-7 ${
          isLight ? 'bg-white/95 border-purple-200/90 text-slate-800 shadow-sm' : 'bg-[#0e081a]/92 border-purple-500/30 text-slate-100 shadow-xl'
        } border rounded-3xl p-4 sm:p-6 space-y-4 flex flex-col justify-between min-h-[420px]`}>
          {selectedTicket ? (
            <>
              {/* Thread Header */}
              <div className={`border-b ${isLight ? 'border-purple-100' : 'border-purple-500/20'} pb-3`}>
                <div className="flex items-center justify-between">
                  <h3 className={`text-base font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>{selectedTicket.subject}</h3>
                  <span className="font-mono text-xs text-purple-400 font-bold">{selectedTicket.id}</span>
                </div>
                <div className="text-xs text-slate-400 mt-1 flex items-center gap-3">
                  <span>Category: <strong className="text-slate-200">{selectedTicket.category}</strong></span>
                  {selectedTicket.orderId && (
                    <span>Order: <strong className="text-cyan-300 font-mono">{selectedTicket.orderId}</strong></span>
                  )}
                </div>
              </div>

              {/* Chat Thread Messages */}
              <div className="space-y-3 overflow-y-auto max-h-80 pr-2">
                {selectedTicket.replies.map((rep) => (
                  <div
                    key={rep.id}
                    className={`p-3.5 rounded-2xl text-xs space-y-1 max-w-lg ${
                      rep.role === 'admin'
                        ? 'bg-pink-500/15 border border-pink-500/30 text-pink-100 ml-auto'
                        : 'bg-slate-800 border border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                      <span className="flex items-center gap-1">
                        {rep.role === 'admin' ? '👑 Admin Support' : `👤 ${rep.sender}`}
                      </span>
                      <span>{new Date(rep.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="leading-relaxed">{rep.message}</p>
                  </div>
                ))}
              </div>

              {/* Send Reply Box */}
              <form onSubmit={handleSendReply} className="flex gap-2 pt-2 border-t border-purple-500/20">
                <input
                  type="text"
                  placeholder="Type your message reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className={`w-full ${isLight ? 'bg-white border-purple-200 text-slate-900' : 'bg-[#080511] border-purple-500/25 text-slate-100'} border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-purple-400`}
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-20 text-slate-400 text-xs">Select a ticket to read discussion</div>
          )}
        </div>
      </div>

      {/* New Ticket Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-[#050309]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0e081a] border border-purple-500/35 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-white">Create New Support Ticket</h3>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Subject Title</label>
                <input
                  type="text"
                  placeholder="e.g. Order #ORD-8822 refill status"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100 focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
                >
                  <option value="Order Issue">Order Issue</option>
                  <option value="Refill Request">Refill Request</option>
                  <option value="Payment / Deposit">Payment / Deposit</option>
                  <option value="API Question">API Question</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Order ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. ORD-8822"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100 focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Detailed Message</label>
                <textarea
                  rows={4}
                  placeholder="Explain your issue or question..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100 focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="w-1/2 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !subject || !message}
                  className="w-1/2 py-3 bg-pink-500 hover:bg-pink-400 text-white font-extrabold rounded-xl"
                >
                  Submit Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
