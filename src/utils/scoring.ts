import type { BudgetScenario, Destination } from '../types/trip';

export type CostMode = 'overview' | 'budget' | 'balanced' | 'direct_bus';

export interface SuitabilityWeights {
  budget: number;
  transit: number;
  adventure: number;
  vibeBalance: number;
  stayLogistics: number;
}

export const DEFAULT_WEIGHTS: SuitabilityWeights = {
  budget: 30,
  transit: 25,
  adventure: 20,
  vibeBalance: 15,
  stayLogistics: 10,
};

export interface SuitabilityBreakdown {
  totalScore: number;
  budgetScore: number;
  transitScore: number;
  adventureScore: number;
  vibeScore: number;
  stayScore: number;
  activeCost: number;
  activeScenarioLabel: string;
  reasons: string[];
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getScenarioForMode(dest: Destination, mode: CostMode): {
  cost: number;
  intercity: number;
  stay: number;
  localCommute: number;
  foodAndActivities: number;
  label: string;
  scenario?: BudgetScenario;
} {
  if (mode === 'overview' || dest.budgetScenarios.length === 0) {
    return {
      cost: dest.overviewCost.total,
      intercity: dest.overviewCost.intercity,
      stay: dest.overviewCost.stay2N,
      localCommute: dest.overviewCost.localCommute,
      foodAndActivities: dest.overviewCost.foodAndActivities,
      label: 'Sheet Baseline',
    };
  }

  const valid = dest.budgetScenarios.filter((s) => !s.isDisqualified);
  const pool = valid.length > 0 ? valid : dest.budgetScenarios;

  let picked: BudgetScenario | undefined;
  if (mode === 'budget') {
    picked = [...pool].sort((a, b) => a.total - b.total)[0];
  } else if (mode === 'balanced') {
    picked =
      pool.find((s) => s.tier === 'balanced') ||
      [...pool].sort((a, b) => a.total - b.total)[Math.min(1, pool.length - 1)];
  } else {
    picked =
      dest.budgetScenarios.find((s) => s.tier === 'direct_bus') ||
      [...dest.budgetScenarios].sort((a, b) => b.total - a.total)[0];
  }

  if (!picked) {
    return {
      cost: dest.overviewCost.total,
      intercity: dest.overviewCost.intercity,
      stay: dest.overviewCost.stay2N,
      localCommute: dest.overviewCost.localCommute,
      foodAndActivities: dest.overviewCost.foodAndActivities,
      label: 'Sheet Baseline',
    };
  }

  return {
    cost: picked.total,
    intercity: picked.intercity,
    stay: picked.stay,
    localCommute: picked.localCommute,
    foodAndActivities: picked.foodAndActivities,
    label: picked.name.split('(')[0].trim(),
    scenario: picked,
  };
}

export function computeSuitability(
  dest: Destination,
  mode: CostMode,
  weights: SuitabilityWeights = DEFAULT_WEIGHTS
): SuitabilityBreakdown {
  const scen = getScenarioForMode(dest, mode);
  const cost = scen.cost;
  const reasons: string[] = [];

  // 1. Budget fit (6000 - 8000 ideal; penalty above 8000; note unverified 0 stay)
  let budgetScore = 0;
  if (cost <= 6500) {
    budgetScore = 100;
    reasons.push(`Well under ₹8k cap (${formatINR(cost)})`);
  } else if (cost <= 8000) {
    budgetScore = 92 - ((cost - 6500) / 1500) * 14;
    reasons.push(`Fits ₹6k–₹8k cap (${formatINR(cost)})`);
  } else if (cost <= 9000) {
    budgetScore = 65 - ((cost - 8000) / 1000) * 20;
    reasons.push(`Slightly above ₹8k cap (${formatINR(cost)})`);
  } else {
    budgetScore = Math.max(20, 45 - ((cost - 9000) / 2500) * 25);
    reasons.push(`Over ₹8k cap (${formatINR(cost)})`);
  }
  if (dest.unverifiedZeroStay) {
    budgetScore = Math.max(40, budgetScore - 18);
    reasons.push('Assumes ₹0 unverified host stay');
  }

  // 2. Transit cap compliance (<=14h ideal, <=18h flex, >20h hard fail)
  let transitScore = 0;
  if (dest.transitSummary.capStatus === 'pass_14') {
    transitScore = 98;
    reasons.push('Meets ≤14h preferred transit');
  } else if (dest.transitSummary.capStatus === 'flex_18') {
    transitScore = 76;
    reasons.push('Within ≤18h flexible cap');
  } else if (dest.transitSummary.capStatus === 'borderline_18') {
    transitScore = 66;
    reasons.push('Borderline around 14h–18h');
  } else {
    transitScore = 12;
    reasons.push('Violates >20h hard transit cap');
  }

  // 3. Adventure & Terrain diversity (activity count + non-seasonal verified thrills)
  const activeCount = dest.activities.filter((a) => !a.isSeasonalWarning).length;
  const adventureScore = Math.min(100, 48 + activeCount * 5.2);

  // 4. Nightlife + Chill balance (sheet calls for 1 lively eve + 1 chill bonfire eve)
  const nl = dest.nightlifeSummary.toLowerCase();
  let vibeScore = 72;
  if (nl.includes('no city clubs') || nl.includes('minimal nightlife') || nl.includes('chill-leaning')) {
    vibeScore = 68;
  } else if (nl.includes('lively') || nl.includes('acoustic') || nl.includes('lounges') || nl.includes('city lights')) {
    vibeScore = 92;
  } else if (nl.includes('bonfire')) {
    vibeScore = 78;
  }

  // 5. Stay & Logistics readiness (verified stays + clean commute)
  const verifiedStays = dest.stays.filter((s) => !s.isUnverified).length;
  let stayScore = verifiedStays >= 4 ? 95 : verifiedStays >= 2 ? 84 : 42;
  if (dest.isDemoted) {
    stayScore = Math.min(stayScore, 30);
  }

  const totalWeight =
    weights.budget + weights.transit + weights.adventure + weights.vibeBalance + weights.stayLogistics || 100;

  let weighted =
    (budgetScore * weights.budget +
      transitScore * weights.transit +
      adventureScore * weights.adventure +
      vibeScore * weights.vibeBalance +
      stayScore * weights.stayLogistics) /
    totalWeight;

  if (dest.isDemoted) {
    weighted = Math.min(weighted, 44);
  }

  return {
    totalScore: Math.round(weighted),
    budgetScore: Math.round(budgetScore),
    transitScore: Math.round(transitScore),
    adventureScore: Math.round(adventureScore),
    vibeScore: Math.round(vibeScore),
    stayScore: Math.round(stayScore),
    activeCost: cost,
    activeScenarioLabel: scen.label,
    reasons,
  };
}
