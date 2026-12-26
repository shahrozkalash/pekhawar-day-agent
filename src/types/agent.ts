export type Area =
  | 'Hayatabad'
  | 'University Town'
  | 'Saddar'
  | 'Old City'
  | 'Warsak Road'
  | 'Ring Road';

export type PlaceType =
  | 'food'
  | 'activity'
  | 'shopping'
  | 'park'
  | 'museum/culture'
  | 'rest/cafe';

export type WalkingLevel = 'low' | 'medium' | 'high';
export type Setting = 'indoor' | 'outdoor' | 'mixed';
export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type FoodPreference = 'Any' | 'Traditional Pashtun' | 'BBQ & Karahi' | 'Vegetarian & Light' | 'Cafe & Snacks';

export interface OfferRule {
  title: string;
  discountType: 'percent' | 'flat';
  discountValue: number; // e.g., 15 for 15%, or 500 for Rs 500
  validDays: DayOfWeek[];
  minSpendPkr: number;
  expiryDate: string; // YYYY-MM-DD
  excludedItems: string[];
  description: string;
}

export interface Place {
  id: string;
  name: string;
  area: Area;
  type: PlaceType;
  openTime: string; // "HH:MM" 24h
  closeTime: string; // "HH:MM" 24h
  costPerPersonPkr: number;
  childCostFactor: number; // 0 for free kids, 0.5 for half price, 1 for full
  walkingLevel: WalkingLevel;
  childFriendly: boolean;
  setting: Setting;
  typicalDurationMin: number;
  cuisineTags?: FoodPreference[];
  summary: string;
  romanUrduNote: string;
  rainSafe: boolean;
  offer: OfferRule;
  featuredImageKey?: 'hero' | 'chai' | 'museum' | 'food';
  isMockData: true;
}

export interface FamilyRequest {
  familySize: number;
  youngChildren: number;
  grandparentLowWalking: boolean;
  totalBudgetPkr: number;
  startArea: Area;
  startTime: string; // "HH:MM"
  dayOfWeek: DayOfWeek;
  foodPreference: FoodPreference;
  interests: PlaceType[];
  planDate: string; // YYYY-MM-DD
}

export interface OfferEvaluation {
  eligible: boolean;
  discountPkr: number;
  reason: string;
}

export interface PlaceEligibilityCheck {
  place: Place;
  eligible: boolean;
  rejectionReasons: string[];
  warnings: string[];
  familyBaseCostPkr: number;
  offerEval: OfferEvaluation;
  netCostPkr: number;
  score: number;
}

export interface TravelLeg {
  fromArea: Area;
  toArea: Area;
  minutes: number;
  costPkr: number; // for whole family vehicle (e.g. ride-hailing/rickshaw/car fuel share)
  distanceKm: number;
}

export interface ItineraryStop {
  stopNumber: number;
  place: Place;
  arrivalTime: string; // "HH:MM"
  departureTime: string; // "HH:MM"
  durationMin: number;
  travelFromPrev: TravelLeg;
  familyBaseCostPkr: number;
  offerApplied: OfferEvaluation;
  netStopCostPkr: number;
  cumulativeSpendPkr: number;
  remainingBudgetPkr: number;
  status: 'planned' | 'completed' | 'kept' | 'replaced' | 'added';
  statusNote?: string;
}

export interface PlanOption {
  id: 'plan-a' | 'plan-b';
  label: string;
  subtitle: string;
  strategyNote: string;
  stops: ItineraryStop[];
  totalActivityCostPkr: number;
  totalDiscountPkr: number;
  totalTravelCostPkr: number;
  totalCostPkr: number;
  remainingBudgetPkr: number;
  totalTravelMinutes: number;
  totalDurationMinutes: number;
  walkingRating: WalkingLevel;
  walkingScore: number; // lower = easier for grandparent
  indoorCount: number;
  outdoorCount: number;
  endTime: string;
  compromises: string[];
  highlights: string[];
}

export interface AgentStepLog {
  stepNumber: number;
  title: string;
  romanUrduTag: string;
  summary: string;
  details: string[];
  metrics?: { label: string; value: string }[];
}

export interface RejectedOptionSummary {
  place: Place;
  reason: string;
  category: 'walking' | 'child' | 'hours' | 'budget' | 'weather' | 'interest' | 'closed-early';
}

export interface AgentRunResult {
  request: FamilyRequest;
  steps: AgentStepLog[];
  eligibilityChecks: PlaceEligibilityCheck[];
  eligibleCount: number;
  rejectedCount: number;
  rejectedHighlights: RejectedOptionSummary[];
  planA: PlanOption;
  planB: PlanOption;
  recommendedPlanId: 'plan-a' | 'plan-b';
  winnerReason: string;
  comparisonRows: {
    metric: string;
    planAValue: string;
    planBValue: string;
    edge: 'A' | 'B' | 'Tie';
  }[];
  generatedAt: string;
}

export interface ReplanComparison {
  triggerTitle: string;
  triggerDescription: string;
  triggerTime: string;
  earlyClosedStopName: string;
  keptStops: ItineraryStop[];
  removedStops: {
    stop: ItineraryStop;
    reason: string;
  }[];
  addedStops: ItineraryStop[];
  beforePlan: PlanOption;
  afterPlan: PlanOption;
  costDeltaPkr: number;
  travelTimeDeltaMin: number;
  replanSteps: AgentStepLog[];
  spentBeforeTriggerPkr: number;
  remainingBudgetAtTriggerPkr: number;
  replanSummary: string;
}

export interface MockBookingRecord {
  referenceCode: string;
  planLabel: string;
  bookedAt: string;
  familySize: number;
  totalCostPkr: number;
  remainingBudgetPkr: number;
  stops: {
    name: string;
    area: Area;
    timeWindow: string;
    netCostPkr: number;
    offerRuleToMention: string;
  }[];
  disclaimer: string;
}
