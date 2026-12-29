import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Shield, Calendar, ShoppingBag, Pencil, ExternalLink } from 'lucide-react';
import { PublicUserProfile } from '../types';
import { ChibiAvatar, isImageAvatar } from './ChibiAvatars';
import { parseApiResponse } from '../utils/apiHelper';

interface AvatarPreviewModalProps {
  isOpen: boolean;
  target: { username: string; avatarChibi?: string; role?: string; isOnline?: boolean } | null;
  currentUsername?: string;
  onClose: () => void;
  onEditOwnAvatar?: () => void;
}

export const AvatarPreviewModal: React.FC<AvatarPreviewModalProps> = ({
  isOpen,
  target,
  currentUsername,
  onClose,
  onEditOwnAvatar,
}) => {
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [triedFirestore, setTriedFirestore] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setTriedFirestore(false);
    setProfile(null);
    if (!isOpen || !target?.username) return;

    let cancelled = false;
    setLoading(true);
    fetch(`/api/users/public/${encodeURIComponent(target.username)}`, { cache: 'no-store' })
      .then((res) => parseApiResponse<{ profile?: PublicUserProfile }>(res))
      .then(({ ok, data }) => {
        if (!cancelled && ok && data?.profile) {
          setProfile(data.profile);
        }
      })
      .catch(() => {
        // fallback to passed target fields
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, target?.username]);

  const displayUsername = profile?.username || target?.username || '';
  const profileAvatar = profile?.avatarChibi;
  const targetAvatar = target?.avatarChibi;
  const displayAvatar =
    profileAvatar && (profileAvatar !== 'neko' || !targetAvatar || targetAvatar === 'neko')
      ? profileAvatar
      : targetAvatar || profileAvatar || 'neko';

  useEffect(() => {
    setImgFailed(false);
    setTriedFirestore(false);
    setResolvedSrc(displayAvatar);
  }, [displayAvatar]);

  if (!isOpen || !target) return null;

  const displayRole = profile?.role || target.role || 'user';
  const isOnline = profile?.isOnline ?? target.isOnline ?? false;
  const isOwn =
    !!currentUsername && currentUsername.toLowerCase() === displayUsername.toLowerCase();
  const isSuper = ['anon', 'owner'].includes(displayUsername.toLowerCase());
  const customImage = isImageAvatar(displayAvatar) && !imgFailed;

  const handlePreviewImgError = () => {
    const cleanPath = (displayAvatar || '').split('?')[0].trim();
    if (cleanPath.startsWith('/uploads/') && !triedFirestore) {
      setTriedFirestore(true);
      import('../utils/firestoreMedia')
        .then(({ loadMediaBlobUrlFromFirestore }) => loadMediaBlobUrlFromFirestore(cleanPath))
        .then((blobUrl) => {
          if (blobUrl) {
            setImgFailed(false);
            setResolvedSrc(blobUrl);
          } else {
            setImgFailed(true);
          }
        })
        .catch(() => setImgFailed(true));
      return;
    }
    setImgFailed(true);
  };

  const joinedLabel = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : null;

  const modalContent = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#05030b]/85 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl glass-popover border border-purple-500/40 shadow-2xl overflow-hidden"
      >
        <div className="relative h-24 bg-gradient-to-r from-purple-700/60 via-fuchsia-600/50 to-cyan-600/40">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="absolute top-3 right-3 p-2 rounded-xl bg-black/40 hover:bg-black/60 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-6 -mt-16 flex flex-col items-center text-center space-y-3">
          <div className="relative">
            {customImage ? (
              <div className="w-36 h-36 rounded-full p-1 bg-gradient-to-tr from-purple-500 via-fuchsia-500 to-cyan-400 shadow-2xl shadow-purple-950/80">
                <img
                  src={resolvedSrc || displayAvatar}
                  alt={displayUsername}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={handlePreviewImgError}
                  className="w-full h-full rounded-full object-cover bg-slate-950"
                />
              </div>
            ) : (
              <ChibiAvatar type={displayAvatar} size="hero" />
            )}
            <span
              title={isOnline ? 'Online now' : 'Offline'}
              className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-[#0e081a] ${
                isOnline ? 'bg-emerald-400' : 'bg-slate-500'
              }`}
            />
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-black text-white flex items-center justify-center gap-2">
              <span>@{displayUsername}</span>
            </h3>
            <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
              {isSuper ? (
                <span className="inline-flex items-center gap-1 text-amber-300 uppercase tracking-wide">
                  <Shield className="w-3.5 h-3.5" /> Super Admin
                </span>
              ) : displayRole === 'admin' ? (
                <span className="inline-flex items-center gap-1 text-amber-300 uppercase tracking-wide">
                  <Shield className="w-3.5 h-3.5" /> Staff
                </span>
              ) : (
                <span className="text-purple-300 uppercase tracking-wide">Member</span>
              )}
              <span className="text-slate-600">•</span>
              <span className={isOnline ? 'text-emerald-400' : 'text-slate-400'}>
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>

          {!loading && profile && (
            <div className="w-full grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-2xl bg-slate-950/80 border border-purple-500/20 p-3">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 uppercase font-bold">
                  <Calendar className="w-3 h-3 text-purple-400" />
                  <span>Joined</span>
                </div>
                <div className="text-xs font-black text-white mt-0.5">{joinedLabel || 'Member'}</div>
              </div>
              <div className="rounded-2xl bg-slate-950/80 border border-purple-500/20 p-3">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 uppercase font-bold">
                  <ShoppingBag className="w-3 h-3 text-cyan-400" />
                  <span>Orders</span>
                </div>
                <div className="text-xs font-black text-white mt-0.5 tabular-nums">
                  {profile.totalOrders}
                </div>
              </div>
            </div>
          )}

          <div className="w-full flex gap-2 pt-2">
            {customImage && (
              <a
                href={resolvedSrc || displayAvatar}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-purple-500/30 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Image</span>
              </a>
            )}
            {isOwn && onEditOwnAvatar && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditOwnAvatar();
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 text-xs font-black text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Change Avatar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
