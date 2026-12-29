import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Share2 } from 'lucide-react';
import { buildWhatsAppShareUrl, copyTextReliable } from '../lib/shareUrl';

interface WhatsAppInvitePanelProps {
  title: string;
  subtitle?: string;
  inviteUrl: string;
  whatsappMessage: string;
  shareTitle: string;
  onCopied?: () => void;
  compact?: boolean;
}

export function WhatsAppInvitePanel({
  title,
  subtitle,
  inviteUrl,
  whatsappMessage,
  shareTitle,
  onCopied,
  compact = false,
}: WhatsAppInvitePanelProps) {
  const [phoneInput, setPhoneInput] = useState('');
  const [copied, setCopied] = useState(false);

  const whatsAppUrl = buildWhatsAppShareUrl(whatsappMessage, phoneInput);
  const cleanDigits = phoneInput.replace(/\D/g, '');
  const hasDirectPhone = cleanDigits.length >= 10;

  const handleCopy = async () => {
    const ok = await copyTextReliable(inviteUrl);
    if (ok) {
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: whatsappMessage,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  return (
    <div
      className={`rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-emerald-950/45 via-[#130924] to-[#0C0714] ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-[#041B0E] shadow-sm">
            <MessageCircle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-emerald-200">{title}</p>
            {subtitle && <p className="truncate text-[10px] text-[#C4B5FD]">{subtitle}</p>}
          </div>
        </div>
        <span className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200 shrink-0">
          WhatsApp
        </span>
      </div>

      {/* Invite URL Read-Only Field + Copy */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={inviteUrl}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 font-mono text-[11px] text-[#FAF5E8] select-all"
        />
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="gold-btn inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {/* Optional Specific WhatsApp User Number + 1-Tap Send on WhatsApp */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="tel"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
          placeholder="Optional: WhatsApp mobile no. (or pick contact)"
          className="flex-1 rounded-xl border border-emerald-400/30 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:border-emerald-400 focus:outline-none"
        />
        <div className="flex items-center gap-2">
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 px-3.5 py-2 text-xs font-extrabold text-[#041B0E] shadow-[0_4px_14px_rgba(16,185,129,0.3)] hover:brightness-110 whitespace-nowrap"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {hasDirectPhone ? 'Send to User' : 'Send on WhatsApp'}
            <ExternalLink className="h-3 w-3 opacity-80" />
          </a>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#F6D57A]/40 bg-white/5 px-3 py-2 text-xs font-bold text-[#FCE79E] hover:bg-white/10 cursor-pointer shrink-0"
            title="Share via other apps"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
