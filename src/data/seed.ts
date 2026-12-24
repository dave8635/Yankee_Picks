import type { Category } from '../types';

export const CATEGORIES: Category[] = [
  'Apparel',
  'Drinkware',
  'Carry',
  'Home',
  'Outdoor',
  'Stationery',
];

export const CATEGORY_META: Record<Category, { color: string; pair: string }> = {
  Apparel: { color: '#C9562B', pair: '#F4E1D6' },
  Drinkware: { color: '#B77A1F', pair: '#F6E8CF' },
  Carry: { color: '#2F7562', pair: '#D9E8E1' },
  Home: { color: '#9C4637', pair: '#F1DCD7' },
  Outdoor: { color: '#5D7C3E', pair: '#E3EAD6' },
  Stationery: { color: '#55657E', pair: '#DFE4ED' },
};
