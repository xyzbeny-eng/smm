import React, { useState, useEffect } from 'react';

export type ChibiType = 'sakura' | 'neko' | 'mecha' | 'dragon' | 'bunny';

export interface ChibiAvatarProps {
  type?: ChibiType | string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  className?: string;
  animated?: boolean;
}

export function isImageAvatar(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (/^\/uploads\/(avatars|chat)\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|gif)(?:\?[^\s#]+)?$/i.test(trimmed)) {
    return true;
  }
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return /^https?:\/\/.+/i.test(trimmed);
}

export const CHIBI_CHARACTERS: { id: ChibiType; name: string; title: string; color: string; badge: string }[] = [
  { id: 'neko', name: 'Cyber Neko', title: 'Speedy Booster Cat', color: 'from-cyan-400 to-blue-500', badge: '⚡ 1M/s' },
  { id: 'sakura', name: 'Sakura Idol', title: 'Viral Pop Princess', color: 'from-pink-400 to-purple-500', badge: '🌸 Top Viral' },
  { id: 'mecha', name: 'Mecha Ninja', title: 'API Security Guardian', color: 'from-emerald-400 to-teal-600', badge: '🛡️ Secure' },
  { id: 'dragon', name: 'Kawaii Dragon', title: 'Bulk Order Flame', color: 'from-amber-400 to-orange-500', badge: '🔥 Bulk Mode' },
  { id: 'bunny', name: 'Sparkle Bunny', title: 'Instant Deposit Mascot', color: 'from-fuchsia-400 to-rose-400', badge: '✨ Instant' },
];

export const ChibiAvatar: React.FC<ChibiAvatarProps> = ({
  type = 'neko',
  size = 'md',
  className = '',
  animated = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState(type);
  const [triedFirestore, setTriedFirestore] = useState(false);

  useEffect(() => {
    setImgError(false);
    setResolvedSrc(type);
    setTriedFirestore(false);
  }, [type]);

  const handleAvatarImgError = () => {
    const cleanPath = (type || '').split('?')[0].trim();
    if (cleanPath.startsWith('/uploads/') && !triedFirestore) {
      setTriedFirestore(true);
      import('../utils/firestoreMedia')
        .then(({ loadMediaBlobUrlFromFirestore }) => loadMediaBlobUrlFromFirestore(cleanPath))
        .then((blobUrl) => {
          if (blobUrl) {
            setImgError(false);
            setResolvedSrc(blobUrl);
          } else {
            setImgError(true);
          }
        })
        .catch(() => setImgError(true));
      return;
    }
    setImgError(true);
  };

  const sizeMap = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-base',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-24 h-24 text-3xl',
    hero: 'w-32 h-32 md:w-40 md:h-40 text-5xl',
  };

  const showCustomImage = isImageAvatar(type) && !imgError;
  const currentType = (CHIBI_CHARACTERS.some(c => c.id === type) ? type : 'neko') as ChibiType;

  // Render SVG Chibi Art
  const renderChibiSvg = () => {
    switch (currentType) {
      case 'sakura':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md overflow-visible">
            {/* Sakura Hair */}
            <circle cx="50" cy="48" r="38" fill="#FFB7C5" />
            <path d="M 20 45 C 10 70, 25 85, 30 88" stroke="#FF85A1" strokeWidth="8" strokeLinecap="round" fill="none" />
            <path d="M 80 45 C 90 70, 75 85, 70 88" stroke="#FF85A1" strokeWidth="8" strokeLinecap="round" fill="none" />
            {/* Head Face */}
            <circle cx="50" cy="50" r="28" fill="#FFE5EC" />
            {/* Cheeks */}
            <ellipse cx="34" cy="58" rx="5" ry="3" fill="#FF85A1" opacity="0.6" />
            <ellipse cx="66" cy="58" rx="5" ry="3" fill="#FF85A1" opacity="0.6" />
            {/* Anime Eyes */}
            <ellipse cx="38" cy="48" rx="4" ry="6" fill="#3D1E6D" />
            <circle cx="39" cy="45" r="2" fill="#FFFFFF" />
            <ellipse cx="62" cy="48" rx="4" ry="6" fill="#3D1E6D" />
            <circle cx="63" cy="45" r="2" fill="#FFFFFF" />
            {/* Mouth */}
            <path d="M 46 59 Q 50 63 54 59" stroke="#E63946" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Hair Bangs & Bow */}
            <path d="M 30 35 Q 50 48 70 35 Q 50 25 30 35" fill="#FF85A1" />
            <circle cx="28" cy="28" r="6" fill="#FF477E" />
            <circle cx="28" cy="28" r="2" fill="#FFFFFF" />
            {/* Sparkle */}
            <path d="M 82 20 L 84 25 L 89 27 L 84 29 L 82 34 L 80 29 L 75 27 L 80 25 Z" fill="#FFD166" />
          </svg>
        );

      case 'mecha':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md overflow-visible">
            {/* Mecha Helmet */}
            <rect x="18" y="18" width="64" height="64" rx="20" fill="#1E293B" />
            <rect x="24" y="24" width="52" height="52" rx="14" fill="#0F172A" />
            {/* Cyber Visor */}
            <rect x="28" y="42" width="44" height="18" rx="8" fill="#10B981" />
            {/* Glowing Eyes inside visor */}
            <ellipse cx="40" cy="51" rx="4" ry="5" fill="#000000" />
            <circle cx="41" cy="49" r="2" fill="#FFFFFF" />
            <ellipse cx="60" cy="51" rx="4" ry="5" fill="#000000" />
            <circle cx="61" cy="49" r="2" fill="#FFFFFF" />
            {/* Antennas */}
            <line x1="20" y1="20" x2="10" y2="10" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
            <circle cx="10" cy="10" r="3" fill="#34D399" />
            <line x1="80" y1="20" x2="90" y2="10" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
            <circle cx="90" cy="10" r="3" fill="#34D399" />
            {/* Mouth Grille */}
            <line x1="42" y1="68" x2="58" y2="68" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'dragon':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md overflow-visible">
            {/* Dragon Horns */}
            <path d="M 25 30 Q 15 10 28 8 Q 35 20 32 32 Z" fill="#F59E0B" />
            <path d="M 75 30 Q 85 10 72 8 Q 65 20 68 32 Z" fill="#F59E0B" />
            {/* Head */}
            <circle cx="50" cy="52" r="30" fill="#FBBF24" />
            {/* Snout */}
            <ellipse cx="50" cy="62" rx="18" ry="12" fill="#FEF3C7" />
            <circle cx="45" cy="59" r="1.5" fill="#D97706" />
            <circle cx="55" cy="59" r="1.5" fill="#D97706" />
            {/* Eyes */}
            <circle cx="36" cy="46" r="6" fill="#78350F" />
            <circle cx="38" cy="44" r="2.5" fill="#FFFFFF" />
            <circle cx="64" cy="46" r="6" fill="#78350F" />
            <circle cx="66" cy="44" r="2.5" fill="#FFFFFF" />
            {/* Cute Tooth */}
            <path d="M 47 67 L 50 72 L 53 67 Z" fill="#FFFFFF" />
            {/* Flame Aura */}
            <path d="M 85 70 Q 95 60 90 50 Q 82 55 85 70 Z" fill="#EF4444" />
          </svg>
        );

      case 'bunny':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md overflow-visible">
            {/* Bunny Ears */}
            <ellipse cx="36" cy="22" rx="9" ry="22" fill="#F472B6" />
            <ellipse cx="36" cy="22" rx="5" ry="16" fill="#FCE7F3" />
            <ellipse cx="64" cy="22" rx="9" ry="22" fill="#F472B6" />
            <ellipse cx="64" cy="22" rx="5" ry="16" fill="#FCE7F3" />
            {/* Face */}
            <circle cx="50" cy="55" r="28" fill="#FFFFFF" />
            {/* Eyes */}
            <circle cx="38" cy="52" r="4.5" fill="#831843" />
            <circle cx="39" cy="50" r="2" fill="#FFFFFF" />
            <circle cx="62" cy="52" r="4.5" fill="#831843" />
            <circle cx="63" cy="50" r="2" fill="#FFFFFF" />
            {/* Cheeks */}
            <ellipse cx="32" cy="60" rx="4" ry="2.5" fill="#F472B6" opacity="0.7" />
            <ellipse cx="68" cy="60" rx="4" ry="2.5" fill="#F472B6" opacity="0.7" />
            {/* Bunny Nose & Mouth */}
            <polygon points="50,60 47,57 53,57" fill="#F472B6" />
            <path d="M 46 63 Q 50 67 54 63" stroke="#831843" strokeWidth="2" strokeLinecap="round" fill="none" />
          </svg>
        );

      case 'neko':
      default:
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md overflow-visible">
            {/* Neko Cat Ears */}
            <polygon points="20,40 10,12 40,25" fill="#06B6D4" />
            <polygon points="23,36 15,18 36,26" fill="#CFFAFE" />
            <polygon points="80,40 90,12 60,25" fill="#06B6D4" />
            <polygon points="77,36 85,18 64,26" fill="#CFFAFE" />
            {/* Head */}
            <circle cx="50" cy="52" r="30" fill="#155E75" />
            <circle cx="50" cy="52" r="28" fill="#ECFEFF" />
            {/* Cyber Visor headset line */}
            <path d="M 22 45 Q 50 35 78 45" stroke="#06B6D4" strokeWidth="4" fill="none" strokeLinecap="round" />
            {/* Eyes */}
            <ellipse cx="38" cy="52" rx="5" ry="7" fill="#0891B2" />
            <circle cx="39" cy="49" r="2.5" fill="#FFFFFF" />
            <ellipse cx="62" cy="52" rx="5" ry="7" fill="#0891B2" />
            <circle cx="63" cy="49" r="2.5" fill="#FFFFFF" />
            {/* Neko Mouth :3 */}
            <path d="M 44 62 Q 47 66 50 62 Q 53 66 56 62" stroke="#0891B2" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Whiskers */}
            <line x1="18" y1="50" x2="8" y2="47" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
            <line x1="18" y1="56" x2="8" y2="57" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
            <line x1="82" y1="50" x2="92" y2="47" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
            <line x1="82" y1="56" x2="92" y2="57" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${
        size === 'xs' ? 'p-[1.5px]' : 'p-[2px]'
      } bg-gradient-to-tr ${
        showCustomImage
          ? 'from-purple-500 via-fuchsia-500 to-cyan-400'
          : CHIBI_CHARACTERS.find((c) => c.id === currentType)?.color || 'from-cyan-400 to-blue-500'
      } ${sizeMap[size]} ${animated ? 'animate-bounce-slow' : ''} ${className}`}
    >
      {showCustomImage ? (
        <img
          src={resolvedSrc}
          alt="Avatar"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={handleAvatarImgError}
          className="w-full h-full rounded-full object-cover bg-slate-950"
        />
      ) : (
        <div className="w-full h-full rounded-full bg-slate-900/40 p-0.5 flex items-center justify-center backdrop-blur-sm overflow-hidden">
          {renderChibiSvg()}
        </div>
      )}
    </div>
  );
};
