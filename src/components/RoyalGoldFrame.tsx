import type { CSSProperties } from 'react';
import { getInitials } from '../lib/constants';

export type RoyalRoleFrameId =
  | 'frame-manager'
  | 'frame-official'
  | 'frame-super-admin'
  | 'frame-admin'
  | 'frame-cs'
  | 'frame-cs-support'
  | 'frame-bd';

export interface RoyalRoleFrameMeta {
  id: RoyalRoleFrameId;
  label: string;
  themeLabel: string;
  costCoins: number;
  pngSrc: string;
  accentHex: string;
  glowRgba: string;
  sparkleHex: string;
  /** Measured circular transparent cutout center & diameter (% of PNG width/height) */
  cxPct: number;
  cyPct: number;
  diamPct: number;
}

export const ROYAL_ROLE_FRAMES: Record<RoyalRoleFrameId, RoyalRoleFrameMeta> = {
  'frame-manager': {
    id: 'frame-manager',
    label: 'MANAGER',
    themeLabel: 'Gold Royal',
    costCoins: 800000,
    pngSrc: '/src/assets/images/royal_frame_manager.png',
    accentHex: '#FDE047',
    glowRgba: 'rgba(250, 204, 21, 0.78)',
    sparkleHex: '#FFF7CC',
    cxPct: 49.95,
    cyPct: 49.95,
    diamPct: 45.41,
  },
  'frame-official': {
    id: 'frame-official',
    label: 'OFFICIAL',
    themeLabel: 'Ice Blue Diamond',
    costCoins: 700000,
    pngSrc: '/src/assets/images/royal_frame_official.png',
    accentHex: '#7DD3FC',
    glowRgba: 'rgba(56, 189, 248, 0.82)',
    sparkleHex: '#E0F2FE',
    cxPct: 49.95,
    cyPct: 49.95,
    diamPct: 39.94,
  },
  'frame-super-admin': {
    id: 'frame-super-admin',
    label: 'SUPER ADMIN',
    themeLabel: 'Red Gold Royal',
    costCoins: 600000,
    pngSrc: '/src/assets/images/royal_frame_super_admin.png',
    accentHex: '#F87171',
    glowRgba: 'rgba(239, 68, 68, 0.8)',
    sparkleHex: '#FDE047',
    cxPct: 49.95,
    cyPct: 53.86,
    diamPct: 38.38,
  },
  'frame-admin': {
    id: 'frame-admin',
    label: 'ADMIN',
    themeLabel: 'Purple Diamond',
    costCoins: 500000,
    pngSrc: '/src/assets/images/royal_frame_admin.png',
    accentHex: '#C084FC',
    glowRgba: 'rgba(168, 85, 247, 0.82)',
    sparkleHex: '#F5D0FE',
    cxPct: 49.95,
    cyPct: 50.83,
    diamPct: 50.39,
  },
  'frame-cs': {
    id: 'frame-cs',
    label: 'CS',
    themeLabel: 'Silver Blue',
    costCoins: 400000,
    pngSrc: '/src/assets/images/royal_frame_cs.png',
    accentHex: '#93C5FD',
    glowRgba: 'rgba(59, 130, 246, 0.8)',
    sparkleHex: '#EFF6FF',
    cxPct: 49.95,
    cyPct: 49.8,
    diamPct: 46.04,
  },
  'frame-cs-support': {
    id: 'frame-cs-support',
    label: 'CS CUSTOMER SUPPORT',
    themeLabel: 'Royal Blue Gold',
    costCoins: 400000,
    pngSrc: '/src/assets/images/royal_frame_cs_support.png',
    accentHex: '#60A5FA',
    glowRgba: 'rgba(37, 99, 235, 0.85)',
    sparkleHex: '#FEF08A',
    cxPct: 50.0,
    cyPct: 50.1,
    diamPct: 50.8,
  },
  'frame-bd': {
    id: 'frame-bd',
    label: 'BD',
    themeLabel: 'Emerald Green Gold',
    costCoins: 300000,
    pngSrc: '/src/assets/images/royal_frame_bd.png',
    accentHex: '#34D399',
    glowRgba: 'rgba(16, 185, 129, 0.8)',
    sparkleHex: '#FDE68A',
    cxPct: 49.95,
    cyPct: 48.73,
    diamPct: 45.75,
  },
};

export function isRoyalRoleFrame(frameId?: string | null): frameId is RoyalRoleFrameId {
  if (!frameId) return false;
  return Object.prototype.hasOwnProperty.call(ROYAL_ROLE_FRAMES, frameId);
}

/** Tiny 4-point star glint SVG used for subtle diamond shimmer on frame peaks */
function DiamondGlint({
  color,
  className,
  delay,
}: {
  color: string;
  className: string;
  delay: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`pointer-events-none absolute z-30 animate-royal-sparkle ${className}`}
      style={{ animationDelay: delay }}
    >
      <path
        d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z"
        fill={color}
      />
    </svg>
  );
}

interface MaskedFrameLayerProps {
  meta: RoyalRoleFrameMeta;
  showSparkles?: boolean;
}

