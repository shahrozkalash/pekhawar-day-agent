import { estimateTravel } from '../data/peshawarPlaces';
import type {
  AgentRunResult,
  FamilyRequest,
  ItineraryStop,
  MockBookingRecord,
  PlanOption,
  ReplanComparison,
} from '../types/agent';
import { formatTime12h, timeToMinutes } from './dayAgent';

export type CheckStatus = 'pass' | 'fail' | 'pending';

export interface VerificationCheck {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface VerificationReport {
  checks: VerificationCheck[];
  passCount: number;
  failCount: number;
  pendingCount: number;
  totalCount: number;
}

function checkPlanMath(plan: PlanOption, budgetPkr: number): boolean {
  const sumAct = plan.stops.reduce((s, x) => s + x.familyBaseCostPkr, 0);
  const sumDisc = plan.stops.reduce((s, x) => s + x.offerApplied.discountPkr, 0);
  const sumTravel = plan.stops.reduce((s, x) => s + x.travelFromPrev.costPkr, 0);
  const sumTravelMin = plan.stops.reduce((s, x) => s + x.travelFromPrev.minutes, 0);
  return (
    plan.totalActivityCostPkr === sumAct &&
    plan.totalDiscountPkr === sumDisc &&
    plan.totalTravelCostPkr === sumTravel &&
    plan.totalTravelMinutes === sumTravelMin &&
    plan.totalCostPkr === sumAct - sumDisc + sumTravel &&
    plan.remainingBudgetPkr === budgetPkr - plan.totalCostPkr
  );
}

function checkOpeningHours(stops: ItineraryStop[]): { ok: boolean; detail: string } {
  for (const s of stops) {
    const arr = timeToMinutes(s.arrivalTime);
    const dep = timeToMinutes(s.departureTime);
    const open = timeToMinutes(s.place.openTime);
    const close = timeToMinutes(s.place.closeTime);
    if (arr < open || dep > close || dep <= arr) {
      return {
        ok: false,
        detail: `${s.place.name} scheduled ${formatTime12h(s.arrivalTime)}–${formatTime12h(s.departureTime)} outside ${formatTime12h(s.place.openTime)}–${formatTime12h(s.place.closeTime)}`,
      };
    }
  }
  return {
    ok: true,
    detail: `All ${stops.length} stops fit within venue opening/closing hours`,
  };
}

export function evaluateVerificationChecks(params: {
  request: FamilyRequest;
  runResult: AgentRunResult;
  replan: ReplanComparison | null;
  booking: MockBookingRecord | null;
  approvalOccurredBeforeBooking: boolean;
  startArea?: string;
}): VerificationReport {
  const { request, runResult, replan, booking, approvalOccurredBeforeBooking } = params;
  const { planA, planB } = runResult;
  const checks: VerificationCheck[] = [];

  // 1. At least 4 stops in each plan
  const fourStopsOk = planA.stops.length >= 4 && planB.stops.length >= 4;
  checks.push({
    id: 'min-stops',
    label: 'At least 4 stops in each plan',
    status: fourStopsOk ? 'pass' : 'fail',
    detail: `Plan A: ${planA.stops.length} stops · Plan B: ${planB.stops.length} stops`,
  });

  // 2. Both plans within budget
  const budgetOk =
    planA.totalCostPkr <= request.totalBudgetPkr &&
    planB.totalCostPkr <= request.totalBudgetPkr &&
    checkPlanMath(planA, request.totalBudgetPkr) &&
    checkPlanMath(planB, request.totalBudgetPkr);
  checks.push({
    id: 'within-budget',
    label: `Both plans within Rs ${request.totalBudgetPkr.toLocaleString()}`,
    status: budgetOk ? 'pass' : 'fail',
    detail: `Plan A: Rs ${planA.totalCostPkr.toLocaleString()} · Plan B: Rs ${planB.totalCostPkr.toLocaleString()} (exact sum verified)`,
  });

  // 3. Opening hours respected across active plans
  const allActiveStops = [
    ...planA.stops,
    ...planB.stops,
    ...(replan ? replan.afterPlan.stops : []),
  ];
  const hoursCheck = checkOpeningHours(allActiveStops);
  checks.push({
    id: 'opening-hours',
    label: 'Opening hours respected',
    status: hoursCheck.ok ? 'pass' : 'fail',
    detail: hoursCheck.ok
      ? `Checked ${allActiveStops.length} scheduled stops across active plan(s); all within open–close hours`
      : hoursCheck.detail,
  });

  // 4. Low walking for grandparent
  if (!request.grandparentLowWalking) {
    checks.push({
      id: 'grandparent-walking',
      label: 'Grandparent walking limit',
      status: 'pass',
      detail: 'No walking cap enabled in current family profile',
    });
  } else {
    const offending = allActiveStops.find((s) => s.place.walkingLevel === 'high');
    checks.push({
      id: 'grandparent-walking',
      label: 'No high-walking stops for grandparent',
      status: offending ? 'fail' : 'pass',
      detail: offending
        ? `${offending.place.name} has high walking level`
        : `Plan A: ${planA.walkingRating} (${planA.walkingScore.toFixed(1)}/3) · Plan B: ${planB.walkingRating} (${planB.walkingScore.toFixed(1)}/3)`,
    });
  }

  // 5. Child-friendly stops
  if (request.youngChildren <= 0) {
    checks.push({
      id: 'child-friendly',
      label: 'Child-friendly stops',
      status: 'pass',
      detail: 'No young children listed in current family profile',
    });
  } else {
    const nonKid = allActiveStops.find((s) => !s.place.childFriendly);
    checks.push({
      id: 'child-friendly',
      label: 'Child-friendly stops',
      status: nonKid ? 'fail' : 'pass',
      detail: nonKid
        ? `${nonKid.place.name} is not child-friendly`
        : `All scheduled stops are child-friendly for ${request.youngChildren} young child(ren)`,
    });
  }

  // 6. Two plans compared with a recommendation
  const aIds = new Set(planA.stops.map((s) => s.place.id));
  const differsCount = planB.stops.filter((s) => !aIds.has(s.place.id)).length;
  const compareOk =
    differsCount > 0 &&
    runResult.comparisonRows.length >= 5 &&
    (runResult.recommendedPlanId === 'plan-a' || runResult.recommendedPlanId === 'plan-b') &&
    runResult.winnerReason.trim().length > 10;
  checks.push({
    id: 'comparison-rec',
    label: 'Two plans compared with recommendation',
    status: compareOk ? 'pass' : 'fail',
    detail: `${runResult.comparisonRows.length} metrics compared · ${differsCount} unique venue(s) in Plan B · Winner: ${runResult.recommendedPlanId === 'plan-a' ? 'Plan A' : 'Plan B'}`,
  });

  // 7. Approval required before mock booking
  const approvalOk = Boolean(booking) && approvalOccurredBeforeBooking;
  checks.push({
    id: 'approval-gate',
    label: 'Approval required before mock booking',
    status: booking ? (approvalOk ? 'pass' : 'fail') : 'pending',
    detail: booking
      ? `Approved explicitly before mock booking ${booking.referenceCode} (${booking.planLabel})`
      : 'Waiting for user to approve a plan before creating a mock booking',
  });

  // 8–13 require replan
  if (!replan) {
    const pendingMsg = 'Run replan or "Run Category 4 test" to compute';
    checks.push(
      { id: 'replan-kept', label: 'Replan kept completed / still-valid stops', status: 'pending', detail: pendingMsg },
      { id: 'replan-removed-gone', label: 'Removed venue is gone from replan', status: 'pending', detail: pendingMsg },
      { id: 'replan-added-indoor', label: 'Added stop is indoor (rain-safe)', status: 'pending', detail: pendingMsg },
      { id: 'replan-no-overlap', label: 'No overlapping stop times after replan', status: 'pending', detail: pendingMsg },
      { id: 'replan-kept-times-match', label: 'Kept-stop times in summary match after-plan cards', status: 'pending', detail: pendingMsg },
      { id: 'replan-budget-rem', label: 'New total within budget with remaining shown', status: 'pending', detail: pendingMsg }
    );
  } else {
    const afterStops = replan.afterPlan.stops;
    const afterIdSet = new Set(afterStops.map((s) => s.place.id));

    // 8. Replan kept completed / still-valid stops
    const firstMatches =
      replan.beforePlan.stops.length > 0 &&
      afterStops.length > 0 &&
      replan.beforePlan.stops[0].place.id === afterStops[0].place.id &&
      afterStops[0].status === 'completed';
    const allKeptPresent = replan.keptStops.every((k) => afterIdSet.has(k.place.id));
    checks.push({
      id: 'replan-kept',
      label: 'Replan kept completed / still-valid stops',
      status: firstMatches && allKeptPresent && replan.keptStops.length >= 1 ? 'pass' : 'fail',
      detail: `${replan.keptStops.length} kept (${replan.keptStops.map((k) => k.place.name).join(', ')})`,
    });

    // 9. Removed venue is gone
    const leaked = replan.removedStops.find((r) => afterIdSet.has(r.stop.place.id));
    const earlyClosedStillPresent = afterStops.some(
      (s) => s.place.name === replan.earlyClosedStopName
    );
    checks.push({
      id: 'replan-removed-gone',
      label: 'Removed venue is gone from replan',
      status: !leaked && !earlyClosedStillPresent && replan.removedStops.length >= 1 ? 'pass' : 'fail',
      detail:
        leaked || earlyClosedStillPresent
          ? `Conflict: ${replan.earlyClosedStopName} still appears in replanned stops`
          : `${replan.removedStops.length} removed venue(s) absent from after-plan (${replan.earlyClosedStopName} excluded)`,
    });

    // 10. Added stop is indoor / rain-safe
    const outdoorAdded = replan.addedStops.find((a) => !a.place.rainSafe || a.place.setting === 'outdoor');
    checks.push({
      id: 'replan-added-indoor',
      label: 'Added stop is indoor (rain-safe)',
      status: replan.addedStops.length >= 1 && !outdoorAdded ? 'pass' : 'fail',
      detail: outdoorAdded
        ? `${outdoorAdded.place.name} is ${outdoorAdded.place.setting}`
        : `${replan.addedStops.length} added stop(s) all indoor/rain-safe (${replan.addedStops.map((a) => a.place.name).join(', ')})`,
    });

    // 11. No overlapping stop times + real travel gap respected after replan
    let overlapDetail = '';
    for (let i = 0; i < afterStops.length; i += 1) {
      const curr = afterStops[i];
      const arr = timeToMinutes(curr.arrivalTime);
      const dep = timeToMinutes(curr.departureTime);
      if (dep <= arr) {
        overlapDetail = `${curr.place.name} ends before it starts`;
        break;
      }
      if (i > 0) {
        const prev = afterStops[i - 1];
        const prevDep = timeToMinutes(prev.departureTime);
        const leg = estimateTravel(prev.place.area, curr.place.area, request.familySize);
        if (arr < prevDep) {
          overlapDetail = `${curr.place.name} (${formatTime12h(curr.arrivalTime)}) overlaps ${prev.place.name} (ends ${formatTime12h(prev.departureTime)})`;
          break;
        }
        if (arr < prevDep + leg.minutes) {
          overlapDetail = `${curr.place.name} arrives before ${leg.minutes}m travel from ${prev.place.area}`;
          break;
        }
      }
    }
    checks.push({
      id: 'replan-no-overlap',
      label: 'No overlapping stop times after replan',
      status: overlapDetail ? 'fail' : 'pass',
      detail: overlapDetail
        ? overlapDetail
        : `All ${afterStops.length} stops run in order with travel time respected between every stop`,
    });

    // 12. Kept-stop times in summary match after-plan cards
    let mismatchMsg = '';
    for (const kept of replan.keptStops) {
      const card = afterStops.find((s) => s.place.id === kept.place.id);
      if (!card) {
        mismatchMsg = `${kept.place.name} missing from after-plan`;
        break;
      }
      if (card.arrivalTime !== kept.arrivalTime || card.departureTime !== kept.departureTime) {
        mismatchMsg = `${kept.place.name} summary ${kept.arrivalTime}–${kept.departureTime} ≠ card ${card.arrivalTime}–${card.departureTime}`;
        break;
      }
    }
    checks.push({
      id: 'replan-kept-times-match',
      label: 'Kept-stop times in summary match after-plan cards',
      status: mismatchMsg ? 'fail' : 'pass',
      detail: mismatchMsg
        ? mismatchMsg
        : replan.keptStops
            .map((k) => `${k.place.name}: ${formatTime12h(k.arrivalTime)}–${formatTime12h(k.departureTime)}`)
            .join(' · '),
    });

    // 13. New total within budget with remaining money shown
    const afterMathOk =
      checkPlanMath(replan.afterPlan, request.totalBudgetPkr) &&
      replan.afterPlan.totalCostPkr <= request.totalBudgetPkr &&
      replan.afterPlan.remainingBudgetPkr >= 0;
    checks.push({
      id: 'replan-budget-rem',
      label: 'New total within budget with remaining shown',
      status: afterMathOk ? 'pass' : 'fail',
      detail: `New total Rs ${replan.afterPlan.totalCostPkr.toLocaleString()} + remaining Rs ${replan.afterPlan.remainingBudgetPkr.toLocaleString()} = Rs ${request.totalBudgetPkr.toLocaleString()}`,
    });
  }

  // 14. Offer conditions respected (expired / wrong-day / min-spend never applied)
  let offerViolation = '';
  let expiredBlocked = 0;
  let wrongDayBlocked = 0;
  let minSpendBlocked = 0;
  let appliedValid = 0;

  for (const check of runResult.eligibilityChecks) {
    const { place, familyBaseCostPkr, offerEval } = check;
    const isExpired = request.planDate > place.offer.expiryDate;
    const isWrongDay = !place.offer.validDays.includes(request.dayOfWeek);
    const isBelowMin = familyBaseCostPkr < place.offer.minSpendPkr;

    if (isExpired) {
      if (offerEval.eligible || offerEval.discountPkr > 0) {
        offerViolation = `Expired offer applied at ${place.name}`;
        break;
      }
      expiredBlocked += 1;
    } else if (isWrongDay) {
      if (offerEval.eligible || offerEval.discountPkr > 0) {
        offerViolation = `Wrong-day offer applied at ${place.name}`;
        break;
      }
      wrongDayBlocked += 1;
    } else if (isBelowMin) {
      if (offerEval.eligible || offerEval.discountPkr > 0) {
        offerViolation = `Below-min-spend offer applied at ${place.name}`;
        break;
      }
      minSpendBlocked += 1;
    } else if (offerEval.eligible) {
      const expected =
        place.offer.discountType === 'percent'
          ? Math.min(Math.round((familyBaseCostPkr * place.offer.discountValue) / 100), familyBaseCostPkr)
          : Math.min(place.offer.discountValue, familyBaseCostPkr);
      if (offerEval.discountPkr !== expected) {
        offerViolation = `Discount math mismatch at ${place.name}`;
        break;
      }
      appliedValid += 1;
    }
  }

  checks.push({
    id: 'offer-conditions',
    label: 'Offer conditions respected (expired / day / min spend)',
    status: offerViolation ? 'fail' : 'pass',
    detail: offerViolation
      ? offerViolation
      : `Blocked ${expiredBlocked} expired, ${wrongDayBlocked} wrong-day, ${minSpendBlocked} below-minimum · ${appliedValid} valid offers verified`,
  });

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const pendingCount = checks.filter((c) => c.status === 'pending').length;

  return {
    checks,
    passCount,
    failCount,
    pendingCount,
    totalCount: checks.length,
  };
}
