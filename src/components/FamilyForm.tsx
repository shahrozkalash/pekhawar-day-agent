import { AREAS } from '../data/peshawarPlaces';
import type { Area, DayOfWeek, FamilyRequest, FoodPreference, PlaceType } from '../types/agent';
import { placeTypeLabel } from '../utils/format';
import { RomanUrduQuickInput } from './RomanUrduQuickInput';

const DAYS: DayOfWeek[] = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const FOOD_PREFS: FoodPreference[] = [
  'Traditional Pashtun',
  'BBQ & Karahi',
  'Vegetarian & Light',
  'Cafe & Snacks',
  'Any',
];
const ALL_INTERESTS: PlaceType[] = [
  'park',
  'museum/culture',
  'food',
  'rest/cafe',
  'activity',
  'shopping',
];

interface FamilyFormProps {
  request: FamilyRequest;
  onChange: (next: FamilyRequest) => void;
  onRunAgent: () => void;
  onResetDefault: () => void;
  isReplanActive: boolean;
  resetVersion?: number;
}

export function FamilyForm({
  request,
  onChange,
  onRunAgent,
  onResetDefault,
  isReplanActive,
  resetVersion = 0,
}: FamilyFormProps) {
  const toggleInterest = (type: PlaceType) => {
    const exists = request.interests.includes(type);
    const next = exists
      ? request.interests.filter((t) => t !== type)
      : [...request.interests, type];
    if (next.length > 0) {
      onChange({ ...request, interests: next });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunAgent();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0 w-full"
      aria-label="Family outing preferences"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 mb-5 border-b border-[#F1EBE0] min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F5648] break-words">Family profile · Khadaan ki tafseel</p>
          <h2 className="text-xl font-semibold text-[#1C2620] tracking-tight break-words">
            Plan Your Peshawar Day
          </h2>
        </div>
        <button
          type="button"
          onClick={onResetDefault}
          className="self-start sm:self-auto text-xs font-medium text-[#164232] hover:underline underline-offset-4 min-h-[40px] px-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          Reset default case
        </button>
      </div>

      <RomanUrduQuickInput
        request={request}
        resetVersion={resetVersion}
        onApplyParsed={(next) => {
          onChange(next);
        }}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 min-w-0">
        <div className="flex flex-col gap-1.5 min-w-0">
          <label htmlFor="family-size" className="text-xs font-medium text-[#4A4236]">
            Family size
          </label>
          <input
            id="family-size"
            type="number"
            min={2}
            max={12}
            value={request.familySize}
            onChange={(e) => {
              const size = Math.max(2, Math.min(12, Number(e.target.value) || 2));
              onChange({
                ...request,
                familySize: size,
                youngChildren: Math.min(request.youngChildren, size - 1),
              });
            }}
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="young-children" className="text-xs font-medium text-[#4A4236]">
            Young children
          </label>
          <input
            id="young-children"
            type="number"
            min={0}
            max={Math.max(0, request.familySize - 1)}
            value={request.youngChildren}
            onChange={(e) => {
              const maxKids = Math.max(0, request.familySize - 1);
              const val = Math.max(0, Math.min(maxKids, Number(e.target.value) || 0));
              onChange({ ...request, youngChildren: val });
            }}
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="budget-pkr" className="text-xs font-medium text-[#4A4236]">
            Total budget (PKR)
          </label>
          <input
            id="budget-pkr"
            type="number"
            min={1500}
            max={40000}
            step={500}
            value={request.totalBudgetPkr}
            onChange={(e) =>
              onChange({
                ...request,
                totalBudgetPkr: Math.max(1500, Math.min(40000, Number(e.target.value) || 1500)),
              })
            }
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="start-area" className="text-xs font-medium text-[#4A4236]">
            Start area
          </label>
          <select
            id="start-area"
            value={request.startArea}
            onChange={(e) => onChange({ ...request, startArea: e.target.value as Area })}
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] pl-2 pr-6 sm:px-3 text-xs sm:text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          >
            {AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="start-time" className="text-xs font-medium text-[#4A4236]">
            Start time
          </label>
          <input
            id="start-time"
            type="time"
            min="07:00"
            max="16:00"
            value={request.startTime}
            onChange={(e) => onChange({ ...request, startTime: e.target.value || '10:00' })}
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="day-of-week" className="text-xs font-medium text-[#4A4236]">
            Day (offer check)
          </label>
          <select
            id="day-of-week"
            value={request.dayOfWeek}
            onChange={(e) => onChange({ ...request, dayOfWeek: e.target.value as DayOfWeek })}
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          >
            {DAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5 col-span-2">
          <label htmlFor="food-pref" className="text-xs font-medium text-[#4A4236]">
            Food preference · Khaana pasand
          </label>
          <select
            id="food-pref"
            value={request.foodPreference}
            onChange={(e) =>
              onChange({ ...request, foodPreference: e.target.value as FoodPreference })
            }
            className="min-h-[44px] w-full rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
          >
            {FOOD_PREFS.map((pref) => (
              <option key={pref} value={pref}>
                {pref}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grandparent walking toggle + Interests */}
      <div className="mt-5 pt-5 border-t border-[#F1EBE0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 min-w-0">
        <div className="flex flex-col gap-2 min-w-0">
          <span className="text-xs font-medium text-[#4A4236] break-words">
            Grandparent cannot walk far? · Kam chalna?
          </span>
          <div className="flex flex-wrap sm:inline-flex rounded-lg bg-[#F1EBE0] p-1 gap-1 w-full sm:w-fit" role="group" aria-label="Grandparent low walking">
            <button
              type="button"
              onClick={() => onChange({ ...request, grandparentLowWalking: true })}
              aria-pressed={request.grandparentLowWalking}
              className={`min-h-[40px] px-3 sm:px-4 rounded-md text-xs font-semibold transition-colors cursor-pointer flex-1 sm:flex-initial text-center leading-snug sm:whitespace-nowrap ${
                request.grandparentLowWalking
                  ? 'bg-[#164232] text-white'
                  : 'text-[#4A4236] hover:text-[#1C2620]'
              }`}
            >
              Yes — low walking only
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...request, grandparentLowWalking: false })}
              aria-pressed={!request.grandparentLowWalking}
              className={`min-h-[40px] px-3 sm:px-4 rounded-md text-xs font-semibold transition-colors cursor-pointer flex-1 sm:flex-initial text-center leading-snug sm:whitespace-nowrap ${
                !request.grandparentLowWalking
                  ? 'bg-[#164232] text-white'
                  : 'text-[#4A4236] hover:text-[#1C2620]'
              }`}
            >
              No limit
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 flex-1 lg:items-end">
          <span className="text-xs font-medium text-[#4A4236]">Interests</span>
          <div className="flex flex-wrap gap-1.5 lg:justify-end">
            {ALL_INTERESTS.map((type) => {
              const active = request.interests.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleInterest(type)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#E9F2EC] border-[#164232] text-[#164232]'
                      : 'bg-[#FAF8F4] border-[#E2D8C7] text-[#5F5648] hover:border-[#C4B7A0]'
                  }`}
                >
                  {placeTypeLabel(type)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-[#F1EBE0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <p className="text-xs text-[#5F5648] break-words">
          {isReplanActive
            ? 'Updating inputs rebuilds a fresh dry-day plan from the 30 demo Peshawar places.'
            : 'Pre-loaded default: Family of 5 · Rs 8,000 · 2 young children · Grandparent low walking · Hayatabad 10:00 AM.'}
        </p>
        <button
          type="submit"
          className="min-h-[46px] px-6 rounded-xl bg-[#164232] text-white text-sm font-semibold hover:bg-[#0F2F23] active:scale-[0.99] transition-all cursor-pointer w-full sm:w-auto sm:whitespace-nowrap shrink-0"
        >
          Run Agent & Plan Day
        </button>
      </div>
    </form>
  );
}