/** Renders the transparent PNG asset with animated neon glow + masked metallic shine sweep */
function MaskedFrameLayer({ meta, showSparkles = true }: MaskedFrameLayerProps) {
  const maskUrl = `url("${meta.pngSrc}")`;
  const glowStyle: CSSProperties = {
    ['--rf-glow' as string]: meta.glowRgba,
  };

  return (
    <>
      {/* Main transparent 3D PNG frame with subtle pulsing neon aura */}
      <img
        src={meta.pngSrc}
        alt={`${meta.label} ${meta.themeLabel} frame`}
        draggable={false}
        className="pointer-events-none relative z-10 h-full w-full select-none object-contain animate-royal-glow"
        style={glowStyle}
      />

      {/* Masked diagonal luxury shine sweep — ONLY glints across opaque frame pixels */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        style={{
          WebkitMaskImage: maskUrl,
          maskImage: maskUrl,
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
        }}
      >
        <div
          className="absolute -inset-y-4 left-0 w-[38%] animate-royal-shine mix-blend-screen"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${meta.sparkleHex} 50%, transparent 100%)`,
          }}
        />
      </div>

      {/* Subtle twinkling diamond sparkles at crown crest & wing tips */}
      {showSparkles && (
        <>
          <DiamondGlint color={meta.sparkleHex} className="left-[45%] top-[2%] h-[13%] w-[13%]" delay="0s" />
          <DiamondGlint color={meta.sparkleHex} className="left-[6%] top-[20%] h-[10%] w-[10%]" delay="0.9s" />
          <DiamondGlint color={meta.sparkleHex} className="right-[6%] top-[20%] h-[10%] w-[10%]" delay="1.6s" />
        </>
      )}
    </>
  );
}

interface RoyalFramedAvatarProps {
  frameId: RoyalRoleFrameId;
  photoURL?: string | null;
  name: string;
  avatarColor?: string;
  /** Outer square frame dimension (e.g. "h-20 w-20", "h-36 w-36", "h-48 w-48") */
  className?: string;
  initialsClassName?: string;
  showSparkles?: boolean;
  /** Optional glow ring class applied only to the inner photo when user is actively speaking */
  isSpeaking?: boolean;
}

/**
 * Self-contained Royal 3D Framed Avatar whose outer size is the exact transparent PNG
 * boundary — zero neighbor collisions or clipping on compact seats, TopBar, My Items,
 * Profile, or live room popups. The user photo sits cleanly inside the exact measured hole.
 */
export function RoyalFramedAvatar({
  frameId,
  photoURL,
  name,
  avatarColor = '#D4AF37',
  className = 'h-20 w-20',
  initialsClassName = 'text-xs',
  showSparkles = true,
  isSpeaking = false,
}: RoyalFramedAvatarProps) {
  const meta = ROYAL_ROLE_FRAMES[frameId];
  // Expand photo circle by +3.5% so its edge tucks smoothly beneath the inner metallic bezel
  const photoDiam = Math.min(92, meta.diamPct + 3.5);
  const photoLeft = meta.cxPct - photoDiam / 2;
  const photoTop = meta.cyPct - photoDiam / 2;

  return (
    <div className={`relative shrink-0 select-none ${className}`}>
      {/* Circular user photo nestled behind the transparent PNG cutout */}
      <div
        className={`absolute z-0 flex items-center justify-center overflow-hidden rounded-full font-display font-bold text-[#0D0A04] ${
          isSpeaking ? 'ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.85)]' : ''
        }`}
        style={{
          left: `${photoLeft.toFixed(2)}%`,
          top: `${photoTop.toFixed(2)}%`,
          width: `${photoDiam.toFixed(2)}%`,
          height: `${photoDiam.toFixed(2)}%`,
          backgroundColor: avatarColor,
        }}
      >
        {photoURL ? (
          <img
            src={photoURL}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className={initialsClassName}>{getInitials(name)}</span>
        )}
      </div>

      {/* Transparent 3D PNG Frame + Neon Glow Pulse + Metallic Shine Sweep */}
      <MaskedFrameLayer meta={meta} showSparkles={showSparkles} />
    </div>
  );
}

interface RoyalGoldFrameOverlayProps {
  frameId: RoyalRoleFrameId;
  className?: string;
}

/**
 * Overlay variant for placing around an existing 100%-sized circular avatar container.
 * Uses the exact measured hole scale so the transparent circular opening matches the photo.
 */
export function RoyalGoldFrameOverlay({ frameId, className = '' }: RoyalGoldFrameOverlayProps) {
  const meta = ROYAL_ROLE_FRAMES[frameId];
  // Scale PNG so its transparent hole matches 100% of the inner photo (with tiny 2.5% tuck)
  const scalePct = (103.5 / meta.diamPct) * 100;
  const leftPct = 50 - (meta.cxPct / 100) * scalePct;
  const topPct = 50 - (meta.cyPct / 100) * scalePct;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 select-none ${className}`}
      style={{
        left: `${leftPct.toFixed(2)}%`,
        top: `${topPct.toFixed(2)}%`,
        width: `${scalePct.toFixed(2)}%`,
        height: `${scalePct.toFixed(2)}%`,
      }}
    >
      <MaskedFrameLayer meta={meta} showSparkles />
    </div>
  );
}
