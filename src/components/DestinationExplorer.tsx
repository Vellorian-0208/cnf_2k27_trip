import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  GitCompareArrows,
  Heart,
  MapPin,
  MessageSquarePlus,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrainFront,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  ActivityOption,
  Destination,
  FeedbackEntry,
  VoteOption,
} from '../types/trip';
import { formatINR } from '../utils/scoring';
import {
  buildConsensusMap,
  inferReviewSignals,
  voteLabel,
} from '../utils/reviewIntelligence';

export type DaySlotKey = 'day1' | 'day2' | 'day3';
export type DestinationItinerary = Record<DaySlotKey, string[]>;

interface DestinationExplorerProps {
  destinations: Destination[];
  destination: Destination;
  onSelectDestination: (id: string) => void;
  onBackToMap: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  isCompared: boolean;
  onToggleCompare: (id: string) => void;
  itinerary: DestinationItinerary;
  onUpdateItinerary: (destId: string, next: DestinationItinerary) => void;
  feedbackEntries: FeedbackEntry[];
  travelerName: string;
  onChangeTravelerName: (name: string) => void;
  onSubmitFeedback: (payload: {
    destinationId: string;
    author: string;
    vote: VoteOption;
    comment: string;
  }) => Promise<void>;
  appsScriptConnected: boolean;
  onOpenSetup: () => void;
}

const DAY_META: { key: DaySlotKey; label: string; sub: string }[] = [
  { key: 'day1', label: 'Day 1 · Sun Jan 24', sub: 'Arrival, settle-in & sunset / evening' },
  { key: 'day2', label: 'Day 2 · Mon Jan 25', sub: 'Peak adventure / flagship day + night vibe' },
  { key: 'day3', label: 'Day 3 · Tue Jan 26', sub: 'Slow morning, check-out & return leg' },
];

function suggestDefaultItinerary(dest: Destination): DestinationItinerary {
  const day1: string[] = [];
  const day2: string[] = [];
  const day3: string[] = [];

  for (const act of dest.activities) {
    if (act.isSeasonalWarning) continue;
    const text = `${act.name} ${act.timingWindow} ${act.notes}`.toLowerCase();
    if (text.includes('sun jan 24') || text.includes('day 1') || text.includes('sunset')) {
      if (day1.length < 3) {
        day1.push(act.id);
        continue;
      }
    }
    if (text.includes('mon jan 25') || text.includes('monday') || text.includes('flagship')) {
      if (day2.length < 3) {
        day2.push(act.id);
        continue;
      }
    }
    if (text.includes('tue jan 26')) {
      if (day3.length < 2) {
        day3.push(act.id);
        continue;
      }
    }
  }

  // Fill remaining slots sensibly up to pace limit (2-3/day)
  const used = new Set([...day1, ...day2, ...day3]);
  const nonEvening = dest.activities.filter((a) => !used.has(a.id) && !a.isEvening && !a.isSeasonalWarning);
  const evening = dest.activities.filter((a) => !used.has(a.id) && a.isEvening);

  for (const a of nonEvening) {
    if (day2.length < 2) day2.push(a.id);
    else if (day1.length < 2) day1.push(a.id);
    else if (day3.length < 2) day3.push(a.id);
  }
  for (const e of evening) {
    if (day1.length < 3 && !day1.some((id) => dest.activities.find((x) => x.id === id)?.isEvening)) {
      day1.push(e.id);
    } else if (day2.length < 3 && !day2.some((id) => dest.activities.find((x) => x.id === id)?.isEvening)) {
      day2.push(e.id);
    }
  }

  return { day1, day2, day3 };
}

