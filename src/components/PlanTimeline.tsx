import { Car, Clock, CloudRain, Sun, Umbrella } from 'lucide-react';
import { formatTime12h } from '../agent/dayAgent';
import type { ItineraryStop, PlanOption } from '../types/agent';
import { formatPkr, placeImageSrc, placeTypeLabel } from '../utils/format';

interface PlanTimelineProps {
  plan: PlanOption;
  titleOverride?: string;
  compact?: boolean;
}

function StopStatusText({ stop }: { stop: ItineraryStop }) {
  if (stop.status === 'completed') {
    return (
      <span className="text-xs font-semibold text-[#166534]">
        Completed · Kept
      </span>
    );
  }
  if (stop.status === 'kept') {
    return (
      <span className="text-xs font-semibold text-[#164232]">
        Still valid · Kept
      </span>
    );
  }
  if (stop.status === 'added') {
    return (
      <span className="text-xs font-semibold text-[#9A3412]">
        New rain-safe stop
      </span>
    );
  }
  if (stop.status === 'replaced') {
    return (
      <span className="text-xs font-semibold text-[#991B1B]">
        Removed in replan
      </span>
    );
  }
  return null;
}

export function PlanTimeline({ plan, titleOverride, compact = false }: PlanTimelineProps) {
  return (
    <div className="space-y-4 min-w-0 w-full">
      {titleOverride && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#E2D8C7] min-w-0">
          <h3 className="text-base font-semibold text-[#1C2620] break-words min-w-0">{titleOverride}</h3>
          <span className="font-mono text-xs font-semibold tabular-nums text-[#164232] shrink-0">
            {formatPkr(plan.totalCostPkr)}
          </span>
        </div>
      )}

      <ol className="space-y-3 min-w-0">
        {plan.stops.map((stop) => {
          const img = compact ? null : placeImageSrc(stop.place);
          const isRemoved = stop.status === 'replaced';
          const isNew = stop.status === 'added';
          const isCompleted = stop.status === 'completed';

          return (
            <li key={`${plan.id}-${stop.place.id}-${stop.stopNumber}`} className="min-w-0">
              {/* Travel connector row */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5F5648] px-1 pb-1.5 font-mono tabular-nums min-w-0">
                <Car className="w-3.5 h-3.5 text-[#9C7842] shrink-0" aria-hidden="true" />
                <span className="break-words">
                  {stop.travelFromPrev.fromArea} → {stop.travelFromPrev.toArea}
                </span>
                <span aria-hidden="true">·</span>
                <span>{stop.travelFromPrev.minutes} min</span>
                <span aria-hidden="true">·</span>
                <span>{formatPkr(stop.travelFromPrev.costPkr)} ride</span>
              </div>

              <article
                className={`rounded-2xl border overflow-hidden transition-colors min-w-0 ${
                  isRemoved
                    ? 'bg-[#FEF2F2]/60 border-[#FECACA]'
                    : isNew
                      ? 'bg-[#FFFBEB]/60 border-[#FCD34D]/60'
                      : isCompleted
                        ? 'bg-[#F0FDF4]/60 border-[#BBF7D0]'
                        : 'bg-white border-[#E2D8C7]'
                }`}
              >
                <div className={img ? 'grid sm:grid-cols-[160px_1fr] min-w-0' : 'block min-w-0'}>
                  {img && (
                    <div className="relative h-36 sm:h-full bg-gradient-to-br from-[#164232] to-[#275C47] overflow-hidden">
                      <img
                        src={img}
                        alt={stop.place.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <div className="p-3.5 sm:p-5 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-[#5F5648] min-w-0">
                        <span className="font-mono font-semibold tabular-nums text-[#164232]">
                          Stop {stop.stopNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {formatTime12h(stop.arrivalTime)} – {formatTime12h(stop.departureTime)}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="break-words">{stop.place.area}</span>
                      </div>
                      <StopStatusText stop={stop} />
                    </div>

                    <h4
                      className={`text-base sm:text-lg font-semibold mt-1 tracking-tight break-words ${
                        isRemoved ? 'line-through text-[#7F1D1D]' : 'text-[#1C2620]'
                      }`}
                    >
                      {stop.place.name}
                    </h4>

                    <p className="text-xs text-[#5F5648] mt-1 leading-relaxed break-words">
                      {stop.place.summary}
                    </p>

                    <p className="text-xs text-[#7B6E5B] italic mt-1 break-words">
                      “{stop.place.romanUrduNote}”
                    </p>

                    {/* Clean unboxed inline metadata */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-3 text-xs text-[#4A4236] min-w-0">
                      <span>{placeTypeLabel(stop.place.type)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Walking: {stop.place.walkingLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {stop.place.rainSafe ? (
                          <>
                            <Umbrella className="w-3 h-3 text-[#164232] shrink-0" aria-hidden="true" />
                            <span>{stop.place.setting} (rain-safe)</span>
                          </>
                        ) : (
                          <>
                            {stop.status === 'replaced' ? (
                              <CloudRain className="w-3 h-3 text-[#991B1B] shrink-0" aria-hidden="true" />
                            ) : (
                              <Sun className="w-3 h-3 text-[#9C7842] shrink-0" aria-hidden="true" />
                            )}
                            <span>{stop.place.setting}</span>
                          </>
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stop.place.childFriendly ? 'Bachay friendly' : 'Adults only'}</span>
                    </div>

                    {/* Cost & Offer breakdown row */}
                    <div className="mt-3 pt-3 border-t border-[#F1EBE0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs min-w-0">
                      <div className="text-[#4A4236] break-words min-w-0">
                        {stop.offerApplied.eligible ? (
                          <span className="text-[#166534] font-medium">
                            {stop.place.offer.title}: −{formatPkr(stop.offerApplied.discountPkr)}
                          </span>
                        ) : (
                          <span className="text-[#7B6E5B]">
                            Offer skipped: {stop.offerApplied.reason}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums shrink-0">
                        {stop.offerApplied.discountPkr > 0 && (
                          <span className="line-through text-[#7B6E5B]">
                            {formatPkr(stop.familyBaseCostPkr)}
                          </span>
                        )}
                        <span className="font-semibold text-[#1C2620]">
                          {formatPkr(stop.netStopCostPkr)}
                        </span>
                        <span className="text-[#7B6E5B]">
                          · bal {formatPkr(stop.remainingBudgetPkr)}
                        </span>
                      </div>
                    </div>

                    {stop.statusNote && (
                      <p className="mt-2 text-xs text-[#5F5648] font-medium break-words">
                        Note: {stop.statusNote}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
