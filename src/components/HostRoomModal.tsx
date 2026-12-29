import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { DjTrackId, RoomCategory } from '../types';
import { COVER_OPTIONS, DJ_TRACKS } from '../lib/constants';
import { SafeImage } from './SafeImage';

interface HostRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateRoom: (input: {
    title: string;
    description: string;
    announcement: string;
    welcomeMessage: string;
    category: RoomCategory;
    coverImage: string;
    trackId: DjTrackId;
    maxSeats: 8 | 10 | 15;
  }) => Promise<void>;
}

const CATEGORIES: RoomCategory[] = ['Celebration', 'Music', 'Chill', 'Karaoke', 'Games'];

export function HostRoomModal({ isOpen, onClose, onCreateRoom }: HostRoomModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [category, setCategory] = useState<RoomCategory>('Celebration');
  const [trackId, setTrackId] = useState<DjTrackId>('dholak');
  const [maxSeats, setMaxSeats] = useState<8 | 10 | 15>(8);
  const [coverImage, setCoverImage] = useState(COVER_OPTIONS[0].url);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const targetW = 720;
          const targetH = Math.min(540, Math.max(240, Math.round((img.height / Math.max(1, img.width)) * targetW)));
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setError('Could not process photo.');
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setCoverImage(canvas.toDataURL('image/jpeg', 0.76));
        } catch {
          setError('Could not process photo.');
        } finally {
          setUploadingCover(false);
        }
      };
      img.onerror = () => {
        setUploadingCover(false);
        setError('Could not load selected image.');
      };
      img.src = String(reader.result);
    };
    reader.onerror = () => {
      setUploadingCover(false);
      setError('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Please enter a room name.');
      return;
    }
    const cleanBio = description.trim();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateRoom({
        title: cleanTitle,
        description: cleanBio,
        announcement: announcement.trim(),
        welcomeMessage: welcomeMessage.trim() || cleanBio,
        category,
        coverImage,
        trackId,
        maxSeats,
      });
      setTitle('');
      setDescription('');
      setAnnouncement('');
      setWelcomeMessage('');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create room. Please try again.';
      setError(msg || 'Could not create room. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl gold-card-glow p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3.5">
          <div>
            <h2 id="host-modal-title" className="font-display text-xl font-bold gold-text">
              Create Your Permanent Room
            </h2>
            <p className="text-xs text-[#B8AD92] mt-0.5">
              One user, one permanent audio party room saved forever to your account ID.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A8A29E] hover:bg-white/5 hover:text-[#F8F6F4] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs text-[#B8AD92]">Room Name</span>
            <input
              type="text"
              required
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Sapphire Night Karaoke"
              className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-[#B8AD92]">Welcome Bio</span>
            <textarea
              rows={2}
              maxLength={180}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write your room welcome bio or vibe for incoming guests."
              className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none resize-none"
            />
          </label>

          {/* Mic Seat Layout Toggle: 8 (No.1-8) / 10 / 15 */}
          <div className="space-y-1.5">
            <span className="block text-xs text-[#B8AD92]">Microphone Seats</span>
            <div className="grid grid-cols-3 gap-2.5">
              {([8, 10, 15] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setMaxSeats(count)}
                  className={`rounded-xl py-2.5 text-xs font-bold border transition-all cursor-pointer ${
                    maxSeats === count
                      ? 'border-sky-400/80 bg-sky-500/20 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                      : 'border-[#D4AF37]/25 bg-[#0D0B09] text-[#B8AD92] hover:border-[#D4AF37]/55'
                  }`}
                >
                  {count} Seats
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Announcement (Optional)</span>
              <input
                type="text"
                maxLength={180}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="Be respectful & enjoy the music!"
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2 text-xs text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Welcome Banner Note (Optional)</span>
              <input
                type="text"
                maxLength={180}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Welcome to my live room!"
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2 text-xs text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Room Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RoomCategory)}
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Starter Beat</span>
              <select
                value={trackId}
                onChange={(e) => setTrackId(e.target.value as DjTrackId)}
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              >
                {DJ_TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#B8AD92]">Room Photo</span>
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverFileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F6D57A]/45 bg-[#1B1406] px-2.5 py-1 text-[10px] font-bold text-[#FCE39A] cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploadingCover ? 'Uploading...' : 'Upload Photo'}
              </button>
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadCover}
                className="hidden"
              />
            </div>

            {!COVER_OPTIONS.some((opt) => opt.url === coverImage) && (
              <div className="relative overflow-hidden rounded-xl aspect-[16/9] border border-[#F6D57A]/50">
                <SafeImage src={coverImage} alt="Uploaded room photo" className="h-full w-full object-cover" />
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.url}
                  type="button"
                  onClick={() => setCoverImage(opt.url)}
                  className={`relative overflow-hidden rounded-lg aspect-[4/3] border-2 transition-colors cursor-pointer ${
                    coverImage === opt.url ? 'border-sky-400' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  title={opt.label}
                >
                  <SafeImage src={opt.url} alt={opt.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2 text-sm text-[#B8AD92] hover:text-[#FAF5E8] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="gold-btn rounded-xl px-6 py-2 text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Opening...' : 'Create Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
