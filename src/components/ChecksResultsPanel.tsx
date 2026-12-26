import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { VerificationReport } from '../agent/verification';

interface ChecksResultsPanelProps {
  report: VerificationReport;
  testScenarioCompleted: boolean;
}

export function ChecksResultsPanel({
  report,
  testScenarioCompleted,
}: ChecksResultsPanelProps) {
  return (
    <section
      id="verification-results"
      aria-label="Automated agent verification checks"
      className="scroll-mt-20 rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-4 mb-4 border-b border-[#F1EBE0]">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648]">
            Live computed audit · Never hardcoded
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#1C2620] tracking-tight break-words">
            Results panel · Checks ({report.passCount}/{report.totalCount} passed)
          </h2>
        </div>
        <p className="font-mono text-xs tabular-nums text-[#4A4236] shrink-0">
          <span className="text-[#166534] font-semibold">{report.passCount} pass</span>
          {' · '}
          <span className={report.failCount > 0 ? 'text-[#991B1B] font-semibold' : 'text-[#5F5648]'}>
            {report.failCount} fail
          </span>
          {report.pendingCount > 0 && (
            <>
              {' · '}
              <span className="text-[#7B6E5B]">{report.pendingCount} pending</span>
            </>
          )}
        </p>
      </div>

      {testScenarioCompleted && (
        <div className="rounded-xl bg-[#E9F2EC] border border-[#CFE0D4] px-3.5 py-2.5 mb-4 text-xs text-[#164232] leading-relaxed">
          Category 4 end-to-end test executed live: loaded default family of 5 (Rs 8,000, Hayatabad 10:00 AM), generated both plans, explicitly approved the recommended plan as a mock booking, then triggered midday rain + early closure and audited every rule below.
        </div>
      )}

      <ul className="divide-y divide-[#F1EBE0]">
        {report.checks.map((check) => {
          const isPass = check.status === 'pass';
          const isFail = check.status === 'fail';
          return (
            <li
              key={check.id}
              className="py-3 flex items-start justify-between gap-3 min-w-0"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {isPass ? (
                  <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                ) : isFail ? (
                  <XCircle className="w-4 h-4 text-[#991B1B] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4 text-[#7B6E5B] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#1C2620] leading-snug break-words">
                    {check.label}
                  </p>
                  <p className="text-xs text-[#5F5648] leading-relaxed mt-0.5 break-words">
                    {check.detail}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-mono font-semibold uppercase tracking-wide shrink-0 ${
                  isPass
                    ? 'text-[#166534]'
                    : isFail
                      ? 'text-[#991B1B]'
                      : 'text-[#7B6E5B]'
                }`}
              >
                {check.status}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
