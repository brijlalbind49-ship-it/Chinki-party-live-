let cachedServerShareBase: string | null = null;

export function setServerShareBaseUrl(url?: string | null): void {
  if (!url || typeof url !== 'string') return;
  const trimmed = url.trim().replace(/\/+$/, '');
  if (/^https?:\/\//.test(trimmed)) {
    cachedServerShareBase = trimmed.replace('://ais-dev-', '://ais-pre-');
  }
}

export function getPublicShareBaseUrl(): string {
  if (cachedServerShareBase) {
    return cachedServerShareBase;
  }
  const origin = window.location.origin.replace(/\/+$/, '');
  // On AI Studio, ais-dev-* is private to the owner; ais-pre-* is the public shared URL friends can open.
  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }
  return origin;
}

export function buildProfileInviteUrl(userId: string, numericId: string, activeRoomId?: string): string {
  const base = getPublicShareBaseUrl();
  const params = new URLSearchParams();
  params.set('invite', userId);
  params.set('ref', numericId);
  if (activeRoomId) {
    params.set('room', activeRoomId);
  }
  return `${base}/?${params.toString()}`;
}

export function buildRoomInviteUrl(roomId: string, inviterNumericId?: string): string {
  const base = getPublicShareBaseUrl();
  const params = new URLSearchParams();
  params.set('room', roomId);
  if (inviterNumericId) {
    params.set('ref', inviterNumericId);
  }
  return `${base}/?${params.toString()}`;
}

export function buildWhatsAppShareUrl(messageText: string, phoneNumber?: string): string {
  const encoded = encodeURIComponent(messageText);
  const digits = (phoneNumber || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${normalizedPhone}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

export function buildWhatsAppProfileInviteText(
  userName: string,
  numericId: string,
  inviteUrl: string
): string {
  return `👑 Join me live on Chinki Party Live!\n✨ ${userName} (ID: ${numericId}) invited you to voice party rooms, luxury 3D themes & 3D Coin games.\n\n👉 Tap link to join or install app:\n${inviteUrl}`;
}

export function buildWhatsAppRoomInviteText(
  roomTitle: string,
  roomNumericId: string,
  inviterName: string,
  roomUrl: string
): string {
  return `🎙️ Join "${roomTitle}" LIVE on Chinki Party Live!\n👑 Host/Friend: ${inviterName} · Room ID: ${roomNumericId}\n\n👉 Tap link to enter the room now:\n${roomUrl}`;
}

export async function copyTextReliable(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback (works inside restricted iframes / Android WebViews)
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
