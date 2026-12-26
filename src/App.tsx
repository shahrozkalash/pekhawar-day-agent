import { CloudRain, Compass, FlaskConical, Info, ListChecks, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DEFAULT_FAMILY_REQUEST,
  createMockBooking,
  replanForRainAndClosure,
  runDayAgent,
} from './agent/dayAgent';
import { buildDecisionSummary } from './agent/decisionSummary';
import { evaluateVerificationChecks } from './agent/verification';
import { AgentStepsPanel } from './components/AgentStepsPanel';
import { BudgetBar } from './components/BudgetBar';
import { ChecksResultsPanel } from './components/ChecksResultsPanel';
import { ComparisonTable } from './components/ComparisonTable';
import { DecisionSummaryPanel } from './components/DecisionSummaryPanel';
import { DemoFlowGuide } from './components/DemoFlowGuide';
import { FamilyForm } from './components/FamilyForm';
import { MockBookingPanel } from './components/MockBookingPanel';
import { PlacesDirectory } from './components/PlacesDirectory';
import { PlanTimeline } from './components/PlanTimeline';
import { ReplanComparisonView } from './components/ReplanComparisonView';
import type { FamilyRequest, MockBookingRecord, ReplanComparison } from './types/agent';
import { IMAGE_MAP, formatPkr } from './utils/format';

