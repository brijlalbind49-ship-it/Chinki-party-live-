import { useEffect, useState } from 'react';
import {
  Check,
  Chrome,
  Copy,
  Download,
  ExternalLink,
  Share2,
  Smartphone,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { copyTextReliable, getPublicShareBaseUrl } from '../lib/shareUrl';

interface DistributionInfo {
  packageName: string;
  playStoreUrl: string | null;
  assetLinksConfigured: boolean;
  appUrl: string;
}

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'pill';
  onBeforeAction?: () => void;
}

export function PWAInstallButton({ variant = 'header', onBeforeAction }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [distInfo, setDistInfo] = useState<DistributionInfo | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    let cancelled = false;
    fetch('/api/app-distribution')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok) {
          setDistInfo({
            packageName: data.packageName,
            playStoreUrl: data.playStoreUrl,
            assetLinksConfigured: Boolean(data.assetLinksConfigured),
            appUrl: data.appUrl,
          });
        }
      })
      .catch(() => {
        // Keep defaults quietly
      });
    return () => {
      cancelled = true;
    };
  }, [modalOpen]);

  // Hide install button automatically when running as an already-installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    onBeforeAction?.();
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setModalOpen(true);
  };

  const publicAppUrl =
    typeof window !== 'undefined' ? getPublicShareBaseUrl() : distInfo?.appUrl || '';

  const handleCopyUrl = async () => {
    if (!publicAppUrl) return;
    const ok = await copyTextReliable(publicAppUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleTrigger}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#FCE39A] bg-[#D4AF37]/12 border border-[#D4AF37]/30 hover:bg-[#D4AF37]/20 transition-colors cursor-pointer"
        >
          <Download className="h-4.5 w-4.5 text-[#F6D57A]" />
          <span>Install App (Chrome / Play)</span>
        </button>
      ) : variant === 'pill' ? (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex items-center justify-center gap-2 rounded-2xl gold-btn px-4 py-2.5 text-xs font-extrabold shadow-[0_6px_20px_rgba(212,175,55,0.28)] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F6D57A]/55 bg-gradient-to-r from-[#2B124C] to-[#1A0B30] px-2.5 text-xs font-bold text-[#FCE39A] hover:border-[#FDE047] hover:brightness-110 transition-all cursor-pointer shrink-0"
          aria-label="Install Chinki Party Live App"
          title="Install App on Chrome, Android, or iOS"
        >
          <Download className="h-4 w-4 shrink-0 text-[#FDE047]" />
          <span className="hidden sm:inline whitespace-nowrap">Install App</span>
        </button>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Install Chinki Party Live App"
        >
          <div className="relative w-full max-w-md rounded-3xl border-2 border-[#F6D57A]/60 bg-gradient-to-b from-[#1A0933] via-[#100622] to-[#0A0514] p-5 text-[#FAF5E8] shadow-[0_18px_50px_rgba(0,0,0,0.85)] space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#C4B5FD] hover:text-white cursor-pointer"
              aria-label="Close install dialog"
            >
              <X className="h-4 w-4" />
            </button>

            {/* App Store Style Header */}
            <div className="flex items-center gap-3.5 pr-8">
              <img
                src="/pwa-192x192.png"
                alt="Chinki Party Live App Icon"
                className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#FDE047] object-cover shadow-[0_6px_18px_rgba(253,224,71,0.3)]"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDE047]">
                  <Sparkles className="h-3 w-3" />
                  Installable Web &amp; Mobile App
                </span>
                <h3 className="truncate font-display text-lg font-extrabold text-white">
                  Chinki Party Live
                </h3>
                <p className="text-xs text-[#D8B4FE]">
                  Voice Rooms · Luxury Themes · 3D Coin Games
                </p>
              </div>
            </div>

            {/* 1-Tap Chrome Install Action (when browser prompt is ready) */}
            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) setModalOpen(false);
                }}
                className="w-full gold-btn flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Install Now in Chrome / Android
              </button>
            )}

            {/* Google Chrome / Android Browser Install Guide */}
            <div className="rounded-2xl border border-[#F6D57A]/35 bg-white/5 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#FCE39E]">
                <Chrome className="h-4 w-4 text-sky-400" />
                <span>Google &amp; Chrome Install (Android / Desktop)</span>
              </div>
              {isInIframe ? (
                <p className="text-xs leading-relaxed text-[#E9D5FF]">
                  1. Open the direct Chrome app link below (outside preview frame).
                  <br />
                  2. Tap Chrome&apos;s <strong className="text-white">Install App</strong> icon or menu (<strong>⋮</strong> → <strong>Add to Home screen / Install Chinki Party Live</strong>).
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-[#E9D5FF]">
                  Tap Chrome menu (<strong>⋮</strong>) or the address-bar install icon, then choose <strong className="text-white">Install Chinki Party Live</strong> / <strong className="text-white">Add to Home screen</strong>.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!isInIframe && (
                  <a
                    href={publicAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 text-[11px] font-bold text-sky-100 hover:bg-sky-500/30"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in Chrome
                  </a>
                )}
                {isInIframe && (
                  <a
                    href={publicAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl gold-btn px-3 py-1.5 text-[11px] font-extrabold"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Direct Chrome Link
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6D57A]/40 bg-black/35 px-3 py-1.5 text-[11px] font-bold text-[#FCE39E] hover:border-[#FDE047] cursor-pointer"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLink ? 'Link Copied!' : 'Copy Install Link'}
                </button>
              </div>
            </div>

            {/* iPhone / iPad Safari Guide */}
            <div className="rounded-2xl border border-purple-400/25 bg-white/5 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#FCE39E]">
                <Smartphone className="h-4 w-4 text-pink-300" />
                <span>iPhone &amp; iPad (Safari){isIOS ? ' — Recommended' : ''}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#E9D5FF]">
                1. Open in <strong className="text-white">Safari</strong> and tap the{' '}
                <span className="inline-flex items-center gap-1 font-bold text-white">
                  <Share2 className="h-3 w-3" /> Share
                </span>{' '}
                button.
                <br />
                2. Tap <strong className="text-white">Add to Home Screen</strong> → <strong className="text-white">Add</strong>.
              </p>
            </div>

            {/* Google Play Store (TWA) Section */}
            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/35 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-200">
                  <Store className="h-4 w-4 text-emerald-400" />
                  <span>Google Play Store (Android TWA)</span>
                </div>
                <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                  PWA Ready
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-100/85">
                Package ID: <strong className="font-mono text-white">{distInfo?.packageName || 'com.chinkipartylive.app'}</strong> · Digital Asset Links endpoint active at <span className="font-mono text-emerald-200">/.well-known/assetlinks.json</span> for Google Play Store Trusted Web Activity publishing.
              </p>
              {distInfo?.playStoreUrl && (
                <a
                  href={distInfo.playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2 text-xs font-extrabold text-[#041B0E] hover:brightness-110"
                >
                  <Store className="h-4 w-4" />
                  Get it on Google Play
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-[#D8B4FE] hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-600/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-sm"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode — Cached app ready
    </div>
  );
}
