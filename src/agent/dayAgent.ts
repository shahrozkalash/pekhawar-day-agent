import { estimateTravel, PESHAWAR_PLACES } from '../data/peshawarPlaces';
import type {
  AgentRunResult,
  AgentStepLog,
  Area,
  FamilyRequest,
  ItineraryStop,
  MockBookingRecord,
  OfferEvaluation,
  Place,
  PlaceEligibilityCheck,
  PlaceType,
  PlanOption,
  RejectedOptionSummary,
  ReplanComparison,
  WalkingLevel,
} from '../types/agent';

export const DEFAULT_FAMILY_REQUEST: FamilyRequest = {
  familySize: 5,
  youngChildren: 2,
  grandparentLowWalking: true,
  totalBudgetPkr: 8000,
  startArea: 'Hayatabad',
  startTime: '10:00',
  dayOfWeek: 'Sat',
  foodPreference: 'Traditional Pashtun',
  interests: ['park', 'museum/culture', 'food', 'rest/cafe', 'activity'],
  planDate: '2026-12-26',
};

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number.parseInt(n, 10));
  return (Number.isNaN(h) ? 0 : h) * 60 + (Number.isNaN(m) ? 0 : m);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const total = timeToMinutes(hhmm);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function calculateFamilyBaseCost(place: Place, request: FamilyRequest): number {
  const safeKids = Math.min(Math.max(0, request.youngChildren), Math.max(0, request.familySize - 1));
  const adults = Math.max(1, request.familySize - safeKids);
  const adultTotal = adults * place.costPerPersonPkr;
  const kidsTotal = Math.round(safeKids * place.costPerPersonPkr * place.childCostFactor);
  return adultTotal + kidsTotal;
}

export function evaluateOffer(place: Place, familyBaseCost: number, request: FamilyRequest): OfferEvaluation {
  const { offer } = place;

  if (request.planDate > offer.expiryDate) {
    return {
      eligible: false,
      discountPkr: 0,
      reason: `Offer expired on ${offer.expiryDate}`,
    };
  }

  if (!offer.validDays.includes(request.dayOfWeek)) {
    return {
      eligible: false,
      discountPkr: 0,
      reason: `Valid on ${offer.validDays.join(', ')} only (not ${request.dayOfWeek})`,
    };
  }

  if (familyBaseCost < offer.minSpendPkr) {
    return {
      eligible: false,
      discountPkr: 0,
      reason: `Spend Rs ${familyBaseCost.toLocaleString()} is below Rs ${offer.minSpendPkr.toLocaleString()} minimum`,
    };
  }

  const rawDiscount =
    offer.discountType === 'percent'
      ? Math.round((familyBaseCost * offer.discountValue) / 100)
      : offer.discountValue;

  const discountPkr = Math.min(rawDiscount, familyBaseCost);

  return {
    eligible: true,
    discountPkr,
    reason:
      offer.discountType === 'percent'
        ? `${offer.discountValue}% off applied (excludes: ${offer.excludedItems.join(', ')})`
        : `Rs ${offer.discountValue.toLocaleString()} flat discount applied (excludes: ${offer.excludedItems.join(', ')})`,
  };
}

function walkingWeight(level: WalkingLevel): number {
  if (level === 'low') return 1;
  if (level === 'medium') return 2;
  return 3;
}

function walkingRatingFromScore(avgWeight: number): WalkingLevel {
  if (avgWeight <= 1.35) return 'low';
  if (avgWeight <= 2.15) return 'medium';
  return 'high';
}

export function evaluatePlaces(
  places: Place[],
  request: FamilyRequest,
  options?: { rainActive?: boolean; earliestStartMin?: number; excludedIds?: string[] }
): PlaceEligibilityCheck[] {
  const startMin = options?.earliestStartMin ?? timeToMinutes(request.startTime);
  const latestReasonableEnd = 21 * 60 + 30; // 9:30 PM family-friendly cutoff

  return places.map((place) => {
    const rejectionReasons: string[] = [];
    const warnings: string[] = [];

    if (options?.excludedIds?.includes(place.id)) {
      rejectionReasons.push('Closed early or unavailable for replan window');
    }

    if (request.youngChildren > 0 && !place.childFriendly) {
      rejectionReasons.push('Not suitable for young children');
    }

    if (request.grandparentLowWalking && place.walkingLevel === 'high') {
      rejectionReasons.push('High walking demand — unsuitable for grandparent');
    } else if (request.grandparentLowWalking && place.walkingLevel === 'medium') {
      warnings.push('Moderate walking — plan seated breaks for grandparent');
    }

    if (options?.rainActive && !place.rainSafe) {
      rejectionReasons.push('Outdoor / exposed venue during rain');
    }

    const openMin = timeToMinutes(place.openTime);
    const closeMin = timeToMinutes(place.closeTime);
    const earliestArrival = Math.max(startMin, openMin);
    const finishIfVisited = earliestArrival + place.typicalDurationMin;

    if (finishIfVisited > closeMin) {
      rejectionReasons.push(`Closes at ${formatTime12h(place.closeTime)} before visit finishes`);
    } else if (earliestArrival > latestReasonableEnd) {
      rejectionReasons.push('Too late for a family schedule');
    }

    const familyBaseCostPkr = calculateFamilyBaseCost(place, request);
    const offerEval = evaluateOffer(place, familyBaseCostPkr, request);
    const netCostPkr = Math.max(0, familyBaseCostPkr - offerEval.discountPkr);

    // Score for ranking inside itinerary builder
    let score = 50;
    if (request.interests.includes(place.type)) score += 20;
    if (place.area === request.startArea) score += 12;
    if (offerEval.eligible) score += 8 + Math.min(8, offerEval.discountPkr / 100);
    if (place.type === 'food' && place.cuisineTags) {
      if (request.foodPreference === 'Any' || place.cuisineTags.includes(request.foodPreference)) {
        score += 18;
      } else {
        score -= 8;
      }
    }
    if (request.grandparentLowWalking) {
      score += place.walkingLevel === 'low' ? 16 : place.walkingLevel === 'medium' ? -6 : -30;
    }
    if (place.rainSafe) score += 4;
    if (netCostPkr > request.totalBudgetPkr * 0.45) score -= 12;
    // Slight tie-breaker for lower cost per value
    score -= netCostPkr / 800;

    return {
      place,
      eligible: rejectionReasons.length === 0,
      rejectionReasons,
      warnings,
      familyBaseCostPkr,
      offerEval,
      netCostPkr,
      score: Math.round(score * 10) / 10,
    };
  });
}

