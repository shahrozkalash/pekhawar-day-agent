import type { Place, PlaceType } from '../types/agent';
import { heroImage } from '../assets/images/hero';
import { chaiImage } from '../assets/images/chai';
import { museumImage } from '../assets/images/museum';
import { foodImage } from '../assets/images/food';

export const IMAGE_MAP = {
  hero: heroImage,
  chai: chaiImage,
  museum: museumImage,
  food: foodImage,
} as const;

export function formatPkr(amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}Rs ${Math.abs(Math.round(amount)).toLocaleString('en-US')}`;
}

export function placeTypeLabel(type: PlaceType): string {
  switch (type) {
    case 'food':
      return 'Food';
    case 'activity':
      return 'Activity';
    case 'shopping':
      return 'Shopping';
    case 'park':
      return 'Park';
    case 'museum/culture':
      return 'Museum / Culture';
    case 'rest/cafe':
      return 'Rest / Cafe';
  }
}

export function placeImageSrc(place: Place): string | null {
  if (place.featuredImageKey) return IMAGE_MAP[place.featuredImageKey];
  if (place.type === 'food') return IMAGE_MAP.food;
  if (place.type === 'rest/cafe') return IMAGE_MAP.chai;
  if (place.type === 'museum/culture') return IMAGE_MAP.museum;
  if (place.type === 'park') return IMAGE_MAP.hero;
  return null;
}
