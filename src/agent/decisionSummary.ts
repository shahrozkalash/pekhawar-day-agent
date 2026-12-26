import type { AgentRunResult, FamilyRequest, ReplanComparison } from '../types/agent';
import { formatTime12h } from './dayAgent';

export interface BlockedOfferSummary {
  placeName: string;
  area: string;
  offerTitle: string;
  category: 'expired' | 'wrong-day' | 'min-spend';
  reason: string;
}

export interface DecisionSummary {
  recommendedLabel: string;
  otherLabel: string;
  winnerPoints: string[];
  rejectedTotalCount: number;
  rejectedItems: {
    placeName: string;
    area: string;
    reasons: string[];
  }[];
  blockedCounts: {
    expired: number;
    wrongDay: number;
    minSpend: number;
  };
  blockedOffers: BlockedOfferSummary[];
  replanSection: {
    hasReplan: boolean;
    summaryLine: string;
    keptLines: string[];
    removedLines: string[];
    addedLines: string[];
    deltaLine: string;
  };
}

function fmt(amount: number): string {
  return `Rs ${amount.toLocaleString()}`;
}

export function buildDecisionSummary(params: {
  request: FamilyRequest;
  runResult: AgentRunResult;
  replan: ReplanComparison | null;
}): DecisionSummary {
  const { request, runResult, replan } = params;
  const winner =
    runResult.recommendedPlanId === 'plan-a' ? runResult.planA : runResult.planB;
  const runnerUp =
    runResult.recommendedPlanId === 'plan-a' ? runResult.planB : runResult.planA;

  const costDiff = winner.totalCostPkr - runnerUp.totalCostPkr;
  const travelDiffMin = runnerUp.totalTravelMinutes - winner.totalTravelMinutes;
  const winnerAreas = new Set(winner.stops.map((s) => s.place.area)).size;
  const runnerUpAreas = new Set(runnerUp.stops.map((s) => s.place.area)).size;

  const winnerPoints: string[] = [];
  if (travelDiffMin > 0) {
    winnerPoints.push(
      `Cuts travel by ${travelDiffMin} min (${winner.totalTravelMinutes} min vs ${runnerUp.totalTravelMinutes} min) across ${winnerAreas} area(s) vs ${runnerUpAreas}.`
    );
  } else if (travelDiffMin < 0) {
    winnerPoints.push(
      `Uses ${winner.totalTravelMinutes} min travel vs ${runnerUp.totalTravelMinutes} min in ${runnerUp.label}.`
    );
  } else {
    winnerPoints.push(
      `Matches travel time at ${winner.totalTravelMinutes} min (${fmt(winner.totalTravelCostPkr)} family ride).`
    );
  }

  if (costDiff < 0) {
    winnerPoints.push(
      `Saves ${fmt(Math.abs(costDiff))} vs ${runnerUp.label} (${fmt(winner.totalCostPkr)} vs ${fmt(runnerUp.totalCostPkr)}), leaving ${fmt(winner.remainingBudgetPkr)} of ${fmt(request.totalBudgetPkr)}.`
    );
  } else if (costDiff > 0) {
    winnerPoints.push(
      `Costs ${fmt(costDiff)} more than ${runnerUp.label} (${fmt(winner.totalCostPkr)} vs ${fmt(runnerUp.totalCostPkr)}) while staying under ${fmt(request.totalBudgetPkr)} with ${fmt(winner.remainingBudgetPkr)} left.`
    );
  } else {
    winnerPoints.push(
      `Same total cost (${fmt(winner.totalCostPkr)}), leaving ${fmt(winner.remainingBudgetPkr)} remaining.`
    );
  }

  winnerPoints.push(
    `Keeps ${winner.indoorCount}/${winner.stops.length} stops indoor/rain-safe with ${winner.walkingRating} walking (${winner.walkingScore.toFixed(1)}/3) and ${fmt(winner.totalDiscountPkr)} in valid ${request.dayOfWeek} offer discounts.`
  );

  // Rejected options directly from real eligibilityChecks
  const rejectedChecks = runResult.eligibilityChecks.filter((c) => !c.eligible);
  const rejectedItems = rejectedChecks.slice(0, 6).map((c) => ({
    placeName: c.place.name,
    area: c.place.area,
    reasons: c.rejectionReasons,
  }));

  // Blocked offers directly from real offer evaluations across all 30 places
  const blockedOffers: BlockedOfferSummary[] = [];
  let expired = 0;
  let wrongDay = 0;
  let minSpend = 0;

  for (const check of runResult.eligibilityChecks) {
    const { place, familyBaseCostPkr, offerEval } = check;
    if (request.planDate > place.offer.expiryDate) {
      expired += 1;
      blockedOffers.push({
        placeName: place.name,
        area: place.area,
        offerTitle: place.offer.title,
        category: 'expired',
        reason: `Expired on ${place.offer.expiryDate} (plan date ${request.planDate})`,
      });
    } else if (!place.offer.validDays.includes(request.dayOfWeek)) {
      wrongDay += 1;
      blockedOffers.push({
        placeName: place.name,
        area: place.area,
        offerTitle: place.offer.title,
        category: 'wrong-day',
        reason: `Valid on ${place.offer.validDays.join(', ')} only — not ${request.dayOfWeek}`,
      });
    } else if (familyBaseCostPkr < place.offer.minSpendPkr || !offerEval.eligible) {
      minSpend += 1;
      blockedOffers.push({
        placeName: place.name,
        area: place.area,
        offerTitle: place.offer.title,
        category: 'min-spend',
        reason: `Family spend ${fmt(familyBaseCostPkr)} is below ${fmt(place.offer.minSpendPkr)} minimum`,
      });
    }
  }

  // Replan decision breakdown
  if (!replan) {
    return {
      recommendedLabel: winner.label,
      otherLabel: runnerUp.label,
      winnerPoints,
      rejectedTotalCount: rejectedChecks.length,
      rejectedItems,
      blockedCounts: { expired, wrongDay, minSpend },
      blockedOffers,
      replanSection: {
        hasReplan: false,
        summaryLine:
          'Rain replan has not been triggered yet. Tap "Run Category 4 test" or "Rain starts + next venue closes early" to record the before/after decision here.',
        keptLines: [],
        removedLines: [],
        addedLines: [],
        deltaLine: '',
      },
    };
  }

  const deltaCostStr =
    replan.costDeltaPkr === 0
      ? 'No cost change'
      : replan.costDeltaPkr < 0
        ? `saved ${fmt(Math.abs(replan.costDeltaPkr))}`
        : `+${fmt(replan.costDeltaPkr)}`;
  const deltaTravelStr =
    replan.travelTimeDeltaMin === 0
      ? 'same travel time'
      : replan.travelTimeDeltaMin < 0
        ? `${Math.abs(replan.travelTimeDeltaMin)} min shorter`
        : `+${replan.travelTimeDeltaMin} min travel`;

  return {
    recommendedLabel: winner.label,
    otherLabel: runnerUp.label,
    winnerPoints,
    rejectedTotalCount: rejectedChecks.length,
    rejectedItems,
    blockedCounts: { expired, wrongDay, minSpend },
    blockedOffers,
    replanSection: {
      hasReplan: true,
      summaryLine: `Triggered at ${formatTime12h(replan.triggerTime)} with ${fmt(replan.remainingBudgetAtTriggerPkr)} remaining after ${replan.keptStops[0]?.place.name ?? 'Stop 1'}.`,
      keptLines: replan.keptStops.map(
        (s) => `${s.place.name} (${formatTime12h(s.arrivalTime)} – ${formatTime12h(s.departureTime)})`
      ),
      removedLines: replan.removedStops.map((r) => `${r.stop.place.name} — ${r.reason}`),
      addedLines: replan.addedStops.map(
        (a) =>
          `${a.place.name} (${a.place.area}, indoor) · ${formatTime12h(a.arrivalTime)} – ${formatTime12h(a.departureTime)}`
      ),
      deltaLine: `${fmt(replan.beforePlan.totalCostPkr)} → ${fmt(replan.afterPlan.totalCostPkr)} (${deltaCostStr}) · ${fmt(replan.afterPlan.remainingBudgetPkr)} remaining · ${replan.beforePlan.totalTravelMinutes}m → ${replan.afterPlan.totalTravelMinutes}m (${deltaTravelStr})`,
    },
  };
}
