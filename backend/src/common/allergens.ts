/**
 * I 14 allergeni da indicare per legge (Regolamento UE 1169/2011, allegato II)
 */
export const ALLERGENS = [
    'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk',
    'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
] as const;

export type Allergen = typeof ALLERGENS[number];
