import { useMemo, useState } from 'react';
import { formatTime12h } from '../agent/dayAgent';
import { AREAS } from '../data/peshawarPlaces';
import type { Area, PlaceEligibilityCheck, PlaceType, Setting, WalkingLevel } from '../types/agent';
import { formatPkr, placeTypeLabel } from '../utils/format';

interface PlacesDirectoryProps {
  checks: PlaceEligibilityCheck[];
}

const ALL_TYPES: PlaceType[] = [
  'food',
  'activity',
  'shopping',
  'park',
  'museum/culture',
  'rest/cafe',
];

export function PlacesDirectory({ checks }: PlacesDirectoryProps) {
  const [areaFilter, setAreaFilter] = useState<Area | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<PlaceType | 'All'>('All');
  const [walkFilter, setWalkFilter] = useState<WalkingLevel | 'All'>('All');
  const [settingFilter, setSettingFilter] = useState<Setting | 'All'>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return checks.filter(({ place }) => {
      if (areaFilter !== 'All' && place.area !== areaFilter) return false;
      if (typeFilter !== 'All' && place.type !== typeFilter) return false;
      if (walkFilter !== 'All' && place.walkingLevel !== walkFilter) return false;
      if (settingFilter !== 'All' && place.setting !== settingFilter) return false;
      if (
        q &&
        !place.name.toLowerCase().includes(q) &&
        !place.area.toLowerCase().includes(q) &&
        !place.summary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [checks, areaFilter, typeFilter, walkFilter, settingFilter, search]);

  return (
    <section className="space-y-5 min-w-0 w-full" aria-label="30 Peshawar demo places directory">
      <div className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-4 mb-5 border-b border-[#F1EBE0] min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F5648] break-words">
              Mock / Demo Dataset · 6 areas · Live eligibility against your family settings
            </p>
            <h2 className="text-2xl font-display font-semibold text-[#1C2620] tracking-tight break-words">
              30 Peshawar Places
            </h2>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#5F5648] shrink-0">
            Showing {filtered.length} of {checks.length}
          </p>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 min-w-0">
          <div className="col-span-2 md:col-span-1 flex flex-col gap-1 min-w-0">
            <label htmlFor="place-search" className="text-xs font-medium text-[#4A4236]">
              Search
            </label>
            <input
              id="place-search"
              type="search"
              placeholder="Name or keyword..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-area" className="text-xs font-medium text-[#4A4236]">
              Area
            </label>
            <select
              id="filter-area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as Area | 'All')}
              className="min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
            >
              <option value="All">All areas</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-type" className="text-xs font-medium text-[#4A4236]">
              Type
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as PlaceType | 'All')}
              className="min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
            >
              <option value="All">All types</option>
              {ALL_TYPES.map((t) => (
                <option key={t} value={t}>{placeTypeLabel(t)}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-walk" className="text-xs font-medium text-[#4A4236]">
              Walking
            </label>
            <select
              id="filter-walk"
              value={walkFilter}
              onChange={(e) => setWalkFilter(e.target.value as WalkingLevel | 'All')}
              className="min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
            >
              <option value="All">Any level</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-setting" className="text-xs font-medium text-[#4A4236]">
              Setting
            </label>
            <select
              id="filter-setting"
              value={settingFilter}
              onChange={(e) => setSettingFilter(e.target.value as Setting | 'All')}
              className="min-h-[42px] rounded-lg border border-[#D8CCB8] bg-[#FAF8F4] px-3 text-sm text-[#1C2620] focus:border-[#164232] focus:outline-none focus:ring-2 focus:ring-[#164232]/20"
            >
              <option value="All">All settings</option>
              <option value="indoor">Indoor</option>
              <option value="outdoor">Outdoor</option>
              <option value="mixed">Mixed</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E2D8C7] p-8 text-center">
          <p className="text-sm text-[#5F5648]">No mock venues match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setAreaFilter('All');
              setTypeFilter('All');
              setWalkFilter('All');
              setSettingFilter('All');
              setSearch('');
            }}
            className="mt-3 min-h-[42px] px-4 rounded-lg bg-[#164232] text-white text-xs font-semibold cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 min-w-0">
          {filtered.map((item) => {
            const { place, eligible, rejectionReasons, offerEval, familyBaseCostPkr } = item;
            return (
              <article
                key={place.id}
                className="rounded-2xl bg-white border border-[#E2D8C7] p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 text-xs text-[#5F5648]">
                    <span>
                      {place.area} · {placeTypeLabel(place.type)}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        eligible ? 'text-[#166534]' : 'text-[#991B1B]'
                      }`}
                    >
                      {eligible ? 'Eligible' : 'Filtered out'}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-[#1C2620] mt-1 tracking-tight">
                    {place.name}
                  </h3>
                  <p className="text-xs text-[#5F5648] leading-relaxed mt-1">
                    {place.summary}
                  </p>

                  <div className="flex flex-wrap gap-x-2.5 gap-y-1 mt-3 text-xs text-[#4A4236]">
                    <span className="font-mono tabular-nums">
                      {formatTime12h(place.openTime)} – {formatTime12h(place.closeTime)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatPkr(place.costPerPersonPkr)}/person</span>
                    <span aria-hidden="true">·</span>
                    <span>Walking: {place.walkingLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{place.setting}</span>
                    <span aria-hidden="true">·</span>
                    <span>{place.childFriendly ? 'Child-friendly' : 'Not for kids'}</span>
                  </div>

                  {!eligible && rejectionReasons.length > 0 && (
                    <p className="mt-2.5 text-xs text-[#991B1B]">
                      Reason: {rejectionReasons.join('; ')}
                    </p>
                  )}
                </div>

                {/* Offer rules box */}
                <div className="pt-3 border-t border-[#F1EBE0] text-xs space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 min-w-0">
                    <span className="font-semibold text-[#1C2620] break-words">
                      Offer: {place.offer.title}
                    </span>
                    <span className={`font-mono tabular-nums font-medium shrink-0 ${offerEval.eligible ? 'text-[#166534]' : 'text-[#7B6E5B]'}`}>
                      {offerEval.eligible
                        ? `−${formatPkr(offerEval.discountPkr)}`
                        : 'Not applied'}
                    </span>
                  </div>
                  <p className="text-[#5F5648] break-words">{place.offer.description}</p>
                  <p className="text-[#7B6E5B] break-words">
                    Days: {place.offer.validDays.join(', ')} · Min spend: {formatPkr(place.offer.minSpendPkr)} · Exp: {place.offer.expiryDate}
                  </p>
                  <p className="text-[#7B6E5B] break-words">
                    Excluded: {place.offer.excludedItems.join(', ')} · Family base: {formatPkr(familyBaseCostPkr)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
