import type { Area, DayOfWeek, FamilyRequest, FoodPreference, PlaceType } from '../types/agent';
import { formatTime12h } from './dayAgent';

export interface RomanUrduExample {
  id: string;
  text: string;
  shortLabel: string;
}

export interface ParsedFieldDetail {
  field: string;
  value: string;
  matchedText: string;
}

export interface RomanUrduParseResult {
  rawText: string;
  nextRequest: FamilyRequest;
  filled: ParsedFieldDetail[];
  warnings: string[];
  unrecognizedParts: string[];
}

export const ROMAN_URDU_EXAMPLES: RomanUrduExample[] = [
  {
    id: 'cat4-roman-urdu',
    shortLabel: 'Default family (5 log, Rs 8,000)',
    text: '5 log, 8000 budget, bachay hain, dada zyada chal nahi sakte',
  },
  {
    id: 'hayatabad-11',
    shortLabel: 'Hayatabad 11 AM (khana + park)',
    text: '4 log, 6000 budget, Hayatabad se 11 bajay, khana aur park',
  },
  {
    id: 'saddar-museum',
    shortLabel: 'Saddar 10 AM (museum + chai)',
    text: '6 log, 10000 budget, Saddar se 10 bajay, museum aur chai, dada kam chalna',
  },
  {
    id: 'honest-partial',
    shortLabel: 'Honest test (with unknown text)',
    text: '4 log, 5500 budget, University Town se 12 bajay, shopping aur biryani spot',
  },
];

const AREA_PATTERNS: { area: Area; regex: RegExp }[] = [
  { area: 'University Town', regex: /\buniversity\s+town\b|\buni\s+town\b|\bu\s+town\b/i },
  { area: 'Warsak Road', regex: /\bwarsak\s+road\b|\bwarsak\b/i },
  { area: 'Ring Road', regex: /\bring\s+road\b/i },
  { area: 'Old City', regex: /\bold\s+city\b|\bandroon\b|\bqissa\s+khwani\b/i },
  { area: 'Hayatabad', regex: /\bhayatabad\b/i },
  { area: 'Saddar', regex: /\bsaddar\b/i },
];

const DAY_PATTERNS: { day: DayOfWeek; regex: RegExp }[] = [
  { day: 'Mon', regex: /\b(mon|monday|peer)\b/i },
  { day: 'Tue', regex: /\b(tue|tues|tuesday|mangal)\b/i },
  { day: 'Wed', regex: /\b(wed|wednesday|budh)\b/i },
  { day: 'Thu', regex: /\b(thu|thurs|thursday|jumerat|jumeraat)\b/i },
  { day: 'Fri', regex: /\b(fri|friday|jumma|juma)\b/i },
  { day: 'Sat', regex: /\b(sat|saturday|hafta)\b/i },
  { day: 'Sun', regex: /\b(sun|sunday|itwar)\b/i },
];

const INTEREST_PATTERNS: { type: PlaceType; regex: RegExp; label: string }[] = [
  { type: 'park', regex: /\b(park|parks|bagh|baagh|garden)\b/i, label: 'Park' },
  { type: 'museum/culture', regex: /\b(museum|museums|culture|saqafat|heritage|qila|fort)\b/i, label: 'Museum / Culture' },
  { type: 'food', regex: /\b(khana|khaana|food|lunch|dinner|pulao|karahi|bbq|tikka|nashta)\b/i, label: 'Food' },
  { type: 'rest/cafe', regex: /\b(chai|qehwa|kahwa|cafe|coffee|tea|rest|aram)\b/i, label: 'Rest / Cafe' },
  { type: 'activity', regex: /\b(activity|activities|khel|play|arcade|fun|indoor)\b/i, label: 'Activity' },
  { type: 'shopping', regex: /\b(shopping|shop|bazar|bazaar|dukaan|crafts|shawls)\b/i, label: 'Shopping' },
];

const CONNECTOR_WORDS = new Set([
  'se',
  'say',
  'ka',
  'ki',
  'ke',
  'ko',
  'aur',
  'and',
  'with',
  'in',
  'at',
  'from',
  'for',
  'hain',
  'hai',
  'hu',
  'hoon',
  'ho',
  'baje',
  'bajay',
  'rs',
  'pkr',
  'rupees',
  'budget',
  'start',
  'subah',
  'dopehar',
  'shaam',
  'sham',
  'am',
  'pm',
  'par',
  'pe',
  'mein',
  'me',
  'only',
  'sirf',
]);

