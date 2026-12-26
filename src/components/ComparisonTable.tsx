import type { AgentRunResult } from '../types/agent';

interface ComparisonTableProps {
  result: AgentRunResult;
  selectedPlanId: 'plan-a' | 'plan-b';
  onSelectPlan: (id: 'plan-a' | 'plan-b') => void;
}

export function ComparisonTable({
  result,
  selectedPlanId,
  onSelectPlan,
}: ComparisonTableProps) {
  const winner =
    result.recommendedPlanId === 'plan-a' ? result.planA : result.planB;

  return (
    <section
      aria-label="Plan A versus Plan B comparison"
      className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-4 mb-5 border-b border-[#F1EBE0] min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648] break-words">
            Side-by-side comparison · Do mansoobon ka muqabla
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#1C2620] tracking-tight">
            Plan A vs Plan B
          </h2>
        </div>

        <div
          className="inline-flex rounded-lg bg-[#F1EBE0] p-1 self-start sm:self-auto max-w-full"
          role="tablist"
          aria-label="Choose plan to inspect"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedPlanId === 'plan-a'}
            onClick={() => onSelectPlan('plan-a')}
            className={`min-h-[40px] px-3 sm:px-4 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedPlanId === 'plan-a'
                ? 'bg-[#164232] text-white'
                : 'text-[#4A4236] hover:text-[#1C2620]'
            }`}
          >
            View Plan A
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedPlanId === 'plan-b'}
            onClick={() => onSelectPlan('plan-b')}
            className={`min-h-[40px] px-3 sm:px-4 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedPlanId === 'plan-b'
                ? 'bg-[#164232] text-white'
                : 'text-[#4A4236] hover:text-[#1C2620]'
            }`}
          >
            View Plan B
          </button>
        </div>
      </div>

      {/* Recommendation callout — clean tonal surface, no thick left bar */}
      <div className="rounded-xl bg-[#E9F2EC] border border-[#CFE0D4] p-3.5 sm:p-4 mb-5 min-w-0">
        <p className="text-xs font-semibold text-[#164232] mb-1 break-words">
          Agent recommendation: {winner.label}
        </p>
        <p className="text-sm text-[#1C2620] leading-relaxed break-words">
          {result.winnerReason}
        </p>
      </div>

      {/* Mobile stacked comparison view (zero horizontal scroll at 360px–430px) */}
      <div className="md:hidden space-y-2.5" data-testid="comparison-mobile-cards">
        <div className="grid grid-cols-2 gap-2.5 text-xs pb-2 border-b border-[#E2D8C7]">
          <div className="min-w-0">
            <p className="font-semibold text-[#1C2620]">
              Plan A {result.recommendedPlanId === 'plan-a' ? '(Recommended)' : ''}
            </p>
            <p className="text-[#7B6E5B] break-words mt-0.5">{result.planA.subtitle}</p>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#1C2620]">
              Plan B {result.recommendedPlanId === 'plan-b' ? '(Recommended)' : ''}
            </p>
            <p className="text-[#7B6E5B] break-words mt-0.5">{result.planB.subtitle}</p>
          </div>
        </div>

        {result.comparisonRows.map((row) => (
          <div
            key={row.metric}
            className="rounded-xl bg-[#FAF8F4] border border-[#EDE5D7] p-3 min-w-0"
          >
            <div className="flex items-baseline justify-between gap-2 mb-2 min-w-0">
              <span className="text-xs font-semibold text-[#1C2620] break-words min-w-0">
                {row.metric}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#5F5648] shrink-0">
                {row.edge === 'Tie' ? 'Tie' : `Edge: ${row.edge}`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs min-w-0">
              <div className="min-w-0">
                <p className="text-[11px] text-[#7B6E5B] mb-0.5">Plan A</p>
                <p
                  className={`font-mono tabular-nums break-words ${
                    row.edge === 'A' ? 'font-semibold text-[#164232]' : 'text-[#4A4236]'
                  }`}
                >
                  {row.planAValue}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#7B6E5B] mb-0.5">Plan B</p>
                <p
                  className={`font-mono tabular-nums break-words ${
                    row.edge === 'B' ? 'font-semibold text-[#164232]' : 'text-[#4A4236]'
                  }`}
                >
                  {row.planBValue}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop 4-column comparison table */}
      <div className="hidden md:block w-full min-w-0">
        <table className="w-full text-left border-collapse table-fixed">
          <thead>
            <tr className="border-b border-[#E2D8C7] text-xs font-semibold text-[#5F5648]">
              <th className="py-3 pr-3 w-[28%]">Metric</th>
              <th className="py-3 px-3 w-[30%]">
                Plan A {result.recommendedPlanId === 'plan-a' ? '(Recommended)' : ''}
                <div className="font-normal text-[#7B6E5B] mt-0.5 break-words">
                  {result.planA.subtitle}
                </div>
              </th>
              <th className="py-3 px-3 w-[30%]">
                Plan B {result.recommendedPlanId === 'plan-b' ? '(Recommended)' : ''}
                <div className="font-normal text-[#7B6E5B] mt-0.5 break-words">
                  {result.planB.subtitle}
                </div>
              </th>
              <th className="py-3 pl-3 text-right w-[12%]">Edge</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1EBE0] text-sm">
            {result.comparisonRows.map((row) => (
              <tr key={row.metric} className="hover:bg-[#FAF8F4] transition-colors">
                <td className="py-3 pr-3 font-medium text-[#1C2620] break-words">{row.metric}</td>
                <td
                  className={`py-3 px-3 font-mono text-xs lg:text-sm tabular-nums break-words ${
                    row.edge === 'A' ? 'font-semibold text-[#164232]' : 'text-[#4A4236]'
                  }`}
                >
                  {row.planAValue}
                </td>
                <td
                  className={`py-3 px-3 font-mono text-xs lg:text-sm tabular-nums break-words ${
                    row.edge === 'B' ? 'font-semibold text-[#164232]' : 'text-[#4A4236]'
                  }`}
                >
                  {row.planBValue}
                </td>
                <td className="py-3 pl-3 text-right font-mono text-xs tabular-nums text-[#5F5648]">
                  {row.edge === 'Tie' ? 'Tie' : `Plan ${row.edge}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Compromises & Rejected options */}
      <div className="grid md:grid-cols-2 gap-5 mt-6 pt-5 border-t border-[#F1EBE0] min-w-0">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#1C2620] mb-2">
            Compromises to know
          </h3>
          {winner.compromises.length === 0 ? (
            <p className="text-xs text-[#166534]">
              No major compromises on the recommended plan — budget, walking, and indoor cover all look comfortable.
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
              {winner.compromises.map((item, idx) => (
                <li key={idx} className="flex gap-2 min-w-0">
                  <span className="text-[#9C7842] shrink-0" aria-hidden="true">–</span>
                  <span className="min-w-0 break-words">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#1C2620] mb-2">
            Sample rejected options ({result.rejectedCount} total)
          </h3>
          {result.rejectedHighlights.length === 0 ? (
            <p className="text-xs text-[#5F5648]">
              All 30 demo places passed current constraints.
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
              {result.rejectedHighlights.slice(0, 4).map((item) => (
                <li key={item.place.id} className="flex gap-2 min-w-0">
                  <span className="text-[#991B1B] shrink-0" aria-hidden="true">×</span>
                  <span className="min-w-0 break-words">
                    <strong className="font-medium text-[#1C2620]">{item.place.name}</strong>
                    {' '}({item.place.area}): {item.reason}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
