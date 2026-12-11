import {
  Compass,
  GitCompareArrows,
  Heart,
  MapPin,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

export type AppView = 'map' | 'explore' | 'compare';

interface TopNavProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  compareCount: number;
  favoritesCount: number;
  appsScriptConnected: boolean;
  onOpenRules: () => void;
  onOpenSetup: () => void;
}

export function TopNav({
  activeView,
  onChangeView,
  compareCount,
  favoritesCount,
  appsScriptConnected,
  onOpenRules,
  onOpenSetup,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-800/80 bg-[#080d17]/92 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-5">
        {/* Brand */}
        <button
          onClick={() => onChangeView('map')}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-400">
            <Compass className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-bold tracking-tight text-slate-100 sm:text-base">
              CnF ’27 <span className="text-amber-400">Expedition Atlas</span>
            </div>
            <div className="hidden text-[11px] text-slate-400 sm:block">
              Hyderabad · Jan 23–27, 2027 · 9 Travelers (4G + 5B) · Cap ₹6k–₹8k
            </div>
          </div>
        </button>

        {/* Primary View Navigation */}
        <nav className="flex items-center rounded-xl border border-slate-800 bg-[#0d1424]/90 p-1">
          <button
            onClick={() => onChangeView('map')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 ${
              activeView === 'map'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>India Map</span>
          </button>

          <button
            onClick={() => onChangeView('explore')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 ${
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
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 ${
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
        </nav>

        {/* Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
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
            <span className="hidden sm:inline">Group Rules</span>
          </button>

          <button
            onClick={onOpenSetup}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-500/40 hover:text-amber-200"
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                appsScriptConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            />
            <span className="hidden md:inline">
              {appsScriptConnected ? 'Live Comments' : 'Connect Sync'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
