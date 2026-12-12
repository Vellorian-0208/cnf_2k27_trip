import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Heart,
  MessageSquare,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { Destination, FeedbackEntry } from '../types/trip';
import {
  computeSuitability,
  DEFAULT_WEIGHTS,
  formatINR,
  getScenarioForMode,
  type CostMode,
  type SuitabilityWeights,
} from '../utils/scoring';
import { buildConsensusMap } from '../utils/reviewIntelligence';

interface ComparisonViewProps {
  destinations: Destination[];
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  costMode: CostMode;
  onChangeCostMode: (mode: CostMode) => void;
  onExplore: (id: string) => void;
  feedbackEntries: FeedbackEntry[];
}

export function ComparisonView({
  destinations,
  compareIds,
  onToggleCompare,
  favorites,
  onToggleFavorite,
  costMode,
  onChangeCostMode,
  onExplore,
  feedbackEntries,
}: ComparisonViewProps) {
  const [weights, setWeights] = useState<SuitabilityWeights>(DEFAULT_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);
  const [tierFilter, setTierFilter] = useState<'all' | '3d2n' | '2d1n'>('all');

  const filteredPool = useMemo(
    () => destinations.filter((d) => tierFilter === 'all' || d.durationTier === tierFilter),
    [destinations, tierFilter]
  );

  const selectedDestinations = useMemo(() => {
    const picked = filteredPool.filter((d) => compareIds.includes(d.id));
    if (picked.length >= 2) return picked;
    return filteredPool.slice(0, Math.min(3, filteredPool.length));
  }, [filteredPool, compareIds]);

  const scoredAll = useMemo(() => {
    return filteredPool
      .map((dest) => ({
        dest,
        scen: getScenarioForMode(dest, costMode),
        score: computeSuitability(dest, costMode, weights),
      }))
      .sort((a, b) => b.score.totalScore - a.score.totalScore);
  }, [filteredPool, costMode, weights]);

  const scoredSelected = useMemo(() => {
    return selectedDestinations.map((dest) => ({
      dest,
      scen: getScenarioForMode(dest, costMode),
      score: computeSuitability(dest, costMode, weights),
    }));
  }, [selectedDestinations, costMode, weights]);

  const voteMap = useMemo(() => buildConsensusMap(feedbackEntries), [feedbackEntries]);

  // Winners across selected destinations
  const minCost = Math.min(...scoredSelected.map((x) => x.scen.cost));
  const minHours = Math.min(...scoredSelected.map((x) => x.dest.transitSummary.minHours));
  const maxActivities = Math.max(...scoredSelected.map((x) => x.dest.activities.length));
  const maxScore = Math.max(...scoredSelected.map((x) => x.score.totalScore));

  return (
    <div className="min-h-screen bg-[#070b12] pb-20">
      <div className="mx-auto max-w-6xl space-y-8 px-3 pt-6 sm:px-6">
        {/* Header + Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Side-by-Side Comparison &amp; Ranking
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Select 2–4 destinations to compare travel, stay, budget &amp; transparent suitability
              against group constraints
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0b1220] p-1 text-xs">
              {(
                [
                  ['all', `All (${destinations.length})`],
                  ['3d2n', '3D/2N'],
                  ['2d1n', '2D/1N'],
                ] as const
              ).map(([t, label]) => (
                <button
                  key={t}
                  onClick={() => setTierFilter(t)}
                  className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                    tierFilter === t
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0b1220] p-1 text-xs">
              {(
                [
                  ['overview', 'Sheet Baseline'],
                  ['budget', 'Rail-Smart / Min'],
                  ['balanced', 'Balanced'],
                  ['direct_bus', 'Direct Bus'],
                ] as [CostMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => onChangeCostMode(m)}
                  className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                    costMode === m
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowWeights((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                showWeights
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-slate-800 bg-[#0b1220] text-slate-300 hover:border-slate-700'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Scoring Criteria</span>
            </button>
          </div>
        </div>

        {/* Transparent Weight Sliders */}
        {showWeights && (
          <div className="rounded-2xl border border-amber-500/30 bg-[#0b1220] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-display text-sm font-bold text-amber-300">
                  Transparent Suitability Formula (0–100)
                </div>
                <p className="text-xs text-slate-400">
                  Every ranking is computed strictly from these 5 sheet-derived weights. Adjust
                  sliders to match what the group cares about most.
                </p>
              </div>
              <button
                onClick={() => setWeights(DEFAULT_WEIGHTS)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  ['budget', 'Budget Fit (₹6k–₹8k)'],
                  ['transit', 'Transit Speed (≤14h/18h)'],
                  ['adventure', 'Activities & Thrills'],
                  ['vibeBalance', 'Nightlife + Chill Mix'],
                  ['stayLogistics', 'Stay & 9-Pax Fit'],
                ] as [keyof SuitabilityWeights, string][]
              ).map(([k, label]) => (
                <div key={k} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{label}</span>
                    <span className="font-mono-num text-amber-300">{weights[k]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={weights[k]}
                    onChange={(e) =>
                      setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                    }
                    className="mt-2 w-full accent-amber-500"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Destination Picker Strip */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800 bg-[#0b1220] p-2.5">
          <span className="mr-1 px-2 text-xs font-medium text-slate-400">Compare (max 4):</span>
          {filteredPool.map((d) => {
            const active = selectedDestinations.some((s) => s.id === d.id);
            return (
              <button
                key={d.id}
                onClick={() => onToggleCompare(d.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm shadow-amber-500/20'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {d.shortName}
              </button>
            );
          })}
        </div>

        {/* Visual Comparison Cards Grid */}
        <div
          className={`grid gap-4 ${
            scoredSelected.length === 2
              ? 'md:grid-cols-2'
              : scoredSelected.length === 3
              ? 'md:grid-cols-3'
              : 'md:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {scoredSelected.map(({ dest, scen, score }) => {
            const isBestCost = scen.cost === minCost;
            const isFastest = dest.transitSummary.minHours === minHours;
            const isMostActs = dest.activities.length === maxActivities;
            const isTopScore = score.totalScore === maxScore;
            const votes = voteMap.get(dest.id);

            return (
              <div
                key={dest.id}
                className={`flex flex-col justify-between overflow-hidden rounded-3xl border bg-[#0b1220] transition ${
                  isTopScore
                    ? 'border-amber-500/60 shadow-xl shadow-amber-500/10'
                    : 'border-slate-800'
                }`}
              >
                <div>
                  {/* Mini Visual Header */}
                  <div className="relative h-32 w-full">
                    {dest.photos[0] && (
                      <img
                        src={dest.photos[0].url}
                        alt={dest.shortName}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220] via-[#0b1220]/50 to-transparent" />

                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      {isTopScore && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                          <Award className="h-3 w-3" />
                          Top Match
                        </span>
                      )}
                      <button
                        onClick={() => onToggleFavorite(dest.id)}
                        className="rounded-full border border-slate-700/80 bg-slate-950/70 p-1.5 text-slate-200 backdrop-blur"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            favorites.has(dest.id) ? 'fill-rose-400 text-rose-400' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <div className="absolute right-4 bottom-2.5 left-4">
                      <div className="text-[10.5px] font-medium text-amber-300">
                        {dest.durationLabel} · {dest.state}
                      </div>
                      <h2 className="font-display text-lg font-bold text-white">
                        {dest.shortName}
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-4 p-4">
                    {/* Transparent Score Bar */}
                    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-300">
                          Suitability Score
                        </span>
                        <span className="font-mono-num text-lg font-bold text-amber-300">
                          {score.totalScore}/100
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          style={{ width: `${score.totalScore}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            dest.isDemoted
                              ? 'bg-rose-500'
                              : score.totalScore >= 80
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                          }`}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {score.reasons.slice(0, 2).map((r, i) => (
                          <span
                            key={i}
                            className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] text-slate-400"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Budget Comparison Bar */}
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Est. Cost / Person</span>
                        <div className="flex items-center gap-1.5">
                          {isBestCost && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              Lowest
                            </span>
                          )}
                          <span
                            className={`font-mono-num text-base font-bold ${
                              scen.cost <= 8000 && !dest.isDemoted
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {formatINR(scen.cost)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          style={{ width: `${(scen.intercity / Math.max(scen.cost, 1)) * 100}%` }}
                          className="bg-cyan-400"
                          title={`Transit ${formatINR(scen.intercity)}`}
                        />
                        <div
                          style={{ width: `${(scen.stay / Math.max(scen.cost, 1)) * 100}%` }}
                          className="bg-amber-400"
                          title={`Stay ${formatINR(scen.stay)}`}
                        />
                        <div
                          style={{
                            width: `${(scen.localCommute / Math.max(scen.cost, 1)) * 100}%`,
                          }}
                          className="bg-violet-400"
                          title={`Commute ${formatINR(scen.localCommute)}`}
                        />
                        <div
                          style={{
                            width: `${(scen.foodAndActivities / Math.max(scen.cost, 1)) * 100}%`,
                          }}
                          className="bg-emerald-400"
                          title={`Food & Activities ${formatINR(scen.foodAndActivities)}`}
                        />
                      </div>
                      <div className="font-mono-num mt-1.5 flex justify-between text-[10px] text-slate-500">
                        <span>Transit {formatINR(scen.intercity)}</span>
                        <span>Stay {formatINR(scen.stay)}</span>
                        <span>Act+Food {formatINR(scen.foodAndActivities)}</span>
                      </div>
                    </div>

                    {/* Transit Time & Cap */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">One-Way Transit</span>
                        <div className="flex items-center gap-1.5">
                          {isFastest && (
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                              Fastest
                            </span>
                          )}
                          <span className="font-mono-num font-semibold text-slate-200">
                            {dest.transitSummary.minHours}–{dest.transitSummary.maxHours}h
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          style={{
                            width: `${Math.min(100, (dest.transitSummary.maxHours / 22) * 100)}%`,
                          }}
                          className={`h-full rounded-full ${
                            dest.transitSummary.capStatus === 'pass_14'
                              ? 'bg-emerald-400'
                              : dest.transitSummary.capStatus === 'violates_20'
                              ? 'bg-rose-500'
                              : 'bg-amber-400'
                          }`}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {dest.transitSummary.capText}
                      </div>
                    </div>

                    {/* Activities & Nightlife */}
                    <div className="space-y-2 border-t border-slate-800/80 pt-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Curated Spots / Activities</span>
                        <span className="font-mono-num font-semibold text-white">
                          {dest.activities.length} options{' '}
                          {isMostActs && (
                            <span className="text-[10px] text-emerald-400">(Most)</span>
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 line-clamp-2">
                        <strong className="text-slate-100">Highlights:</strong>{' '}
                        {dest.adventureSummary}
                      </p>
                      <p className="text-[11px] text-slate-300 line-clamp-2">
                        <strong className="text-slate-100">Evenings:</strong>{' '}
                        {dest.nightlifeSummary}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer Action & Votes */}
                <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/50 px-4 py-3">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span>★ {votes?.mustGo || 0}</span>
                    <span>👍 {votes?.likes || 0}</span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {votes?.reviewCount || 0}
                    </span>
                  </div>
                  <button
                    onClick={() => onExplore(dest.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 transition hover:text-amber-200"
                  >
                    <span>Explore</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Consolidated 10-Destination Shortlist Summary */}
        <div className="rounded-3xl border border-slate-800 bg-[#0b1220] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Consolidated Shortlist Ranking (All 10 Destinations)
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Ranked by current suitability weights · Click any row to explore or add to compare
            </span>
          </div>

          <div className="space-y-2">
            {scoredAll.map(({ dest, scen, score }, idx) => {
              const votes = voteMap.get(dest.id);
              const inCompare = selectedDestinations.some((s) => s.id === dest.id);
              return (
                <div
                  key={dest.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/85 bg-slate-900/50 px-4 py-3 transition hover:border-slate-700"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-300">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                          {dest.durationLabel}
                        </span>
                        <span className="font-display text-sm font-bold text-white">
                          {dest.name}
                        </span>
                        {dest.isDemoted && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                            Demoted (&gt;20h)
                          </span>
                        )}
                        {dest.unverifiedZeroStay && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            ₹0 Host Stay
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {dest.terrainVibe} · {dest.transitSummary.doorToDoorHoursText}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500">{scen.label}</div>
                      <div
                        className={`font-mono-num text-sm font-bold ${
                          scen.cost <= 8000 && !dest.isDemoted
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {formatINR(scen.cost)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-xs">
                      {dest.transitSummary.capStatus === 'violates_20' ? (
                        <AlertTriangle className="h-4 w-4 text-rose-400" />
                      ) : (
                        <CheckCircle2
                          className={`h-4 w-4 ${
                            dest.transitSummary.capStatus === 'pass_14'
                              ? 'text-emerald-400'
                              : 'text-cyan-400'
                          }`}
                        />
                      )}
                      <span className="font-mono-num text-xs font-bold text-amber-300">
                        {score.totalScore}
                      </span>
                    </div>

                    <div className="hidden text-[11px] text-slate-400 sm:block">
                      👍 {votes?.totalPositive || 0} · 💬 {votes?.reviewCount || 0}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onToggleCompare(dest.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          inCompare
                            ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                        }`}
                      >
                        {inCompare ? 'Comparing' : '+ Compare'}
                      </button>
                      <button
                        onClick={() => onExplore(dest.id)}
                        className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
