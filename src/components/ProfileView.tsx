import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Backpack,
  Box,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Diamond,
  Eye,
  Heart,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Receipt,
  Share2,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AgencyApplication,
  CpPartner,
  DirectoryUser,
  EntryItemOverride,
  FamilyGroup,
  LevelMilestone,
  LuckyBackupRoundResult,
  ProfileVisitor,
  StoreCategory,
  StoreItem,
  StoreItemOverride,
  TaskItem,
  ThemeItemOverride,
  UserGender,
  UserProfile,
  WalletExchangeDirection,
} from '../types';
import {
  AVATAR_COLORS,
  COVER_OPTIONS,
  DAILY_TASKS,
  LEVEL_MILESTONES,
  ROYAL_PROFILE_COVER,
  STORE_CATEGORIES,
  STORE_ITEMS,
  SVIP_TIERS,
  computeUserLevel,
  computeUserMedals,
  formatRelativeTime,
  getInitials,
} from '../lib/constants';
import { PREMIUM_ENTRY_ITEMS } from '../lib/entryItems';
import { PREMIUM_THEME_ITEMS, findPremiumThemeById } from '../lib/themeItems';
import { SafeImage } from './SafeImage';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { CarEntryStoreSection, type EntryStoreInventorySync } from './CarEntryStoreSection';
import { ThemeStoreSection } from './ThemeStoreSection';
import { ThemeVisualEffects } from './ThemeVisualEffects';
import { RoyalEntryTagBadge } from './RoyalEntryTagBadge';
import { WhatsAppInvitePanel } from './WhatsAppInvitePanel';
import {
  buildProfileInviteUrl,
  buildWhatsAppProfileInviteText,
  buildWhatsAppShareUrl,
  copyTextReliable,
} from '../lib/shareUrl';

interface ProfileViewProps {
  user: UserProfile;
  followerCount: number;
  visitors: ProfileVisitor[];
  families: FamilyGroup[];
  agencies: AgencyApplication[];
  directoryUsers: DirectoryUser[];
  luckyRoundsHistory: LuckyBackupRoundResult[];
  onSaveProfile: (patch: {
    name: string;
    bio: string;
    avatarColor: string;
    photoURL?: string;
    coverURL?: string;
    birthday?: string;
    gender?: UserGender | '';
    email?: string;
  }) => void;
  onOpenRechargeStore: (tab?: 'store' | 'history') => void;
  onOpenMyItems: () => void;
  entryItemOverrides?: Record<string, EntryItemOverride>;
  storeItemOverrides?: Record<string, StoreItemOverride>;
  themeItemOverrides?: Record<string, ThemeItemOverride>;
  onEntryInventoryUpdated: (sync: EntryStoreInventorySync) => void;
  onEntryOverridesUpdated?: (overrides: Record<string, EntryItemOverride>) => void;
  onThemeOverridesUpdated?: (overrides: Record<string, ThemeItemOverride>) => void;
  onOpenWalletExchange: (direction?: WalletExchangeDirection) => void;
  onConvertWallet: (mode: 'coins_to_gems' | 'beans_to_coins') => Promise<{ ok: boolean; message: string }>;
  onBuyStoreItem: (item: StoreItem) => Promise<{ ok: boolean; message: string }>;
  onToggleEquipItem: (item: StoreItem) => void;
  onClaimFreeBoxItem: (item: StoreItem) => Promise<{ ok: boolean; message: string }>;
  onClaimTask: (task: TaskItem) => { ok: boolean; message: string };
  onClaimLevelReward: (milestone: LevelMilestone) => Promise<{ ok: boolean; message: string }>;
  onUpgradeSvip: (tierLevel: number) => Promise<{ ok: boolean; message: string }>;
  onPairCp: (partnerId: string, label: string, partnerName?: string) => Promise<CpPartner | null>;
  onRemoveCp: () => Promise<void>;
  onCreateFamily: (input: { name: string; tag: string; description: string }) => Promise<void>;
  onJoinFamily: (familyId: string) => Promise<void>;
  onLeaveFamily: (familyId: string) => Promise<void>;
  onCreateAgency: (input: { name: string; contact: string; description: string }) => Promise<void>;
  onLogout?: () => void;
}

type ProfileSectionTab =
  | 'overview'
  | 'level'
  | 'store'
  | 'badge'
  | 'svip'
  | 'cp'
  | 'family'
  | 'agency'
  | 'tasks'
  | 'visitors';

type StoreSubTab = 'shop' | 'mine' | 'box';

