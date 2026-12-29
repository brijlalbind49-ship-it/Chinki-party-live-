import React, { useState } from 'react';
import { HiringBannerConfig } from '../types';
import { MessageCircle, Settings, Sparkles, Shield, Award, Users, Headphones, X, Check } from 'lucide-react';

interface HiringBannerProps {
  banner: HiringBannerConfig;
  currentUserId?: string;
  isAdmin?: boolean;
  onUpdateBanner?: (updated: HiringBannerConfig) => void;
}

export const HiringBanner: React.FC<HiringBannerProps> = ({
  banner,
  currentUserId,
  isAdmin = false,
  onUpdateBanner,
}) => {
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [titleInput, setTitleInput] = useState(banner.title);
  const [subtitleInput, setSubtitleInput] = useState(banner.subtitle);
  const [whatsappInput, setWhatsappInput] = useState(banner.whatsappNumber);
  const [rolesInput, setRolesInput] = useState(banner.roles.join(', '));
  const [isActiveInput, setIsActiveInput] = useState(banner.isActive);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!banner.isActive && !isAdmin) {
    return null;
  }

  const handleWhatsAppClick = () => {
    const cleanNumber = banner.whatsappNumber.replace(/\D/g, '');
    const phone = cleanNumber.startsWith('91') ? cleanNumber : `91${cleanNumber}`;
    const text = encodeURIComponent('Hello Chinki Party Live Hiring Team, I want to join!');
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const rolesArray = rolesInput
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const res = await fetch('/api/hiring-banner', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUserId,
          title: titleInput,
          subtitle: subtitleInput,
          whatsappNumber: whatsappInput,
          roles: rolesArray.length > 0 ? rolesArray : ['Hiring Manager', 'Official Team', 'Super Admin', 'Customer Support'],
          isActive: isActiveInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update hiring banner.');
      }
      if (onUpdateBanner && data.hiringBanner) {
        onUpdateBanner(data.hiringBanner);
      }
      setShowAdminModal(false);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating banner');
    } finally {
      setSaving(false);
    }
  };

  const defaultRoles = banner.roles.length > 0
    ? banner.roles
    : ['Hiring Manager', 'Official Team', 'Super Admin', 'Customer Support'];

  return (
    <>
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-950/95 via-[#1E1138]/95 to-[#120824]/95 p-4 sm:p-5 shadow-[0_0_30px_rgba(168,85,247,0.35)] border border-[#F6D57A]/40 mb-6 transition-all ${!banner.isActive ? 'opacity-60 border-dashed' : ''}`}>
        {/* Neon glow background lighting effects */}
        <div className="absolute -top-12 -left-12 w-40 h-40 bg-purple-600/35 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-40 h-40 bg-[#F6D57A]/25 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 w-full md:w-auto">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#F6D57A] to-amber-600 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(246,213,122,0.6)] animate-pulse">
              <Sparkles className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-white via-[#FDE047] to-[#F6D57A]">
                  {banner.title}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Hiring Live
                </span>
                {!banner.isActive && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold">
                    Hidden (Admin view)
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-purple-200/95 mt-1">
                {banner.subtitle}
              </p>

              {/* Roles pills */}
              <div className="flex items-center gap-1.5 sm:gap-2 mt-2.5 flex-wrap">
                {defaultRoles.map((role, idx) => {
                  const icons = [Users, Shield, Award, Headphones];
                  const IconComponent = icons[idx % icons.length];
                  return (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-purple-900/60 border border-purple-500/40 text-purple-100 text-xs font-medium flex items-center gap-1 shadow-sm"
                    >
                      <IconComponent className="w-3 h-3 text-[#F6D57A]" />
                      {role}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <button
              onClick={handleWhatsAppClick}
              className="flex-1 md:flex-initial px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.5)] transition-all flex items-center justify-center gap-2 transform hover:scale-105 active:scale-95"
            >
              <MessageCircle className="w-5 h-5 fill-current text-white animate-bounce" />
              <span>WhatsApp: {banner.whatsappNumber}</span>
            </button>

            {isAdmin && (
              <button
                onClick={() => {
                  setTitleInput(banner.title);
                  setSubtitleInput(banner.subtitle);
                  setWhatsappInput(banner.whatsappNumber);
                  setRolesInput(banner.roles.join(', '));
                  setIsActiveInput(banner.isActive);
                  setShowAdminModal(true);
                }}
                className="p-2.5 rounded-xl bg-purple-900/80 border border-purple-500/50 hover:bg-purple-800 text-[#F6D57A] transition-colors shadow-sm"
                title="Edit Hiring Banner"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Admin Edit Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-purple-950 via-[#1A0B2E] to-[#120822] border border-[#F6D57A]/50 rounded-2xl shadow-[0_0_40px_rgba(246,213,122,0.3)] p-6 text-white relative">
            <button
              onClick={() => setShowAdminModal(false)}
              className="absolute top-4 right-4 p-2 rounded-lg bg-purple-900/50 hover:bg-purple-800 text-purple-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-[#F6D57A] flex items-center gap-2 mb-4">
              <Settings className="w-5 h-5" />
              Edit Hiring Banner
            </h3>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-purple-200 mb-1">Banner Title</label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-purple-950 border border-purple-500/40 text-white text-sm focus:outline-none focus:border-[#F6D57A]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-purple-200 mb-1">Subtitle / Description</label>
                <input
                  type="text"
                  value={subtitleInput}
                  onChange={(e) => setSubtitleInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-purple-950 border border-purple-500/40 text-white text-sm focus:outline-none focus:border-[#F6D57A]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-purple-200 mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-purple-950 border border-purple-500/40 text-white text-sm focus:outline-none focus:border-[#F6D57A]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-purple-200 mb-1">Roles (comma separated)</label>
                <input
                  type="text"
                  value={rolesInput}
                  onChange={(e) => setRolesInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-purple-950 border border-purple-500/40 text-white text-sm focus:outline-none focus:border-[#F6D57A]"
                  placeholder="Hiring Manager, Official Team, Super Admin, Customer Support"
                  required
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={isActiveInput}
                  onChange={(e) => setIsActiveInput(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#F6D57A] bg-purple-950 border-purple-500"
                />
                <label htmlFor="isActiveToggle" className="text-sm font-medium text-purple-200 cursor-pointer">
                  Show Banner on Home Page (Active)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-purple-800/60">
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="px-4 py-2 rounded-xl bg-purple-900/50 hover:bg-purple-800 text-purple-300 text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#F6D57A] to-amber-500 hover:from-[#FDE047] hover:to-amber-400 text-slate-950 font-bold text-sm shadow-[0_0_15px_rgba(246,213,122,0.5)] transition-all flex items-center gap-2"
                >
                  {saving ? (
                    'Saving...'
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
