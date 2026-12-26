import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FAMILY_REQUEST,
  calculateFamilyBaseCost,
  createMockBooking,
  evaluateOffer,
  replanForRainAndClosure,
  runDayAgent,
  timeToMinutes,
} from './dayAgent';
import { buildDecisionSummary } from './decisionSummary';
import { parseRomanUrduInput } from './romanUrduParser';
import { evaluateVerificationChecks } from './verification';
import { PESHAWAR_PLACES } from '../data/peshawarPlaces';

test('mock dataset has exactly 30 places covering all 6 areas and 6 types', () => {
  assert.equal(PESHAWAR_PLACES.length, 30);
  const areas = new Set(PESHAWAR_PLACES.map((p) => p.area));
  const types = new Set(PESHAWAR_PLACES.map((p) => p.type));
  assert.equal(areas.size, 6);
  assert.equal(types.size, 6);
  for (const place of PESHAWAR_PLACES) {
    assert.equal(place.isMockData, true);
    assert.ok(place.offer.excludedItems.length > 0);
    assert.ok(place.offer.validDays.length > 0);
  }
});

test('offer rules reject expired offers and wrong-day offers accurately', () => {
  const expiredPlace = PESHAWAR_PLACES.find((p) => p.id === 'old-5')!;
  const expiredCost = calculateFamilyBaseCost(expiredPlace, DEFAULT_FAMILY_REQUEST);
  const expiredEval = evaluateOffer(expiredPlace, expiredCost, DEFAULT_FAMILY_REQUEST);
  assert.equal(expiredEval.eligible, false);
  assert.equal(expiredEval.discountPkr, 0);
  assert.match(expiredEval.reason, /expired/i);

  const weekdayPlace = PESHAWAR_PLACES.find((p) => p.id === 'war-4')!; // Mon-Fri only
  const saturdayCost = calculateFamilyBaseCost(weekdayPlace, DEFAULT_FAMILY_REQUEST);
  const saturdayEval = evaluateOffer(weekdayPlace, saturdayCost, DEFAULT_FAMILY_REQUEST);
  assert.equal(saturdayEval.eligible, false);
  assert.equal(saturdayEval.discountPkr, 0);
  assert.match(saturdayEval.reason, /not Sat/i);

  const mondayEval = evaluateOffer(weekdayPlace, saturdayCost, {
    ...DEFAULT_FAMILY_REQUEST,
    dayOfWeek: 'Mon',
  });
  assert.equal(mondayEval.eligible, true);
  assert.ok(mondayEval.discountPkr > 0);
});

test('default test case builds two complete plans with real math inside Rs 8,000', () => {
  const result = runDayAgent(DEFAULT_FAMILY_REQUEST);

  assert.equal(result.steps.length, 5);
  assert.ok(result.planA.stops.length >= 4, 'Plan A must have at least 4 stops');
  assert.ok(result.planB.stops.length >= 4, 'Plan B must have at least 4 stops');

  for (const plan of [result.planA, result.planB]) {
    const sumActivity = plan.stops.reduce((s, x) => s + x.familyBaseCostPkr, 0);
    const sumDiscount = plan.stops.reduce((s, x) => s + x.offerApplied.discountPkr, 0);
    const sumTravel = plan.stops.reduce((s, x) => s + x.travelFromPrev.costPkr, 0);
    assert.equal(plan.totalActivityCostPkr, sumActivity);
    assert.equal(plan.totalDiscountPkr, sumDiscount);
    assert.equal(plan.totalTravelCostPkr, sumTravel);
    assert.equal(plan.totalCostPkr, sumActivity - sumDiscount + sumTravel);
    assert.equal(plan.remainingBudgetPkr, DEFAULT_FAMILY_REQUEST.totalBudgetPkr - plan.totalCostPkr);
    assert.ok(plan.totalCostPkr <= DEFAULT_FAMILY_REQUEST.totalBudgetPkr, `${plan.label} exceeded budget`);

    // Respect grandparent low walking & child friendly
    for (const stop of plan.stops) {
      assert.notEqual(stop.place.walkingLevel, 'high');
      assert.equal(stop.place.childFriendly, true);
      assert.ok(timeToMinutes(stop.arrivalTime) >= timeToMinutes(stop.place.openTime));
      assert.ok(timeToMinutes(stop.departureTime) <= timeToMinutes(stop.place.closeTime));
    }
  }
});

test('rain + early closure replan keeps stop 1, replaces closed venue, and rebuilds rain-safe afternoon', () => {
  const run = runDayAgent(DEFAULT_FAMILY_REQUEST);
  const before = run.recommendedPlanId === 'plan-a' ? run.planA : run.planB;
  const replan = replanForRainAndClosure(DEFAULT_FAMILY_REQUEST, before);

  assert.ok(replan.keptStops.length >= 1);
  assert.equal(replan.keptStops[0].place.id, before.stops[0].place.id);
  assert.equal(replan.keptStops[0].status, 'completed');

  // Early-closed stop must NOT appear in afterPlan
  const earlyClosedId = before.stops[1].place.id;
  assert.equal(replan.afterPlan.stops.some((s) => s.place.id === earlyClosedId), false);

  // No overlap between removedStops and addedStops
  const removedIds = new Set(replan.removedStops.map((r) => r.stop.place.id));
  for (const added of replan.addedStops) {
    assert.equal(removedIds.has(added.place.id), false);
    assert.equal(added.place.rainSafe, true, `${added.place.name} must be rain-safe`);
  }
  assert.ok(replan.addedStops.length >= 1);

  // Real delta math
  assert.equal(replan.costDeltaPkr, replan.afterPlan.totalCostPkr - replan.beforePlan.totalCostPkr);
  assert.equal(
    replan.afterPlan.totalCostPkr + replan.afterPlan.remainingBudgetPkr,
    DEFAULT_FAMILY_REQUEST.totalBudgetPkr
  );
  assert.ok(replan.afterPlan.totalCostPkr <= DEFAULT_FAMILY_REQUEST.totalBudgetPkr);
});

