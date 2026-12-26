import { CloudRain, RotateCcw } from 'lucide-react';
import { formatTime12h } from '../agent/dayAgent';
import type { ReplanComparison } from '../types/agent';
import { formatPkr } from '../utils/format';
import { PlanTimeline } from './PlanTimeline';

interface ReplanComparisonViewProps {
  replan: ReplanComparison;
  onResetToDryPlan: () => void;
}

export function ReplanComparisonView({
  replan,
  onResetToDryPlan,
}: ReplanComparisonViewProps) {
  const deltaCostLabel =
    replan.costDeltaPkr === 0
      ? 'No change'
      : replan.costDeltaPkr < 0
        ? `Saved ${formatPkr(Math.abs(replan.costDeltaPkr))}`
        : `+${formatPkr(replan.costDeltaPkr)}`;

  const deltaTimeLabel =
    replan.travelTimeDeltaMin === 0
      ? 'Same travel time'
      : replan.travelTimeDeltaMin < 0
        ? `${Math.abs(replan.travelTimeDeltaMin)} min shorter`
        : `+${replan.travelTimeDeltaMin} min travel`;

  // Annotate beforePlan with removed markers for visual diff clarity
  const removedIds = new Set(replan.removedStops.map((r) => r.stop.place.id));
  const keptIds = new Set(replan.keptStops.map((k) => k.place.id));
  const annotatedBeforePlan = {
    ...replan.beforePlan,
    stops: replan.beforePlan.stops.map((s) => {
      if (removedIds.has(s.place.id)) {
        const match = replan.removedStops.find((r) => r.stop.place.id === s.place.id);
        return {
          ...s,
          status: 'replaced' as const,
          statusNote: match?.reason ?? 'Replaced during replan',
        };
      }
      if (keptIds.has(s.place.id)) {
        return {
          ...s,
          status: s.stopNumber === 1 ? ('completed' as const) : ('kept' as const),
          statusNote: s.stopNumber === 1 ? 'Completed before rain' : 'Retained indoor stop',
        };
      }
      return s;
    }),
  };

  return (
    <section
      aria-label="Before and after replan comparison"
      className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 pb-5 mb-5 border-b border-[#F1EBE0] min-w-0">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9A3412]">
            <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">Mausam badal gaya · Before / After Replan</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-[#1C2620] tracking-tight break-words">
            {replan.triggerTitle}
          </h2>
          <p className="text-sm text-[#5F5648] leading-relaxed max-w-2xl break-words">
            {replan.triggerDescription}
          </p>
        </div>

        <button
          type="button"
          onClick={onResetToDryPlan}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#D8CCB8] bg-[#FAF8F4] text-xs font-semibold text-[#1C2620] hover:bg-[#F1EBE0] transition-colors cursor-pointer w-full sm:w-auto sm:whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Restore original plan
        </button>
      </div>

      {/* Key delta metrics — explicitly shows old total, new total, remaining money, travel change */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 p-3.5 sm:p-4 rounded-xl bg-[#FFFBEB]/70 border border-[#F59E0B]/30 mb-5 text-sm min-w-0">
        <div className="min-w-0">
          <p className="text-xs text-[#7B6E5B]">Old total → New total</p>
          <p className="font-mono font-semibold tabular-nums text-[#1C2620] mt-0.5 break-words">
            {formatPkr(replan.beforePlan.totalCostPkr)} → {formatPkr(replan.afterPlan.totalCostPkr)}
          </p>
          <p className={`text-xs font-medium mt-0.5 ${replan.costDeltaPkr <= 0 ? 'text-[#166534]' : 'text-[#9A3412]'}`}>
            {deltaCostLabel}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[#7B6E5B]">Remaining money (baqi)</p>
          <p className="font-mono font-semibold tabular-nums text-[#164232] mt-0.5 break-words">
            {formatPkr(replan.afterPlan.remainingBudgetPkr)}
          </p>
          <p className="text-xs text-[#5F5648] mt-0.5 break-words">
            {formatPkr(replan.remainingBudgetAtTriggerPkr)} left at {formatTime12h(replan.triggerTime)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[#7B6E5B]">Travel change</p>
          <p className="font-mono font-semibold tabular-nums text-[#1C2620] mt-0.5 break-words">
            {replan.beforePlan.totalTravelMinutes}m → {replan.afterPlan.totalTravelMinutes}m
          </p>
          <p className="text-xs text-[#5F5648] mt-0.5 break-words">
            {deltaTimeLabel} · {formatPkr(replan.beforePlan.totalTravelCostPkr)} → {formatPkr(replan.afterPlan.totalTravelCostPkr)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[#7B6E5B]">Stops changed</p>
          <p className="font-mono font-semibold tabular-nums text-[#1C2620] mt-0.5 break-words">
            {replan.keptStops.length} kept · {replan.removedStops.length} removed · {replan.addedStops.length} added
          </p>
          <p className="text-xs text-[#5F5648] mt-0.5">
            Ends at {formatTime12h(replan.afterPlan.endTime)}
          </p>
        </div>
      </div>

      {/* Explicit list of what changed — kept times match after-plan cards 1:1 */}
      <div className="grid md:grid-cols-3 gap-3.5 mb-6 pb-6 border-b border-[#F1EBE0] text-xs min-w-0">
        <div className="rounded-xl bg-[#F0FDF4]/60 border border-[#BBF7D0] p-3.5 min-w-0">
          <h3 className="font-semibold text-[#166534] mb-1.5">
            Kept / still valid ({replan.keptStops.length})
          </h3>
          <ul className="space-y-1.5 text-[#1C2620]">
            {replan.keptStops.map((s) => (
              <li key={s.place.id} className="break-words">
                <span className="font-medium">{s.place.name}</span>
                {' · '}
                <span className="font-mono tabular-nums">
                  {formatTime12h(s.arrivalTime)} – {formatTime12h(s.departureTime)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-[#FEF2F2]/60 border border-[#FECACA] p-3.5 min-w-0">
          <h3 className="font-semibold text-[#991B1B] mb-1.5">
            Removed ({replan.removedStops.length})
          </h3>
          <ul className="space-y-1.5 text-[#1C2620]">
            {replan.removedStops.map((r) => (
              <li key={r.stop.place.id} className="break-words">
                <span className="font-medium">{r.stop.place.name}</span> —{' '}
                <span className="text-[#7F1D1D]">{r.reason}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-[#FFFBEB]/70 border border-[#FCD34D]/60 p-3.5 min-w-0">
          <h3 className="font-semibold text-[#9A3412] mb-1.5">
            Added indoor ({replan.addedStops.length})
          </h3>
          <ul className="space-y-1.5 text-[#1C2620]">
            {replan.addedStops.map((a) => (
              <li key={a.place.id} className="break-words">
                <span className="font-medium">{a.place.name}</span> ({a.place.area}) ·{' '}
                <span className="font-mono tabular-nums">
                  {formatTime12h(a.arrivalTime)} – {formatTime12h(a.departureTime)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Side-by-side Before / After timelines */}
      <div className="grid lg:grid-cols-2 gap-6 items-start min-w-0">
        <div className="min-w-0">
          <PlanTimeline
            plan={annotatedBeforePlan}
            titleOverride="Before (Original Dry Plan)"
            compact
          />
        </div>
        <div className="min-w-0">
          <PlanTimeline
            plan={replan.afterPlan}
            titleOverride="After (Rain-Safe Replan)"
            compact
          />
        </div>
      </div>
    </section>
  );
}
