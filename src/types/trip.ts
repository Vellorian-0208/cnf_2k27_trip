export type TransitCapStatus = 'pass_14' | 'flex_18' | 'borderline_18' | 'violates_20';
export type BudgetFitStatus = 'fits' | 'conditional' | 'over' | 'demoted';
export type ScenarioTier = 'budget' | 'balanced' | 'direct_bus' | 'premium';
export type DurationTier = '3d2n' | '2d1n';
export type VoteOption =
  | 'must_go'
  | 'like'
  | 'concern'
  | 'pass'
  | 'top_pick'
  | 'interested'
  | 'comment';

export interface Coordinates {
  lat: number;
  lng: number;
  label: string;
}

export interface RouteLeg {
  from: Coordinates;
  to: Coordinates;
  mode: 'train' | 'bus' | 'ferry' | 'cab' | 'road';
  label: string;
}

export interface ConstraintItem {
  parameter: string;
  specification: string;
  guideline: string;
}

export interface RouteOption {
  option: string;
  outbound: string;
  returnLeg: string;
  duration: string;
  roundTripCost: string;
  under3500: string;
  notes: string;
  isRecommended?: boolean;
  isDisqualified?: boolean;
}

export interface ArrivalStep {
  window: string;
  milestone: string;
  details: string;
  optionGroup?: string;
}

export interface StayOption {
  category: string;
  name: string;
  area: string;
  rating: string;
  nightlyRate: string;
  twoNightPerPerson: string;
  notes: string;
  isUnverified?: boolean;
}

export interface CommuteOption {
  mode: string;
  breakdown: string;
  threeDayPerPerson: string;
  prosCons: string;
  isRecommended?: boolean;
}

export interface ActivityOption {
  id: string;
  name: string;
  timingWindow: string;
  duration: string;
  costPerPerson: string;
  costMin: number;
  costMax: number;
  vibe: string;
  notes: string;
  suitability?: string;
  isEvening?: boolean;
  isSeasonalWarning?: boolean;
}

export interface ChecklistItem {
  stage: string;
  category: string;
  window: string;
  action: string;
  lead?: string;
  priority?: string;
  status?: string;
}

export interface VendorItem {
  category: string;
  name: string;
  contact: string;
  notes: string;
  url?: string;
}

export interface BudgetScenario {
  id: string;
  name: string;
  tier: ScenarioTier;
  intercity: number;
  stay: number;
  localCommute: number;
  foodAndActivities: number;
  total: number;
  fitText: string;
  isDisqualified?: boolean;
}

export interface VerifiedSource {
  destination: string;
  category: string;
  entity: string;
  rating: string;
  platform: string;
  url: string;
  status: string;
  verifiedOn: string;
  notes: string;
}

export interface DestinationPhoto {
  url: string;
  caption: string;
  credit: string;
}

export interface Destination {
  id: string;
  tabName: string;
  name: string;
  shortName: string;
  state: string;
  durationTier: DurationTier;
  durationLabel: string;
  terrainVibe: string;
  categories: string[];
  coordinates: Coordinates;
  schematicCorridor: RouteLeg[];
  transitSummary: {
    oneWayText: string;
    doorToDoorHoursText: string;
    minHours: number;
    maxHours: number;
    capStatus: TransitCapStatus;
    capText: string;
    returnArrives: string;
  };
  adventureSummary: string;
  nightlifeSummary: string;
  staySummary: string;
  localTransportSummary: string;
  overviewCost: {
    intercity: number;
    stay2N: number;
    localCommute: number;
    foodAndActivities: number;
    total: number;
    peakRange: string;
    budgetFitText: string;
    budgetStatus: BudgetFitStatus;
  };
  confidence: string;
  verifiedSourcesSummary: string;
  watchOuts: string;
  isDemoted: boolean;
  unverifiedZeroStay: boolean;
  routeOptions: RouteOption[];
  arrivalFlow: ArrivalStep[];
  stays: StayOption[];
  localCommute: CommuteOption[];
  activities: ActivityOption[];
  checklist: ChecklistItem[];
  vendors: VendorItem[];
  budgetScenarios: BudgetScenario[];
  sources: VerifiedSource[];
  photos: DestinationPhoto[];
}

export interface TripMeta {
  title: string;
  subtitle: string;
  origin: string;
  originCoords: Coordinates;
  datesSummary: string;
  groupSize: number;
  groupComposition: string;
  budgetCap: {
    min: number;
    max: number;
    groupMax: number;
  };
  transitCaps: {
    preferredHours: number;
    flexibleHours: number;
    hardCeilingHours: number;
  };
  auditDate: string;
  sheetUrl: string;
  constraints: ConstraintItem[];
  trackerCategories: {
    category: string;
    notes: string;
  }[];
  summaryAverages: {
    intercity: number;
    stay2N: number;
    localCommute: number;
    foodAndActivities: number;
    total: number;
  };
}

export interface TripDataset {
  meta: TripMeta;
  destinations: Destination[];
  syncedAt: string;
}

export interface ReviewAiMeta {
  engine: 'typesafe-jev' | 'heuristic';
  sentiment: 'enthusiastic' | 'conditional' | 'concerned' | 'veto';
  primaryTopic: 'budget' | 'transit' | 'activities' | 'stay_logistics' | 'overall_vibe';
  hasBlocker: boolean;
  enthusiasmScore: number;
  confidence?: number;
}

export interface FeedbackEntry {
  id: string;
  destinationId: string;
  author: string;
  vote: VoteOption;
  comment: string;
  tags?: string[];
  aiMeta?: ReviewAiMeta;
  createdAt: string;
}
