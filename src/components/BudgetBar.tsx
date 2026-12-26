import { formatPkr } from '../utils/format';

interface BudgetBarProps {
  totalBudgetPkr: number;
  activityNetPkr: number;
  travelCostPkr: number;
  discountSavedPkr: number;
  label?: string;
}

export function BudgetBar({
  totalBudgetPkr,
  activityNetPkr,
  travelCostPkr,
  discountSavedPkr,
  label = 'Bill & Bachat',
}: BudgetBarProps) {
  const spent = activityNetPkr + travelCostPkr;
  const remaining = totalBudgetPkr - spent;
  const isOver = remaining < 0;

  const safeCap = Math.max(1, totalBudgetPkr);
  const activityPct = Math.min(100, (Math.max(0, activityNetPkr) / safeCap) * 100);
  const travelPct = Math.min(100 - activityPct, (Math.max(0, travelCostPkr) / safeCap) * 100);
  const utilizationPct = Math.round((spent / safeCap) * 100);

  return (
    <div className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-4 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648] mb-0.5 break-words">{label}</p>
          <h3 className="text-lg font-semibold text-[#1C2620] tracking-tight break-words">
            Budget Summary
          </h3>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums text-sm min-w-0">
          <span className="font-semibold text-[#164232] text-xl">{formatPkr(spent)}</span>
          <span className="text-[#5F5648]">of {formatPkr(totalBudgetPkr)}</span>
          <span className="text-[#5F5648]">· {utilizationPct}%</span>
        </div>
      </div>

      {/* Horizontal stacked bar */}
      <div
        className="w-full h-3.5 rounded-full bg-[#F1EBE0] overflow-hidden flex"
        role="progressbar"
        aria-valuenow={Math.min(spent, totalBudgetPkr)}
        aria-valuemin={0}
        aria-valuemax={totalBudgetPkr}
        aria-label={`Budget spent ${formatPkr(spent)} out of ${formatPkr(totalBudgetPkr)}`}
      >
        <div
          className={`h-full transition-all duration-300 ${isOver ? 'bg-[#991B1B]' : 'bg-[#164232]'}`}
          style={{ width: `${activityPct}%` }}
        />
        <div
          className={`h-full transition-all duration-300 ${isOver ? 'bg-[#DC2626]' : 'bg-[#9C7842]'}`}
          style={{ width: `${travelPct}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-4 pt-4 border-t border-[#F1EBE0] text-sm min-w-0">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#5F5648] mb-0.5">
            <span className={`inline-block w-2.5 h-2.5 rounded-sm ${isOver ? 'bg-[#991B1B]' : 'bg-[#164232]'}`} aria-hidden="true" />
            <span>Venues (net)</span>
          </div>
          <p className="font-mono font-semibold tabular-nums text-[#1C2620]">{formatPkr(activityNetPkr)}</p>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#5F5648] mb-0.5">
            <span className={`inline-block w-2.5 h-2.5 rounded-sm ${isOver ? 'bg-[#DC2626]' : 'bg-[#9C7842]'}`} aria-hidden="true" />
            <span>Rides / travel</span>
          </div>
          <p className="font-mono font-semibold tabular-nums text-[#1C2620]">{formatPkr(travelCostPkr)}</p>
        </div>

        <div>
          <div className="text-xs text-[#5F5648] mb-0.5">Offer savings</div>
          <p className="font-mono font-semibold tabular-nums text-[#166534]">
            −{formatPkr(discountSavedPkr)}
          </p>
        </div>

        <div>
          <div className="text-xs text-[#5F5648] mb-0.5">
            {isOver ? 'Over budget by' : 'Remaining (baqi)'}
          </div>
          <p className={`font-mono font-semibold tabular-nums ${isOver ? 'text-[#991B1B]' : 'text-[#164232]'}`}>
            {formatPkr(isOver ? Math.abs(remaining) : remaining)}
          </p>
        </div>
      </div>
    </div>
  );
}