export function ProfileView({
  user,
  followerCount,
  visitors,
  families,
  agencies,
  directoryUsers,
  luckyRoundsHistory,
  onSaveProfile,
  onOpenRechargeStore,
  onOpenMyItems,
  entryItemOverrides,
  storeItemOverrides,
  themeItemOverrides,
  onEntryInventoryUpdated,
  onEntryOverridesUpdated,
  onThemeOverridesUpdated,
  onOpenWalletExchange,
  onConvertWallet,
  onBuyStoreItem,
  onToggleEquipItem,
  onClaimFreeBoxItem,
  onClaimTask,
  onClaimLevelReward,
  onUpgradeSvip,
  onPairCp,
  onRemoveCp,
  onCreateFamily,
  onJoinFamily,
  onLeaveFamily,
  onCreateAgency,
  onLogout,
}: ProfileViewProps) {
  const [section, setSection] = useState<ProfileSectionTab>('overview');
  const [storeSubTab, setStoreSubTab] = useState<StoreSubTab>('shop');
  const [storeCategory, setStoreCategory] = useState<'All' | StoreCategory>('All');
  const [previewItem, setPreviewItem] = useState<StoreItem | null>(null);

  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [photoURL, setPhotoURL] = useState(user.photoURL || '');
  const [coverURL, setCoverURL] = useState(user.coverURL || ROYAL_PROFILE_COVER);
  const [birthday, setBirthday] = useState(user.birthday || '');
  const [gender, setGender] = useState<UserGender | ''>(user.gender || '');
  const [email, setEmail] = useState(user.email || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savedProfile, setSavedProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedName, setCopiedName] = useState(false);
  const [copiedNumericId, setCopiedNumericId] = useState(false);
  const [copiedFullId, setCopiedFullId] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // CP form
  const [cpPartnerId, setCpPartnerId] = useState('');
  const [cpLabel, setCpLabel] = useState('Best Friend');
  const [cpBusy, setCpBusy] = useState(false);

  // Family form
  const [famName, setFamName] = useState('');
  const [famTag, setFamTag] = useState('');
  const [famDesc, setFamDesc] = useState('');
  const [famBusy, setFamBusy] = useState(false);

  // Agency form
  const [agencyName, setAgencyName] = useState('');
  const [agencyContact, setAgencyContact] = useState('');
  const [agencyDesc, setAgencyDesc] = useState('');
  const [agencyBusy, setAgencyBusy] = useState(false);

  const levelInfo = computeUserLevel(user.xp);
  const medals = computeUserMedals(user, followerCount);
  const unlockedMedalCount = medals.filter((m) => m.unlocked).length;

  const equippedFrame = STORE_ITEMS.find((i) => i.id === user.equippedByCategory?.Frame);
  const equippedEntryTag = STORE_ITEMS.find((i) => i.id === user.equippedByCategory?.['Entry Tag']);
  const equippedSpecialId = STORE_ITEMS.find((i) => i.id === user.equippedByCategory?.['Special ID']);
  const equippedTheme = findPremiumThemeById(user.equippedByCategory?.Theme);
  const ownedPremiumIds = new Set(PREMIUM_ENTRY_ITEMS.map((e) => e.id));
  const ownedPremiumThemeIds = new Set(PREMIUM_THEME_ITEMS.map((t) => t.id));
  const ownedPremiumEntries = PREMIUM_ENTRY_ITEMS.filter((e) => user.ownedItems.includes(e.id));
  const ownedPremiumThemes = PREMIUM_THEME_ITEMS.filter((t) => user.ownedItems.includes(t.id));
  const ownedStoreItems = STORE_ITEMS.filter(
    (i) =>
      user.ownedItems.includes(i.id) &&
      !ownedPremiumIds.has(i.id) &&
      !ownedPremiumThemeIds.has(i.id)
  );
  const myFamily = families.find((f) => f.members.some((m) => m.id === user.id)) ?? null;
  const friendsCount = (user.cpPartner ? 1 : 0) + (myFamily ? Math.max(0, myFamily.members.length - 1) : 0);

  const filteredStoreItems =
    storeCategory === 'All'
      ? STORE_ITEMS.filter((i) => i.category !== 'Car Entry' && i.category !== 'Theme')
      : storeCategory === 'Car Entry' || storeCategory === 'Theme'
        ? []
        : STORE_ITEMS.filter((i) => i.category === storeCategory);

  const cosmeticBoxItems = STORE_ITEMS.filter(
    (i) => i.id === 'frame-level-10' || i.id === 'tag-vip-entry' || i.id === 'bubble-aurora-chat'
  );

  const flashMsg = (text: string) => {
    setActionMsg(text);
    setTimeout(() => setActionMsg((prev) => (prev === text ? null : prev)), 3200);
  };

  const handleCopy = async (value: string, label: string, flag: 'num' | 'full' | 'name') => {
    try {
      await navigator.clipboard.writeText(value);
      if (flag === 'num') {
        setCopiedNumericId(true);
        setTimeout(() => setCopiedNumericId(false), 1800);
      } else if (flag === 'name') {
        setCopiedName(true);
        setTimeout(() => setCopiedName(false), 1800);
      } else {
        setCopiedFullId(true);
        setTimeout(() => setCopiedFullId(false), 1800);
      }
      flashMsg(`${label} copied.`);
    } catch {
      flashMsg('Could not copy to clipboard.');
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashMsg('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setUploadingPhoto(false);
            flashMsg('Could not process image.');
            return;
          }
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setPhotoURL(dataUrl);
          onSaveProfile({
            name: name.trim().slice(0, 28) || user.name,
            bio: bio.trim().slice(0, 140),
            avatarColor,
            photoURL: dataUrl,
            coverURL: coverURL || ROYAL_PROFILE_COVER,
            birthday: birthday || undefined,
            gender,
          });
          flashMsg('Profile photo updated.');
        } catch {
          flashMsg('Could not process image.');
        } finally {
          setUploadingPhoto(false);
        }
      };
      img.onerror = () => {
        setUploadingPhoto(false);
        flashMsg('Could not load selected image.');
      };
      img.src = String(reader.result);
    };
    reader.onerror = () => {
      setUploadingPhoto(false);
      flashMsg('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoURL('');
    onSaveProfile({
      name: name.trim().slice(0, 28) || user.name,
      bio: bio.trim().slice(0, 140),
      avatarColor,
      photoURL: undefined,
      coverURL: coverURL || ROYAL_PROFILE_COVER,
      birthday: birthday || undefined,
      gender,
    });
    flashMsg('Profile photo removed.');
  };

  const formatBirthdayDisplay = (isoDate?: string): string | null => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
    const [y, m, d] = isoDate.split('-').map(Number);
    const dob = new Date(y, m - 1, d);
    if (Number.isNaN(dob.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - y;
    const hasHadBirthday =
      now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
    if (!hasHadBirthday) age -= 1;
    const formatted = dob.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return age >= 0 && age < 130 ? `${formatted} (${age} yrs)` : formatted;
  };

  const publicInviteUrl = buildProfileInviteUrl(user.id, user.numericId);

  const handleInviteFriends = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Chinki Party Live',
          text: `Join me on Chinki Party Live! My ID: ${user.numericId}`,
          url: publicInviteUrl,
        });
        return;
      }
    } catch {
      // Fall through to reliable copy
    }
    const ok = await copyTextReliable(publicInviteUrl);
    if (ok) {
      setCopiedInvite(true);
      flashMsg('Public invite link copied! Share it on WhatsApp or anywhere.');
      setTimeout(() => setCopiedInvite(false), 2200);
    } else {
      flashMsg('Copy the invite link shown below in Overview.');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    onSaveProfile({
      name: clean.slice(0, 28),
      bio: bio.trim().slice(0, 140),
      avatarColor,
      photoURL: photoURL.trim() || undefined,
      coverURL: coverURL || ROYAL_PROFILE_COVER,
      birthday: birthday || undefined,
      gender,
      email: email.trim().toLowerCase() || undefined,
    });
    setSavedProfile(true);
    flashMsg('Profile saved.');
    setTimeout(() => setSavedProfile(false), 2000);
  };

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cpPartnerId.trim();
    if (!raw) return;
    setCpBusy(true);
    try {
      const matched = directoryUsers.find((u) => u.numericId === raw || u.id === raw);
      const result = await onPairCp(matched?.id || raw, cpLabel, matched?.name);
      if (result) {
        setCpPartnerId('');
        flashMsg(`Paired with ${result.partnerName} as ${result.label}.`);
      }
    } finally {
      setCpBusy(false);
    }
  };

  const handleCreateFamilySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (famName.trim().length < 2) return;
    setFamBusy(true);
    try {
      await onCreateFamily({
        name: famName.trim(),
        tag: famTag.trim().toUpperCase() || 'VIP',
        description: famDesc.trim(),
      });
      setFamName('');
      setFamTag('');
      setFamDesc('');
      flashMsg('Family created.');
    } finally {
      setFamBusy(false);
    }
  };

  const handleCreateAgencySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (agencyName.trim().length < 2) return;
    setAgencyBusy(true);
    try {
      await onCreateAgency({
        name: agencyName.trim(),
        contact: agencyContact.trim(),
        description: agencyDesc.trim(),
      });
      setAgencyName('');
      setAgencyContact('');
      setAgencyDesc('');
      flashMsg('Agency registered in Agency Center.');
    } finally {
      setAgencyBusy(false);
    }
  };

  const isEquipped = (item: StoreItem): boolean =>
    user.equippedByCategory?.[item.category] === item.id;

  const getTaskProgress = (taskId: string): number => {
    switch (taskId) {
      case 'task-chat':
        return user.messagesSent;
      case 'task-host':
        return user.partiesHosted;
      case 'task-gift':
        return user.giftsSent;
      case 'task-game':
        return user.gamesPlayed;
      case 'task-item':
        return user.ownedItems.length;
      default:
        return 0;
    }
  };

  const tabs: { id: ProfileSectionTab; label: string; icon: typeof Crown }[] = [
    { id: 'overview', label: 'Overview', icon: Crown },
    { id: 'level', label: `Lv.${levelInfo.level}`, icon: TrendingUp },
    { id: 'store', label: 'Store', icon: ShoppingBag },
    { id: 'badge', label: 'Badge', icon: Award },
    { id: 'svip', label: 'SVIP', icon: Shield },
    { id: 'cp', label: 'CP / Friend', icon: Heart },
    { id: 'family', label: 'Family', icon: Users },
    { id: 'agency', label: 'Agency', icon: Briefcase },
    { id: 'tasks', label: 'Tasks', icon: CheckCircle2 },
    { id: 'visitors', label: `Visitors (${visitors.length})`, icon: Eye },
  ];

  return (
    <div className="mx-auto max-w-4xl px-3.5 sm:px-6 pt-4 pb-28 space-y-4">
      {/* COVER + HERO PROFILE CARD */}
      <section
        className="overflow-hidden rounded-3xl gold-card-glow"
        style={
          equippedTheme
            ? {
                boxShadow: `0 0 0 2px ${equippedTheme.borderHex}, 0 18px 46px ${equippedTheme.glowRgba}`,
              }
            : undefined
        }
      >
        <div className="relative h-32 sm:h-40 w-full overflow-hidden">
          <div
            className="h-full w-full"
            style={{
              filter:
                equippedTheme && equippedTheme.imageFilter !== 'none'
                  ? equippedTheme.imageFilter
                  : undefined,
            }}
          >
            <SafeImage
              src={equippedTheme?.image || user.coverURL || ROYAL_PROFILE_COVER}
              alt={equippedTheme ? equippedTheme.name : 'Profile cover'}
              className="h-full w-full object-cover"
            />
          </div>
          {equippedTheme && <ThemeVisualEffects theme={equippedTheme} variant="backdrop" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D0A07] via-[#0D0A07]/45 to-transparent" />
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleInviteFriends}
              className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedInvite ? 'Copied' : 'Invite Friends'}
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 pb-5 -mt-10 relative space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="relative self-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                className="hidden"
                aria-label="Upload profile photo"
              />
              {isRoyalRoleFrame(equippedFrame?.id) ? (
                <RoyalFramedAvatar
                  frameId={equippedFrame.id}
                  photoURL={photoURL || user.photoURL}
                  name={user.name}
                  avatarColor={avatarColor}
                  className="h-32 w-32 sm:h-36 sm:w-36 -ml-2 -mt-2"
                  initialsClassName="text-xl sm:text-2xl"
                />
              ) : (
                <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center">
                  <div
                    className={`flex h-full w-full items-center justify-center rounded-full font-display text-2xl sm:text-3xl font-bold text-[#0D0A04] border-2 border-[#070607] overflow-hidden ${
                      equippedFrame?.ringClass || 'ring-2 ring-[#F6D57A]/80'
                    }`}
                    style={{ backgroundColor: avatarColor }}
                  >
                    {photoURL || user.photoURL ? (
                      <img
                        src={photoURL || user.photoURL}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(user.name)
                    )}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                title="Change profile picture"
                aria-label="Change profile picture"
                className="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#070607] bg-gradient-to-br from-[#FCE39A] to-[#D4AF37] text-[#0D0A04] shadow-md hover:scale-105 transition-transform cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              {user.svipLevel > 0 && !isRoyalRoleFrame(equippedFrame?.id) && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full gold-btn px-2 py-0.5 font-mono text-[10px] font-bold">
                  SVIP {user.svipLevel}
                </span>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold gold-text truncate">{user.name}</h1>
                <button
                  type="button"
                  onClick={() => void handleCopy(user.name, 'Name', 'name')}
                  title="Copy Name"
                  aria-label="Copy Name"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/45 bg-[#14110B] px-2 py-1 text-[10px] font-semibold text-[#F6D57A] hover:border-[#FCE39A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedName ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedName ? 'Copied' : 'Copy Name'}
                </button>
                <span className="rounded-lg border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                  Lv.{levelInfo.level}
                </span>
                {user.gender && (
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                      user.gender === 'Female'
                        ? 'border-pink-400/50 bg-pink-500/15 text-pink-200'
                        : user.gender === 'Male'
                        ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                        : 'border-violet-400/50 bg-violet-500/15 text-violet-200'
                    }`}
                  >
                    {user.gender === 'Female' ? '♀ Female' : user.gender === 'Male' ? '♂ Male' : '⚧ Other'}
                  </span>
                )}
                {equippedEntryTag && (
                  <RoyalEntryTagBadge tagId={equippedEntryTag.id} size="sm" />
                )}
                {myFamily && (
                  <span className="rounded-lg border border-[#D4AF37]/40 bg-[#120F0A] px-2 py-0.5 font-mono text-[10px] text-[#F6D57A]">
                    [{myFamily.tag}] {myFamily.name}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#B8AD92] line-clamp-2">{user.bio}</p>

              {formatBirthdayDisplay(user.birthday) && (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-[#F6D57A]/90">
                  <Calendar className="h-3 w-3" />
                  <span>Birthday: {formatBirthdayDisplay(user.birthday)}</span>
                </p>
              )}

              {/* LINKED EMAIL / ACCOUNT */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {user.email ? (
                  <span className="inline-flex items-center gap-1.5 text-sky-200 font-medium">
                    <Mail className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <span className="truncate max-w-[240px]">{user.email}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSection('overview');
                      requestAnimationFrame(() => {
                        const el = document.getElementById('profile-email-input');
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el?.focus();
                      });
                    }}
                    className="inline-flex items-center gap-1.5 text-sky-300 hover:text-[#FCE39A] underline-offset-4 hover:underline cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span>Link Gmail / Email Address</span>
                  </button>
                )}
              </div>

              {/* NUMERIC ID + FULL ID COPY */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleCopy(user.numericId, 'Numeric ID', 'num')}
                  className="inline-flex items-center gap-1.5 rounded-lg border bg-[#120724] px-2.5 py-1 text-[11px] font-mono font-bold text-[#FCE79E] cursor-pointer hover:brightness-110 transition-all"
                  style={
                    equippedFrame
                      ? {
                          borderColor: equippedFrame.accent,
                          boxShadow: `0 0 16px ${equippedFrame.accent}55`,
                        }
                      : { borderColor: 'rgba(212,175,55,0.4)' }
                  }
                >
                  {equippedFrame && (
                    <Crown className="h-3 w-3 shrink-0" style={{ color: equippedFrame.accent }} />
                  )}
                  <span>ID: {user.numericId}</span>
                  {equippedSpecialId && <Sparkles className="h-3 w-3 text-amber-300" />}
                  {copiedNumericId ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(user.id, 'Full User ID', 'full')}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#0B0907] px-2 py-1 text-[10px] font-mono text-[#B8AD92] cursor-pointer hover:text-[#FAF5E8]"
                >
                  <span className="max-w-[140px] truncate">{user.id}</span>
                  {copiedFullId ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* LEVEL 1 TO 100 PROGRESS BAR */}
          <button
            type="button"
            onClick={() => setSection('level')}
            className="w-full text-left space-y-1.5 pt-2 border-t border-[#D4AF37]/20 cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-[#F6D57A]">
                Level {levelInfo.level} <span className="font-normal text-[#B8AD92]">/ 100 · {levelInfo.milestone.title}</span>
              </span>
              <span className="font-mono text-[11px] text-[#B8AD92] tabular-nums">
                {levelInfo.level >= 100 ? 'MAX' : `${levelInfo.currentXp} / ${levelInfo.nextLevelXp} XP`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#090806] border border-[#D4AF37]/25">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#D4AF37] to-[#FCE39A] transition-all duration-300"
                style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
              />
            </div>
          </button>

          {/* FRIENDS · FOLLOWING · FOLLOWERS · VISITORS */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: 'Friends', value: friendsCount, tab: 'cp' as const, highlight: false },
              { label: 'Following', value: user.following.length, tab: 'overview' as const, highlight: false },
              { label: 'Followers', value: followerCount, tab: 'overview' as const, highlight: false },
              { label: 'Visitors', value: visitors.length, tab: 'visitors' as const, highlight: true },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => setSection(stat.tab)}
                className="rounded-xl border border-[#D4AF37]/25 bg-[#0C0A08]/85 py-2.5 px-1 text-center hover:border-[#F6D57A]/60 transition-colors cursor-pointer"
              >
                <p
                  className={`font-mono text-lg sm:text-xl font-bold tabular-nums ${
                    stat.highlight ? 'text-[#F6D57A]' : 'text-[#FAF5E8]'
                  }`}
                >
                  {stat.value}
                </p>
                <p className="text-[10px] sm:text-[11px] text-[#B8AD92] mt-0.5">{stat.label}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* WALLET: MY COINS · MY DIAMONDS · BEANS (Gold & Purple Premium Theme) */}
      <section className="rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#200C3B] via-[#140726] to-[#0B0415] p-3.5 sm:p-4 shadow-[0_0_32px_rgba(147,51,234,0.18)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F6D57A]/45 bg-[#D4AF37]/15 text-[#F6D57A]">
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold bg-gradient-to-r from-[#FCE79E] via-[#F6D57A] to-[#D8B4FE] bg-clip-text text-transparent">
                Premium Wallet
              </h3>
              <p className="text-[10px] text-[#C4B5FD]">Real balances · Instant Coins ↔ Diamonds exchange</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenWalletExchange('coins_to_diamonds')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#9333EA] px-3 py-1.5 text-[11px] font-bold text-[#19082E] shadow-[0_0_14px_rgba(246,213,122,0.3)] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Open Exchange
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-br from-[#2B1B0E]/85 via-[#1B102E]/90 to-[#110621] p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F6D57A]/50 bg-[#D4AF37]/20 text-[#F6D57A]">
                <Coins className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#F6D57A]/85">My Coins</p>
                <p className="font-mono text-xl font-bold text-[#FCE79E] tabular-nums truncate">
                  {user.coins.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenRechargeStore('store')}
                className="gold-btn rounded-xl px-2.5 py-1 text-[10px] font-bold whitespace-nowrap cursor-pointer"
              >
                Recharge
              </button>
              <button
                type="button"
                onClick={() => onOpenWalletExchange('coins_to_diamonds')}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-purple-400/40 bg-purple-950/60 px-2 py-0.5 text-[9px] font-semibold text-[#E9D5FF] hover:border-[#F6D57A] whitespace-nowrap cursor-pointer"
              >
                To Diamond
              </button>
              <button
                type="button"
                onClick={() => onOpenRechargeStore('history')}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D4AF37]/30 px-2 py-0.5 text-[9px] font-semibold text-[#F6D57A] hover:border-[#F6D57A] whitespace-nowrap cursor-pointer"
              >
                <Receipt className="h-2.5 w-2.5" />
                Receipts
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-purple-400/45 bg-gradient-to-br from-[#2F1154]/90 via-[#1D0B38]/90 to-[#100521] p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-300/50 bg-purple-500/25 text-[#E9D5FF]">
                <Diamond className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#D8B4FE]">My Diamonds</p>
                <p className="font-mono text-xl font-bold text-[#F3E8FF] tabular-nums truncate">
                  {user.gems.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenWalletExchange('diamonds_to_coins')}
                className="rounded-xl bg-gradient-to-r from-[#9333EA] to-[#C084FC] px-2.5 py-1.5 text-[10px] font-bold text-white hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                To Coins
              </button>
              <button
                type="button"
                onClick={() => onOpenWalletExchange('coins_to_diamonds')}
                className="rounded-lg border border-[#F6D57A]/35 bg-[#19092D] px-2 py-0.5 text-[9px] font-semibold text-[#F6D57A] hover:border-[#F6D57A] whitespace-nowrap cursor-pointer"
              >
                Get More
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#120822]/90 p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 text-amber-300">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-[#C4B5FD]">Beans</p>
                <p className="font-mono text-xl font-bold text-[#FAF5E8] tabular-nums truncate">
                  {user.beans.toLocaleString()}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void onConvertWallet('beans_to_coins').then((res) => flashMsg(res.message));
              }}
              className="rounded-xl border border-[#D4AF37]/40 bg-[#1D1030] px-2.5 py-1.5 text-[10px] font-semibold text-[#F6D57A] hover:border-[#F6D57A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              50→Coins
            </button>
          </div>
        </div>
      </section>

      {actionMsg && (
        <div className="rounded-xl border border-[#F6D57A]/45 bg-[#1D170E] px-4 py-2.5 text-xs font-medium text-[#F6D57A]">
          {actionMsg}
        </div>
      )}

      {/* SECTION TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'gold-btn'
                  : 'border border-[#D4AF37]/25 bg-[#120F0A] text-[#B8AD92] hover:text-[#F6D57A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW: SHORTCUT TILES + EDIT PROFILE */}
      {section === 'overview' && (
        <div className="space-y-4">
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Wallet Exchange', sub: 'Coins ↔ Diamonds', icon: ArrowLeftRight, color: '#C084FC', action: () => onOpenWalletExchange('coins_to_diamonds') },
              { label: 'My Items', sub: `${user.inventoryItems?.length || 0} Owned`, icon: Backpack, color: '#FDE047', action: onOpenMyItems },
              { label: 'Recharge Store', sub: 'GPay · Paytm · VIP', icon: Store, color: '#FACC15', action: () => onOpenRechargeStore('store') },
              { label: 'My Level', sub: `Lv.${levelInfo.level} / 100`, icon: TrendingUp, color: '#38BDF8', action: () => setSection('level') },
              { label: 'Store', sub: 'Cosmetics & VIP', icon: ShoppingBag, color: '#F6D57A', action: () => setSection('store') },
              { label: 'Badge', sub: `${unlockedMedalCount}/${medals.length} Unlocked`, icon: Award, color: '#F43F5E', action: () => setSection('badge') },
              { label: 'Family', sub: myFamily ? myFamily.name : 'Join or Create', icon: Users, color: '#10B981', action: () => setSection('family') },
              { label: 'Agency Center', sub: `${agencies.length} Agencies`, icon: Briefcase, color: '#A78BFA', action: () => setSection('agency') },
              { label: 'Task Center', sub: `${user.claimedTasks.length}/${DAILY_TASKS.length} Claimed`, icon: CheckCircle2, color: '#FDE047', action: () => setSection('tasks') },
              { label: 'SVIP', sub: user.svipLevel > 0 ? `SVIP ${user.svipLevel}` : 'Membership', icon: Shield, color: '#F6D57A', action: () => setSection('svip') },
              { label: 'Invite Friends', sub: 'Share Your ID', icon: Share2, color: '#60A5FA', action: () => void handleInviteFriends() },
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={tile.action}
                  className="rounded-2xl gold-card p-3.5 text-left hover:border-[#F6D57A]/60 transition-colors cursor-pointer space-y-1.5"
                >
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 border border-white/10"
                    style={{ color: tile.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <p className="font-display text-sm font-bold text-[#FAF5E8] truncate">{tile.label}</p>
                  <p className="text-[10px] text-[#B8AD92] truncate">{tile.sub}</p>
                </button>
              );
            })}
          </section>

          {/* REAL LUCKY BACKUP ROUND HISTORY (TRANSPARENT AUDIT LEDGER) */}
          <section className="rounded-2xl gold-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#FACC15]">
                Lucky Backup Round History ({luckyRoundsHistory.length})
              </p>
              <span className="text-[10px] text-[#B8AD92]">Only real won rewards added</span>
            </div>
            {luckyRoundsHistory.length === 0 ? (
              <p className="text-xs text-[#B8AD92]">
                No Lucky Gift rounds yet. Outcomes vary fairly (0%–250%) with no guaranteed return.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {luckyRoundsHistory.slice(0, 12).map((r) => (
                  <div
                    key={r.roundId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#0B0907] px-3 py-2 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#FAF5E8] truncate">
                        {r.quantity > 1 ? `${r.quantity}× ` : ''}
                        {r.giftName} · {r.backupPercent}% ({r.tierLabel})
                      </p>
                      <p className="font-mono text-[10px] text-[#B8AD92]">
                        Roll #{String(r.rollNumber).padStart(4, '0')}/9999 · Spent -{r.spentCoins}c ·{' '}
                        {formatRelativeTime(r.timestamp)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <p className={r.rewardCoins > 0 ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}>
                        +{r.rewardCoins}c
                      </p>
                      <p className="text-[10px] text-[#B8AD92]">
                        Net {r.netCoins >= 0 ? `+${r.netCoins}` : r.netCoins}c
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* PUBLIC INVITE LINK & WHATSAPP SHARE BOX */}
          <WhatsAppInvitePanel
            title="Invite Friends on WhatsApp"
            subtitle="Friends who open this link appear in Visitors & join your live room"
            inviteUrl={publicInviteUrl}
            whatsappMessage={buildWhatsAppProfileInviteText(
              user.name,
              user.numericId,
              publicInviteUrl
            )}
            shareTitle="Chinki Party Live"
            onCopied={() => {
              setCopiedInvite(true);
              flashMsg('Public invite link copied! Share on WhatsApp or anywhere.');
              setTimeout(() => setCopiedInvite(false), 2200);
            }}
          />

          {/* EDIT PROFILE */}
          <form onSubmit={handleSaveProfile} className="rounded-2xl gold-card p-5 space-y-4">
            <h2 className="font-display text-lg font-bold gold-text">Edit Profile Settings</h2>

            {/* Profile Picture Upload + Preview */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#D4AF37]/25 bg-[#0B0907]/85 p-3.5">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#F6D57A]/70 font-display text-lg font-bold text-[#0D0A04]"
                style={{ backgroundColor: avatarColor }}
              >
                {photoURL ? (
                  <img
                    src={photoURL}
                    alt="Profile preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(name || user.name)
                )}
              </div>
              <div className="flex-1 min-w-[180px] space-y-2">
                <p className="text-xs font-semibold text-[#FAF5E8]">Profile Picture</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {uploadingPhoto ? 'Uploading...' : photoURL ? 'Change Photo' : 'Add Photo'}
                  </button>
                  {photoURL && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-[#B8AD92]">Choose from gallery or camera (auto-cropped square).</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Name + Copy Button */}
              <div className="space-y-1">
                <span className="text-xs text-[#B8AD92]">Display Name</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={28}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(name.trim() || user.name, 'Name', 'name')}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D4AF37]/45 bg-[#14110B] px-3 py-2 text-xs font-semibold text-[#F6D57A] hover:border-[#FCE39A] cursor-pointer whitespace-nowrap shrink-0"
                    title="Copy Name"
                  >
                    {copiedName ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy
                  </button>
                </div>
              </div>

              {/* Bio */}
              <label className="block space-y-1">
                <span className="text-xs text-[#B8AD92]">Bio</span>
                <input
                  type="text"
                  maxLength={140}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                />
              </label>

              {/* Date of Birth / Birthday */}
              <label className="block space-y-1">
                <span className="text-xs text-[#B8AD92] inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#F6D57A]" />
                  Date of Birth / Birthday
                </span>
                <input
                  type="date"
                  value={birthday}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none [color-scheme:dark]"
                />
              </label>

              {/* Gender: Male / Female / Other */}
              <div className="space-y-1">
                <span className="block text-xs text-[#B8AD92]">Gender (Male / Female)</span>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: 'Male', label: '♂ Male', activeCls: 'border-sky-400 bg-sky-500/20 text-sky-200' },
                    { value: 'Female', label: '♀ Female', activeCls: 'border-pink-400 bg-pink-500/20 text-pink-200' },
                    { value: 'Other', label: '⚧ Other', activeCls: 'border-violet-400 bg-violet-500/20 text-violet-200' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGender(opt.value)}
                      className={`rounded-xl border py-2 text-xs font-bold transition-colors cursor-pointer ${
                        gender === opt.value
                          ? opt.activeCls
                          : 'border-[#D4AF37]/25 bg-[#0B0907] text-[#B8AD92] hover:text-[#FAF5E8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs text-[#B8AD92] inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-sky-400" />
                  Linked Gmail / Email Address
                </span>
                <input
                  id="profile-email-input"
                  type="email"
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs text-[#B8AD92]">Or paste Profile Photo URL (Optional)</span>
                <input
                  type="url"
                  maxLength={400}
                  value={photoURL.startsWith('data:') ? '' : photoURL}
                  onChange={(e) => setPhotoURL(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-xs text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#B8AD92]">Cover Banner</span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {COVER_OPTIONS.map((opt) => (
                  <button
                    key={opt.url}
                    type="button"
                    onClick={() => setCoverURL(opt.url)}
                    className={`relative overflow-hidden rounded-lg aspect-[16/9] border-2 cursor-pointer ${
                      coverURL === opt.url ? 'border-[#F6D57A]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={opt.url} alt={opt.label} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#B8AD92]">Avatar Color</span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    className={`h-8 w-8 rounded-full cursor-pointer ${
                      avatarColor === color ? 'ring-2 ring-[#FCE39A] ring-offset-2 ring-offset-[#120F0A]' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {onLogout ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#B8AD92] hover:text-white cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch Account / Log Out
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-3">
                {savedProfile && <span className="text-xs text-emerald-400">Saved.</span>}
                <button type="submit" className="gold-btn rounded-xl px-5 py-2 text-sm font-bold cursor-pointer">
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MY LEVEL: 1–100 */}
      {section === 'level' && (
        <section className="space-y-4">
          <div className="rounded-2xl gold-card-glow p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-sky-300 font-semibold">Level Progress (1–100)</p>
                <h2 className="font-display text-2xl font-bold gold-text">
                  Level {levelInfo.level} · {levelInfo.milestone.title}
                </h2>
              </div>
              <span className="font-mono text-xs text-[#FAF5E8] tabular-nums">
                Total XP: {user.xp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#090806] border border-sky-400/35">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#D4AF37] to-[#FCE39A]"
                style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-[#B8AD92]">
              Earn XP by hosting rooms (+40), sending gifts (+15), chatting (+5), and playing free casual games (+10).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {LEVEL_MILESTONES.map((m) => {
              const reached = levelInfo.level >= m.minLevel;
              const claimed = user.claimedLevelRewards.includes(m.minLevel);
              return (
                <div
                  key={m.minLevel}
                  className="rounded-2xl p-4 border space-y-3"
                  style={{
                    borderColor: reached ? `${m.accent}88` : 'rgba(212,175,55,0.2)',
                    background: `linear-gradient(135deg, ${m.accent}1A 0%, rgba(12,10,8,0.95) 65%)`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-lg px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#090806]"
                      style={{ backgroundColor: m.accent }}
                    >
                      Lv.{m.minLevel} – Lv.{m.maxLevel}
                    </span>
                    <span className="text-[11px] font-semibold text-[#F6D57A]">
                      {claimed ? 'Claimed' : reached ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#FAF5E8]">{m.title}</h3>
                    <p className="text-xs text-[#B8AD92] mt-0.5">Reward: {m.rewardName}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!reached || claimed}
                    onClick={() => {
                      void onClaimLevelReward(m).then((res) => flashMsg(res.message));
                    }}
                    className={`w-full rounded-xl py-2 text-xs font-bold cursor-pointer ${
                      claimed
                        ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                        : reached
                        ? 'gold-btn'
                        : 'border border-white/10 bg-white/5 text-[#B8AD92]/60 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Reward Claimed' : reached ? `Claim +${m.coinBonus} Coins` : `Reach Level ${m.minLevel}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* STORE: 11 CATEGORIES + MINE + BOX */}
      {section === 'store' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display text-xl font-bold gold-text">Royal Store</h2>
              <p className="text-xs text-[#B8AD92]">11 cosmetic categories, Mine inventory, and level Reward Box.</p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onOpenMyItems}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6D57A]/45 bg-[#1B150D] px-3 py-1.5 text-[11px] font-bold text-[#FCE39A] hover:border-[#FCE39A] cursor-pointer"
              >
                <Backpack className="h-3.5 w-3.5" />
                My Items ({user.inventoryItems?.length || 0})
              </button>
              <div className="flex items-center gap-1 rounded-xl border border-[#D4AF37]/30 bg-[#0D0B09] p-1">
                {([
                  { id: 'shop', label: 'Store', icon: ShoppingBag },
                  {
                    id: 'mine',
                    label: `Mine (${ownedStoreItems.length + ownedPremiumEntries.length + ownedPremiumThemes.length})`,
                    icon: Package,
                  },
                  { id: 'box', label: 'Box', icon: Box },
                ] as const).map((st) => {
                  const Icon = st.icon;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStoreSubTab(st.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                        storeSubTab === st.id ? 'gold-btn' : 'text-[#B8AD92] hover:text-[#FAF5E8]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {storeSubTab === 'shop' && (
            <>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['All', ...STORE_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStoreCategory(cat)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      storeCategory === cat
                        ? 'gold-btn'
                        : 'border border-[#D4AF37]/25 bg-[#120F0A] text-[#B8AD92]'
                    }`}
                  >
                    {cat === 'Car Entry'
                      ? `Car Entry (${PREMIUM_ENTRY_ITEMS.length})`
                      : cat === 'Theme'
                        ? `Theme (${PREMIUM_THEME_ITEMS.length})`
                        : cat}
                  </button>
                ))}
              </div>

              {(storeCategory === 'Car Entry' || storeCategory === 'All') && (
                <CarEntryStoreSection
                  user={user}
                  liveOverrides={entryItemOverrides}
                  onInventoryUpdated={onEntryInventoryUpdated}
                  onOverridesUpdated={onEntryOverridesUpdated}
                  onFlashMessage={flashMsg}
                  showHeader={storeCategory === 'Car Entry'}
                />
              )}

              {(storeCategory === 'Theme' || storeCategory === 'All') && (
                <ThemeStoreSection
                  user={user}
                  liveOverrides={themeItemOverrides}
                  onInventoryUpdated={onEntryInventoryUpdated}
                  onOverridesUpdated={onThemeOverridesUpdated}
                  onFlashMessage={flashMsg}
                  showHeader={storeCategory === 'Theme'}
                />
              )}

              {filteredStoreItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredStoreItems.map((item) => {
                  const owned = user.ownedItems.includes(item.id);
                  const equipped = isEquipped(item);
                  const lockedByLevel = Boolean(item.requiredLevel && levelInfo.level < item.requiredLevel);
                  const ov = storeItemOverrides?.[item.id];
                  const liveCost = typeof ov?.cost === 'number' ? ov.cost : item.cost;
                  const liveCurrency = ov?.currency === 'gems' || ov?.currency === 'coins' ? ov.currency : item.currency;
                  const liveAvailable = typeof ov?.available === 'boolean' ? ov.available : true;
                  return (
                    <div key={item.id} className="rounded-2xl gold-card p-4 flex flex-col gap-3">
                      <div className="flex items-center gap-4">
                        {item.category === 'Entry Tag' ? (
                          <div className="flex shrink-0 items-center justify-center p-1">
                            <RoyalEntryTagBadge tagId={item.id} size="md" />
                          </div>
                        ) : isRoyalRoleFrame(item.id) ? (
                          <RoyalFramedAvatar
                            frameId={item.id}
                            photoURL={photoURL || user.photoURL}
                            name={user.name}
                            avatarColor={avatarColor}
                            className="h-24 w-24 shrink-0"
                            initialsClassName="text-xs"
                          />
                        ) : (
                          <div
                            className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#0A0806] border border-[#D4AF37]/40 ${
                              item.ringClass || ''
                            }`}
                          >
                            <Sparkles className="h-5 w-5" style={{ color: item.accent }} />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-semibold text-sky-300">{item.category}</span>
                            {!liveAvailable && !owned && (
                              <span className="rounded bg-rose-500/25 border border-rose-400/45 px-1.5 py-0.2 text-[9px] font-bold text-rose-200">
                                PAUSED
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#FAF5E8] truncate">{item.name}</h3>
                          <p className="text-[11px] text-[#B8AD92] line-clamp-2">{item.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#F6D57A] tabular-nums">
                            {item.vipRewardOnly
                              ? item.id === 'frame-dragon' || item.id === 'entry-lion'
                                ? 'VIP 2 Reward'
                                : 'VIP 1 Reward'
                              : `${liveCost.toLocaleString('en-US')} ${liveCurrency === 'gems' ? 'Diamonds' : 'Coins'}`}
                          </p>
                          {item.requiredLevel && (
                            <p className="text-[10px] text-sky-300">Requires Lv.{item.requiredLevel}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] text-[#FAF5E8] hover:border-[#F6D57A] cursor-pointer"
                          >
                            Preview
                          </button>
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => onToggleEquipItem(item)}
                              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                                equipped
                                  ? 'border border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                                  : 'border border-[#D4AF37]/50 text-[#F6D57A] bg-[#D4AF37]/10 hover:border-[#F6D57A]'
                              }`}
                            >
                              {equipped ? 'Unequip' : 'Equip'}
                            </button>
                          ) : item.vipRewardOnly ? (
                            <button
                              type="button"
                              onClick={() => onOpenRechargeStore('store')}
                              className="gold-btn rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                            >
                              Unlock
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={lockedByLevel || !liveAvailable}
                              onClick={() => {
                                void onBuyStoreItem(item).then((res) => flashMsg(res.message));
                              }}
                              className="gold-btn rounded-lg px-3.5 py-1.5 text-[11px] font-bold disabled:opacity-45 cursor-pointer"
                            >
                              {liveAvailable ? 'Buy' : 'Paused'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </>
          )}

          {storeSubTab === 'mine' && (
            ownedStoreItems.length === 0 &&
            ownedPremiumEntries.length === 0 &&
            ownedPremiumThemes.length === 0 ? (
              <div className="rounded-2xl gold-card p-10 text-center space-y-3">
                <Package className="mx-auto h-9 w-9 text-[#D4AF37]/70" />
                <p className="text-sm text-[#B8AD92]">No items owned yet. Visit Store or claim a free Box cosmetic.</p>
                <button
                  type="button"
                  onClick={() => setStoreSubTab('shop')}
                  className="gold-btn rounded-xl px-5 py-2 text-xs font-bold cursor-pointer"
                >
                  Browse Store
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {ownedPremiumThemes.map((themeItem) => {
                  const isActive = user.equippedByCategory?.Theme === themeItem.id;
                  return (
                    <div
                      key={themeItem.id}
                      className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#1D0B38] to-[#0D041A] p-3.5 flex items-center gap-3"
                    >
                      <div className="relative h-14 w-22 shrink-0 overflow-hidden rounded-xl border border-[#F6D57A]/40">
                        <img
                          src={themeItem.image}
                          alt={themeItem.name}
                          className="h-full w-full object-cover"
                          style={{
                            filter:
                              themeItem.imageFilter !== 'none' ? themeItem.imageFilter : undefined,
                          }}
                        />
                        <ThemeVisualEffects theme={themeItem} variant="card" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-sm font-bold text-[#FAF5E8] truncate">
                          {themeItem.name}
                        </p>
                        <p className="text-[10px] font-semibold" style={{ color: themeItem.accent }}>
                          Theme · {themeItem.rarity}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const url = isActive ? '/api/inventory/equip' : '/api/theme-items/use';
                            const body = isActive
                              ? { userId: user.id, itemId: themeItem.id, mode: 'unequip' }
                              : { userId: user.id, themeId: themeItem.id };
                            const res = await fetch(url, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify(body),
                            });
                            const data = (await res.json()) as {
                              ok?: boolean;
                              message?: string;
                              error?: string;
                              equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
                              inventoryItems?: typeof user.inventoryItems;
                              items?: typeof user.inventoryItems;
                              ownedItems?: string[];
                            };
                            if (res.ok && data.ok) {
                              onEntryInventoryUpdated({
                                equippedByCategory: data.equippedByCategory,
                                inventoryItems: data.items ?? data.inventoryItems,
                                ownedItems: data.ownedItems,
                              });
                              flashMsg(
                                data.message ||
                                  (isActive
                                    ? `Removed ${themeItem.name}.`
                                    : `${themeItem.name} applied!`)
                              );
                            } else {
                              flashMsg(data.error || 'Could not update theme.');
                            }
                          } catch {
                            flashMsg('Could not update theme.');
                          }
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold shrink-0 cursor-pointer ${
                          isActive
                            ? 'border border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                            : 'gold-btn'
                        }`}
                      >
                        {isActive ? 'Remove' : 'Apply'}
                      </button>
                    </div>
                  );
                })}
                {ownedPremiumEntries.map((entry) => {
                  const isActive = user.equippedByCategory?.['Car Entry'] === entry.id;
                  return (
                    <div key={entry.id} className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#1D0B38] to-[#0D041A] p-3.5 flex items-center gap-3">
                      <img
                        src={entry.image}
                        alt={entry.name}
                        className="h-14 w-22 shrink-0 rounded-xl border border-[#F6D57A]/40 object-cover"
                        style={{ filter: entry.imageFilter !== 'none' ? entry.imageFilter : undefined }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-sm font-bold text-[#FAF5E8] truncate">{entry.name}</p>
                        <p className="text-[10px] font-semibold" style={{ color: entry.accent }}>
                          Car Entry · {entry.rarity}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const url = isActive ? '/api/inventory/equip' : '/api/entry-items/use';
                            const body = isActive
                              ? { userId: user.id, itemId: entry.id, mode: 'unequip' }
                              : { userId: user.id, entryId: entry.id };
                            const res = await fetch(url, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify(body),
                            });
                            const data = (await res.json()) as {
                              ok?: boolean;
                              message?: string;
                              error?: string;
                              equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
                              inventoryItems?: typeof user.inventoryItems;
                              items?: typeof user.inventoryItems;
                              ownedItems?: string[];
                            };
                            if (res.ok && data.ok) {
                              onEntryInventoryUpdated({
                                equippedByCategory: data.equippedByCategory,
                                inventoryItems: data.items ?? data.inventoryItems,
                                ownedItems: data.ownedItems,
                              });
                              flashMsg(
                                data.message ||
                                  (isActive ? `Removed ${entry.name}.` : `${entry.name} activated!`)
                              );
                            } else {
                              flashMsg(data.error || 'Could not update entry.');
                            }
                          } catch {
                            flashMsg('Could not update entry.');
                          }
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold shrink-0 cursor-pointer ${
                          isActive
                            ? 'border border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                            : 'gold-btn'
                        }`}
                      >
                        {isActive ? 'Unequip' : 'Use'}
                      </button>
                    </div>
                  );
                })}
                {ownedStoreItems.map((item) => {
                  const equipped = isEquipped(item);
                  return (
                    <div key={item.id} className="rounded-2xl gold-card p-4 flex items-center gap-3.5">
                      {item.category === 'Entry Tag' ? (
                        <div className="flex shrink-0 items-center justify-center p-1">
                          <RoyalEntryTagBadge tagId={item.id} size="sm" />
                        </div>
                      ) : isRoyalRoleFrame(item.id) ? (
                        <RoyalFramedAvatar
                          frameId={item.id}
                          photoURL={photoURL || user.photoURL}
                          name={user.name}
                          avatarColor={avatarColor}
                          className="h-20 w-20 shrink-0"
                          initialsClassName="text-[11px]"
                        />
                      ) : (
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0A0806] border border-[#D4AF37]/40 ${
                            item.ringClass || ''
                          }`}
                        >
                          <Sparkles className="h-5 w-5" style={{ color: item.accent }} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-sm font-bold text-[#FAF5E8] truncate">{item.name}</p>
                        <p className="text-[11px] text-sky-300">{item.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleEquipItem(item)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 cursor-pointer ${
                          equipped
                            ? 'border border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                            : 'gold-btn'
                        }`}
                      >
                        {equipped ? 'Unequip' : 'Equip'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {storeSubTab === 'box' && (
            <div className="rounded-2xl gold-card p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#FAF5E8]">Cosmetic Reward Box</h3>
                <p className="text-xs text-[#B8AD92]">
                  Free level-based cosmetic unlocks — no wagering, no paid mystery rolls.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {cosmeticBoxItems.map((item) => {
                  const owned = user.ownedItems.includes(item.id);
                  const needLv = item.requiredLevel || 1;
                  const unlocked = levelInfo.level >= needLv;
                  return (
                    <div key={item.id} className="rounded-xl border border-[#D4AF37]/25 bg-[#0C0A08]/90 p-4 space-y-2.5 text-center">
                      <div
                        className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/5 border border-white/10 ${
                          item.ringClass || ''
                        }`}
                      >
                        <Sparkles className="h-5 w-5" style={{ color: item.accent }} />
                      </div>
                      <p className="text-xs font-bold text-[#FAF5E8]">{item.name}</p>
                      <p className="text-[10px] text-sky-300">Unlocks at Lv.{needLv}</p>
                      <button
                        type="button"
                        disabled={owned || !unlocked}
                        onClick={() => {
                          void onClaimFreeBoxItem(item).then((res) => flashMsg(res.message));
                        }}
                        className={`w-full rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                          owned
                            ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                            : unlocked
                            ? 'gold-btn'
                            : 'border border-white/10 text-[#B8AD92]/60 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'Claimed' : unlocked ? 'Claim Free' : `Lv.${needLv} Needed`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* BADGE */}
      {section === 'badge' && (
        <section className="rounded-2xl gold-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold gold-text flex items-center gap-2">
              <Award className="h-5 w-5 text-[#F6D57A]" />
              Badges &amp; Medals
            </h2>
            <span className="font-mono text-xs text-[#B8AD92] tabular-nums">
              {unlockedMedalCount} / {medals.length} unlocked
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {medals.map((medal) => (
              <div
                key={medal.id}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  medal.unlocked
                    ? 'border-[#F6D57A]/55 bg-[#D4AF37]/10'
                    : 'border-white/10 bg-[#0B0907]/70 opacity-60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Award className="h-4.5 w-4.5" style={{ color: medal.unlocked ? medal.accent : '#6B6558' }} />
                  <span className="text-xs font-bold text-[#FAF5E8] truncate">{medal.name}</span>
                </div>
                <p className="text-[11px] text-[#B8AD92]">{medal.requirement}</p>
                <p className="text-[10px] font-semibold text-[#F6D57A]">
                  {medal.unlocked ? 'Unlocked' : 'Locked'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SVIP */}
      {section === 'svip' && (
        <section className="space-y-3.5">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">SVIP Membership</h2>
            <p className="text-xs text-[#B8AD92]">
              Current status: {user.svipLevel > 0 ? `SVIP ${user.svipLevel} Active` : 'Standard Member'}
            </p>
          </div>
          {SVIP_TIERS.map((tier) => {
            const unlocked = user.svipLevel >= tier.level;
            const isNext = user.svipLevel + 1 === tier.level;
            return (
              <div
                key={tier.level}
                className={`rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  unlocked ? 'gold-card-glow' : 'gold-card'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Crown className="h-5 w-5" style={{ color: tier.accent }} />
                    <h3 className="font-display text-base font-bold text-[#FAF5E8]">{tier.name}</h3>
                  </div>
                  <ul className="text-xs text-[#B8AD92] space-y-0.5">
                    {tier.perks.map((perk) => (
                      <li key={perk}>· {perk}</li>
                    ))}
                  </ul>
                </div>
                {unlocked ? (
                  <span className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 self-start sm:self-center">
                    Active
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!isNext && user.svipLevel < tier.level - 1}
                    onClick={() => {
                      void onUpgradeSvip(tier.level).then((res) => flashMsg(res.message));
                    }}
                    className="gold-btn rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-45 cursor-pointer whitespace-nowrap self-start sm:self-center"
                  >
                    {tier.costCoins > 0 ? `${tier.costCoins} Coins` : `${tier.costGems} Gems`}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* CP / FRIEND */}
      {section === 'cp' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">CP / Friend System</h2>
            <p className="text-xs text-[#B8AD92]">
              Pair with a real registered friend using their Numeric ID or full User ID.
            </p>
          </div>
          {user.cpPartner ? (
            <div className="rounded-2xl gold-card-glow p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display font-bold text-[#0D0A04] ring-2 ring-[#F6D57A]"
                  style={{ backgroundColor: user.cpPartner.partnerColor }}
                >
                  {getInitials(user.cpPartner.partnerName)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#F6D57A] font-semibold">{user.cpPartner.label}</p>
                  <p className="font-display text-lg font-bold text-[#FAF5E8] truncate">
                    {user.cpPartner.partnerName}
                  </p>
                  <p className="font-mono text-[10px] text-[#B8AD92] truncate">{user.cpPartner.partnerId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onRemoveCp()}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 cursor-pointer shrink-0"
              >
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={handlePairSubmit} className="rounded-2xl gold-card p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  required
                  value={cpPartnerId}
                  onChange={(e) => setCpPartnerId(e.target.value)}
                  placeholder="Enter friend's Numeric ID or User ID"
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] font-mono focus:border-[#F6D57A] focus:outline-none"
                />
                <select
                  value={cpLabel}
                  onChange={(e) => setCpLabel(e.target.value)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                >
                  <option value="Best Friend">Best Friend</option>
                  <option value="CP Partner">CP Partner</option>
                  <option value="Stage Duo">Stage Duo</option>
                  <option value="Squad Mate">Squad Mate</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={cpBusy}
                className="gold-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                {cpBusy ? 'Pairing...' : 'Pair CP / Friend'}
              </button>
            </form>
          )}
          {directoryUsers.length > 0 && (
            <div className="rounded-2xl gold-card p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#F6D57A]">Real Registered Members</p>
              {directoryUsers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/20 bg-[#0B0907]/85 p-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#0D0A04]"
                      style={{ backgroundColor: m.avatarColor }}
                    >
                      {getInitials(m.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#FAF5E8] truncate">{m.name}</p>
                      <p className="font-mono text-[10px] text-[#B8AD92]">ID: {m.numericId} · Lv.{m.level}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onPairCp(m.id, cpLabel, m.name)}
                    className="rounded-lg border border-[#D4AF37]/45 px-3 py-1.5 text-xs font-semibold text-[#F6D57A] cursor-pointer shrink-0"
                  >
                    Pair
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* FAMILY */}
      {section === 'family' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">Family System</h2>
            <p className="text-xs text-[#B8AD92]">Create or join a real family group.</p>
          </div>
          {myFamily ? (
            <div className="rounded-2xl gold-card-glow p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#F6D57A]">[{myFamily.tag}]</span>
                  <h3 className="font-display text-xl font-bold text-[#FAF5E8]">{myFamily.name}</h3>
                  <p className="text-xs text-[#B8AD92] mt-1">{myFamily.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onLeaveFamily(myFamily.id)}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 cursor-pointer shrink-0"
                >
                  Leave
                </button>
              </div>
              <div className="pt-2 border-t border-[#D4AF37]/20 flex flex-wrap gap-2">
                {myFamily.members.map((mem) => (
                  <span key={mem.id} className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-1 text-xs text-[#FAF5E8]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: mem.avatarColor }} />
                    {mem.name}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateFamilySubmit} className="rounded-2xl gold-card p-5 space-y-3">
              <p className="text-sm font-semibold text-[#F6D57A]">Create a Family</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={36}
                  value={famName}
                  onChange={(e) => setFamName(e.target.value)}
                  placeholder="Family name"
                  className="sm:col-span-2 rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={8}
                  value={famTag}
                  onChange={(e) => setFamTag(e.target.value)}
                  placeholder="Tag (VIP)"
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] uppercase font-mono focus:border-[#F6D57A] focus:outline-none"
                />
              </div>
              <input
                type="text"
                maxLength={120}
                value={famDesc}
                onChange={(e) => setFamDesc(e.target.value)}
                placeholder="Family motto (optional)"
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
              <button type="submit" disabled={famBusy} className="gold-btn rounded-xl px-5 py-2 text-xs font-bold cursor-pointer">
                {famBusy ? 'Creating...' : 'Create Family'}
              </button>
            </form>
          )}
          {families.length === 0 ? (
            <div className="rounded-2xl gold-card p-8 text-center text-sm text-[#B8AD92]">
              No families created yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {families.map((fam) => {
                const isMember = fam.members.some((m) => m.id === user.id);
                return (
                  <div key={fam.id} className="rounded-2xl gold-card p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#FAF5E8] truncate">
                        <span className="font-mono text-[#F6D57A] mr-1.5">[{fam.tag}]</span>
                        {fam.name}
                      </p>
                      <p className="text-xs text-[#B8AD92] truncate">
                        {fam.members.length} member{fam.members.length === 1 ? '' : 's'} · Owner: {fam.ownerName}
                      </p>
                    </div>
                    {!isMember && (
                      <button
                        type="button"
                        onClick={() => void onJoinFamily(fam.id)}
                        className="gold-btn rounded-xl px-4 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                      >
                        Join
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* AGENCY CENTER */}
      {section === 'agency' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">Agency Center</h2>
            <p className="text-xs text-[#B8AD92]">Register a real host &amp; creator agency or browse registered agencies.</p>
          </div>
          <form onSubmit={handleCreateAgencySubmit} className="rounded-2xl gold-card p-5 space-y-3">
            <p className="text-sm font-semibold text-[#F6D57A]">Register an Agency</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={40}
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="Agency name"
                className="rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
              <input
                type="text"
                maxLength={60}
                value={agencyContact}
                onChange={(e) => setAgencyContact(e.target.value)}
                placeholder="Contact handle (optional)"
                className="rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </div>
            <input
              type="text"
              maxLength={160}
              value={agencyDesc}
              onChange={(e) => setAgencyDesc(e.target.value)}
              placeholder="Agency focus & host support details"
              className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0907] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
            />
            <button type="submit" disabled={agencyBusy} className="gold-btn rounded-xl px-5 py-2 text-xs font-bold cursor-pointer">
              {agencyBusy ? 'Submitting...' : 'Create Agency'}
            </button>
          </form>

          {agencies.length === 0 ? (
            <div className="rounded-2xl gold-card p-8 text-center text-sm text-[#B8AD92]">
              No agencies registered yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {agencies.map((a) => (
                <div key={a.id} className="rounded-2xl gold-card p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8] truncate">{a.name}</h3>
                    <span className="font-mono text-[10px] text-[#F6D57A] shrink-0">Owner: {a.ownerName}</span>
                  </div>
                  <p className="text-xs text-[#B8AD92]">{a.description}</p>
                  <p className="text-[11px] text-sky-300">Contact: {a.contact}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TASK CENTER */}
      {section === 'tasks' && (
        <section className="space-y-3.5">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">Task Center</h2>
            <p className="text-xs text-[#B8AD92]">Complete real party activities to earn Coins and Level XP.</p>
          </div>
          {DAILY_TASKS.map((task) => {
            const progress = getTaskProgress(task.id);
            const done = progress >= task.target;
            const claimed = user.claimedTasks.includes(task.id);
            return (
              <div key={task.id} className="rounded-2xl gold-card p-4 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <h3 className="font-display text-sm font-bold text-[#FAF5E8] truncate">{task.title}</h3>
                  <p className="text-xs text-[#B8AD92]">{task.description}</p>
                  <p className="font-mono text-[11px] text-[#F6D57A]">
                    +{task.rewardCoins} Coins · +{task.rewardXp} XP ({Math.min(progress, task.target)}/{task.target})
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!done || claimed}
                  onClick={() => {
                    const res = onClaimTask(task);
                    flashMsg(res.message);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 cursor-pointer ${
                    claimed
                      ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : done
                      ? 'gold-btn'
                      : 'border border-white/10 bg-white/5 text-[#B8AD92]/60 cursor-not-allowed'
                  }`}
                >
                  {claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* VISITORS */}
      {section === 'visitors' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold gold-text">Profile Visitors</h2>
            <p className="text-xs text-[#B8AD92]">Real visitors who opened your profile invite link.</p>
          </div>
          {visitors.length === 0 ? (
            <div className="rounded-2xl gold-card p-10 text-center space-y-3">
              <Eye className="mx-auto h-9 w-9 text-[#D4AF37]/70" />
              <p className="text-sm text-[#B8AD92]">No visitors yet. Share your invite link to welcome friends!</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href={buildWhatsAppShareUrl(
                    buildWhatsAppProfileInviteText(user.name, user.numericId, publicInviteUrl)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 px-5 py-2 text-xs font-extrabold text-[#041B0E] hover:brightness-110"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Send on WhatsApp
                </a>
                <button type="button" onClick={() => void handleInviteFriends()} className="gold-btn rounded-xl px-5 py-2 text-xs font-bold cursor-pointer">
                  Copy / Share Link
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visitors.map((v) => (
                <div key={`${v.userId}-${v.visitedAt}`} className="rounded-2xl gold-card p-4 flex items-center gap-3.5">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-[#0D0A04]"
                    style={{ backgroundColor: v.avatarColor }}
                  >
                    {getInitials(v.userName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#FAF5E8] truncate">{v.userName}</p>
                    <p className="font-mono text-[11px] text-[#B8AD92] truncate">
                      {v.numericId ? `ID: ${v.numericId} · ` : ''}{v.userId}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#F6D57A] tabular-nums shrink-0">
                    {formatRelativeTime(v.visitedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* STORE ITEM PREVIEW MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl gold-card-glow p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
              <div>
                <p className="text-[10px] font-semibold text-sky-300">{previewItem.category}</p>
                <h3 className="font-display text-lg font-bold gold-text">{previewItem.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#B8AD92] hover:text-[#FAF5E8] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#161006] via-[#0B0804] to-[#080B14] px-6 py-8 flex flex-col items-center gap-4 text-center">
              {previewItem.category === 'Entry Tag' ? (
                <div className="py-4">
                  <RoyalEntryTagBadge tagId={previewItem.id} size="lg" showThemeLabel={true} />
                </div>
              ) : isRoyalRoleFrame(previewItem.id) ? (
                <RoyalFramedAvatar
                  frameId={previewItem.id}
                  photoURL={photoURL || user.photoURL}
                  name={user.name}
                  avatarColor={avatarColor}
                  className="h-56 w-56 mx-auto"
                  initialsClassName="text-2xl"
                />
              ) : (
                <>
                  <div
                    className={`flex h-20 w-20 items-center justify-center rounded-full font-display text-2xl font-bold text-[#0D0A04] ${
                      previewItem.ringClass || 'ring-2 ring-[#F6D57A]'
                    }`}
                    style={{ backgroundColor: avatarColor }}
                  >
                    {getInitials(user.name)}
                  </div>
                  <span
                    className="rounded-full px-3 py-1 font-mono text-[11px] font-bold text-[#070607]"
                    style={{ backgroundColor: previewItem.accent }}
                  >
                    {previewItem.previewLabel}
                  </span>
                </>
              )}
              <p className="text-xs text-[#F5EAD0]/85">{previewItem.description}</p>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-[#F6D57A] tabular-nums">
                {previewItem.vipRewardOnly
                  ? previewItem.id === 'frame-dragon' || previewItem.id === 'entry-lion'
                    ? 'VIP 2 Reward'
                    : 'VIP 1 Reward'
                  : `${previewItem.cost.toLocaleString('en-US')} ${previewItem.currency === 'gems' ? 'Gems' : 'Coins'}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (user.ownedItems.includes(previewItem.id)) {
                    onToggleEquipItem(previewItem);
                    flashMsg('Updated equipped item.');
                  } else if (previewItem.vipRewardOnly) {
                    onOpenRechargeStore('store');
                  } else {
                    void onBuyStoreItem(previewItem).then((res) => flashMsg(res.message));
                  }
                  setPreviewItem(null);
                }}
                className="gold-btn rounded-xl px-5 py-2 text-xs font-bold cursor-pointer"
              >
                {user.ownedItems.includes(previewItem.id)
                  ? isEquipped(previewItem)
                    ? 'Unequip'
                    : 'Equip'
                  : previewItem.vipRewardOnly
                  ? 'Unlock in Recharge'
                  : 'Buy Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