interface BuildPlanConfig {
  id: 'plan-a' | 'plan-b';
  label: string;
  subtitle: string;
  strategyNote: string;
  mode: 'comfort' | 'budget-discovery';
  avoidIds?: string[];
  targetStops?: number;
  startArea?: Area;
  startTimeMin?: number;
  budgetLimitPkr?: number;
  startingSpendPkr?: number;
  initialStops?: ItineraryStop[];
  rainActive?: boolean;
}

function finalizePlanMetrics(
  config: BuildPlanConfig,
  stops: ItineraryStop[],
  totalBudgetPkr: number
): PlanOption {
  const totalActivityCostPkr = stops.reduce((sum, s) => sum + s.familyBaseCostPkr, 0);
  const totalDiscountPkr = stops.reduce((sum, s) => sum + s.offerApplied.discountPkr, 0);
  const totalTravelCostPkr = stops.reduce((sum, s) => sum + s.travelFromPrev.costPkr, 0);
  const totalCostPkr = totalActivityCostPkr - totalDiscountPkr + totalTravelCostPkr;
  const remainingBudgetPkr = totalBudgetPkr - totalCostPkr;
  const totalTravelMinutes = stops.reduce((sum, s) => sum + s.travelFromPrev.minutes, 0);
  const totalDurationMinutes = stops.reduce((sum, s) => sum + s.durationMin, 0);

  const avgWalk =
    stops.length > 0
      ? stops.reduce((sum, s) => sum + walkingWeight(s.place.walkingLevel), 0) / stops.length
      : 1;
  const walkingScore = Math.round(avgWalk * 100) / 100;
  const walkingRating = walkingRatingFromScore(avgWalk);
  const indoorCount = stops.filter((s) => s.place.setting === 'indoor' || s.place.rainSafe).length;
  const outdoorCount = stops.length - indoorCount;
  const endTime = stops.length > 0 ? stops[stops.length - 1].departureTime : minutesToTime(config.startTimeMin ?? 600);

  const compromises: string[] = [];
  const highlights: string[] = [];

  if (stops.some((s) => s.place.walkingLevel === 'medium')) {
    compromises.push('Includes 1 moderate-walk stop; allow shaded bench pauses for grandparent.');
  }
  if (stops.some((s) => !s.place.rainSafe)) {
    compromises.push('Includes an outdoor stop vulnerable if weather turns rainy.');
  }
  if (stops.some((s) => !s.offerApplied.eligible)) {
    compromises.push('At least one chosen venue has no active discount today.');
  }
  if (totalTravelMinutes > 75) {
    compromises.push(`Cross-area commute totals ${totalTravelMinutes} min across the day.`);
  }
  if (remainingBudgetPkr < 0) {
    compromises.push(`Exceeds target budget by Rs ${Math.abs(remainingBudgetPkr).toLocaleString()}; trim one paid activity.`);
  } else if (remainingBudgetPkr < 700) {
    compromises.push(`Thin contingency buffer (Rs ${remainingBudgetPkr.toLocaleString()} left for snacks or tips).`);
  }

  if (totalDiscountPkr > 0) {
    highlights.push(`Saves Rs ${totalDiscountPkr.toLocaleString()} from verified mock offers.`);
  }
  if (walkingRating === 'low') {
    highlights.push('All stops keep walking low with easy seated access.');
  }
  if (outdoorCount === 0 && stops.length > 0) {
    highlights.push('Fully rain-safe indoor/covered venues across the plan.');
  }
  if (stops.some((s) => s.place.type === 'food')) {
    highlights.push('Includes a proper seated family meal timed around lunch/afternoon.');
  }
  if (remainingBudgetPkr >= 1000) {
    highlights.push(`Comfortable Rs ${remainingBudgetPkr.toLocaleString()} buffer kept under budget.`);
  }

  return {
    id: config.id,
    label: config.label,
    subtitle: config.subtitle,
    strategyNote: config.strategyNote,
    stops,
    totalActivityCostPkr,
    totalDiscountPkr,
    totalTravelCostPkr,
    totalCostPkr,
    remainingBudgetPkr,
    totalTravelMinutes,
    totalDurationMinutes,
    walkingRating,
    walkingScore,
    indoorCount,
    outdoorCount,
    endTime,
    compromises,
    highlights,
  };
}

