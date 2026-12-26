import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AgentStepLog } from '../types/agent';

interface AgentStepsPanelProps {
  steps: AgentStepLog[];
  replanSteps?: AgentStepLog[];
}

export function AgentStepsPanel({ steps, replanSteps = [] }: AgentStepsPanelProps) {
  const allSteps = [...steps, ...replanSteps];
  const [expandedStep, setExpandedStep] = useState<number | null>(
    replanSteps.length > 0 ? 6 : 2
  );

  useEffect(() => {
    if (replanSteps.length > 0) {
      setExpandedStep(6);
    }
  }, [replanSteps.length]);

  const toggle = (num: number) => {
    setExpandedStep((prev) => (prev === num ? null : num));
  };

  return (
    <section
      id="agent-steps"
      aria-label="Agent reasoning steps"
      className="scroll-mt-20 rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 mb-2 border-b border-[#F1EBE0] min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648] break-words">Transparent reasoning · Har qadam</p>
          <h2 className="text-xl font-semibold text-[#1C2620] tracking-tight break-words">
            Agent steps
          </h2>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#5F5648] whitespace-nowrap shrink-0">
          {allSteps.length} steps logged
        </span>
      </div>

      <ol className="divide-y divide-[#F1EBE0]">
        {allSteps.map((step) => {
          const isOpen = expandedStep === step.stepNumber;
          const isReplan = step.stepNumber === 6;
          return (
            <li key={step.stepNumber} className="py-3.5 first:pt-2 last:pb-1">
              <button
                type="button"
                onClick={() => toggle(step.stepNumber)}
                aria-expanded={isOpen}
                className="w-full text-left flex items-start justify-between gap-3 group cursor-pointer min-h-[44px]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-semibold tabular-nums ${
                      isReplan
                        ? 'bg-[#FFFBEB] text-[#9A3412] border border-[#F59E0B]/40'
                        : 'bg-[#E9F2EC] text-[#164232]'
                    }`}
                  >
                    {step.stepNumber}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-[#1C2620] group-hover:text-[#164232] transition-colors">
                        {step.title}
                      </span>
                      <span className="text-xs text-[#7B6E5B]">· {step.romanUrduTag}</span>
                    </div>
                    <p className="text-xs text-[#5F5648] leading-relaxed mt-1">
                      {step.summary}
                    </p>
                  </div>
                </div>
                <span className="text-[#5F5648] mt-1 shrink-0" aria-hidden="true">
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              {step.metrics && step.metrics.length > 0 && (
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 pl-0 sm:pl-10 mt-2 text-xs min-w-0">
                  {step.metrics.map((m) => (
                    <div key={m.label} className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                      <span className="text-[#7B6E5B] break-words">{m.label}:</span>
                      <span className="font-mono font-semibold tabular-nums text-[#1C2620] break-words">
                        {m.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {isOpen && step.details.length > 0 && (
                <ul className="mt-3 ml-0 sm:ml-10 space-y-1.5 text-xs text-[#4A4236] leading-relaxed bg-[#FAF8F4] rounded-lg p-3 border border-[#EDE5D7] min-w-0">
                  {step.details.map((line, i) => (
                    <li key={i} className="flex gap-2 min-w-0">
                      <span className="text-[#9C7842] shrink-0" aria-hidden="true">
                        –
                      </span>
                      <span className="min-w-0 break-words">{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
