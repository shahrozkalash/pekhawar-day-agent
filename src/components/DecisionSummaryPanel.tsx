import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DecisionSummary } from '../agent/decisionSummary';
import type { FamilyRequest } from '../types/agent';

interface DecisionSummaryPanelProps {
  summary: DecisionSummary;
  request: FamilyRequest;
}

interface VertexNarrativeState {
  status: 'idle' | 'loading' | 'vertex' | 'fallback';
  narrative?: string;
  romanUrduTip?: string;
  model?: string;
  message?: string;
}

export function DecisionSummaryPanel({ summary, request }: DecisionSummaryPanelProps) {
  const [aiState, setAiState] = useState<VertexNarrativeState>({ status: 'idle' });

  const planSignature = [
    request.familySize,
    request.youngChildren,
    request.grandparentLowWalking,
    request.totalBudgetPkr,
    request.startArea,
    request.startTime,
    request.dayOfWeek,
    summary.recommendedLabel,
    summary.rejectedTotalCount,
    summary.replanSection.hasReplan,
    summary.replanSection.deltaLine,
  ].join('|');

  useEffect(() => {
    setAiState({ status: 'idle' });
  }, [planSignature]);

  const handleRequestVertexSummary = async () => {
    setAiState({ status: 'loading' });
    try {
      const response = await fetch('/api/agent/narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          familySize: request.familySize,
          youngChildren: request.youngChildren,
          grandparentLowWalking: request.grandparentLowWalking,
          totalBudgetPkr: request.totalBudgetPkr,
          startArea: request.startArea,
          startTime: request.startTime,
          dayOfWeek: request.dayOfWeek,
          recommendedLabel: summary.recommendedLabel,
          otherLabel: summary.otherLabel,
          winnerPoints: summary.winnerPoints,
          rejectedTotalCount: summary.rejectedTotalCount,
          rejectedSample: summary.rejectedItems.map(
            (item) => `${item.placeName} (${item.area}): ${item.reasons.join('; ')}`
          ),
          blockedOfferCounts: summary.blockedCounts,
          hasReplan: summary.replanSection.hasReplan,
          replanDeltaLine: summary.replanSection.deltaLine,
        }),
      });

      const data = (await response.json()) as {
        source?: string;
        available?: boolean;
        model?: string;
        narrative?: string;
        romanUrduTip?: string;
        message?: string;
      };

      if (data.available && data.source === 'vertex-ai' && data.narrative) {
        setAiState({
          status: 'vertex',
          model: data.model ?? 'gemini-helium',
          narrative: data.narrative,
          romanUrduTip: data.romanUrduTip,
        });
      } else {
        setAiState({
          status: 'fallback',
          message:
            data.message ??
            'Vertex AI (Gemini) is unavailable in this environment. Showing the verified rule-based explanation instead.',
        });
      }
    } catch {
      setAiState({
        status: 'fallback',
        message:
          'Could not reach the server Vertex AI endpoint right now. Showing the verified rule-based explanation instead.',
      });
    }
  };

  return (
    <section
      id="how-agent-decided"
      aria-label="How the agent decided"
      className="scroll-mt-20 rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 mb-5 border-b border-[#F1EBE0] min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648] break-words">
            Rule-based explanation · Agent ne faisla kaise kiya
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#1C2620] tracking-tight break-words">
            How the agent decided
          </h2>
          <p className="text-xs font-mono text-[#7B6E5B] mt-0.5 break-words">
            Mock data only · Optional server-side Vertex AI (ADC, no API key)
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestVertexSummary}
          disabled={aiState.status === 'loading'}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-[#164232] bg-white text-[#164232] hover:bg-[#E9F2EC] disabled:opacity-60 text-xs font-semibold transition-colors cursor-pointer w-full sm:w-auto text-center leading-snug sm:whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {aiState.status === 'loading'
              ? 'Asking Vertex AI...'
              : 'Summarize with Vertex AI'}
          </span>
        </button>
      </div>

      {/* Live Vertex AI summary OR honest rule-based fallback notice */}
      {aiState.status === 'vertex' && (
        <div
          role="status"
          aria-live="polite"
          data-testid="vertex-ai-result"
          className="rounded-xl bg-[#E9F2EC] border border-[#CFE0D4] p-3.5 sm:p-4 mb-5 space-y-1.5 min-w-0"
        >
          <p className="text-xs font-semibold text-[#164232] break-words">
            Vertex AI summary · {aiState.model} (Application Default Credentials)
          </p>
          <p className="text-xs sm:text-sm text-[#1C2620] leading-relaxed break-words">
            {aiState.narrative}
          </p>
          {aiState.romanUrduTip && (
            <p className="text-xs text-[#164232] italic break-words">
              “{aiState.romanUrduTip}”
            </p>
          )}
        </div>
      )}

      {aiState.status === 'fallback' && (
        <div
          role="status"
          aria-live="polite"
          data-testid="vertex-ai-fallback"
          className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 p-3.5 mb-5 text-xs text-[#9A3412] leading-relaxed break-words"
        >
          <strong className="font-semibold">Rule-based fallback active:</strong>{' '}
          {aiState.message}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5 min-w-0">
        {/* 1. Why recommended plan won */}
        <div className="space-y-2 min-w-0">
          <h3 className="text-sm font-semibold text-[#164232] break-words">
            1. Why {summary.recommendedLabel} won over {summary.otherLabel}
          </h3>
          <ul className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
            {summary.winnerPoints.map((pt, i) => (
              <li key={i} className="flex gap-2 min-w-0">
                <span className="text-[#164232] font-semibold shrink-0" aria-hidden="true">
                  –
                </span>
                <span className="min-w-0 break-words">{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 2. What was rejected and why */}
        <div className="space-y-2 min-w-0">
          <h3 className="text-sm font-semibold text-[#991B1B] break-words">
            2. Rejected places ({summary.rejectedTotalCount} filtered out)
          </h3>
          {summary.rejectedItems.length === 0 ? (
            <p className="text-xs text-[#5F5648] leading-relaxed break-words">
              All 30 mock venues passed your current walking, child-friendly, and opening-hour constraints.
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
              {summary.rejectedItems.map((item) => (
                <li key={item.placeName} className="flex gap-2 min-w-0">
                  <span className="text-[#991B1B] shrink-0" aria-hidden="true">
                    ×
                  </span>
                  <span className="min-w-0 break-words">
                    <strong className="font-semibold text-[#1C2620]">{item.placeName}</strong>{' '}
                    ({item.area}): {item.reasons.join('; ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 3. Offer conditions that blocked savings */}
        <div className="space-y-2 pt-4 md:pt-5 border-t border-[#F1EBE0] min-w-0">
          <h3 className="text-sm font-semibold text-[#9A3412] break-words">
            3. Offer rules that blocked savings
          </h3>
          <p className="text-xs font-mono tabular-nums text-[#5F5648] break-words">
            {summary.blockedCounts.expired} expired · {summary.blockedCounts.wrongDay} wrong day ·{' '}
            {summary.blockedCounts.minSpend} below minimum spend
          </p>
          {summary.blockedOffers.length === 0 ? (
            <p className="text-xs text-[#5F5648] break-words">
              Every mock offer qualified under current day, date, and spend settings.
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
              {summary.blockedOffers.slice(0, 6).map((offer) => (
                <li key={`${offer.placeName}-${offer.offerTitle}`} className="flex gap-2 min-w-0">
                  <span className="text-[#9C7842] shrink-0" aria-hidden="true">
                    –
                  </span>
                  <span className="min-w-0 break-words">
                    <strong className="font-semibold text-[#1C2620]">{offer.placeName}</strong>{' '}
                    — {offer.reason}
                  </span>
                </li>
              ))}
              {summary.blockedOffers.length > 6 && (
                <li className="text-[#7B6E5B] break-words">
                  + {summary.blockedOffers.length - 6} more skipped offers visible inside the Places (30) tab.
                </li>
              )}
            </ul>
          )}
        </div>

        {/* 4. What changed in rain replan */}
        <div className="space-y-2 pt-4 md:pt-5 border-t border-[#F1EBE0] min-w-0">
          <h3 className="text-sm font-semibold text-[#1C2620] break-words">
            4. What changed in the rain replan
          </h3>
          <p className="text-xs text-[#4A4236] leading-relaxed break-words">
            {summary.replanSection.summaryLine}
          </p>
          {summary.replanSection.hasReplan && (
            <div className="space-y-1.5 text-xs text-[#4A4236] leading-relaxed">
              <p className="font-mono tabular-nums font-semibold text-[#164232] break-words">
                {summary.replanSection.deltaLine}
              </p>
              <p className="break-words">
                <strong className="text-[#166534]">Kept:</strong>{' '}
                {summary.replanSection.keptLines.join(' · ')}
              </p>
              <p className="break-words">
                <strong className="text-[#991B1B]">Removed:</strong>{' '}
                {summary.replanSection.removedLines.join(' · ')}
              </p>
              <p className="break-words">
                <strong className="text-[#9A3412]">Added indoor:</strong>{' '}
                {summary.replanSection.addedLines.join(' · ')}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