export function DestinationExplorer({
  destinations,
  destination,
  onSelectDestination,
  onBackToMap,
  isFavorite,
  onToggleFavorite,
  isCompared,
  onToggleCompare,
  itinerary,
  onUpdateItinerary,
  feedbackEntries,
  travelerName,
  onChangeTravelerName,
  onSubmitFeedback,
  appsScriptConnected,
  onOpenSetup,
}: DestinationExplorerProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [selectedScenarioIdx, setSelectedScenarioIdx] = useState(0);
  const [activityFilter, setActivityFilter] = useState<'all' | 'adventure' | 'nature' | 'evening'>('all');
  const [showOpsDetails, setShowOpsDetails] = useState(false);

  // Feedback form state
  const [vote, setVote] = useState<VoteOption>('like');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPhotoIdx(0);
    setSelectedRouteIdx(0);
    const defaultScen = destination.budgetScenarios.findIndex((s) => !s.isDisqualified);
    setSelectedScenarioIdx(defaultScen >= 0 ? defaultScen : 0);
    setActivityFilter('all');
  }, [destination.id, destination.budgetScenarios]);

  const activeRoute = destination.routeOptions[selectedRouteIdx] || destination.routeOptions[0];
  const activeScenario =
    destination.budgetScenarios[selectedScenarioIdx] || destination.budgetScenarios[0];

  const filteredActivities = useMemo(() => {
    return destination.activities.filter((a) => {
      const text = `${a.vibe} ${a.name}`.toLowerCase();
      if (activityFilter === 'evening') return a.isEvening;
      if (activityFilter === 'adventure') {
        return (
          !a.isEvening &&
          (text.includes('surf') ||
            text.includes('raft') ||
            text.includes('trek') ||
            text.includes('sport') ||
            text.includes('jeep') ||
            text.includes('adrenaline') ||
            text.includes('climb') ||
            text.includes('caving'))
        );
      }
      if (activityFilter === 'nature') {
        return (
          !a.isEvening &&
          (text.includes('wildlife') ||
            text.includes('safari') ||
            text.includes('lake') ||
            text.includes('forest') ||
            text.includes('lagoon') ||
            text.includes('waterfall') ||
            text.includes('scenic') ||
            text.includes('island') ||
            text.includes('beach'))
        );
      }
      return true;
    });
  }, [destination.activities, activityFilter]);

  const assignedMap = useMemo(() => {
    const map = new Map<string, DaySlotKey>();
    (['day1', 'day2', 'day3'] as DaySlotKey[]).forEach((day) => {
      itinerary[day].forEach((id) => map.set(id, day));
    });
    return map;
  }, [itinerary]);

  const activityById = useMemo(() => {
    const m = new Map<string, ActivityOption>();
    destination.activities.forEach((a) => m.set(a.id, a));
    return m;
  }, [destination.activities]);

  const destFeedback = useMemo(
    () => feedbackEntries.filter((f) => f.destinationId === destination.id),
    [feedbackEntries, destination.id]
  );

  const voteStats = useMemo(() => {
    const map = buildConsensusMap(destFeedback);
    return (
      map.get(destination.id) || {
        mustGo: 0,
        likes: 0,
        concerns: 0,
        passes: 0,
        reviewCount: 0,
        totalPositive: 0,
        likedBy: [],
        scorePoints: 0,
      }
    );
  }, [destFeedback, destination.id]);

  function assignToDay(actId: string, targetDay: DaySlotKey) {
    const next: DestinationItinerary = {
      day1: itinerary.day1.filter((id) => id !== actId),
      day2: itinerary.day2.filter((id) => id !== actId),
      day3: itinerary.day3.filter((id) => id !== actId),
    };
    next[targetDay] = [...next[targetDay], actId];
    onUpdateItinerary(destination.id, next);
  }

  function removeFromItinerary(actId: string) {
    onUpdateItinerary(destination.id, {
      day1: itinerary.day1.filter((id) => id !== actId),
      day2: itinerary.day2.filter((id) => id !== actId),
      day3: itinerary.day3.filter((id) => id !== actId),
    });
  }

  async function handlePostFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!travelerName.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitFeedback({
        destinationId: destination.id,
        author: travelerName.trim(),
        vote,
        comment: comment.trim(),
      });
      setComment('');
    } finally {
      setSubmitting(false);
    }
  }

  const budgetTotal = activeScenario ? activeScenario.total : destination.overviewCost.total;
  const budgetIntercity = activeScenario ? activeScenario.intercity : destination.overviewCost.intercity;
  const budgetStay = activeScenario ? activeScenario.stay : destination.overviewCost.stay2N;
  const budgetCommute = activeScenario ? activeScenario.localCommute : destination.overviewCost.localCommute;
  const budgetFoodAct = activeScenario
    ? activeScenario.foodAndActivities
    : destination.overviewCost.foodAndActivities;

  return (
    <div className="min-h-screen bg-[#070b12] pb-20">
      {/* Sticky Contextual Explorer Bar */}
      <div className="sticky top-14 z-30 border-b border-slate-800/80 bg-[#080d17]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              onClick={onBackToMap}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>India Map</span>
            </button>

            <select
              value={destination.id}
              onChange={(e) => onSelectDestination(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-amber-500"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({formatINR(d.overviewCost.total)})
                </option>
              ))}
            </select>
          </div>

          {/* Section Quick Jumps */}
          <div className="hidden items-center gap-1 text-xs lg:flex">
            {[
              ['#overview', 'Overview'],
              ['#reach', 'How to Reach'],
              ['#stay', 'Stay'],
              ['#activities', 'Places & Itinerary'],
              ['#budget', 'Budget'],
              ['#feedback', 'Group Feedback'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-lg px-2.5 py-1 text-slate-400 transition hover:bg-slate-800/70 hover:text-slate-100"
              >
                {label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onToggleFavorite(destination.id)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                isFavorite
                  ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              <span>{isFavorite ? 'Saved' : 'Save'}</span>
            </button>

            <button
              onClick={() => onToggleCompare(destination.id)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                isCompared
                  ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>{isCompared ? 'In Compare' : 'Compare'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-10 px-3 pt-6 sm:px-6">
        {/* A. DESTINATION OVERVIEW */}
        <section id="overview" className="scroll-mt-32">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-[#0c1322] shadow-2xl">
            <div className="relative h-64 w-full sm:h-80">
              {destination.photos[photoIdx] ? (
                <img
                  src={destination.photos[photoIdx].url}
                  alt={destination.photos[photoIdx].caption}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c1322] via-[#0c1322]/55 to-transparent" />

              {destination.photos.length > 1 && (
                <div className="absolute top-4 right-4 flex items-center gap-1.5">
                  {destination.photos.map((p, idx) => (
                    <button
                      key={p.url}
                      onClick={() => setPhotoIdx(idx)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition ${
                        idx === photoIdx
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-slate-700/80 bg-slate-950/60 text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      Photo {idx + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className="absolute right-5 bottom-4 left-5 sm:right-8 sm:left-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-200">
                    {destination.durationLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                    <MapPin className="h-3 w-3" />
                    {destination.state}
                  </span>
                  <span className="rounded-full border border-slate-700 bg-slate-900/85 px-2.5 py-0.5 text-xs text-slate-200">
                    {destination.terrainVibe}
                  </span>
                  {destination.isDemoted && (
                    <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-200">
                      DEMOTED · Breaches 20h Hard Cap
                    </span>
                  )}
                  {destination.unverifiedZeroStay && (
                    <span className="rounded-full border border-amber-500/50 bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                      Assumes ₹0 Host Stay (Unverified)
                    </span>
                  )}
                </div>

                <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  {destination.name}
                </h1>
                {destination.photos[photoIdx] && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {destination.photos[photoIdx].caption} · {destination.photos[photoIdx].credit}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-7">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Signature Experiences
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                  {destination.adventureSummary}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Evenings & Group Vibe
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                  {destination.nightlifeSummary}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                    Key Watch-Outs
                  </span>
                  <span className="text-[10px] text-slate-400">Audit {destination.confidence.split('/')[0]}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {destination.watchOuts}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* B. HOW TO REACH — VISUAL ROUTE TIMELINE */}
        <section id="reach" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                How to Reach & First-Mile Flow
              </h2>
              <p className="text-xs text-slate-400">
                Origin: BITS Pilani Hyderabad / Secunderabad · Return arrives {destination.transitSummary.returnArrives}
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                destination.transitSummary.capStatus === 'pass_14'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : destination.transitSummary.capStatus === 'violates_20'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {destination.transitSummary.capText}
            </span>
          </div>

          {/* Route Option Tabs */}
          <div className="flex flex-wrap gap-2">
            {destination.routeOptions.map((opt, idx) => (
              <button
                key={opt.option}
                onClick={() => setSelectedRouteIdx(idx)}
                className={`rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                  idx === selectedRouteIdx
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <span>{opt.option.split('(')[0].trim()}</span>
                  {opt.isRecommended && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      Recommended
                    </span>
                  )}
                  {opt.isDisqualified && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">
                      Flagged
                    </span>
                  )}
                </div>
                <div className="font-mono-num mt-0.5 text-[11px] text-slate-400">
                  {opt.duration} · {opt.roundTripCost}
                </div>
              </button>
            ))}
          </div>

          {/* Visual Journey Timeline */}
          {activeRoute && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1220] p-5">
              <div className="grid gap-4 md:grid-cols-3">
                {/* Outbound Node */}
                <div className="relative rounded-xl border border-cyan-500/25 bg-slate-900/65 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                      <TrainFront className="h-4 w-4" />
                      Outbound · Sat Jan 23
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {activeRoute.duration}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">{activeRoute.outbound}</p>
                </div>

                {/* First-Mile Arrival Flow */}
                <div className="relative rounded-xl border border-amber-500/25 bg-slate-900/65 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Compass className="h-4 w-4" />
                      Arrival & First-Mile Flow
                    </span>
                  </div>
                  <div className="space-y-2">
                    {destination.arrivalFlow.slice(0, 4).map((step, i) => (
                      <div key={i} className="border-l-2 border-amber-500/40 pl-2.5 text-[11.5px]">
                        <div className="font-semibold text-slate-200">
                          {step.window} — {step.milestone}
                        </div>
                        <div className="text-slate-400">{step.details}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Return Node */}
                <div className="relative rounded-xl border border-emerald-500/25 bg-slate-900/65 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Bus className="h-4 w-4" />
                      Return · Tue Jan 26 → Wed
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-emerald-300">
                      {activeRoute.roundTripCost}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">{activeRoute.returnLeg}</p>
                  <div className="mt-3 rounded-lg bg-slate-950/70 p-2 text-[11px] text-slate-300">
                    <strong className="text-slate-100">Trade-offs:</strong> {activeRoute.notes}
                  </div>
                </div>
              </div>

              {/* Local Commute Strip */}
              <div className="mt-4 border-t border-slate-800/80 pt-4">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  On-Ground Commute Options (3 Days)
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {destination.localCommute.map((c, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 text-xs ${
                        c.isRecommended
                          ? 'border-emerald-500/35 bg-emerald-500/5'
                          : 'border-slate-800 bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-100">{c.mode}</span>
                        <span className="font-mono-num shrink-0 font-semibold text-amber-300">
                          {c.threeDayPerPerson}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{c.breakdown}</p>
                      {c.prosCons && (
                        <p className="mt-1 text-[11px] text-slate-300">{c.prosCons}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* C. ACCOMMODATION */}
        <section id="stay" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                Accommodation Options (9 Travelers · 4 Girls + 5 Boys)
              </h2>
              <p className="text-xs text-slate-400">
                2 Nights (Jan 24 & Jan 25) · Private rooms / 3BHK villas only (no shared dorms)
              </p>
            </div>
          </div>

          {destination.unverifiedZeroStay && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <strong>Unverified ₹0 Host Stay Notice:</strong> This destination&apos;s budget
                assumes a friend/host provides accommodation at ₹0. Confirm capacity for 9 students
                (separate sleeping quarters for 4 girls &amp; 5 boys) before voting!
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {destination.stays.map((stay, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0b1220] p-4 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10.5px] font-medium text-cyan-300">
                      {stay.category}
                    </span>
                    {stay.rating && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {stay.rating}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold text-white">{stay.name}</h3>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                    <BedDouble className="h-3.5 w-3.5" />
                    <span>{stay.area}</span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{stay.notes}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500">Nightly Rate</div>
                    <div className="font-mono-num text-slate-300">{stay.nightlyRate}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">2N / Person</div>
                    <div className="font-mono-num font-bold text-emerald-400">
                      {stay.twoNightPerPerson}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* D & E. PLACES TO VISIT + INTERACTIVE 3D/2N ITINERARY BUILDER */}
        <section id="activities" className="scroll-mt-32 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                Places to Visit & Interactive 3D/2N Itinerary
              </h2>
              <p className="text-xs text-slate-400">
                Curated menu from the sheet — slot 2–3 spots per day into your Jan 24–26 timeline
              </p>
            </div>

            <button
              onClick={() =>
                onUpdateItinerary(destination.id, suggestDefaultItinerary(destination))
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Suggest Balanced 3D/2N from Sheet Hints</span>
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Curated Menu of Activities */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', `All (${destination.activities.length})`],
                    ['adventure', 'Adventure & Treks'],
                    ['nature', 'Beaches, Lakes & Wildlife'],
                    ['evening', 'Evenings & Chill'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setActivityFilter(k)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                      activityFilter === k
                        ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/40'
                        : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredActivities.map((act) => {
                  const assignedDay = assignedMap.get(act.id);
                  return (
                    <div
                      key={act.id}
                      className={`rounded-2xl border p-4 transition ${
                        act.isSeasonalWarning
                          ? 'border-amber-500/35 bg-amber-500/5'
                          : assignedDay
                          ? 'border-emerald-500/35 bg-emerald-500/5'
                          : 'border-slate-800 bg-[#0b1220]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                              {act.vibe}
                            </span>
                            {act.isSeasonalWarning && (
                              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                Seasonal / Unlikely late Jan
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-sm font-bold text-white">{act.name}</h3>
                        </div>

                        <div className="font-mono-num shrink-0 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                          {act.costPerPerson || 'Nominal / Free'}
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-amber-400" />
                          {act.timingWindow}
                        </span>
                        <span>Duration: {act.duration}</span>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{act.notes}</p>

                      {/* Slot to Day 1/2/3 Controls */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
                        <span className="mr-1 text-[10.5px] text-slate-500">Slot into day:</span>
                        {(['day1', 'day2', 'day3'] as DaySlotKey[]).map((dk, i) => {
                          const active = assignedDay === dk;
                          return (
                            <button
                              key={dk}
                              onClick={() =>
                                active ? removeFromItinerary(act.id) : assignToDay(act.id, dk)
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                                active
                                  ? 'bg-emerald-500 text-slate-950 font-bold'
                                  : 'border border-slate-700/80 bg-slate-900 text-slate-300 hover:border-amber-500/40 hover:text-amber-200'
                              }`}
                            >
                              {!active && <Plus className="h-3 w-3" />}
                              <span>Day {i + 1}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: 3D/2N Interactive Timeline */}
            <div className="lg:col-span-5">
              <div className="sticky top-28 space-y-3 rounded-2xl border border-slate-800 bg-[#0b1220] p-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-amber-400" />
                    <span className="font-display text-sm font-bold text-white">
                      Draft 3D/2N Timeline
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">Target: 2–3 spots / day</span>
                </div>

                <div className="space-y-3">
                  {DAY_META.map((day) => {
                    const ids = itinerary[day.key];
                    const overPace = ids.length > 3;
                    return (
                      <div
                        key={day.key}
                        className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-bold text-amber-300">{day.label}</div>
                            <div className="text-[10.5px] text-slate-400">{day.sub}</div>
                          </div>
                          <span
                            className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              overPace
                                ? 'bg-rose-500/20 text-rose-300'
                                : ids.length > 0
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {ids.length} {ids.length === 1 ? 'spot' : 'spots'}
                          </span>
                        </div>

                        {ids.length === 0 ? (
                          <div className="mt-2 rounded-lg border border-dashed border-slate-800 p-2.5 text-center text-[11px] text-slate-500">
                            Click &quot;+ Day&quot; on any activity left to schedule it here
                          </div>
                        ) : (
                          <div className="mt-2 space-y-1.5">
                            {ids.map((id) => {
                              const act = activityById.get(id);
                              if (!act) return null;
                              return (
                                <div
                                  key={id}
                                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-100 line-clamp-1">
                                      {act.name}
                                    </div>
                                    <div className="text-[10.5px] text-slate-400">
                                      {act.timingWindow} · {act.costPerPerson}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => removeFromItinerary(id)}
                                    className="text-slate-500 transition hover:text-rose-400"
                                    title="Remove from day"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* F. ESTIMATED BUDGET & SCENARIOS */}
        <section id="budget" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                Estimated Budget Scenarios (Per Person &amp; Group of 9)
              </h2>
              <p className="text-xs text-slate-400">
                Target Cap: ₹6,000–₹8,000 / person (₹54,000–₹72,000 group) · Distinguishing verified
                tariffs vs. estimates
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {destination.budgetScenarios.map((sc, idx) => (
              <button
                key={sc.id}
                onClick={() => setSelectedScenarioIdx(idx)}
                className={`rounded-2xl border p-4 text-left transition ${
                  idx === selectedScenarioIdx
                    ? 'border-amber-500/70 bg-amber-500/10 shadow-lg shadow-amber-500/10'
                    : 'border-slate-800 bg-[#0b1220] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono-num text-xl font-bold ${
                      sc.isDisqualified
                        ? 'text-rose-300'
                        : sc.total <= 8000
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {formatINR(sc.total)}
                  </span>
                  {sc.total <= 8000 && !sc.isDisqualified ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  )}
                </div>
                <div className="mt-1.5 text-xs font-semibold text-slate-100 line-clamp-2">
                  {sc.name}
                </div>
                <div className="mt-2 text-[11px] text-slate-400">{sc.fitText}</div>
              </button>
            ))}
          </div>

          {/* Active Scenario Breakdown Bar & Cards */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-amber-400" />
                <span className="font-display text-sm font-bold text-white">
                  {activeScenario ? activeScenario.name : 'Overview Breakdown'}
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="text-slate-400">
                  Per Person:{' '}
                  <strong className="font-mono-num text-base text-white">
                    {formatINR(budgetTotal)}
                  </strong>
                </span>
                <span className="text-slate-400">
                  Group (×9):{' '}
                  <strong className="font-mono-num text-base text-cyan-300">
                    {formatINR(budgetTotal * 9)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Segmented Proportion Bar */}
            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-900">
              {[
                { val: budgetIntercity, cls: 'bg-cyan-400' },
                { val: budgetStay, cls: 'bg-amber-400' },
                { val: budgetCommute, cls: 'bg-violet-400' },
                { val: budgetFoodAct, cls: 'bg-emerald-400' },
              ].map((seg, i) => (
                <div
                  key={i}
                  style={{ width: `${budgetTotal > 0 ? (seg.val / budgetTotal) * 100 : 0}%` }}
                  className={`${seg.cls} transition-all duration-300`}
                />
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: 'Intercity Transportation',
                  val: budgetIntercity,
                  dot: 'bg-cyan-400',
                  tag: 'Sheet Estimate / Rail Verified',
                },
                {
                  label: 'Accommodation (2 Nights)',
                  val: budgetStay,
                  dot: 'bg-amber-400',
                  tag: destination.unverifiedZeroStay
                    ? '₹0 Assumes Host (Unverified)'
                    : 'Verified / Est. Group Split',
                },
                {
                  label: 'Local Commute (3 Days)',
                  val: budgetCommute,
                  dot: 'bg-violet-400',
                  tag: 'Scooters / Jeeps / Cabs',
                },
                {
                  label: 'Food & Activities (Combined)',
                  val: budgetFoodAct,
                  dot: 'bg-emerald-400',
                  tag: 'Combined in Sheet · Misc not split',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                    <span>{item.label}</span>
                  </div>
                  <div className="font-mono-num mt-1.5 text-lg font-bold text-white">
                    {formatINR(item.val)}
                  </div>
                  <div className="text-[10.5px] text-slate-400">{item.tag}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-[11.5px] text-slate-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <div>
                <strong>Data Transparency:</strong> {destination.confidence}. Notice the master
                spreadsheet combines <em>Food &amp; Activities</em> into a single line item and
                leaves <em>Miscellaneous / Buffer</em> unallocated until a destination is voted on.
              </div>
            </div>
          </div>
        </section>

        {/* COLLAPSIBLE CHECKLIST, VENDORS & VERIFIED SOURCES */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b1220]">
          <button
            onClick={() => setShowOpsDetails((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <div>
              <h3 className="font-display text-sm font-bold text-white sm:text-base">
                Pre-Planning Checklist, Vendors &amp; Audited Sources ({destination.sources.length} verified links)
              </h3>
              <p className="text-xs text-slate-400">
                Booking timelines, verified portals &amp; Dec 12 audit references
              </p>
            </div>
            {showOpsDetails ? (
              <ChevronUp className="h-5 w-5 text-slate-400" />
            ) : (
              <ChevronDown className="h-5 w-5 text-slate-400" />
            )}
          </button>

          {showOpsDetails && (
            <div className="space-y-6 border-t border-slate-800 p-5">
              {/* Checklist */}
              <div>
                <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Booking Checklist
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {destination.checklist.map((c, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-slate-100">
                        <span>
                          {c.stage} · {c.category}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-cyan-300">
                          {c.window}
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-300">{c.action}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vendors */}
              <div>
                <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Vendors &amp; Contacts
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {destination.vendors.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs"
                    >
                      <div className="text-[10.5px] font-semibold text-slate-400">{v.category}</div>
                      <div className="mt-0.5 font-semibold text-white">{v.name}</div>
                      <div className="mt-0.5 text-cyan-300">{v.contact}</div>
                      {v.notes && <div className="mt-1 text-slate-400">{v.notes}</div>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Audited Sources */}
              {destination.sources.length > 0 && (
                <div>
                  <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Sources &amp; Live Audit Links ({destination.sources[0]?.verifiedOn})
                  </div>
                  <div className="space-y-2">
                    {destination.sources.map((src, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-100">
                            [{src.category}] {src.entity}{' '}
                            {src.rating && src.rating !== 'N/A' && (
                              <span className="text-amber-300">· {src.rating}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">{src.notes}</div>
                        </div>
                        {src.url && src.url.startsWith('http') && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300 transition hover:border-cyan-400"
                          >
                            <span>{src.platform}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* G. GROUP FEEDBACK, VOTES & COMMENTS (OPTION A) */}
        <section id="feedback" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                Group Poll &amp; Comments
              </h2>
              <p className="text-xs text-slate-400">
                {appsScriptConnected
                  ? 'Connected to shared Google Sheet Feedback tab — visible to all 9 friends'
                  : 'Local preview mode — connect your Google Apps Script URL to share across friends'}
              </p>
            </div>
            {!appsScriptConnected && (
              <button
                onClick={onOpenSetup}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
              >
                Connect Google Sheet Comments →
              </button>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Post Form */}
            <form
              onSubmit={handlePostFeedback}
              className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b1220] p-4 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <MessageSquarePlus className="h-4 w-4 text-amber-400" />
                  Cast Your Like / Review
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-emerald-400">★ {voteStats.mustGo}</span>
                  <span className="text-cyan-300">👍 {voteStats.likes}</span>
                  <span className="text-rose-300">👎 {voteStats.passes}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Your Name</label>
                <div className="relative mt-1">
                  <Users className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={travelerName}
                    onChange={(e) => onChangeTravelerName(e.target.value)}
                    placeholder="e.g. Aarav / Diya"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900 py-2 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Reaction</label>
                <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      ['must_go', 'Must Go', Star, 'emerald'],
                      ['like', 'Like', ThumbsUp, 'cyan'],
                      ['concern', 'Concern', AlertTriangle, 'amber'],
                      ['pass', 'Pass', ThumbsDown, 'rose'],
                    ] as const
                  ).map(([val, label, Icon, color]) => {
                    const active = vote === val;
                    return (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setVote(val)}
                        className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition ${
                          active
                            ? color === 'emerald'
                              ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                              : color === 'cyan'
                              ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                              : color === 'amber'
                              ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                              : 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Comment (optional)</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share thoughts on budget, commute, dates, or activities..."
                  className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-900 p-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !travelerName.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? 'Saving...' : 'Post to Group Board'}</span>
              </button>
            </form>

            {/* Feedback Stream */}
            <div className="space-y-2.5 lg:col-span-7">
              {destFeedback.length === 0 ? (
                <div className="flex h-full min-h-[180px] items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0b1220]/50 p-6 text-center text-xs text-slate-500">
                  No votes or comments on {destination.shortName} yet. Be the first friend to weigh in!
                </div>
              ) : (
                destFeedback.map((entry) => {
                  const signals = entry.comment ? inferReviewSignals(entry) : null;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-slate-800 bg-[#0b1220] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{entry.author}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              entry.vote === 'must_go' || entry.vote === 'top_pick'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : entry.vote === 'like' || entry.vote === 'interested'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : entry.vote === 'concern'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {voteLabel(entry.vote)}
                          </span>
                        </div>
                        <span className="text-[10.5px] text-slate-500">
                          {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                      {entry.comment && (
                        <p className="mt-1.5 leading-relaxed text-slate-300">{entry.comment}</p>
                      )}
                      {signals && (
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                            {signals.primaryTopic.replace('_', ' ')}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
