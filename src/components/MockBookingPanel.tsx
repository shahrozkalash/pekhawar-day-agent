import { CheckCircle2, CloudRain } from 'lucide-react';
import type { MockBookingRecord, PlanOption } from '../types/agent';
import { formatPkr } from '../utils/format';

interface MockBookingPanelProps {
  activePlan: PlanOption;
  booking: MockBookingRecord | null;
  onApproveAndBook: () => void;
  onClearBooking: () => void;
  onTriggerRainReplan: () => void;
  isReplanned: boolean;
  isPreReplanBooking?: boolean;
}

export function MockBookingPanel({
  activePlan,
  booking,
  onApproveAndBook,
  onClearBooking,
  onTriggerRainReplan,
  isReplanned,
  isPreReplanBooking = false,
}: MockBookingPanelProps) {
  return (
    <section
      aria-label="Approval and mock booking action"
      className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
    >
      {!booking ? (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 min-w-0">
          <div className="space-y-1 max-w-2xl min-w-0">
            <p className="text-xs font-medium text-[#5F5648] break-words">
              Step 5 · Approval gate before mock booking
            </p>
            <h3 className="text-lg font-semibold text-[#1C2620] tracking-tight break-words">
              Ready to lock in {activePlan.label}?
            </h3>
            <p className="text-xs text-[#5F5648] leading-relaxed break-words">
              The agent never books without your approval. Confirming creates an in-app mock reservation only for{' '}
              <span className="font-mono font-semibold tabular-nums text-[#1C2620]">
                {formatPkr(activePlan.totalCostPkr)}
              </span>{' '}
              ({formatPkr(activePlan.remainingBudgetPkr)} left). No payment or external API is called.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0 min-w-0">
            {!isReplanned && (
              <button
                type="button"
                onClick={onTriggerRainReplan}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2 rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] text-[#9A3412] text-xs sm:text-sm font-semibold hover:bg-[#FEF3C7] transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap"
              >
                <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Rain starts + next venue closes early</span>
              </button>
            )}
            <button
              type="button"
              onClick={onApproveAndBook}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2 rounded-xl bg-[#164232] text-white text-xs sm:text-sm font-semibold hover:bg-[#0F2F23] active:scale-[0.99] transition-all cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap"
            >
              Approve Plan & Mock Book
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 min-w-0">
          {isPreReplanBooking && isReplanned && (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs min-w-0">
              <div className="space-y-0.5 min-w-0">
                <p className="font-semibold text-[#9A3412] break-words">
                  Pre-replan approval recorded · Rain alert updated later stops
                </p>
                <p className="text-[#78350F] leading-relaxed break-words">
                  Below is the original recommended plan approved before rain hit. Re-approve to lock in the updated indoor afternoon ({formatPkr(activePlan.totalCostPkr)}, {formatPkr(activePlan.remainingBudgetPkr)} left).
                </p>
              </div>
              <button
                type="button"
                onClick={onApproveAndBook}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#164232] text-white text-xs font-semibold hover:bg-[#0F2F23] transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap shrink-0"
              >
                Approve updated replan
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[#F1EBE0] min-w-0">
            <div className="flex items-start gap-3 min-w-0">
              <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#166534] break-words">
                  Mock booking confirmed inside app · Reference {booking.referenceCode}
                </p>
                <h3 className="text-lg font-semibold text-[#1C2620] tracking-tight mt-0.5 break-words">
                  {booking.planLabel}
                </h3>
                <p className="text-xs text-[#5F5648] mt-1 break-words">{booking.disclaimer}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearBooking}
              className="min-h-[40px] px-3 rounded-lg border border-[#D8CCB8] text-xs font-medium text-[#4A4236] hover:bg-[#FAF8F4] cursor-pointer whitespace-nowrap self-start shrink-0"
            >
              Unlock & edit plan
            </button>
          </div>

          <ul className="divide-y divide-[#F1EBE0] text-xs">
            {booking.stops.map((s) => (
              <li key={s.name} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 min-w-0">
                <div className="min-w-0 break-words">
                  <span className="font-semibold text-[#1C2620]">{s.name}</span>
                  <span className="text-[#5F5648]"> · {s.area} · {s.timeWindow}</span>
                  <p className="text-[#7B6E5B] mt-0.5 break-words">{s.offerRuleToMention}</p>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[#164232] shrink-0">
                  {formatPkr(s.netCostPkr)}
                </span>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-[#E2D8C7] flex flex-wrap items-center justify-between gap-2 text-sm min-w-0">
            <span className="text-xs text-[#5F5648] break-words">
              Party of {booking.familySize} · Logged at {booking.bookedAt} (Demo only)
            </span>
            <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#164232] break-words">
              Total estimate: {formatPkr(booking.totalCostPkr)} · Remaining: {formatPkr(booking.remainingBudgetPkr)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
