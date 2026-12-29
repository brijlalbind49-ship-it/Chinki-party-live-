import { Home, MessageSquare, Mic, Radio, User } from 'lucide-react';
import type { AppTab } from './TopBar';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectHome: () => void;
  onSelectLive: () => void;
  onPressMic: () => void;
  onSelectChat: () => void;
  onSelectProfile: () => void;
}

export function BottomNav({
  activeTab,
  onSelectHome,
  onSelectLive,
  onPressMic,
  onSelectChat,
  onSelectProfile,
}: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#070607]/96 backdrop-blur-md border-t border-[#D4AF37]/35 shadow-[0_-8px_30px_rgba(0,0,0,0.75)]"
      aria-label="Bottom navigation"
    >
      <div className="mx-auto grid h-full max-w-2xl grid-cols-5 items-center px-2">
        <button
          type="button"
          onClick={onSelectHome}
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            activeTab === 'discover' ? 'text-[#F6D57A]' : 'text-[#B8AD92] hover:text-[#FAF5E8]'
          }`}
        >
          <Home className="h-5 w-5" />
          <span className="whitespace-nowrap">Home</span>
        </button>

        <button
          type="button"
          onClick={onSelectLive}
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            activeTab === 'stage' ? 'text-[#F6D57A]' : 'text-[#B8AD92] hover:text-[#FAF5E8]'
          }`}
        >
          <Radio className="h-5 w-5" />
          <span className="whitespace-nowrap">Live</span>
        </button>

        {/* Center Golden Microphone Action */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onPressMic}
            className="gold-mic-btn -mt-6 flex h-14 w-14 items-center justify-center rounded-full cursor-pointer"
            aria-label="Go Live with microphone"
          >
            <Mic className="h-6 w-6" />
          </button>
        </div>

        <button
          type="button"
          onClick={onSelectChat}
          className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#B8AD92] hover:text-[#F6D57A] transition-colors cursor-pointer"
        >
          <MessageSquare className="h-5 w-5" />
          <span className="whitespace-nowrap">Chat</span>
        </button>

        <button
          type="button"
          onClick={onSelectProfile}
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            activeTab === 'profile' ? 'text-[#F6D57A]' : 'text-[#B8AD92] hover:text-[#FAF5E8]'
          }`}
        >
          <User className="h-5 w-5" />
          <span className="whitespace-nowrap">Profile</span>
        </button>
      </div>
    </nav>
  );
}