function normalizeTwoDigit(n: number): string {
  return String(Math.max(0, Math.min(59, n))).padStart(2, '0');
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function parseRomanUrduInput(
  rawText: string,
  base: FamilyRequest
): RomanUrduParseResult {
  const cleaned = rawText.trim();
  const next: FamilyRequest = { ...base, interests: [...base.interests] };
  const filled: ParsedFieldDetail[] = [];
  const warnings: string[] = [];

  if (!cleaned) {
    return {
      rawText,
      nextRequest: next,
      filled: [],
      warnings: ['Type a Roman Urdu request or tap one of the quick examples first.'],
      unrecognizedParts: [],
    };
  }

  let remainder = cleaned;
  const consume = (matchStr: string) => {
    remainder = remainder.replace(matchStr, ' ');
  };

  // 1. Family size (e.g., "5 log", "4 banday", "6 afraad", "family of 5")
  const sizeMatch =
    cleaned.match(/\b(\d{1,2})\s*(log|logo|logon|banday|bande|afraad|afrad|people|members|persons)\b/i) ??
    cleaned.match(/\bfamily\s+of\s+(\d{1,2})\b/i);
  if (sizeMatch) {
    const rawSize = Number(sizeMatch[1]);
    const clampedSize = clamp(rawSize, 2, 12);
    next.familySize = clampedSize;
    next.youngChildren = Math.min(next.youngChildren, Math.max(0, clampedSize - 1));
    filled.push({
      field: 'Family size',
      value: `${clampedSize} people`,
      matchedText: sizeMatch[0].trim(),
    });
    if (rawSize !== clampedSize) {
      warnings.push(`Family size ${rawSize} was clamped to supported range (2–12).`);
    }
    consume(sizeMatch[0]);
  }

  // 2. Budget in PKR (e.g., "8000 budget", "8 hazar", "Rs 6,000", "budget 7500")
  const budgetHazarMatch = remainder.match(/\b(\d+(?:\.\d+)?)\s*(hazar|hazaar|k)\b(?:\s*budget)?/i);
  const budgetNumMatch =
    !budgetHazarMatch
      ? remainder.match(/\b(?:rs\.?|pkr)\s*(\d[\d,]*)(?:\s*budget)?/i) ??
        remainder.match(/\b(\d[\d,]{2,6})\s*(?:budget|rupees|rupay|pkr|rs\.?)\b/i) ??
        remainder.match(/\bbudget\s*(?:of|:)?\s*(?:rs\.?|pkr)?\s*(\d[\d,]*)\b/i)
      : null;

  if (budgetHazarMatch) {
    const rawBudget = Math.round(Number(budgetHazarMatch[1]) * 1000);
    const clampedBudget = clamp(rawBudget, 1500, 40000);
    next.totalBudgetPkr = clampedBudget;
    filled.push({
      field: 'Total budget',
      value: `Rs ${clampedBudget.toLocaleString()}`,
      matchedText: budgetHazarMatch[0].trim(),
    });
    if (rawBudget !== clampedBudget) {
      warnings.push(`Budget Rs ${rawBudget.toLocaleString()} was clamped to Rs 1,500–40,000.`);
    }
    consume(budgetHazarMatch[0]);
  } else if (budgetNumMatch) {
    const rawBudget = Number(budgetNumMatch[1].replace(/,/g, ''));
    if (Number.isFinite(rawBudget) && rawBudget >= 500) {
      const clampedBudget = clamp(rawBudget, 1500, 40000);
      next.totalBudgetPkr = clampedBudget;
      filled.push({
        field: 'Total budget',
        value: `Rs ${clampedBudget.toLocaleString()}`,
        matchedText: budgetNumMatch[0].trim(),
      });
      if (rawBudget !== clampedBudget) {
        warnings.push(`Budget Rs ${rawBudget.toLocaleString()} was clamped to Rs 1,500–40,000.`);
      }
      consume(budgetNumMatch[0]);
    }
  }

  // 3. Young children
  const noKidsMatch = remainder.match(/\b(bachay|bache|bacha|kids|children)\s*(nahi|nai|no|na)\b/i) ??
    remainder.match(/\b(no|without)\s*(kids|children|bachay|bache)\b/i);
  const exactKidsMatch = !noKidsMatch
    ? remainder.match(/\b(\d{1,2})\s*(chotay\s+)?(bachay|bache|bacha|kids|children)\b/i)
    : null;
  const kidsPresentMatch = !noKidsMatch && !exactKidsMatch
    ? remainder.match(/\b(chotay\s+)?(bachay|bache|bacha|kids|children)\s*(hain|hai|saath|sath|with)?\b/i)
    : null;

  if (noKidsMatch) {
    next.youngChildren = 0;
    filled.push({
      field: 'Young children',
      value: '0 children',
      matchedText: noKidsMatch[0].trim(),
    });
    consume(noKidsMatch[0]);
  } else if (exactKidsMatch) {
    const maxKids = Math.max(0, next.familySize - 1);
    const rawKids = Number(exactKidsMatch[1]);
    const clampedKids = clamp(rawKids, 0, maxKids);
    next.youngChildren = clampedKids;
    filled.push({
      field: 'Young children',
      value: `${clampedKids} young child(ren)`,
      matchedText: exactKidsMatch[0].trim(),
    });
    if (rawKids !== clampedKids) {
      warnings.push(`Young children count ${rawKids} adjusted to ${clampedKids} for family of ${next.familySize}.`);
    }
    consume(exactKidsMatch[0]);
  } else if (kidsPresentMatch) {
    const assumedKids = next.familySize >= 4 ? 2 : 1;
    const clampedKids = Math.min(assumedKids, Math.max(0, next.familySize - 1));
    next.youngChildren = clampedKids;
    filled.push({
      field: 'Young children',
      value: `${clampedKids} young child(ren) (default)`,
      matchedText: kidsPresentMatch[0].trim(),
    });
    warnings.push(`"${kidsPresentMatch[0].trim()}" did not include an exact count, so set to ${clampedKids} young child(ren).`);
    consume(kidsPresentMatch[0]);
  }

  // 4. Grandparent walking limit
  const lowWalkMatch =
    remainder.match(
      /\b(dada|dadi|nana|nani|buzurg|grandparent|grandpa|grandma)\s*(jaan\s*)?(zyada|ziada|bht|bohat)?\s*(chal\s*nahi\s*sakt[ei]|kam\s*chalna|nahi\s*chal\s*sakt[ei]|low\s*walk(?:ing)?)\b/i
    ) ??
    remainder.match(/\b(dada|dadi|nana|nani|buzurg|grandparent)\s*(low\s*walking|kam\s*chalna)\b/i) ??
    remainder.match(/\b(kam\s*chalna|low\s*walking|zyada\s*chal\s*nahi\s*sakt[ei])\b/i);
  const noWalkLimitMatch = !lowWalkMatch
    ? remainder.match(/\b(no\s*walk(?:ing)?\s*limit|sab\s*chal\s*sakt[ei]\s*hain|walk\s*ok|no\s*grandparent)\b/i)
    : null;

  if (lowWalkMatch) {
    next.grandparentLowWalking = true;
    filled.push({
      field: 'Grandparent walking',
      value: 'Yes — low walking only',
      matchedText: lowWalkMatch[0].trim(),
    });
    consume(lowWalkMatch[0]);
  } else if (noWalkLimitMatch) {
    next.grandparentLowWalking = false;
    filled.push({
      field: 'Grandparent walking',
      value: 'No limit',
      matchedText: noWalkLimitMatch[0].trim(),
    });
    consume(noWalkLimitMatch[0]);
  }

  // 5. Start area
  for (const { area, regex } of AREA_PATTERNS) {
    const match = remainder.match(regex);
    if (match) {
      next.startArea = area;
      filled.push({
        field: 'Start area',
        value: area,
        matchedText: match[0].trim(),
      });
      consume(match[0]);
      break;
    }
  }

  // 6. Start time (e.g., "11 bajay", "10:30 AM", "12 baje", "subah 9 bajay")
  const timeMatch =
    remainder.match(/\b(?:subah|dopehar|shaam|sham)?\s*(\d{1,2})(?::(\d{2}))?\s*(bajay|baje|am|pm)\b/i) ??
    remainder.match(/\b(\d{1,2}):(\d{2})\b/);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const min = Number(timeMatch[2] ?? '0');
    const token = timeMatch[0].toLowerCase();
    if ((token.includes('pm') || token.includes('dopehar') || token.includes('shaam') || token.includes('sham')) && hour < 12) {
      hour += 12;
    } else if (hour >= 1 && hour <= 6) {
      hour += 12;
    }
    const clampedHour = clamp(hour, 7, 16);
    const formatted24 = `${normalizeTwoDigit(clampedHour)}:${normalizeTwoDigit(min)}`;
    next.startTime = formatted24;
    filled.push({
      field: 'Start time',
      value: formatTime12h(formatted24),
      matchedText: timeMatch[0].trim(),
    });
    if (hour !== clampedHour) {
      warnings.push(`Start time ${hour}:${normalizeTwoDigit(min)} was adjusted into supported day range (7:00 AM – 4:00 PM).`);
    }
    consume(timeMatch[0]);
  }

  // 7. Day of week (optional)
  for (const { day, regex } of DAY_PATTERNS) {
    const match = remainder.match(regex);
    if (match) {
      next.dayOfWeek = day;
      filled.push({
        field: 'Day',
        value: day,
        matchedText: match[0].trim(),
      });
      consume(match[0]);
      break;
    }
  }

  // 8. Food preference keywords (specific styles)
  let matchedFoodPref: FoodPreference | null = null;
  const bbqMatch = remainder.match(/\b(bbq|karahi|tikka|seekh)\b/i);
  const vegMatch = remainder.match(/\b(veg|vegetarian|sabzi|light\s*food)\b/i);
  const pashtunMatch = remainder.match(/\b(pashtun|kabuli|pulao|chapli|shinwari|traditional)\b/i);
  const cafeFoodMatch = remainder.match(/\b(snacks?|sandwich|bakery)\b/i);

  if (bbqMatch) {
    matchedFoodPref = 'BBQ & Karahi';
    consume(bbqMatch[0]);
  } else if (vegMatch) {
    matchedFoodPref = 'Vegetarian & Light';
    consume(vegMatch[0]);
  } else if (pashtunMatch) {
    matchedFoodPref = 'Traditional Pashtun';
    consume(pashtunMatch[0]);
  } else if (cafeFoodMatch) {
    matchedFoodPref = 'Cafe & Snacks';
    consume(cafeFoodMatch[0]);
  }

  if (matchedFoodPref) {
    next.foodPreference = matchedFoodPref;
    filled.push({
      field: 'Food preference',
      value: matchedFoodPref,
      matchedText: (bbqMatch ?? vegMatch ?? pashtunMatch ?? cafeFoodMatch)?.[0].trim() ?? matchedFoodPref,
    });
  }

  // 9. Interests
  const detectedInterests: PlaceType[] = [];
  const matchedInterestLabels: string[] = [];
  const matchedInterestTokens: string[] = [];

  for (const item of INTEREST_PATTERNS) {
    const match = remainder.match(item.regex);
    if (match) {
      if (!detectedInterests.includes(item.type)) {
        detectedInterests.push(item.type);
        matchedInterestLabels.push(item.label);
      }
      matchedInterestTokens.push(match[0].trim());
      consume(match[0]);
    }
  }

  if (detectedInterests.length > 0) {
    next.interests = detectedInterests;
    filled.push({
      field: 'Interests',
      value: matchedInterestLabels.join(', '),
      matchedText: matchedInterestTokens.join(', '),
    });
  }

  // Check if any meaningful words remain unrecognized
  const unrecognizedParts = remainder
    .split(/[,.;]+/)
    .map((segment) =>
      segment
        .split(/\s+/)
        .map((w) => w.replace(/[^a-zA-Z0-9'-]/g, '').trim())
        .filter((w) => w.length > 1 && !CONNECTOR_WORDS.has(w.toLowerCase()))
        .join(' ')
    )
    .filter((phrase) => phrase.length > 0);

  if (filled.length === 0) {
    warnings.push('No known family fields were recognized. Existing form values were kept unchanged.');
  }

  return {
    rawText: cleaned,
    nextRequest: next,
    filled,
    warnings,
    unrecognizedParts,
  };
}