type ActiveTab = 'planner' | 'steps' | 'places' | 'about';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('planner');
  const [request, setRequest] = useState<FamilyRequest>(DEFAULT_FAMILY_REQUEST);
  const [runResult, setRunResult] = useState(() => runDayAgent(DEFAULT_FAMILY_REQUEST));
  const [selectedPlanId, setSelectedPlanId] = useState<'plan-a' | 'plan-b'>(
    () => runDayAgent(DEFAULT_FAMILY_REQUEST).recommendedPlanId
  );
  const [replan, setReplan] = useState<ReplanComparison | null>(null);
  const [booking, setBooking] = useState<MockBookingRecord | null>(null);
  const [approvalOccurredBeforeBooking, setApprovalOccurredBeforeBooking] = useState(false);
  const [isPreReplanBooking, setIsPreReplanBooking] = useState(false);
  const [testScenarioCompleted, setTestScenarioCompleted] = useState(false);
  const [formResetVersion, setFormResetVersion] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const selectedPlan = useMemo(() => {
    if (replan) return replan.afterPlan;
    return selectedPlanId === 'plan-a' ? runResult.planA : runResult.planB;
  }, [replan, selectedPlanId, runResult]);

  const verificationReport = useMemo(
    () =>
      evaluateVerificationChecks({
        request,
        runResult,
        replan,
        booking,
        approvalOccurredBeforeBooking,
      }),
    [request, runResult, replan, booking, approvalOccurredBeforeBooking]
  );

  const decisionSummary = useMemo(
    () =>
      buildDecisionSummary({
        request,
        runResult,
        replan,
      }),
    [request, runResult, replan]
  );

  const jumpToSection = (sectionId: string) => {
    setActiveTab('planner');
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunAgent = (overrideRequest?: FamilyRequest) => {
    const targetReq = overrideRequest ?? request;
    const nextRun = runDayAgent(targetReq);
    setRunResult(nextRun);
    setSelectedPlanId(nextRun.recommendedPlanId);
    setReplan(null);
    setBooking(null);
    setApprovalOccurredBeforeBooking(false);
    setIsPreReplanBooking(false);
    setTestScenarioCompleted(false);
    setStatusNotice(
      `Updated both plans from 30 demo places. Recommended: ${
        nextRun.recommendedPlanId === 'plan-a' ? 'Plan A' : 'Plan B'
      }.`
    );
  };

  const handleResetDefault = () => {
    setRequest(DEFAULT_FAMILY_REQUEST);
    setFormResetVersion((v) => v + 1);
    handleRunAgent(DEFAULT_FAMILY_REQUEST);
    setStatusNotice('Loaded default test case: family of 5, Rs 8,000, Hayatabad 10:00 AM.');
  };

  const handleTriggerRainReplan = () => {
    const basePlan = selectedPlanId === 'plan-a' ? runResult.planA : runResult.planB;
    const nextReplan = replanForRainAndClosure(request, basePlan);
    const hadBookingBefore = Boolean(booking);
    setReplan(nextReplan);
    setIsPreReplanBooking(hadBookingBefore);
    setStatusNotice(
      `Replanned for rain + early closure (${formatPkr(nextReplan.beforePlan.totalCostPkr)} → ${formatPkr(nextReplan.afterPlan.totalCostPkr)}, ${formatPkr(nextReplan.afterPlan.remainingBudgetPkr)} left). Kept ${nextReplan.keptStops.length} valid stop(s), swapped ${nextReplan.addedStops.length} indoor stop(s).`
    );
    setActiveTab('planner');
    setTimeout(() => {
      document.getElementById('replan-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleRunCategory4Test = () => {
    const testReq = DEFAULT_FAMILY_REQUEST;
    setRequest(testReq);
    setFormResetVersion((v) => v + 1);
    const nextRun = runDayAgent(testReq);
    const recommendedPlan =
      nextRun.recommendedPlanId === 'plan-a' ? nextRun.planA : nextRun.planB;
    // Step 5: Explicitly approve the RECOMMENDED plan before mock booking
    const approvedRecord = createMockBooking(recommendedPlan, testReq);
    // Step 6: Trigger midday rain + next venue closes early
    const nextReplan = replanForRainAndClosure(testReq, recommendedPlan);
    const report = evaluateVerificationChecks({
      request: testReq,
      runResult: nextRun,
      replan: nextReplan,
      booking: approvedRecord,
      approvalOccurredBeforeBooking: true,
    });

    setRunResult(nextRun);
    setSelectedPlanId(nextRun.recommendedPlanId);
    setBooking(approvedRecord);
    setApprovalOccurredBeforeBooking(true);
    setIsPreReplanBooking(true);
    setReplan(nextReplan);
    setTestScenarioCompleted(true);
    setActiveTab('planner');
    setStatusNotice(
      `Category 4 test finished: approved ${recommendedPlan.label} (${approvedRecord.referenceCode}), then replanned for rain (${formatPkr(nextReplan.beforePlan.totalCostPkr)} → ${formatPkr(nextReplan.afterPlan.totalCostPkr)}, ${formatPkr(nextReplan.afterPlan.remainingBudgetPkr)} remaining). Checks: ${report.passCount}/${report.totalCount} passed.`
    );
    setTimeout(() => {
      document.getElementById('replan-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleApproveAndBook = () => {
    const record = createMockBooking(selectedPlan, request);
    setBooking(record);
    setApprovalOccurredBeforeBooking(true);
    setIsPreReplanBooking(false);
    setStatusNotice(`Mock booking ${record.referenceCode} saved inside app memory.`);
  };

  const scrollToForm = () => {
    setActiveTab('planner');
    setTimeout(() => {
      document.getElementById('planner-form')?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  const activityNetPkr = selectedPlan.totalActivityCostPkr - selectedPlan.totalDiscountPkr;

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C2620] pb-20 md:pb-12 w-full">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E2D8C7]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-8">
          <button
            type="button"
            onClick={() => switchTab('planner')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#164232] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pekhawar Day Agent
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A4236]" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => switchTab('planner')}
              aria-current={activeTab === 'planner' ? 'page' : undefined}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'planner'
                  ? 'text-[#164232] underline decoration-2 underline-offset-8'
                  : 'hover:text-[#164232]'
              }`}
            >
              Planner
            </button>
            <button
              type="button"
              onClick={() => switchTab('steps')}
              aria-current={activeTab === 'steps' ? 'page' : undefined}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'steps'
                  ? 'text-[#164232] underline decoration-2 underline-offset-8'
                  : 'hover:text-[#164232]'
              }`}
            >
              Agent steps
            </button>
            <button
              type="button"
              onClick={() => switchTab('places')}
              aria-current={activeTab === 'places' ? 'page' : undefined}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'places'
                  ? 'text-[#164232] underline decoration-2 underline-offset-8'
                  : 'hover:text-[#164232]'
              }`}
            >
              Places (30)
            </button>
            <button
              type="button"
              onClick={() => switchTab('about')}
              aria-current={activeTab === 'about' ? 'page' : undefined}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'about'
                  ? 'text-[#164232] underline decoration-2 underline-offset-8'
                  : 'hover:text-[#164232]'
              }`}
            >
              About
            </button>
          </nav>

          <button
            type="button"
            onClick={scrollToForm}
            className="min-h-[38px] px-3 sm:px-4 rounded-lg bg-[#164232] text-white text-xs font-semibold hover:bg-[#0F2F23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Plan My Day
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-8 space-y-5 sm:space-y-6 min-w-0">
        {activeTab === 'planner' && (
          <>
            {/* Editorial Peshawar Hero Split */}
            <section className="rounded-3xl overflow-hidden border border-[#E2D8C7] bg-white grid lg:grid-cols-[1.15fr_0.85fr] items-stretch min-w-0">
              <div className="p-4 sm:p-8 lg:p-10 flex flex-col justify-between gap-5 sm:gap-6 min-w-0">
                <div className="space-y-3 min-w-0">
                  <p className="text-xs font-medium text-[#5F5648] break-words">
                    GDG Peshawar BuildSprint 2026 · Category 4 · Mock / Demo Data
                  </p>
                  <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.6rem] font-semibold text-[#164232] leading-[1.12] tracking-tight text-balance break-words">
                    A calm family day in Peshawar, planned and replanned live.
                  </h1>
                  <p className="text-sm sm:text-base text-[#4A4236] leading-relaxed max-w-xl break-words">
                    Not a chatbot. An autonomous local agent that checks opening hours, grandparent walking limits, child-friendly rules, and offer conditions across 30 Peshawar venues—then rebuilds your afternoon when rain hits.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={handleRunCategory4Test}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 sm:px-5 py-2 rounded-xl bg-[#164232] text-white text-sm font-semibold hover:bg-[#0F2F23] transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap"
                  >
                    <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Run Category 4 test</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerRainReplan}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 sm:px-5 py-2 rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] text-[#9A3412] text-sm font-semibold hover:bg-[#FEF3C7] transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap"
                  >
                    <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Rain starts + next venue closes early</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('places')}
                    className="min-h-[46px] px-4 sm:px-5 py-2 rounded-xl border border-[#D8CCB8] bg-[#FAF8F4] text-sm font-semibold text-[#1C2620] hover:bg-[#F1EBE0] transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap"
                  >
                    Explore 30 demo places
                  </button>
                </div>
              </div>

              <div className="relative min-h-[220px] lg:min-h-full bg-gradient-to-br from-[#164232] via-[#21523E] to-[#9C7842]">
                <img
                  src={IMAGE_MAP.hero}
                  alt="Traditional Peshawar sandstone heritage courtyard with cypress trees and family sitting together"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 via-black/30 to-transparent flex items-end p-5">
                  <p className="text-xs text-white/95 font-medium">
                    Peshawar ki sair · Demo itinerary & offers inside app only
                  </p>
                </div>
              </div>
            </section>

            {/* Quick Summary Strip directly below Hero */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
              <div className="rounded-2xl bg-white border border-[#E2D8C7] p-3.5 sm:p-4 min-w-0">
                <p className="text-xs text-[#5F5648] break-words">Active plan total</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#164232] mt-1 break-words">
                  {formatPkr(selectedPlan.totalCostPkr)}
                </p>
                <p className="text-xs text-[#7B6E5B] mt-0.5 break-words">
                  of {formatPkr(request.totalBudgetPkr)} cap
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#E2D8C7] p-3.5 sm:p-4 min-w-0">
                <p className="text-xs text-[#5F5648] break-words">Offers saved</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#166534] mt-1 break-words">
                  {formatPkr(selectedPlan.totalDiscountPkr)}
                </p>
                <p className="text-xs text-[#7B6E5B] mt-0.5 break-words">Verified on {request.dayOfWeek}</p>
              </div>
              <div className="rounded-2xl bg-white border border-[#E2D8C7] p-3.5 sm:p-4 min-w-0">
                <p className="text-xs text-[#5F5648] break-words">Total travel</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1C2620] mt-1 break-words">
                  {selectedPlan.totalTravelMinutes} min
                </p>
                <p className="text-xs text-[#7B6E5B] mt-0.5 break-words">
                  {formatPkr(selectedPlan.totalTravelCostPkr)} family ride
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#E2D8C7] p-3.5 sm:p-4 min-w-0">
                <p className="text-xs text-[#5F5648] break-words">Walking & weather</p>
                <p className="font-semibold text-lg sm:text-xl text-[#1C2620] mt-1 capitalize break-words">
                  {selectedPlan.walkingRating}
                </p>
                <p className="text-xs text-[#7B6E5B] mt-0.5 break-words">
                  {selectedPlan.indoorCount}/{selectedPlan.stops.length} indoor rain-safe
                </p>
              </div>
            </div>

            {statusNotice && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl bg-[#E9F2EC] border border-[#CFE0D4] px-4 py-3 text-xs font-medium text-[#164232] leading-relaxed break-words"
              >
                {statusNotice}
              </div>
            )}

            {/* 2-minute Judge Demo Flow Guide */}
            <DemoFlowGuide
              hasBooking={Boolean(booking)}
              isPreReplanBooking={isPreReplanBooking}
              hasReplan={Boolean(replan)}
              passCount={verificationReport.passCount}
              totalCount={verificationReport.totalCount}
              testScenarioCompleted={testScenarioCompleted}
              onRunCategory4Test={handleRunCategory4Test}
              onTriggerRainReplan={handleTriggerRainReplan}
              onJumpTo={jumpToSection}
            />

            {/* Family Input Form */}
            <div id="planner-form" className="scroll-mt-20">
              <FamilyForm
                request={request}
                onChange={setRequest}
                onRunAgent={() => handleRunAgent()}
                onResetDefault={handleResetDefault}
                isReplanActive={Boolean(replan)}
                resetVersion={formResetVersion}
              />
            </div>

            {/* Budget Bar */}
            <BudgetBar
              totalBudgetPkr={request.totalBudgetPkr}
              activityNetPkr={activityNetPkr}
              travelCostPkr={selectedPlan.totalTravelCostPkr}
              discountSavedPkr={selectedPlan.totalDiscountPkr}
              label={replan ? 'Replanned bill & bachat' : `${selectedPlan.label} · Bill & Bachat`}
            />

            {/* Replan Before / After Comparison (visible after clicking Replan or Run Category 4 test) */}
            {replan && (
              <div id="replan-section" className="scroll-mt-20 min-w-0">
                <ReplanComparisonView
                  replan={replan}
                  onResetToDryPlan={() => {
                    setReplan(null);
                    setIsPreReplanBooking(false);
                    setTestScenarioCompleted(false);
                    setStatusNotice('Restored original dry-day plan.');
                  }}
                />
              </div>
            )}

            {/* Rule-based "How the agent decided" panel */}
            <DecisionSummaryPanel summary={decisionSummary} request={request} />

            {/* Honest Live-Computed Results Panel (14 Checks) */}
            <ChecksResultsPanel
              report={verificationReport}
              testScenarioCompleted={testScenarioCompleted}
            />

            {/* Main 2-column Workspace: Timeline + Agent Steps */}
            <div className="grid xl:grid-cols-[1.25fr_0.75fr] gap-6 items-start min-w-0">
              <div className="space-y-6 min-w-0">
                <div id="comparison-section" className="scroll-mt-20 min-w-0">
                  <ComparisonTable
                    result={runResult}
                    selectedPlanId={selectedPlanId}
                    onSelectPlan={(id) => {
                      setSelectedPlanId(id);
                      setReplan(null);
                      setBooking(null);
                      setApprovalOccurredBeforeBooking(false);
                      setIsPreReplanBooking(false);
                      setTestScenarioCompleted(false);
                    }}
                  />
                </div>

                {!replan && (
                  <section aria-label="Selected itinerary timeline" className="space-y-4 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#5F5648] break-words">
                          Full timed itinerary · Waqt aur manzil
                        </p>
                        <h2 className="text-xl font-semibold text-[#1C2620] tracking-tight break-words">
                          {selectedPlan.label}
                        </h2>
                      </div>
                      <p className="font-mono text-xs tabular-nums text-[#5F5648] shrink-0">
                        {selectedPlan.stops.length} stops · {formatPkr(selectedPlan.totalCostPkr)} total
                      </p>
                    </div>
                    <PlanTimeline plan={selectedPlan} />
                  </section>
                )}

                <div id="approval-section" className="scroll-mt-20 min-w-0">
                  <MockBookingPanel
                    activePlan={selectedPlan}
                    booking={booking}
                    onApproveAndBook={handleApproveAndBook}
                    onClearBooking={() => {
                      setBooking(null);
                      setApprovalOccurredBeforeBooking(false);
                      setIsPreReplanBooking(false);
                    }}
                    onTriggerRainReplan={handleTriggerRainReplan}
                    isReplanned={Boolean(replan)}
                    isPreReplanBooking={isPreReplanBooking}
                  />
                </div>
              </div>

              <div className="xl:sticky xl:top-20 space-y-6 min-w-0">
                <AgentStepsPanel
                  steps={runResult.steps}
                  replanSteps={replan?.replanSteps}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'steps' && (
          <div className="max-w-4xl mx-auto space-y-6 min-w-0">
            <AgentStepsPanel
              steps={runResult.steps}
              replanSteps={replan?.replanSteps}
            />
            <ChecksResultsPanel
              report={verificationReport}
              testScenarioCompleted={testScenarioCompleted}
            />
            {!replan && (
              <div className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-w-0">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#1C2620] break-words">
                    Test Step 6 dynamic replanning
                  </h3>
                  <p className="text-xs text-[#5F5648] mt-1 break-words">
                    Trigger a mid-day rain alert and early venue closure to watch the agent log Step 6 live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTriggerRainReplan()}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#164232] text-white text-xs font-semibold hover:bg-[#0F2F23] cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap shrink-0"
                >
                  <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Rain starts + next venue closes early</span>
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'places' && (
          <PlacesDirectory checks={runResult.eligibilityChecks} />
        )}

        {activeTab === 'about' && (
          <section className="max-w-3xl mx-auto rounded-2xl bg-white border border-[#E2D8C7] p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-medium text-[#5F5648]">GDG Peshawar BuildSprint 2026</p>
              <h1 className="font-display text-3xl font-semibold text-[#164232] tracking-tight mt-1">
                About Pekhawar Day Agent
              </h1>
            </div>
            <p className="text-sm text-[#4A4236] leading-relaxed">
              Built for Category 4 (AI Agents for Local Experiences), this app demonstrates how a structured local planning agent reasons transparently over real-world constraints instead of generating vague chat text.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#F1EBE0] text-sm">
              <div>
                <h2 className="font-semibold text-[#1C2620] mb-1">Real local calculations</h2>
                <p className="text-xs text-[#5F5648] leading-relaxed">
                  Every budget bar, discount, adult/child fare, opening-hour check, and area-to-area ride estimate is calculated live from the 30 demo Peshawar records. No totals are hardcoded.
                </p>
              </div>
              <div>
                <h2 className="font-semibold text-[#1C2620] mb-1">Mock / demo data notice</h2>
                <p className="text-xs text-[#5F5648] leading-relaxed">
                  All 30 places, opening hours, prices, promotional offers, and mock bookings exist solely inside browser memory for demonstration. There is no login, real payment, customer data, or API key. Optional narrative summaries call Vertex AI (Gemini) from the server only using Application Default Credentials, falling back honestly to the rule-based agent when unavailable.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-3 sm:px-6 mt-12 pt-6 border-t border-[#E2D8C7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#5F5648]">
        <p className="break-words">Pekhawar Day Agent · GDG Peshawar BuildSprint 2026</p>
        <p className="break-words">Mock / demo data only — no login, payments, or API keys. Server-side Vertex AI (ADC) with honest rule-based fallback.</p>
      </footer>

      {/* Mobile bottom tab bar (compact 56px + top 56px = 112px / 844px = 13.3% <= 15% cap) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#FAF8F4]/95 backdrop-blur-md border-t border-[#E2D8C7] grid grid-cols-4 items-center px-1 gap-1"
        aria-label="Mobile navigation"
      >
        {(
          [
            { id: 'planner', label: 'Planner', Icon: Compass },
            { id: 'steps', label: 'Steps', Icon: ListChecks },
            { id: 'places', label: 'Places', Icon: MapPin },
            { id: 'about', label: 'About', Icon: Info },
          ] as const
        ).map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center h-11 rounded-xl text-[11px] transition-colors cursor-pointer min-w-0 ${
                isActive
                  ? 'bg-[#E9F2EC] text-[#164232] font-semibold'
                  : 'text-[#5F5648] font-medium hover:text-[#164232]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
