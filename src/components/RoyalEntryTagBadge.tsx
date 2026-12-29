import React from 'react';
import { Crown, Diamond, Landmark, Shield, Sparkles, Star, Zap } from 'lucide-react';

export interface RoyalTagConfig {
  id: string;
  name: string;
  roleTitle: string;
  themeName: string;
  accent: string;
  secondaryAccent: string;
  gradientBg: string;
  borderStyle: string;
  boxShadow: string;
  textGradient: string;
  icon: typeof Crown;
  iconColor: string;
  glowColor: string;
}

export const ROYAL_ENTRY_TAG_CONFIGS: Record<string, RoyalTagConfig> = {
  // 1. Manager Tag – Royal Gold Crown
  'tag-manager': {
    id: 'tag-manager',
    name: 'Manager Tag',
    roleTitle: 'MANAGER',
    themeName: 'Royal Gold Crown',
    accent: '#FDE047',
    secondaryAccent: '#B45309',
    gradientBg: 'linear-gradient(135deg, #2D1A02 0%, #4D3207 40%, #1A0F02 100%)',
    borderStyle: 'linear-gradient(90deg, #FDE047 0%, #FFFBEB 25%, #F59E0B 55%, #78350F 85%, #FDE047 100%)',
    boxShadow: '0 4px 18px rgba(245, 158, 11, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 35%, #F59E0B 80%, #D97706 100%)',
    icon: Crown,
    iconColor: '#FDE047',
    glowColor: 'rgba(253, 224, 71, 0.65)',
  },
  // 2. Official Tag – Diamond Blue
  'tag-official': {
    id: 'tag-official',
    name: 'Official Tag',
    roleTitle: 'OFFICIAL',
    themeName: 'Diamond Blue',
    accent: '#38BDF8',
    secondaryAccent: '#0369A1',
    gradientBg: 'linear-gradient(135deg, #021B33 0%, #063968 40%, #011326 100%)',
    borderStyle: 'linear-gradient(90deg, #7DD3FC 0%, #F0F9FF 25%, #0284C7 55%, #082F49 85%, #7DD3FC 100%)',
    boxShadow: '0 4px 18px rgba(56, 189, 248, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.6), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 35%, #38BDF8 75%, #0284C7 100%)',
    icon: Diamond,
    iconColor: '#7DD3FC',
    glowColor: 'rgba(56, 189, 248, 0.65)',
  },
  // 3. Super Admin Tag – Golden Royal Crown
  'tag-super-admin': {
    id: 'tag-super-admin',
    name: 'Super Admin Tag',
    roleTitle: 'SUPER ADMIN',
    themeName: 'Golden Royal Crown',
    accent: '#F97316',
    secondaryAccent: '#991B1B',
    gradientBg: 'linear-gradient(135deg, #3A0D07 0%, #5C1A09 40%, #200504 100%)',
    borderStyle: 'linear-gradient(90deg, #FDE047 0%, #FFF7ED 25%, #EA580C 55%, #7F1D1D 85%, #FDE047 100%)',
    boxShadow: '0 4px 20px rgba(234, 88, 12, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 -2px 5px rgba(0, 0, 0, 0.65)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #FFEDD5 30%, #FB923C 65%, #EA580C 100%)',
    icon: Crown,
    iconColor: '#FDE047',
    glowColor: 'rgba(249, 115, 22, 0.7)',
  },
  // 4. Admin Tag – Silver Elite
  'tag-admin': {
    id: 'tag-admin',
    name: 'Admin Tag',
    roleTitle: 'ADMIN',
    themeName: 'Silver Elite',
    accent: '#E2E8F0',
    secondaryAccent: '#475569',
    gradientBg: 'linear-gradient(135deg, #131722 0%, #242B3D 40%, #0F121B 100%)',
    borderStyle: 'linear-gradient(90deg, #F8FAFC 0%, #CBD5E1 30%, #94A3B8 60%, #334155 85%, #F8FAFC 100%)',
    boxShadow: '0 4px 18px rgba(203, 213, 225, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.65), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 35%, #CBD5E1 75%, #64748B 100%)',
    icon: Shield,
    iconColor: '#F8FAFC',
    glowColor: 'rgba(226, 232, 240, 0.6)',
  },
  // 5. CS Tag – Emerald Green
  'tag-cs': {
    id: 'tag-cs',
    name: 'CS Tag',
    roleTitle: 'CS',
    themeName: 'Emerald Green',
    accent: '#10B981',
    secondaryAccent: '#064E3B',
    gradientBg: 'linear-gradient(135deg, #022216 0%, #064E3B 40%, #01140D 100%)',
    borderStyle: 'linear-gradient(90deg, #6EE7B7 0%, #ECFDF5 25%, #10B981 55%, #022C22 85%, #6EE7B7 100%)',
    boxShadow: '0 4px 18px rgba(16, 185, 129, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #D1FAE5 35%, #34D399 75%, #059669 100%)',
    icon: Sparkles,
    iconColor: '#6EE7B7',
    glowColor: 'rgba(16, 185, 129, 0.65)',
  },
  // 6. Customer Support Tag – Premium Gold
  'tag-customer-support': {
    id: 'tag-customer-support',
    name: 'Customer Support Tag',
    roleTitle: 'CUSTOMER SUPPORT',
    themeName: 'Premium Gold',
    accent: '#FBBF24',
    secondaryAccent: '#78350F',
    gradientBg: 'linear-gradient(135deg, #2E1B02 0%, #4D3305 40%, #1A0F01 100%)',
    borderStyle: 'linear-gradient(90deg, #FDE68A 0%, #FEF3C7 25%, #F59E0B 55%, #78350F 85%, #FDE68A 100%)',
    boxShadow: '0 4px 18px rgba(245, 158, 11, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.6), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 35%, #FBBF24 75%, #B45309 100%)',
    icon: Star,
    iconColor: '#FDE68A',
    glowColor: 'rgba(251, 191, 36, 0.65)',
  },
  // 7. BD Tag – Royal Purple
  'tag-bd': {
    id: 'tag-bd',
    name: 'BD Tag',
    roleTitle: 'BD',
    themeName: 'Royal Purple',
    accent: '#A855F7',
    secondaryAccent: '#581C87',
    gradientBg: 'linear-gradient(135deg, #220538 0%, #440E6E 40%, #150223 100%)',
    borderStyle: 'linear-gradient(90deg, #D8B4FE 0%, #FAF5FF 25%, #9333EA 55%, #3B0764 85%, #D8B4FE 100%)',
    boxShadow: '0 4px 18px rgba(168, 85, 247, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #F3E8FF 35%, #C084FC 75%, #7E22CE 100%)',
    icon: Zap,
    iconColor: '#D8B4FE',
    glowColor: 'rgba(168, 85, 247, 0.65)',
  },
  // 8. Agency Tag – Royal Bronze
  'tag-agency': {
    id: 'tag-agency',
    name: 'Agency Tag',
    roleTitle: 'AGENCY',
    themeName: 'Royal Bronze',
    accent: '#CD7F32',
    secondaryAccent: '#7C2D12',
    gradientBg: 'linear-gradient(135deg, #2E1508 0%, #4E2510 40%, #1C0C04 100%)',
    borderStyle: 'linear-gradient(90deg, #FDBA74 0%, #FFEDD5 25%, #C2410C 55%, #431407 85%, #FDBA74 100%)',
    boxShadow: '0 4px 18px rgba(205, 127, 50, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 -2px 5px rgba(0, 0, 0, 0.6)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #FED7AA 35%, #FB923C 75%, #9A3412 100%)',
    icon: Landmark,
    iconColor: '#FDBA74',
    glowColor: 'rgba(205, 127, 50, 0.65)',
  },
  // Default fallback for legacy VIP star tag
  'tag-vip-entry': {
    id: 'tag-vip-entry',
    name: 'VIP Star Entry Tag',
    roleTitle: 'VIP STAR',
    themeName: 'Royal Gold',
    accent: '#F59E0B',
    secondaryAccent: '#78350F',
    gradientBg: 'linear-gradient(135deg, #241402 0%, #442705 40%, #150A01 100%)',
    borderStyle: 'linear-gradient(90deg, #FDE047 0%, #FFFBEB 30%, #D97706 70%, #FDE047 100%)',
    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.5)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #FDE047 45%, #D97706 100%)',
    icon: Star,
    iconColor: '#FDE047',
    glowColor: 'rgba(245, 158, 11, 0.6)',
  },
};

