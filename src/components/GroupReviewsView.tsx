import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Heart,
  MessageSquarePlus,
  Send,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Users,
} from 'lucide-react';
import type { Destination, FeedbackEntry, VoteOption } from '../types/trip';
import { formatINR } from '../utils/scoring';
import {
  buildConsensusMap,
  inferReviewSignals,
  voteLabel,
} from '../utils/reviewIntelligence';

interface GroupReviewsViewProps {
  destinations: Destination[];
  feedbackEntries: FeedbackEntry[];
  travelerName: string;
  onChangeTravelerName: (name: string) => void;
  onSubmitFeedback: (payload: {
    destinationId: string;
    author: string;
    vote: VoteOption;
    comment: string;
    tags?: string[];
  }) => Promise<void>;
  onExplore: (destId: string) => void;
  appsScriptConnected: boolean;
}

const FOCUS_TAGS = ['Budget', 'Transit', 'Activities', 'Stay', 'Vibe', 'Dates'];

export function GroupReviewsView({
  destinations,
  feedbackEntries,
  travelerName,
  onChangeTravelerName,
  onSubmitFeedback,
  onExplore,
  appsScriptConnected,
}: GroupReviewsViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | '3d2n' | '2d1n'>('all');
  const [selectedDestId, setSelectedDestId] = useState<string>(destinations[0]?.id || 'dandeli');
  const [feedFilterDest, setFeedFilterDest] = useState<string>('all');
  const [vote, setVote] = useState<VoteOption>('like');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [nameWarning, setNameWarning] = useState(false);

  const consensusMap = useMemo(() => buildConsensusMap(feedbackEntries), [feedbackEntries]);

  const rankedDestinations = useMemo(() => {
    return destinations
      .filter((d) => tierFilter === 'all' || d.durationTier === tierFilter)
      .map((d) => ({
        dest: d,
        consensus: consensusMap.get(d.id) || {
          mustGo: 0,
          likes: 0,
          concerns: 0,
          passes: 0,
          reviewCount: 0,
          totalPositive: 0,
          likedBy: [],
          scorePoints: 0,
        },
      }))
      .sort((a, b) => b.consensus.scorePoints - a.consensus.scorePoints);
  }, [destinations, tierFilter, consensusMap]);

  const destById = useMemo(
    () => new Map(destinations.map((d) => [d.id, d])),
    [destinations]
  );

  const filteredFeed = useMemo(() => {
    return feedbackEntries.filter((f) => {
      if (feedFilterDest !== 'all' && f.destinationId !== feedFilterDest) return false;
      return true;
    });
  }, [feedbackEntries, feedFilterDest]);

  async function handleQuickReaction(destId: string, quickVote: VoteOption) {
    if (!travelerName.trim()) {
      setNameWarning(true);
      document.getElementById('reviewer-name-input')?.focus();
      return;
    }
    setNameWarning(false);
    setSubmittingId(`${destId}-${quickVote}`);
    try {
      await onSubmitFeedback({
        destinationId: destId,
        author: travelerName.trim(),
        vote: quickVote,
        comment: '',
      });
    } finally {
      setSubmittingId(null);
    }
  }

  async function handlePostReview(e: React.FormEvent) {
    e.preventDefault();
    if (!travelerName.trim()) {
      setNameWarning(true);
      document.getElementById('reviewer-name-input')?.focus();
      return;
    }
    setNameWarning(false);
    setSubmittingId('form');
    try {
      await onSubmitFeedback({
        destinationId: selectedDestId,
        author: travelerName.trim(),
        vote,
        comment: comment.trim(),
        tags: selectedTags,
      });
      setComment('');
      setSelectedTags([]);
    } finally {
      setSubmittingId(null);
    }
  }

  function toggleTag(t: string) {
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  return (
    <div className="min-h-screen bg-[#070b12] pb-20">
      <div className="mx-auto max-w-6xl space-y-8 px-3 pt-6 sm:px-6">
        {/* Header & Identity Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-[#0b1220] p-4 sm:p-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Group Likes, Reviews &amp; Consensus
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {appsScriptConnected
                ? 'Live-synced with Google Sheet Feedback tab — every Like and review is shared across all 9 friends'
                : 'Local mode — verify Google Sheet Sync if offline'}
            </p>
          </div>

          <div className="w-full sm:w-72">
            <label className="text-[11px] font-medium text-slate-400">
              Your Name (saved once on this device)
            </label>
            <div className="relative mt-1">
              <Users className="absolute top-2.5 left-3 h-4 w-4 text-amber-400" />
              <input
                id="reviewer-name-input"
                type="text"
                value={travelerName}
                onChange={(e) => {
                  onChangeTravelerName(e.target.value);
                  if (e.target.value.trim()) setNameWarning(false);
                }}
                placeholder="Enter your name to Like or Review..."
                className={`w-full rounded-xl border bg-slate-950 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none transition ${
                  nameWarning
                    ? 'border-rose-500 ring-2 ring-rose-500/30'
                    : 'border-slate-700 focus:border-amber-500'
                }`}
              />
            </div>
            {nameWarning && (
              <p className="mt-1 text-[11px] text-rose-400">
                Enter your name first so friends know who liked/reviewed!
              </p>
            )}
          </div>
        </div>

        {/* Main Grid: Leaderboard + Review Composer */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Quick-Like Leaderboard */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">
                Destination Pulse &amp; 1-Tap Likes
              </h2>
              <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0b1220] p-1 text-xs">
                {(
                  [
                    ['all', `All (${destinations.length})`],
                    ['3d2n', '3D / 2N'],
                    ['2d1n', '2D / 1N'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setTierFilter(k)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      tierFilter === k
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {rankedDestinations.map(({ dest, consensus }) => (
                <div
                  key={dest.id}
                  className="rounded-2xl border border-slate-800/90 bg-[#0b1220] p-4 transition hover:border-slate-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                          {dest.durationLabel}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-emerald-400">
                          {formatINR(dest.overviewCost.total)}
                        </span>
                        {dest.isDemoted && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                            Demoted (&gt;20h)
                          </span>
                        )}
                      </div>
                      <h3 className="font-display mt-1 text-base font-bold text-white">
                        {dest.name}
                      </h3>
                      <div className="text-[11px] text-slate-400">{dest.terrainVibe}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => handleQuickReaction(dest.id, 'like')}
                        disabled={submittingId === `${dest.id}-like`}
                        className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span>Like</span>
                        <span className="font-mono-num">{consensus.likes}</span>
                      </button>

                      <button
                        onClick={() => handleQuickReaction(dest.id, 'must_go')}
                        disabled={submittingId === `${dest.id}-must_go`}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        <Star className="h-3.5 w-3.5" />
                        <span>Must Go</span>
                        <span className="font-mono-num">{consensus.mustGo}</span>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedDestId(dest.id);
                          document
                            .getElementById('review-composer')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-amber-500/40 hover:text-amber-200"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        <span>{consensus.reviewCount}</span>
                      </button>
                    </div>
                  </div>

                  {/* Who liked / Consensus Footer */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2 text-slate-400">
                      {consensus.likedBy.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Heart className="h-3 w-3 fill-current text-rose-400" />
                          Backed by: {consensus.likedBy.join(', ')}
                        </span>
                      ) : (
                        <span>No likes yet — be the first!</span>
                      )}
                      {consensus.concerns > 0 && (
                        <span className="text-amber-300">· {consensus.concerns} concern(s)</span>
                      )}
                      {consensus.passes > 0 && (
                        <span className="text-rose-300">· {consensus.passes} pass</span>
                      )}
                    </div>

                    <button
                      onClick={() => onExplore(dest.id)}
                      className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
                    >
                      <span>Open Guide</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Structured Review Composer & Live Feed */}
          <div className="space-y-5 lg:col-span-5">
            <form
              id="review-composer"
              onSubmit={handlePostReview}
              className="space-y-3.5 rounded-3xl border border-slate-800 bg-[#0b1220] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                  <MessageSquarePlus className="h-4 w-4 text-amber-400" />
                  Post a Review / Note
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                  <Sparkles className="h-3 w-3" />
                  Auto-tagged
                </span>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Destination</label>
                <select
                  value={selectedDestId}
                  onChange={(e) => setSelectedDestId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-amber-500"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.durationLabel}] {d.name} ({formatINR(d.overviewCost.total)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Your Verdict</label>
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
                        className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-semibold transition ${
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
                <label className="text-[11px] text-slate-400">Focus Tags (optional)</label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {FOCUS_TAGS.map((t) => {
                    const active = selectedTags.includes(t);
                    return (
                      <button
                        type="button"
                        key={t}
                        onClick={() => toggleTag(t)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400">Your Review / Comment</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="e.g. Love Dandeli rafting + ₹7,700 in 3A fits nicely, just verify Supa dam water release!"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submittingId === 'form'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submittingId === 'form' ? 'Posting...' : 'Post to Group Board'}</span>
              </button>
            </form>

            {/* Live Feed */}
            <div className="space-y-3 rounded-3xl border border-slate-800 bg-[#0b1220] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-white">
                  Recent Activity ({filteredFeed.length})
                </h2>
                <select
                  value={feedFilterDest}
                  onChange={(e) => setFeedFilterDest(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-200 outline-none"
                >
                  <option value="all">All Places</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.shortName}
                    </option>
                  ))}
                </select>
              </div>

              {filteredFeed.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  No likes or reviews yet. Tap <strong>Like</strong> on any place or post the first
                  review above!
                </div>
              ) : (
                <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredFeed.map((entry) => {
                    const dest = destById.get(entry.destinationId);
                    const signals = entry.comment ? inferReviewSignals(entry) : null;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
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
                            {dest && (
                              <button
                                onClick={() => onExplore(dest.id)}
                                className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-slate-700"
                              >
                                {dest.shortName}
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        </div>

                        {entry.comment && (
                          <p className="mt-1.5 leading-relaxed text-slate-200">{entry.comment}</p>
                        )}

                        {(entry.tags?.length || signals) && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {entry.tags?.map((t) => (
                              <span
                                key={t}
                                className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                              >
                                #{t}
                              </span>
                            ))}
                            {signals && (
                              <>
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${
                                    signals.engine === 'typesafe-jev'
                                      ? 'bg-violet-500/20 text-violet-200'
                                      : 'bg-slate-800/80 text-slate-400'
                                  }`}
                                >
                                  {signals.engine === 'typesafe-jev' && (
                                    <Sparkles className="h-2.5 w-2.5" />
                                  )}
                                  {signals.primaryTopic.replace('_', ' ')}
                                  {signals.confidence
                                    ? ` · ${Math.round(signals.confidence * 100)}%`
                                    : ''}
                                </span>
                                {signals.hasBlocker && (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    Blocker noted
                                  </span>
                                )}
                                {!signals.hasBlocker && signals.enthusiasmScore >= 4 && (
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    Strong match
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
