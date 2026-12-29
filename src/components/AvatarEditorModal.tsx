import React, { useState, useRef, useEffect } from 'react';
import { X, Upload, Link as LinkIcon, Sparkles, Check, Loader2, Eye } from 'lucide-react';
import { ChibiAvatar, CHIBI_CHARACTERS, isImageAvatar } from './ChibiAvatars';
import { uploadImageFile, isValidMediaInputUrl } from '../utils/mediaUpload';
import { soundManager } from '../utils/audio';

interface AvatarEditorModalProps {
  isOpen: boolean;
  currentAvatar: string;
  username: string;
  token: string | null;
  onClose: () => void;
  onSaveAvatar: (avatarValue: string) => Promise<void> | void;
  onOpenPreview?: (avatarValue: string) => void;
}

export const AvatarEditorModal: React.FC<AvatarEditorModalProps> = ({
  isOpen,
  currentAvatar,
  username,
  token,
  onClose,
  onSaveAvatar,
  onOpenPreview,
}) => {
  const [tab, setTab] = useState<'preset' | 'upload' | 'url'>('preset');
  const [draftAvatar, setDraftAvatar] = useState<string>(currentAvatar || 'neko');
  const [urlInput, setUrlInput] = useState<string>(isImageAvatar(currentAvatar) ? currentAvatar : '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftAvatar(currentAvatar || 'neko');
      setUrlInput(isImageAvatar(currentAvatar) ? currentAvatar : '');
      setErrorMsg('');
      setPreviewFailed(false);
      setTab(isImageAvatar(currentAvatar) ? 'url' : 'preset');
    }
  }, [isOpen, currentAvatar]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setUploading(true);
    try {
      const result = await uploadImageFile(file, 'avatar', token);
      if (result.success && result.url) {
        soundManager.playPop();
        setDraftAvatar(result.url);
        setUrlInput(result.url);
        setPreviewFailed(false);
      } else {
        setErrorMsg(result.error || 'Upload failed.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!isValidMediaInputUrl(trimmed)) {
      setErrorMsg('Enter a valid http(s) image or GIF URL.');
      return;
    }
    setErrorMsg('');
    setPreviewFailed(false);
    setDraftAvatar(trimmed);
    soundManager.playPop();
  };

  const handleSave = async () => {
    setErrorMsg('');
    let finalValue = draftAvatar;
    if (tab === 'url' && urlInput.trim() && urlInput.trim() !== draftAvatar) {
      if (!isValidMediaInputUrl(urlInput.trim())) {
        setErrorMsg('Enter a valid http(s) image or GIF URL.');
        return;
      }
      finalValue = urlInput.trim();
    }
    setSaving(true);
    try {
      await onSaveAvatar(finalValue);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save avatar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#05030b]/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-3xl bg-[#0e081a] border border-purple-500/40 shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Customize Avatar</span>
            </h3>
            <p className="text-[11px] text-slate-400">Upload Image / GIF, paste URL, or pick a Chibi</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar editor"
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Avatar Preview */}
        <div className="flex flex-col items-center gap-2 py-2">
          <div className="relative group">
            {isImageAvatar(draftAvatar) && !previewFailed ? (
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-purple-500 via-fuchsia-500 to-cyan-400 shadow-lg shadow-purple-900/50">
                <img
                  src={draftAvatar}
                  alt={username}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewFailed(true)}
                  className="w-full h-full rounded-full object-cover bg-slate-950"
                />
              </div>
            ) : (
              <ChibiAvatar type={draftAvatar} size="xl" />
            )}
            {onOpenPreview && (
              <button
                type="button"
                onClick={() => onOpenPreview(draftAvatar)}
                title="Full preview"
                className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-purple-600 hover:bg-purple-500 text-white border border-purple-300/40 shadow-md cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs font-bold text-slate-200">@{username}</span>
          {previewFailed && (
            <span className="text-[11px] text-amber-300">
              Preview could not load. Check if the URL allows direct image embedding.
            </span>
          )}
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-purple-500/20">
          <button
            type="button"
            onClick={() => {
              setTab('preset');
              setErrorMsg('');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tab === 'preset' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Chibi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('upload');
              setErrorMsg('');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tab === 'upload' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload / GIF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('url');
              setErrorMsg('');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tab === 'url' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>Image URL</span>
          </button>
        </div>

        {tab === 'preset' && (
          <div className="grid grid-cols-5 gap-2 pt-1">
            {CHIBI_CHARACTERS.map((char) => {
              const selected = draftAvatar === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setDraftAvatar(char.id);
                    setPreviewFailed(false);
                  }}
                  className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                    selected
                      ? 'bg-purple-500/20 border-purple-400 scale-105'
                      : 'bg-slate-900/70 border-slate-800 hover:border-purple-500/40'
                  }`}
                >
                  <ChibiAvatar type={char.id} size="sm" />
                  <span className="text-[9px] font-bold text-slate-300 truncate w-full text-center">
                    {char.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'upload' && (
          <div className="space-y-3 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-purple-500/40 hover:border-purple-400 bg-slate-950/70 hover:bg-purple-950/20 transition flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
                  <span className="text-xs font-bold text-purple-200">Uploading image / GIF...</span>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-purple-400" />
                  <span className="text-xs font-bold text-white">Tap to Upload Photo or Animated GIF</span>
                  <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, GIF · Max 5 MB</span>
                </>
              )}
            </button>
            <p className="text-[10px] text-slate-400 text-center">
              Uploaded avatars are visible to everyone in ChatWorld and profile previews.
            </p>
          </div>
        )}

        {tab === 'url' && (
          <div className="space-y-2.5 pt-1">
            <label className="text-[11px] font-bold text-slate-300 block">
              Direct Image or GIF URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="https://example.com/avatar.gif"
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-950 border border-purple-500/30 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-purple-500/30 text-xs font-bold text-purple-200 shrink-0 cursor-pointer"
              >
                Preview
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Supports animated GIFs, PNG, JPG, and WEBP links.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-[11px] text-rose-200 font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 text-xs font-black text-white flex items-center justify-center gap-1.5 shadow-lg shadow-purple-900/40 transition cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Avatar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
