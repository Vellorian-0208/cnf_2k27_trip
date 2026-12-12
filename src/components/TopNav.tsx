import {
  Compass,
  FileSpreadsheet,
  GitCompareArrows,
  Heart,
  MapPin,
  MessageSquareHeart,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

export type AppView = 'map' | 'explore' | 'compare' | 'reviews';

interface TopNavProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  compareCount: number;
  favoritesCount: number;
  reviewsCount: number;
  appsScriptConnected: boolean;
  onOpenRules: () => void;
  onOpenSetup: () => void;
}

export function TopNav({
  activeView,
  onChangeView,
  compareCount,
  favoritesCount,
  reviewsCount,
  appsScriptConnected,
  onOpenRules,
  onOpenSetup,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-[900] h-14 border-b border-slate-800/80 bg-[#080d17]/95 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-2.5 sm:px-5">
        {/* Brand */}
        <button
          onClick={() => onChangeView('map')}
          className="flex shrink-0 items-center gap-2 text-left transition hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-400">
            <Compass className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-bold tracking-tight text-slate-100 sm:text-base">
              CnF ’27 <span className="text-amber-400">Atlas</span>
            </div>
            <div className="hidden text-[11px] text-slate-400 lg:block">
              Hyderabad · 11 Long + 3 Short Trips · 9 Travelers · Cap ₹6k–₹8k
            </div>
          </div>
        </button>

        {/* Primary View Navigation */}
        <nav className="flex items-center overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]/90 p-1">
          <button
            onClick={() => onChangeView('map')}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
              activeView === 'map'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>

          <button
            onClick={() => onChangeView('explore')}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
              activeView === 'explore'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Explore</span>
          </button>

          <button
            onClick={() => onChangeView('compare')}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
              activeView === 'compare'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>Compare</span>
            {compareCount > 0 && (
              <span
                className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  activeView === 'compare'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {compareCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onChangeView('reviews')}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
              activeView === 'reviews'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <MessageSquareHeart className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Likes &amp; Reviews</span>
            <span className="sm:hidden">Votes</span>
            {reviewsCount > 0 && (
              <span
                className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  activeView === 'reviews'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {reviewsCount}
              </span>
            )}
          </button>
        </nav>

        {/* Utility Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            title="Shortlisted Favourites"
            className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300 md:flex"
          >
            <Heart className="h-3.5 w-3.5 text-rose-400" />
            <span className="font-mono-num">{favoritesCount}</span>
          </div>

          <button
            onClick={onOpenRules}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden md:inline">Group Rules</span>
          </button>

          <button
            onClick={onOpenSetup}
            title="Google Sheet Sync & Settings"
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-500/40 hover:text-amber-200"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                appsScriptConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
              }`}
            />
            <FileSpreadsheet className="h-3.5 w-3.5 text-slate-300" />
            <span className="hidden lg:inline">Sheet Sync</span>
          </button>
        </div>
      </div>
    </header>
  );
}
