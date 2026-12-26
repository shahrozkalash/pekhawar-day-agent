import { ArrowRight, CheckCircle2 } from 'lucide-react';

interface DemoFlowGuideProps {
  hasBooking: boolean;
  isPreReplanBooking: boolean;
  hasReplan: boolean;
  passCount: number;
  totalCount: number;
  testScenarioCompleted: boolean;
  onRunCategory4Test: () => void;
  onTriggerRainReplan: () => void;
  onJumpTo: (sectionId: string) => void;
}

export function DemoFlowGuide({
  hasBooking,
  isPreReplanBooking,
  hasReplan,
  passCount,
  totalCount,
  testScenarioCompleted,
  onRunCategory4Test,
  onTriggerRainReplan,
  onJumpTo,
}: DemoFlowGuideProps) {
  const approvedInitial = hasBooking;
  const approvedUpdated = hasBooking && hasReplan && !isPreReplanBooking;
  const allPassed = totalCount > 0 && passCount === totalCount;

  const steps: {
    num: number;
    label: string;
    done: boolean;
    onClick: () => void;
  }[] = [
    {
      num: 1,
      label: 'Run Category 4 test',
      done: testScenarioCompleted,
      onClick: onRunCategory4Test,
    },
    {
      num: 2,
      label: 'Compare Plan A/B',
      done: testScenarioCompleted || hasReplan || hasBooking,
      onClick: () => onJumpTo('comparison-section'),
    },
    {
      num: 3,
      label: 'Approve',
      done: approvedInitial,
      onClick: () => onJumpTo('approval-section'),
    },
    {
      num: 4,
      label: 'Rain replan',
      done: hasReplan,
      onClick: () => (hasReplan ? onJumpTo('replan-section') : onTriggerRainReplan()),
    },
    {
      num: 5,
      label: 'Approve updated replan',
      done: approvedUpdated,
      onClick: () => onJumpTo('approval-section'),
    },
    {
      num: 6,
      label: `Results ${passCount}/${totalCount}`,
      done: allPassed,
      onClick: () => onJumpTo('verification-results'),
    },
  ];

  return (
    <nav
      aria-label="2-minute demo flow guide"
      className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:px-5 sm:py-4 min-w-0 w-full"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3 min-w-0">
        <p className="text-xs font-semibold text-[#164232] break-words">
          2-minute judge demo flow
        </p>
        <p className="text-xs text-[#5F5648] break-words">
          Tap any step to jump or run · Mock data only
        </p>
      </div>

      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 min-w-0">
        {steps.map((step, idx) => (
          <li key={step.num} className="flex items-center gap-1.5 min-w-0 max-w-full">
            <button
              type="button"
              onClick={step.onClick}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer text-left leading-snug max-w-full ${
                step.done
                  ? 'bg-[#E9F2EC] border-[#CFE0D4] text-[#164232]'
                  : 'bg-[#FAF8F4] border-[#E2D8C7] text-[#1C2620] hover:border-[#164232]/50'
              }`}
            >
              {step.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
              ) : (
                <span className="font-mono font-semibold tabular-nums text-[#7B6E5B] shrink-0">
                  {step.num}.
                </span>
              )}
              <span className="break-words">{step.label}</span>
            </button>
            {idx < steps.length - 1 && (
              <ArrowRight
                className="w-3.5 h-3.5 text-[#B4A790] shrink-0 hidden sm:inline"
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
