import type { FeedbackEntry, ReviewAiMeta, VoteOption } from '../types/trip';

export function isPositiveVote(vote: VoteOption): boolean {
  return vote === 'must_go' || vote === 'like' || vote === 'top_pick' || vote === 'interested';
}

export function isTopVote(vote: VoteOption): boolean {
  return vote === 'must_go' || vote === 'top_pick';
}

export function voteLabel(vote: VoteOption): string {
  switch (vote) {
    case 'must_go':
    case 'top_pick':
      return '★ Must Go';
    case 'like':
    case 'interested':
      return '👍 Liked';
    case 'concern':
      return '⚠ Concern';
    case 'pass':
      return '👎 Pass';
    default:
      return '💬 Review';
  }
}

export function inferReviewSignals(entry: FeedbackEntry): ReviewAiMeta {
  if (entry.aiMeta && entry.aiMeta.engine === 'typesafe-jev') {
    return entry.aiMeta;
  }

  const text = `${entry.comment} ${(entry.tags || []).join(' ')}`.toLowerCase();
  let primaryTopic: ReviewAiMeta['primaryTopic'] = 'overall_vibe';
  if (/₹|budget|cost|price|cheap|expensive|8k|6k|fare|surge/.test(text)) {
    primaryTopic = 'budget';
  } else if (/train|bus|hour|hr|hrs|14h|18h|20h|sleeper|3a|cab|drive|transit|commute/.test(text)) {
    primaryTopic = 'transit';
  } else if (/stay|villa|hotel|host|room|dorm|unverified/.test(text)) {
    primaryTopic = 'stay_logistics';
  } else if (/trek|surf|raft|safari|beach|lake|kayak|fort|waterfall|nightlife|bonfire/.test(text)) {
    primaryTopic = 'activities';
  }

  let sentiment: ReviewAiMeta['sentiment'] = 'conditional';
  let enthusiasmScore = 3;
  if (entry.vote === 'must_go' || entry.vote === 'top_pick') {
    sentiment = 'enthusiastic';
    enthusiasmScore = 5;
  } else if (entry.vote === 'like' || entry.vote === 'interested') {
    sentiment = /but|however|worr|concern|long|over|expensive|only/.test(text)
      ? 'conditional'
      : 'enthusiastic';
    enthusiasmScore = 4;
  } else if (entry.vote === 'concern') {
    sentiment = 'concerned';
    enthusiasmScore = 2;
  } else if (entry.vote === 'pass') {
    sentiment = 'veto';
    enthusiasmScore = 1;
  }

  const hasBlocker =
    entry.vote === 'concern' ||
    entry.vote === 'pass' ||
    /worr|concern|issue|blocker|fail|violates|too long|over budget|unverified|demoted/.test(text);

  return {
    engine: 'heuristic',
    sentiment,
    primaryTopic,
    hasBlocker,
    enthusiasmScore,
  };
}

export interface DestinationConsensus {
  mustGo: number;
  likes: number;
  concerns: number;
  passes: number;
  reviewCount: number;
  totalPositive: number;
  likedBy: string[];
  scorePoints: number;
}

export function buildConsensusMap(entries: FeedbackEntry[]): Map<string, DestinationConsensus> {
  const map = new Map<string, DestinationConsensus>();
  for (const e of entries) {
    const cur = map.get(e.destinationId) || {
      mustGo: 0,
      likes: 0,
      concerns: 0,
      passes: 0,
      reviewCount: 0,
      totalPositive: 0,
      likedBy: [],
      scorePoints: 0,
    };

    if (e.vote === 'must_go' || e.vote === 'top_pick') {
      cur.mustGo += 1;
      cur.totalPositive += 1;
      cur.scorePoints += 2;
      if (!cur.likedBy.includes(e.author)) cur.likedBy.push(e.author);
    } else if (e.vote === 'like' || e.vote === 'interested') {
      cur.likes += 1;
      cur.totalPositive += 1;
      cur.scorePoints += 1;
      if (!cur.likedBy.includes(e.author)) cur.likedBy.push(e.author);
    } else if (e.vote === 'concern') {
      cur.concerns += 1;
      cur.scorePoints -= 0.5;
    } else if (e.vote === 'pass') {
      cur.passes += 1;
      cur.scorePoints -= 1;
    }

    if (e.comment && e.comment.trim()) {
      cur.reviewCount += 1;
    }
    map.set(e.destinationId, cur);
  }
  return map;
}
