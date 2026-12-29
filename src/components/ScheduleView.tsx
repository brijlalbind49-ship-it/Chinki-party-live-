import { useState } from 'react';
import { Calendar, Check, Plus } from 'lucide-react';
import type { RoomCategory, ScheduledParty, UserProfile } from '../types';
import { COVER_OPTIONS } from '../lib/constants';
import { SafeImage } from './SafeImage';

interface ScheduleViewProps {
  schedule: ScheduledParty[];
  user: UserProfile;
  onToggleRsvp: (scheduleId: string) => void;
  onCreateSchedule: (input: {
    title: string;
    description: string;
    category: RoomCategory;
    scheduledFor: string;
    coverImage: string;
  }) => Promise<void>;
}

const CATEGORIES: RoomCategory[] = ['Celebration', 'Music', 'Chill', 'Karaoke', 'Games'];

export function ScheduleView({
  schedule,
  user,
  onToggleRsvp,
  onCreateSchedule,
}: ScheduleViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledFor, setScheduledFor] = useState('Saturday · 8:30 PM');
  const [category, setCategory] = useState<RoomCategory>('Celebration');
  const [coverImage, setCoverImage] = useState(COVER_OPTIONS[0].url);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !scheduledFor.trim()) return;
    setSubmitting(true);
    try {
      await onCreateSchedule({
        title: title.trim(),
        description: description.trim(),
        category,
        scheduledFor: scheduledFor.trim(),
        coverImage,
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/8 pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold text-[#F8F6F4]">
            Upcoming Parties
          </h1>
          <p className="text-sm text-[#A8A29E]">
            RSVP to save your spot or schedule a live party for your circle.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-[#121014] hover:bg-[#FBBF24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Close Form' : 'Schedule Party'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/8 bg-[#1B1820] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#A8A29E]">Party Title</span>
              <input
                type="text"
                required
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Sunday Bollywood Karaoke"
                className="w-full rounded-lg border border-white/10 bg-[#121014] px-3 py-2 text-sm text-[#F8F6F4] focus:border-[#F59E0B] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#A8A29E]">When</span>
              <input
                type="text"
                required
                maxLength={40}
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                placeholder="Friday · 9:00 PM"
                className="w-full rounded-lg border border-white/10 bg-[#121014] px-3 py-2 text-sm text-[#F8F6F4] focus:border-[#F59E0B] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs text-[#A8A29E]">Short Note</span>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Bring your favorite song picks and join us on stage."
              className="w-full rounded-lg border border-white/10 bg-[#121014] px-3 py-2 text-sm text-[#F8F6F4] focus:border-[#F59E0B] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#A8A29E]">Vibe</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RoomCategory)}
                className="w-full rounded-lg border border-white/10 bg-[#121014] px-3 py-2 text-sm text-[#F8F6F4] focus:border-[#F59E0B] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#A8A29E]">Backdrop</span>
              <select
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#121014] px-3 py-2 text-sm text-[#F8F6F4] focus:border-[#F59E0B] focus:outline-none"
              >
                {COVER_OPTIONS.map((opt) => (
                  <option key={opt.url} value={opt.url}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-white/12 px-4 py-2 text-sm text-[#A8A29E] hover:text-[#F8F6F4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#F59E0B] px-5 py-2 text-sm font-semibold text-[#121014] hover:bg-[#FBBF24] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save to Schedule'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/8">
        {schedule.map((item) => {
          const isGoing = item.rsvps.includes(user.id);
          return (
            <article
              key={item.id}
              className="py-6 flex flex-col sm:flex-row sm:items-center gap-5"
            >
              <div className="h-28 w-full sm:w-44 shrink-0 overflow-hidden rounded-xl border border-white/8">
                <SafeImage
                  src={item.coverImage}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#F59E0B]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {item.scheduledFor}
                  </span>
                  <span aria-hidden="true" className="text-[#A8A29E]">·</span>
                  <span className="text-[#A8A29E]">{item.category}</span>
                  <span aria-hidden="true" className="text-[#A8A29E]">·</span>
                  <span className="text-[#A8A29E]">Host: {item.hostName}</span>
                </div>

                <h2 className="font-display text-xl font-semibold text-[#F8F6F4]">
                  {item.title}
                </h2>
                <p className="text-sm text-[#A8A29E] leading-relaxed">
                  {item.description}
                </p>
                <p className="font-mono text-xs text-[#A8A29E] tabular-nums pt-0.5">
                  {item.rsvps.length} going
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleRsvp(item.id)}
                className={`self-start sm:self-center inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isGoing
                    ? 'border border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                    : 'bg-[#F8F6F4] text-[#121014] hover:bg-[#F59E0B]'
                }`}
              >
                {isGoing && <Check className="h-4 w-4" />}
                {isGoing ? 'Going' : 'RSVP'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
