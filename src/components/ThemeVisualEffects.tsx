import type { CSSProperties } from 'react';
import type { PremiumThemeItem } from '../types';

interface ThemeVisualEffectsProps {
  theme: PremiumThemeItem;
  /** 'card' for Store gallery preview cards, 'backdrop' for active Profile cover & Live Room stage */
  variant?: 'card' | 'backdrop';
}

function FacetedDiamond({
  primary,
  secondary,
  className,
  delay = '0s',
}: {
  primary: string;
  secondary: string;
  className: string;
  delay?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ animationDelay: delay }}
    >
      <defs>
        <linearGradient id="dm-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="50%" stopColor={primary} stopOpacity="0.88" />
          <stop offset="100%" stopColor={secondary} stopOpacity="0.8" />
        </linearGradient>
      </defs>
      {/* Outer 3D crystal outline */}
      <polygon
        points="16,12 48,12 60,26 32,56 4,26"
        fill="url(#dm-top)"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeOpacity="0.9"
      />
      {/* Internal 3D facets for crisp crystal refraction */}
      <polygon points="16,12 48,12 40,26 24,26" fill="#FFFFFF" fillOpacity="0.45" />
      <polygon points="4,26 24,26 32,56" fill={secondary} fillOpacity="0.42" />
      <polygon points="60,26 40,26 32,56" fill={primary} fillOpacity="0.35" />
      <polygon points="24,26 40,26 32,56" fill="#FFFFFF" fillOpacity="0.28" />
      <line x1="4" y1="26" x2="60" y2="26" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.65" />
    </svg>
  );
}

function SparkleStar({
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
      className={`pointer-events-none absolute animate-theme-particle ${className}`}
      style={{ animationDelay: delay }}
    >
      <path
        d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z"
        fill={color}
      />
    </svg>
  );
}

/**
 * Renders 3D diamond facets, royal gold/silver border frames, glowing neon rim lighting,
 * luxury gradient overlays, and animated sparkling particles for any of the 40 Premium Themes.
 */
export function ThemeVisualEffects({
  theme,
  variant = 'card',
}: ThemeVisualEffectsProps) {
  const isBackdrop = variant === 'backdrop';

  const borderFrameStyle: CSSProperties = (() => {
    switch (theme.borderStyle) {
      case 'gold-3d':
        return {
          boxShadow: `inset 0 0 0 2px ${theme.borderHex}, inset 0 0 0 5px rgba(180,83,9,0.45), inset 0 0 24px ${theme.glowRgba}`,
        };
      case 'silver-3d':
        return {
          boxShadow: `inset 0 0 0 2px ${theme.borderHex}, inset 0 0 0 5px rgba(148,163,184,0.4), inset 0 0 24px ${theme.glowRgba}`,
        };
      case 'diamond-prism':
        return {
          boxShadow: `inset 0 0 0 2px #FFFFFFCC, inset 0 0 0 5px ${theme.borderHex}88, inset 0 0 28px ${theme.glowRgba}`,
        };
      case 'neon-gold':
        return {
          boxShadow: `inset 0 0 0 2px ${theme.borderHex}, inset 0 0 26px ${theme.glowRgba}, 0 0 18px ${theme.glowRgba}`,
        };
      case 'platinum-crown':
      default:
        return {
          boxShadow: `inset 0 0 0 2px ${theme.borderHex}, inset 0 0 0 4px ${theme.secondaryBorderHex}80, inset 0 0 24px ${theme.glowRgba}`,
        };
    }
  })();

  return (
    <>
      {/* Luxury multi-stop gradient overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.gradientOverlay }}
      />

      {/* Animated aurora / neon ribbon sweep */}
      {(theme.effectStyle === 'neon-aurora' || theme.effectStyle === 'crystal-prism') && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 animate-theme-aurora mix-blend-screen"
          style={{
            background: `radial-gradient(ellipse at 35% 30%, ${theme.glowRgba}, transparent 60%), radial-gradient(ellipse at 75% 70%, ${theme.secondaryBorderHex}44, transparent 58%)`,
          }}
        />
      )}

      {/* Royal metallic sweep sheen across backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -inset-y-8 left-0 w-[34%] animate-royal-shine opacity-35 mix-blend-screen"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${theme.particleHex}88 50%, transparent 100%)`,
          }}
        />
      </div>

      {/* 3D Faceted Diamonds (top corners / centerpiece accents) */}
      {(theme.effectStyle === 'diamond-shimmer' || theme.effectStyle === 'crystal-prism') && (
        <>
          <FacetedDiamond
            primary={theme.accent}
            secondary={theme.secondaryBorderHex}
            className={`absolute ${isBackdrop ? 'right-6 top-16 h-9 w-9 opacity-75' : 'right-3 top-3 h-7 w-7 opacity-90'} animate-theme-diamond`}
            delay="0.2s"
          />
          {!isBackdrop && (
            <FacetedDiamond
              primary={theme.particleHex}
              secondary={theme.borderHex}
              className="absolute left-3 bottom-3 h-5 w-5 opacity-80 animate-theme-diamond"
              delay="1.4s"
            />
          )}
        </>
      )}

      {/* Animated Sparkling Particles */}
      <SparkleStar
        color={theme.particleHex}
        className={isBackdrop ? 'left-[12%] top-[18%] h-4 w-4' : 'left-[14%] top-[22%] h-3.5 w-3.5'}
        delay="0s"
      />
      <SparkleStar
        color={theme.accent}
        className={isBackdrop ? 'left-[48%] top-[14%] h-3 w-3' : 'left-[52%] top-[18%] h-3 w-3'}
        delay="0.8s"
      />
      <SparkleStar
        color={theme.particleHex}
        className={isBackdrop ? 'right-[16%] top-[32%] h-4 w-4' : 'right-[20%] top-[28%] h-3.5 w-3.5'}
        delay="1.5s"
      />
      <SparkleStar
        color="#FFFFFF"
        className={isBackdrop ? 'left-[26%] bottom-[22%] h-3 w-3' : 'left-[32%] bottom-[26%] h-2.5 w-2.5'}
        delay="2.1s"
      />
      <SparkleStar
        color={theme.particleHex}
        className={isBackdrop ? 'right-[24%] bottom-[24%] h-3.5 w-3.5' : 'right-[14%] bottom-[20%] h-3 w-3'}
        delay="1.1s"
      />

      {/* Glowing glowing orb sparkles for embers / stardust variants */}
      {(theme.effectStyle === 'royal-embers' || theme.effectStyle === 'stardust-rise') && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[22%] bottom-[18%] h-2 w-2 rounded-full animate-theme-particle"
            style={{
              backgroundColor: theme.particleHex,
              boxShadow: `0 0 10px ${theme.borderHex}`,
              animationDelay: '0.4s',
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[30%] bottom-[28%] h-1.5 w-1.5 rounded-full animate-theme-particle"
            style={{
              backgroundColor: '#FFFFFF',
              boxShadow: `0 0 12px ${theme.accent}`,
              animationDelay: '1.7s',
            }}
          />
        </>
      )}

      {/* 3D Royal Gold / Silver / Diamond Border Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={borderFrameStyle}
      />

      {/* Ornate Corner Jewels on Card Previews */}
      {!isBackdrop && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t-2 border-l-2 rounded-tl"
            style={{ borderColor: theme.borderHex }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t-2 border-r-2 rounded-tr"
            style={{ borderColor: theme.borderHex }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b-2 border-l-2 rounded-bl"
            style={{ borderColor: theme.borderHex }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b-2 border-r-2 rounded-br"
            style={{ borderColor: theme.borderHex }}
          />
        </>
      )}
    </>
  );
}
