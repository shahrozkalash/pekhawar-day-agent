import { useEffect, useState } from 'react';
import {
  ROMAN_URDU_EXAMPLES,
  parseRomanUrduInput,
  type RomanUrduParseResult,
} from '../agent/romanUrduParser';
import type { FamilyRequest } from '../types/agent';

interface RomanUrduQuickInputProps {
  request: FamilyRequest;
  onApplyParsed: (nextRequest: FamilyRequest, result: RomanUrduParseResult) => void;
  resetVersion?: number;
}

export function RomanUrduQuickInput({
  request,
  onApplyParsed,
  resetVersion = 0,
}: RomanUrduQuickInputProps) {
  const [text, setText] = useState('');
  const [lastResult, setLastResult] = useState<RomanUrduParseResult | null>(null);

  useEffect(() => {
    if (resetVersion > 0) {
      setText('');
      setLastResult(null);
    }
  }, [resetVersion]);

  const runParse = (raw: string) => {
    setText(raw);
    const parsed = parseRomanUrduInput(raw, request);
    setLastResult(parsed);
    if (parsed.filled.length > 0) {
      onApplyParsed(parsed.nextRequest, parsed);
    }
  };

  return (
    <div className="mb-5 pb-5 border-b border-[#F1EBE0] space-y-3 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 min-w-0">
        <p className="text-xs font-semibold text-[#164232] break-words">
          Roman Urdu quick fill · Local rule-based parser
        </p>
        <p className="text-xs text-[#7B6E5B] break-words">
          No external AI API · Only fills fields it clearly understands
        </p>
      </div>

      {/* Tap-to-fill examples */}
      <div className="grid sm:grid-cols-2 gap-2 min-w-0">
        {ROMAN_URDU_EXAMPLES.map((ex) => {
          const isActive = lastResult?.rawText === ex.text;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => runParse(ex.text)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer min-w-0 w-full ${
                isActive
                  ? 'bg-[#E9F2EC] border-[#164232] text-[#164232]'
                  : 'bg-[#FAF8F4] border-[#E2D8C7] text-[#1C2620] hover:border-[#164232]/50'
              }`}
            >
              <span className="block text-[11px] font-semibold break-words">
                {ex.shortLabel}
              </span>
              <span className="block text-xs text-[#5F5648] mt-0.5 leading-snug break-words">
                “{ex.text}”
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional manual Roman Urdu text box */}
      <div className="flex flex-col sm:flex-row gap-2 min-w-0">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              runParse(text);
            }
          }}
          placeholder="Try: 4 log, 6000 budget, Hayatabad se 11 bajay, khana aur park"
          aria-label="Roman Urdu request text"
          className="flex-1 min-w-0 min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-xs sm:text-sm text-[#1C2620] placeholder:text-[#8E826E] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
        />
        <button
          type="button"
          onClick={() => runParse(text)}
          className="min-h-[42px] px-4 rounded-lg border border-[#164232] text-[#164232] bg-white hover:bg-[#E9F2EC] text-xs font-semibold transition-colors cursor-pointer w-full sm:w-auto sm:whitespace-nowrap shrink-0"
        >
          Parse & fill form
        </button>
      </div>

      {/* Honest readout of what got filled / warned / unrecognized */}
      {lastResult && (
        <div
          role="status"
          aria-live="polite"
          data-testid="roman-urdu-parse-result"
          className="rounded-xl bg-[#FAF8F4] border border-[#E2D8C7] p-3 text-xs space-y-1.5 min-w-0"
        >
          {lastResult.filled.length > 0 && (
            <div className="min-w-0">
              <p className="font-semibold text-[#166534] break-words">
                Filled {lastResult.filled.length} field(s) locally:
              </p>
              <ul className="mt-1 space-y-0.5 text-[#1C2620]">
                {lastResult.filled.map((item) => (
                  <li key={`${item.field}-${item.matchedText}`} className="break-words">
                    <span className="font-medium">{item.field}:</span> {item.value}{' '}
                    <span className="text-[#7B6E5B]">(from “{item.matchedText}”)</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {lastResult.warnings.map((w, idx) => (
            <p key={idx} className="text-[#9A3412] break-words">
              Note: {w}
            </p>
          ))}

          {lastResult.unrecognizedParts.length > 0 && (
            <p className="text-[#991B1B] break-words">
              Not understood (ignored honestly): “{lastResult.unrecognizedParts.join('”, “')}”
            </p>
          )}
        </div>
      )}
    </div>
  );
}