// Map alternate IDs (such as tag-entry-manager) to their primary config
const ALIAS_MAP: Record<string, string> = {
  'tag-entry-manager': 'tag-manager',
  'tag-entry-official': 'tag-official',
  'tag-entry-super-admin': 'tag-super-admin',
  'tag-entry-admin': 'tag-admin',
  'tag-entry-cs': 'tag-cs',
  'tag-entry-customer-support': 'tag-customer-support',
  'tag-entry-bd': 'tag-bd',
  'tag-entry-agency': 'tag-agency',
};

export function getRoyalTagConfig(tagId: string | null | undefined): RoyalTagConfig | null {
  if (!tagId) return null;
  const canonicalId = ALIAS_MAP[tagId] || tagId;
  return ROYAL_ENTRY_TAG_CONFIGS[canonicalId] || null;
}

interface RoyalEntryTagBadgeProps {
  tagId: string | null | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showThemeLabel?: boolean;
  className?: string;
}

export const RoyalEntryTagBadge: React.FC<RoyalEntryTagBadgeProps> = ({
  tagId,
  size = 'sm',
  showThemeLabel = false,
  className = '',
}) => {
  const config = getRoyalTagConfig(tagId);
  if (!config) return null;

  const IconComp = config.icon;

  // Size styling scales
  const sizeStyles = {
    xs: {
      pad: 'px-1.5 py-0.5 gap-1',
      text: 'text-[9px] font-black tracking-wide',
      iconSize: 'h-2.5 w-2.5',
      outerRadius: 'rounded-md',
      borderWidth: 'p-[1px]',
    },
    sm: {
      pad: 'px-2.5 py-1 gap-1.5',
      text: 'text-[11px] font-black tracking-wider',
      iconSize: 'h-3.5 w-3.5',
      outerRadius: 'rounded-xl',
      borderWidth: 'p-[1.5px]',
    },
    md: {
      pad: 'px-3 py-1.5 gap-2',
      text: 'text-xs font-black tracking-wider',
      iconSize: 'h-4 w-4',
      outerRadius: 'rounded-xl',
      borderWidth: 'p-[1.5px]',
    },
    lg: {
      pad: 'px-4 py-2 gap-2.5',
      text: 'text-sm font-black tracking-widest',
      iconSize: 'h-5 w-5',
      outerRadius: 'rounded-2xl',
      borderWidth: 'p-[2px]',
    },
  }[size];

  return (
    <div
      className={`relative inline-flex items-center shrink-0 select-none group transition-transform active:scale-95 ${sizeStyles.outerRadius} ${sizeStyles.borderWidth} ${className}`}
      style={{
        background: config.borderStyle,
        boxShadow: config.boxShadow,
      }}
      title={`${config.name} (${config.themeName})`}
    >
      {/* 3D Shiny Bevel Layer */}
      <div
        className={`relative flex items-center justify-center overflow-hidden ${sizeStyles.outerRadius} ${sizeStyles.pad}`}
        style={{
          background: config.gradientBg,
        }}
      >
        {/* Animated Light Sweep Shimmer */}
        <span
          className="pointer-events-none absolute inset-0 -translate-x-full animate-royal-shine bg-gradient-to-r from-transparent via-white/30 to-transparent"
          aria-hidden="true"
        />

        {/* 3D Crest Icon */}
        <span
          className="relative z-10 flex items-center justify-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
          style={{ color: config.iconColor }}
        >
          <IconComp className={`${sizeStyles.iconSize} fill-current/25`} />
        </span>

        {/* Embossed 3D Name Typography */}
        <span
          className={`relative z-10 uppercase ${sizeStyles.text} text-transparent bg-clip-text drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]`}
          style={{
            backgroundImage: config.textGradient,
            textShadow: '0 1px 2px rgba(0,0,0,0.85)',
          }}
        >
          {config.roleTitle}
        </span>

        {/* Optional Theme Description */}
        {showThemeLabel && (
          <span className="relative z-10 text-[9px] font-semibold text-white/70 border-l border-white/20 pl-1.5 ml-0.5">
            {config.themeName}
          </span>
        )}
      </div>
    </div>
  );
};