test('mock booking record captures exact plan totals and offer rules', () => {
  const run = runDayAgent(DEFAULT_FAMILY_REQUEST);
  const chosen = run.recommendedPlanId === 'plan-a' ? run.planA : run.planB;
  const booking = createMockBooking(chosen, DEFAULT_FAMILY_REQUEST);
  assert.match(booking.referenceCode, /^PKW-DEMO-/);
  assert.equal(booking.totalCostPkr, chosen.totalCostPkr);
  assert.equal(booking.stops.length, chosen.stops.length);
});

test('all 14 computed verification checks pass for the full Category 4 end-to-end test', () => {
  const run = runDayAgent(DEFAULT_FAMILY_REQUEST);
  const chosen = run.recommendedPlanId === 'plan-a' ? run.planA : run.planB;
  const booking = createMockBooking(chosen, DEFAULT_FAMILY_REQUEST);
  const replan = replanForRainAndClosure(DEFAULT_FAMILY_REQUEST, chosen);

  const report = evaluateVerificationChecks({
    request: DEFAULT_FAMILY_REQUEST,
    runResult: run,
    replan,
    booking,
    approvalOccurredBeforeBooking: true,
  });

  assert.equal(report.totalCount, 14);
  assert.equal(report.failCount, 0, JSON.stringify(report.checks.filter((c) => c.status !== 'pass'), null, 2));
  assert.equal(report.pendingCount, 0);
  assert.equal(report.passCount, 14);
});

test('Roman Urdu local parser parses prompt examples accurately and reports unrecognized text honestly', () => {
  const ex1 = parseRomanUrduInput(
    '5 log, 8000 budget, bachay hain, dada zyada chal nahi sakte',
    DEFAULT_FAMILY_REQUEST
  );
  assert.equal(ex1.nextRequest.familySize, 5);
  assert.equal(ex1.nextRequest.totalBudgetPkr, 8000);
  assert.equal(ex1.nextRequest.youngChildren, 2);
  assert.equal(ex1.nextRequest.grandparentLowWalking, true);
  assert.equal(ex1.unrecognizedParts.length, 0);
  assert.ok(ex1.warnings.some((w) => /exact count/i.test(w)));

  const ex2 = parseRomanUrduInput(
    '4 log, 6000 budget, Hayatabad se 11 bajay, khana aur park',
    DEFAULT_FAMILY_REQUEST
  );
  assert.equal(ex2.nextRequest.familySize, 4);
  assert.equal(ex2.nextRequest.totalBudgetPkr, 6000);
  assert.equal(ex2.nextRequest.startArea, 'Hayatabad');
  assert.equal(ex2.nextRequest.startTime, '11:00');
  assert.deepEqual(ex2.nextRequest.interests, ['park', 'food']);
  assert.equal(ex2.unrecognizedParts.length, 0);

  const partial = parseRomanUrduInput(
    '4 log, 5500 budget, University Town se 12 bajay, shopping aur biryani spot',
    DEFAULT_FAMILY_REQUEST
  );
  assert.equal(partial.nextRequest.familySize, 4);
  assert.equal(partial.nextRequest.totalBudgetPkr, 5500);
  assert.equal(partial.nextRequest.startArea, 'University Town');
  assert.equal(partial.nextRequest.startTime, '12:00');
  assert.deepEqual(partial.nextRequest.interests, ['shopping']);
  assert.ok(partial.unrecognizedParts.some((u) => /biryani/i.test(u)));
});

test('decision summary computes winner, rejected venues, blocked offers, and replan changes directly from mock data', () => {
  const run = runDayAgent(DEFAULT_FAMILY_REQUEST);
  const chosen = run.recommendedPlanId === 'plan-a' ? run.planA : run.planB;
  const replan = replanForRainAndClosure(DEFAULT_FAMILY_REQUEST, chosen);

  const summary = buildDecisionSummary({
    request: DEFAULT_FAMILY_REQUEST,
    runResult: run,
    replan,
  });

  assert.equal(summary.recommendedLabel, chosen.label);
  assert.equal(summary.rejectedTotalCount, run.rejectedCount);
  assert.ok(summary.blockedCounts.expired >= 1);
  assert.ok(summary.blockedCounts.wrongDay >= 1);
  assert.ok(summary.blockedCounts.minSpend >= 1);
  assert.equal(summary.replanSection.hasReplan, true);
  assert.equal(summary.replanSection.keptLines.length, replan.keptStops.length);
  assert.equal(summary.replanSection.removedLines.length, replan.removedStops.length);
  assert.equal(summary.replanSection.addedLines.length, replan.addedStops.length);
  assert.match(summary.replanSection.deltaLine, /6,467.*6,457/);
});