function buildSinglePlan(
  checks: PlaceEligibilityCheck[],
  request: FamilyRequest,
  config: BuildPlanConfig
): PlanOption {
  const pool = checks.filter(
    (c) => c.eligible && !(config.avoidIds ?? []).includes(c.place.id)
  );

  const stops: ItineraryStop[] = config.initialStops ? [...config.initialStops] : [];
  const usedIds = new Set<string>(stops.map((s) => s.place.id));
  const usedTypes = new Map<PlaceType, number>();
  for (const s of stops) {
    usedTypes.set(s.place.type, (usedTypes.get(s.place.type) ?? 0) + 1);
  }

  let currentArea: Area = config.startArea ?? (stops.length > 0 ? stops[stops.length - 1].place.area : request.startArea);
  let currentTimeMin =
    config.startTimeMin ??
    (stops.length > 0 ? timeToMinutes(stops[stops.length - 1].departureTime) : timeToMinutes(request.startTime));
  let cumulativeSpend = config.startingSpendPkr ?? stops.reduce((sum, s) => sum + s.netStopCostPkr + s.travelFromPrev.costPkr, 0);

  const targetStops = config.targetStops ?? 4;
  const maxEndMin = 21 * 60 + 30;
  const budgetLimit = config.budgetLimitPkr ?? request.totalBudgetPkr;

  // Build desired slot rhythm to give realistic family pacing
  const desiredSequence: PlaceType[][] =
    config.mode === 'comfort'
      ? [
          ['park', 'rest/cafe', 'museum/culture'],
          ['museum/culture', 'activity', 'shopping'],
          ['food'],
          ['rest/cafe', 'shopping', 'activity'],
          ['shopping', 'rest/cafe'],
        ]
      : [
          ['rest/cafe', 'park', 'museum/culture'],
          ['activity', 'museum/culture', 'park'],
          ['food'],
          ['shopping', 'rest/cafe', 'activity'],
          ['rest/cafe', 'shopping'],
        ];

  let safetyLoop = 0;
  while (stops.length < targetStops && safetyLoop < 10) {
    safetyLoop += 1;
    const slotIndex = Math.min(stops.length, desiredSequence.length - 1);
    const preferredTypes = desiredSequence[slotIndex];
    const remainingBudget = budgetLimit - cumulativeSpend;
    const slotsLeft = Math.max(1, targetStops - stops.length);
    const remainingTargetPerStop = remainingBudget / slotsLeft;

    const candidates = pool
      .filter((c) => !usedIds.has(c.place.id))
      .map((c) => {
        const travel = estimateTravel(currentArea, c.place.area, request.familySize);
        const arrivalMin = Math.max(currentTimeMin + travel.minutes, timeToMinutes(c.place.openTime));
        const waitMin = arrivalMin - (currentTimeMin + travel.minutes);
        const departMin = arrivalMin + c.place.typicalDurationMin;
        const closeMin = timeToMinutes(c.place.closeTime);
        const incrementalCost = c.netCostPkr + travel.costPkr;

        // Hard time feasibility
        if (departMin > closeMin || departMin > maxEndMin || waitMin > 90) {
          return null;
        }

        // Strict budget feasibility unless it's the very last resort
        const fitsBudget = cumulativeSpend + incrementalCost <= budgetLimit;

        let rank = c.score;
        if (preferredTypes.includes(c.place.type)) rank += 24;
        if (c.place.type === 'food' && (usedTypes.get('food') ?? 0) >= 1) rank -= 140;
        if (c.place.type === 'rest/cafe' && (usedTypes.get('rest/cafe') ?? 0) >= 1) rank -= 65;
        if ((usedTypes.get(c.place.type) ?? 0) >= 1) rank -= 24;

        // Favor natural afternoon timing for food
        if (c.place.type === 'food' && (usedTypes.get('food') ?? 0) === 0 && arrivalMin >= 12 * 60 && arrivalMin <= 15 * 60 + 30) {
          rank += 20;
        }

        // Mode differentiation
        if (config.mode === 'comfort') {
          rank -= travel.minutes * 0.45;
          if (c.place.walkingLevel === 'low') rank += 18;
          if (c.place.setting === 'indoor') rank += 4;
          if (config.rainActive && c.place.rainSafe) rank += 24;
          // Encourage one iconic Peshawar cultural/park outing when dry so travel & rain-adaptation are meaningful
          if (!config.rainActive && stops.length === 0 && c.place.type === 'park' && c.place.walkingLevel !== 'high') {
            rank += 34;
          }
          if (!config.rainActive && stops.length === 1 && c.place.area !== currentArea && c.place.type === 'museum/culture') {
            rank += 32;
          }
          if (!config.rainActive && stops.length === 2 && c.place.type === 'food' && (usedTypes.get('food') ?? 0) === 0) {
            rank += 28;
          }
          if (stops.length >= 2 && c.place.area === currentArea) {
            rank += 8;
          }
        } else {
          // budget-discovery: rewards low net cost, high discounts, different areas
          rank += Math.max(0, (remainingTargetPerStop - incrementalCost) / 65);
          rank += c.offerEval.discountPkr / 40;
          if (c.place.area !== currentArea) rank += 10;
          if (c.place.walkingLevel === 'medium') rank += 5;
          rank -= travel.minutes * 0.25;
        }

        if (waitMin > 30) rank -= waitMin * 0.3;
        if (!fitsBudget) rank -= 120;

        return {
          check: c,
          travel,
          arrivalMin,
          departMin,
          incrementalCost,
          fitsBudget,
          rank,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.rank - a.rank);

    if (candidates.length === 0) break;

    const affordable = candidates.filter((x) => x.fitsBudget);
    const chosen = affordable.length > 0 ? affordable[0] : candidates[0];

    // If even the cheapest option exceeds budget after we already have 4 stops, stop.
    if (!chosen.fitsBudget && stops.length >= 4) break;

    usedIds.add(chosen.check.place.id);
    usedTypes.set(chosen.check.place.type, (usedTypes.get(chosen.check.place.type) ?? 0) + 1);
    cumulativeSpend += chosen.incrementalCost;

    const stop: ItineraryStop = {
      stopNumber: stops.length + 1,
      place: chosen.check.place,
      arrivalTime: minutesToTime(chosen.arrivalMin),
      departureTime: minutesToTime(chosen.departMin),
      durationMin: chosen.check.place.typicalDurationMin,
      travelFromPrev: chosen.travel,
      familyBaseCostPkr: chosen.check.familyBaseCostPkr,
      offerApplied: chosen.check.offerEval,
      netStopCostPkr: chosen.check.netCostPkr,
      cumulativeSpendPkr: cumulativeSpend,
      remainingBudgetPkr: request.totalBudgetPkr - cumulativeSpend,
      status: config.initialStops ? 'added' : 'planned',
      statusNote: config.initialStops ? 'Added as rain-safe, open replacement' : undefined,
    };

    stops.push(stop);
    currentArea = chosen.check.place.area;
    currentTimeMin = chosen.departMin;
  }

  return finalizePlanMetrics(config, stops, request.totalBudgetPkr);
}

export function runDayAgent(request: FamilyRequest, places: Place[] = PESHAWAR_PLACES): AgentRunResult {
  const eligibilityChecks = evaluatePlaces(places, request);
  const eligible = eligibilityChecks.filter((c) => c.eligible);
  const rejected = eligibilityChecks.filter((c) => !c.eligible);

  const planARaw = buildSinglePlan(eligibilityChecks, request, {
    id: 'plan-a',
    label: 'Plan A · Balanced Day Out',
    subtitle: 'Mixed Peshawar outing tailored to your limits',
    strategyNote:
      'Balances park/culture variety, timed lunch, verified offers, and grandparent-safe pacing.',
    mode: 'comfort',
    targetStops: 4,
  });

  // Build Plan B avoiding at least the first two anchor stops of Plan A so comparison is meaningful
  const avoidAnchorIds = planARaw.stops.slice(0, 2).map((s) => s.place.id);
  let planBRaw = buildSinglePlan(eligibilityChecks, request, {
    id: 'plan-b',
    label: 'Plan B · Alternate Route',
    subtitle: 'Distinct venue mix using verified offers',
    strategyNote:
      'Explores alternative venues prioritizing low-stress comfort and offer savings across 4 full stops.',
    mode: 'budget-discovery',
    avoidIds: avoidAnchorIds,
    targetStops: 4,
  });

  // If avoiding anchors left Plan B short (<4 stops), retry avoiding only the top anchor
  if (planBRaw.stops.length < 4) {
    planBRaw = buildSinglePlan(eligibilityChecks, request, {
      id: 'plan-b',
      label: 'Plan B · Alternate Route',
      subtitle: 'Distinct venue mix using verified offers',
      strategyNote:
        'Explores alternative venues prioritizing low-stress comfort and offer savings across 4 full stops.',
      mode: 'budget-discovery',
      avoidIds: planARaw.stops.slice(0, 1).map((s) => s.place.id),
      targetStops: 4,
    });
  }

  const planAAreas = new Set(planARaw.stops.map((s) => s.place.area)).size;
  const planBAreas = new Set(planBRaw.stops.map((s) => s.place.area)).size;
  const planA: PlanOption = {
    ...planARaw,
    subtitle: `${planARaw.walkingRating === 'low' ? 'Low walking' : 'Moderate walking'} · ${planAAreas} area${planAAreas > 1 ? 's' : ''} · ${planARaw.indoorCount}/${planARaw.stops.length} indoor`,
  };
  const planB: PlanOption = {
    ...planBRaw,
    subtitle: `${planBRaw.walkingRating === 'low' ? 'Low walking' : 'Moderate walking'} · ${planBAreas} area${planBAreas > 1 ? 's' : ''} · ${planBRaw.indoorCount}/${planBRaw.stops.length} indoor`,
  };

  // Decide winner transparently from real calculated scores
  const scorePlan = (p: PlanOption): number => {
    let s = 0;
    if (p.remainingBudgetPkr >= 0) s += 35;
    else s -= Math.abs(p.remainingBudgetPkr) / 50;
    s += Math.min(20, p.stops.length * 5);
    if (request.grandparentLowWalking) {
      s += (3 - p.walkingScore) * 18;
    } else {
      s += (3 - p.walkingScore) * 4;
    }
    s += Math.max(0, 20 - p.totalTravelMinutes * 0.2);
    s += Math.min(12, p.totalDiscountPkr / 120);
    if (p.indoorCount >= 3) s += 8;
    return s;
  };

  const scoreA = scorePlan(planA);
  const scoreB = scorePlan(planB);
  const recommendedPlanId: 'plan-a' | 'plan-b' = scoreA >= scoreB ? 'plan-a' : 'plan-b';
  const winner = recommendedPlanId === 'plan-a' ? planA : planB;
  const runnerUp = recommendedPlanId === 'plan-a' ? planB : planA;

  const costDiff = winner.totalCostPkr - runnerUp.totalCostPkr;
  const travelDiff = winner.totalTravelMinutes - runnerUp.totalTravelMinutes;
  const costClause =
    costDiff < 0
      ? `saves Rs ${Math.abs(costDiff).toLocaleString()} more`
      : costDiff > 0
        ? `costs Rs ${costDiff.toLocaleString()} more than ${runnerUp.id === 'plan-a' ? 'Plan A' : 'Plan B'}`
        : `costs the exact same`;
  const travelClause =
    travelDiff < 0
      ? `cuts travel time by ${Math.abs(travelDiff)} min (${winner.totalTravelMinutes} min vs ${runnerUp.totalTravelMinutes} min)`
      : travelDiff > 0
        ? `takes ${travelDiff} min longer in transit (${winner.totalTravelMinutes} min vs ${runnerUp.totalTravelMinutes} min)`
        : `keeps travel time equal at ${winner.totalTravelMinutes} min`;

  const winnerReason = `${winner.label} wins for your family: it ${travelClause}, keeps ${winner.indoorCount}/${winner.stops.length} stops indoor/rain-safe with ${winner.walkingRating} walking (${winner.walkingScore.toFixed(1)}/3), and ${costClause} while leaving Rs ${winner.remainingBudgetPkr.toLocaleString()} under your Rs ${request.totalBudgetPkr.toLocaleString()} cap (with Rs ${winner.totalDiscountPkr.toLocaleString()} in valid discounts).`;

  const comparisonRows: AgentRunResult['comparisonRows'] = [
    {
      metric: 'Total family cost',
      planAValue: `Rs ${planA.totalCostPkr.toLocaleString()}`,
      planBValue: `Rs ${planB.totalCostPkr.toLocaleString()}`,
      edge:
        planA.totalCostPkr < planB.totalCostPkr
          ? 'A'
          : planB.totalCostPkr < planA.totalCostPkr
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Remaining budget',
      planAValue: `Rs ${planA.remainingBudgetPkr.toLocaleString()}`,
      planBValue: `Rs ${planB.remainingBudgetPkr.toLocaleString()}`,
      edge:
        planA.remainingBudgetPkr > planB.remainingBudgetPkr
          ? 'A'
          : planB.remainingBudgetPkr > planA.remainingBudgetPkr
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Offer discounts applied',
      planAValue: `−Rs ${planA.totalDiscountPkr.toLocaleString()}`,
      planBValue: `−Rs ${planB.totalDiscountPkr.toLocaleString()}`,
      edge:
        planA.totalDiscountPkr > planB.totalDiscountPkr
          ? 'A'
          : planB.totalDiscountPkr > planA.totalDiscountPkr
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Travel time (family ride)',
      planAValue: `${planA.totalTravelMinutes} min (Rs ${planA.totalTravelCostPkr.toLocaleString()})`,
      planBValue: `${planB.totalTravelMinutes} min (Rs ${planB.totalTravelCostPkr.toLocaleString()})`,
      edge:
        planA.totalTravelMinutes < planB.totalTravelMinutes
          ? 'A'
          : planB.totalTravelMinutes < planA.totalTravelMinutes
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Walking load',
      planAValue: `${capitalize(planA.walkingRating)} (${planA.walkingScore.toFixed(1)}/3)`,
      planBValue: `${capitalize(planB.walkingRating)} (${planB.walkingScore.toFixed(1)}/3)`,
      edge:
        planA.walkingScore < planB.walkingScore
          ? 'A'
          : planB.walkingScore < planA.walkingScore
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Indoor / rain-safe stops',
      planAValue: `${planA.indoorCount} of ${planA.stops.length} stops`,
      planBValue: `${planB.indoorCount} of ${planB.stops.length} stops`,
      edge:
        planA.indoorCount > planB.indoorCount
          ? 'A'
          : planB.indoorCount > planA.indoorCount
            ? 'B'
            : 'Tie',
    },
    {
      metric: 'Schedule window',
      planAValue: `${formatTime12h(planA.stops[0]?.arrivalTime ?? request.startTime)} – ${formatTime12h(planA.endTime)}`,
      planBValue: `${formatTime12h(planB.stops[0]?.arrivalTime ?? request.startTime)} – ${formatTime12h(planB.endTime)}`,
      edge: 'Tie',
    },
  ];

  // Collect transparent rejected examples across categories
  const rejectedHighlights: RejectedOptionSummary[] = [];
  for (const r of rejected) {
    const first = r.rejectionReasons[0] ?? 'Filtered out';
    let category: RejectedOptionSummary['category'] = 'hours';
    if (first.toLowerCase().includes('walking')) category = 'walking';
    else if (first.toLowerCase().includes('young children')) category = 'child';
    else if (first.toLowerCase().includes('rain')) category = 'weather';
    rejectedHighlights.push({ place: r.place, reason: first, category });
  }

  // Add offer-rejected examples even if venue itself was eligible
  const offerExpiredChecks = eligibilityChecks.filter((c) => !c.offerEval.eligible);
  const validOfferCount = eligibilityChecks.filter((c) => c.offerEval.eligible).length;
  const expiredOffers = offerExpiredChecks.filter((c) => c.offerEval.reason.includes('expired'));
  const wrongDayOffers = offerExpiredChecks.filter((c) => c.offerEval.reason.includes('Valid on'));

  const safeKids = Math.min(request.youngChildren, Math.max(0, request.familySize - 1));
  const adults = request.familySize - safeKids;
  const vehicles = request.familySize > 5 ? '2 rides / HiAce van' : '1 family ride / car';

  const steps: AgentStepLog[] = [
    {
      stepNumber: 1,
      title: 'Understand needs and limits',
      romanUrduTag: 'Zarooratein samjhna',
      summary: `Family of ${request.familySize} (${adults} adults, ${safeKids} young kids) starting in ${request.startArea} at ${formatTime12h(request.startTime)} on ${request.dayOfWeek} with Rs ${request.totalBudgetPkr.toLocaleString()}.`,
      details: [
        request.grandparentLowWalking
          ? 'Grandparent low-walking limit ON: all high-walking venues excluded.'
          : 'No walking cap requested: medium and high-walking venues allowed.',
        request.youngChildren > 0
          ? `${request.youngChildren} young child(ren): child-unfriendly venues blocked and kid pricing applied.`
          : 'No young children count set: adult-only venues permitted.',
        `Food preference: ${request.foodPreference}. Interests: ${request.interests.join(', ')}.`,
      ],
      metrics: [
        { label: 'Budget cap', value: `Rs ${request.totalBudgetPkr.toLocaleString()}` },
        { label: 'Party', value: `${request.familySize} people` },
        { label: 'Start', value: formatTime12h(request.startTime) },
      ],
    },
    {
      stepNumber: 2,
      title: 'Check places & offer conditions',
      romanUrduTag: 'Jagahein aur offers jaanch',
      summary: `Scanned all ${places.length} demo Peshawar venues: ${eligible.length} eligible, ${rejected.length} rejected on constraints. Verified ${validOfferCount} active offers (${expiredOffers.length} expired, ${wrongDayOffers.length} wrong day).`,
      details: [
        ...rejectedHighlights.slice(0, 3).map((item) => `Rejected ${item.place.name} (${item.place.area}): ${item.reason}.`),
        ...expiredOffers.slice(0, 1).map((item) => `Offer skipped at ${item.place.name}: ${item.offerEval.reason}.`),
        ...wrongDayOffers.slice(0, 1).map((item) => `Offer skipped at ${item.place.name}: ${item.offerEval.reason}.`),
      ],
      metrics: [
        { label: 'Eligible', value: `${eligible.length}/${places.length}` },
        { label: 'Rejected', value: `${rejected.length}` },
        { label: 'Valid offers', value: `${validOfferCount}` },
      ],
    },
    {
      stepNumber: 3,
      title: 'Estimate travel & family costs',
      romanUrduTag: 'Safar aur bill hisaab',
      summary: `Calculated area-to-area ride durations and fares for ${vehicles}, plus adult + child ticket pricing and offer minimums.`,
      details: [
        `Plan A travel: ${planA.totalTravelMinutes} min across ${planA.stops.length} legs for Rs ${planA.totalTravelCostPkr.toLocaleString()}.`,
        `Plan B travel: ${planB.totalTravelMinutes} min across ${planB.stops.length} legs for Rs ${planB.totalTravelCostPkr.toLocaleString()}.`,
        `Discounts verified before subtracting: Plan A saves Rs ${planA.totalDiscountPkr.toLocaleString()}, Plan B saves Rs ${planB.totalDiscountPkr.toLocaleString()}.`,
      ],
      metrics: [
        { label: 'Plan A ride', value: `Rs ${planA.totalTravelCostPkr.toLocaleString()}` },
        { label: 'Plan B ride', value: `Rs ${planB.totalTravelCostPkr.toLocaleString()}` },
        { label: 'Transport', value: request.familySize > 5 ? '2 rides' : '1 ride' },
      ],
    },
    {
      stepNumber: 4,
      title: 'Compare two complete timed plans',
      romanUrduTag: 'Do mansoobon ka muqabla',
      summary: `Built Plan A (${planA.stops.length} stops, Rs ${planA.totalCostPkr.toLocaleString()}) and Plan B (${planB.stops.length} stops, Rs ${planB.totalCostPkr.toLocaleString()}). Recommended: ${winner.label}.`,
      details: [
        winnerReason,
        ...winner.compromises.map((c) => `Compromise noted: ${c}`),
      ],
      metrics: [
        { label: 'Plan A', value: `Rs ${planA.totalCostPkr.toLocaleString()}` },
        { label: 'Plan B', value: `Rs ${planB.totalCostPkr.toLocaleString()}` },
        { label: 'Winner', value: recommendedPlanId === 'plan-a' ? 'Plan A' : 'Plan B' },
      ],
    },
    {
      stepNumber: 5,
      title: 'Ask approval before mock booking',
      romanUrduTag: 'Manzoori zaroori hai',
      summary: `Waiting for your confirmation to lock in ${winner.label} as an in-app mock booking. No real payment or external API call happens.`,
      details: [
        'You can inspect either Plan A or Plan B, review offer exclusion rules, or trigger the Rain + Early Closure replan below.',
      ],
      metrics: [
        { label: 'Action', value: 'Needs approval' },
        { label: 'Mode', value: 'Mock only' },
      ],
    },
  ];

  return {
    request,
    steps,
    eligibilityChecks,
    eligibleCount: eligible.length,
    rejectedCount: rejected.length,
    rejectedHighlights,
    planA,
    planB,
    recommendedPlanId,
    winnerReason,
    comparisonRows,
    generatedAt: new Date().toISOString(),
  };
}

export function replanForRainAndClosure(
  request: FamilyRequest,
  beforePlan: PlanOption,
  places: Place[] = PESHAWAR_PLACES
): ReplanComparison {
  // Keep Stop 1 as already completed/valid so we demonstrate realistic mid-day replanning.
  const keepCount = Math.min(1, Math.max(0, beforePlan.stops.length - 2));
  const keptRaw = beforePlan.stops.slice(0, keepCount);
  const keptStops: ItineraryStop[] = keptRaw.map((s) => ({
    ...s,
    status: 'completed',
    statusNote: 'Completed before weather shift — kept in plan',
  }));

  const remainingBefore = beforePlan.stops.slice(keepCount);
  const earlyClosedStop = remainingBefore[0];
  const triggerTime = keptStops.length > 0 ? keptStops[keptStops.length - 1].departureTime : request.startTime;
  const triggerArea: Area = keptStops.length > 0 ? keptStops[keptStops.length - 1].place.area : request.startArea;
  const spentBeforeTriggerPkr = keptStops.reduce((sum, s) => sum + s.netStopCostPkr + s.travelFromPrev.costPkr, 0);
  const remainingBudgetAtTriggerPkr = request.totalBudgetPkr - spentBeforeTriggerPkr;

  const removedStops: ReplanComparison['removedStops'] = remainingBefore.map((stop, idx) => {
    let reason = 'Replaced to optimize indoor route & timing';
    if (idx === 0) {
      reason = 'Next venue closed early (simulated alert)';
    } else if (!stop.place.rainSafe) {
      reason = 'Outdoor / exposed stop unsafe in heavy rain';
    }
    return {
      stop: { ...stop, status: 'replaced', statusNote: reason },
      reason,
    };
  });

  // Excluded IDs: the early-closed venue and any already kept venues.
  const excludedIds = [
    ...(earlyClosedStop ? [earlyClosedStop.place.id] : []),
    ...keptStops.map((s) => s.place.id),
  ];

  // Re-evaluate all places with rainActive = true and starting from triggerTime.
  const replanChecks = evaluatePlaces(places, request, {
    rainActive: true,
    earliestStartMin: timeToMinutes(triggerTime),
    excludedIds,
  });

  const rainSafeRemainingCount = replanChecks.filter((c) => c.eligible).length;
  const desiredTotalStops = Math.max(4, beforePlan.stops.length);

  const afterPlan = buildSinglePlan(replanChecks, request, {
    id: beforePlan.id,
    label: `${beforePlan.label} (Replanned)`,
    subtitle: 'Rain-safe afternoon rebuilt within remaining budget & time',
    strategyNote: `Kept ${keptStops.length} completed stop(s) and rebuilt remaining afternoon stops using indoor/covered venues open after ${formatTime12h(triggerTime)}.`,
    mode: 'comfort',
    avoidIds: earlyClosedStop ? [earlyClosedStop.place.id] : [],
    targetStops: desiredTotalStops,
    startArea: triggerArea,
    startTimeMin: timeToMinutes(triggerTime),
    budgetLimitPkr: request.totalBudgetPkr,
    startingSpendPkr: spentBeforeTriggerPkr,
    initialStops: keptStops,
    rainActive: true,
  });

  const beforeRemainingIds = new Set(remainingBefore.map((s) => s.place.id));
  const afterIds = new Set(afterPlan.stops.map((s) => s.place.id));

  // Re-classify stops in afterPlan accurately: completed (stop 1), kept (was indoor & retained), or newly added.
  const taggedAfterStops: ItineraryStop[] = afterPlan.stops.map((s, idx) => {
    if (idx < keepCount) {
      return {
        ...s,
        status: 'completed',
        statusNote: 'Completed before weather shift — kept in plan',
      };
    }
    if (beforeRemainingIds.has(s.place.id)) {
      const orig = remainingBefore.find((b) => b.place.id === s.place.id);
      const timeChanged = orig && (orig.arrivalTime !== s.arrivalTime || orig.departureTime !== s.departureTime);
      return {
        ...s,
        status: 'kept',
        statusNote: timeChanged
          ? `Still-valid indoor venue — shifted from ${formatTime12h(orig.arrivalTime)} to ${formatTime12h(s.arrivalTime)}`
          : 'Still-valid indoor venue — kept unchanged',
      };
    }
    return {
      ...s,
      status: 'added',
      statusNote: 'Added as rain-safe, open replacement',
    };
  });

  const finalAfterPlan: PlanOption = {
    ...afterPlan,
    stops: taggedAfterStops,
  };

  // Truly removed stops: in beforePlan.remainingBefore and NOT in afterPlan
  const trueRemovedStops: ReplanComparison['removedStops'] = remainingBefore
    .filter((stop) => !afterIds.has(stop.place.id))
    .map((stop) => {
      let reason = 'Swapped for tighter rain-safe route & budget fit';
      if (earlyClosedStop && stop.place.id === earlyClosedStop.place.id) {
        reason = 'Next venue closed early (simulated alert)';
      } else if (!stop.place.rainSafe) {
        reason = 'Outdoor / exposed stop unsafe in heavy rain';
      }
      return {
        stop: { ...stop, status: 'replaced', statusNote: reason },
        reason,
      };
    });

  const allKeptStops = taggedAfterStops.filter((s) => s.status === 'completed' || s.status === 'kept');
  const addedStops = taggedAfterStops.filter((s) => s.status === 'added');
  const costDeltaPkr = finalAfterPlan.totalCostPkr - beforePlan.totalCostPkr;
  const travelTimeDeltaMin = finalAfterPlan.totalTravelMinutes - beforePlan.totalTravelMinutes;

  const replanSummary = `Rain started at ${formatTime12h(triggerTime)} and ${earlyClosedStop?.place.name ?? 'the next stop'} closed early. Kept ${allKeptStops.length} valid stop(s), removed ${trueRemovedStops.length} affected stop(s), and added ${addedStops.length} rain-safe replacement(s). New total is Rs ${finalAfterPlan.totalCostPkr.toLocaleString()} (${costDeltaPkr === 0 ? 'same cost' : costDeltaPkr < 0 ? `Rs ${Math.abs(costDeltaPkr).toLocaleString()} cheaper` : `Rs ${costDeltaPkr.toLocaleString()} more`}) with Rs ${finalAfterPlan.remainingBudgetPkr.toLocaleString()} remaining.`;

  const replanSteps: AgentStepLog[] = [
    {
      stepNumber: 6,
      title: 'Replan: Rain starts + next venue closes early',
      romanUrduTag: 'Mausam badal gaya — replan!',
      summary: replanSummary,
      details: [
        ...allKeptStops.map((s) => `Kept (${s.status}): ${s.place.name} at ${formatTime12h(s.arrivalTime)}–${formatTime12h(s.departureTime)}.`),
        ...trueRemovedStops.map((r) => `Removed: ${r.stop.place.name} — ${r.reason}.`),
        `${rainSafeRemainingCount} rain-safe venues open after ${formatTime12h(triggerTime)} within Rs ${remainingBudgetAtTriggerPkr.toLocaleString()} remaining at trigger.`,
        ...addedStops.map((a) => `Added: ${a.place.name} (${a.place.area}) at ${formatTime12h(a.arrivalTime)}–${formatTime12h(a.departureTime)}, net Rs ${a.netStopCostPkr.toLocaleString()} + Rs ${a.travelFromPrev.costPkr.toLocaleString()} ride.`),
      ],
      metrics: [
        { label: 'Kept', value: `${allKeptStops.length} stops` },
        { label: 'Swapped', value: `${addedStops.length} new` },
        { label: 'New total', value: `Rs ${finalAfterPlan.totalCostPkr.toLocaleString()}` },
      ],
    },
  ];

  return {
    triggerTitle: 'Rain starts + next venue closes early',
    triggerDescription: `Simulated mid-day alert right after Stop 1 (${formatTime12h(triggerTime)}): rain begins and ${earlyClosedStop?.place.name ?? 'next stop'} announces early closure.`,
    triggerTime,
    earlyClosedStopName: earlyClosedStop?.place.name ?? 'Next venue',
    keptStops: allKeptStops,
    removedStops: trueRemovedStops,
    addedStops,
    beforePlan,
    afterPlan: finalAfterPlan,
    costDeltaPkr,
    travelTimeDeltaMin,
    replanSteps,
    spentBeforeTriggerPkr,
    remainingBudgetAtTriggerPkr,
    replanSummary,
  };
}

export function createMockBooking(plan: PlanOption, request: FamilyRequest): MockBookingRecord {
  const codeNumber = (plan.totalCostPkr % 8999) + 1000;
  return {
    referenceCode: `PKW-DEMO-${codeNumber}`,
    planLabel: plan.label,
    bookedAt: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }),
    familySize: request.familySize,
    totalCostPkr: plan.totalCostPkr,
    remainingBudgetPkr: plan.remainingBudgetPkr,
    stops: plan.stops.map((s) => ({
      name: s.place.name,
      area: s.place.area,
      timeWindow: `${formatTime12h(s.arrivalTime)} – ${formatTime12h(s.departureTime)}`,
      netCostPkr: s.netStopCostPkr,
      offerRuleToMention: s.offerApplied.eligible
        ? `${s.place.offer.title}: ${s.offerApplied.reason}`
        : `Standard rate (${s.offerApplied.reason})`,
    })),
    disclaimer: 'Mock booking stored inside browser memory only. No real reservation, SMS, or payment was sent.',
  };
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
