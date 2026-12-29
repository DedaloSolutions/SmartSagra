export const ALLERGENS = [
    'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk',
    'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
] as const;

export type Allergen = typeof ALLERGENS[number];

export default interface Plate {
    id: number,
    name: string,
    price: number,
    categoryId: number,
    description: string,
    allergens: Allergen[],
    soldOut: boolean
}
