import { StudioTab } from '../types/studio';

interface HeaderBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onOpenExport: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: Array<{ id: StudioTab; label: string }> = [
  { id: 'ai-reel', label: 'AI Reel' },
  { id: 'media', label: 'Photo & Video' },
  { id: 'voice-subs', label: 'Hindi Voice' },
  { id: 'music-dj', label: 'Music & DJ' },
  { id: 'bg-studio', label: 'BG Remover' },
];

export function HeaderBar({ activeTab, onSelectTab, onOpenExport, isExporting }: HeaderBarProps) {
  return (
    <header className="h-14 border-b border-white/[0.08] bg-[#0E1117] px-5 flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single text element wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab('ai-reel');
        }}
        className="font-display text-lg font-bold tracking-tight text-[#F4F5F7] whitespace-nowrap shrink-0"
      >
        ChitraCut
      </a>

      {/* Zone 2: 5 concise single-line nav links */}
      <nav className="hidden md:flex items-center gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                isActive ? 'text-[#F4F5F7]' : 'text-[#9BA1AE] hover:text-[#F4F5F7]'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F97316]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary CTA */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          disabled={isExporting}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isExporting ? 'Exporting...' : 'Export Reel'}
        </button>
      </div>
    </header>
  );
}
