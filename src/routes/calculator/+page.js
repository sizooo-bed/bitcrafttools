import { supabase } from '$lib/supabaseClient';

/**
 * Flattens Supabase rows with variants into { [key]: [variant1, variant2, ...] }
 */
/**
 * @param {any[]} rows
 */
function flattenRecipes(rows) {
  /** @type {Record<string, any[]>} */
  const flat = {};
  for (const row of rows) {
    if (!row.key || !row.variants) continue;
    flat[row.key] = row.variants.map((/** @type {any} */ variant) => ({
      key: row.key,
      name: row.name,
      category: row.category,
      tier: row.tier,
      icon: row.icon,
      building: row.building,
      output_min: variant.output_min,
      output_max: variant.output_max,
      ingredients: variant.ingredients
    }));
  }
  return flat;
}

export async function load() {
  const { data: rows, error } = await supabase
    .from('recipes')
    .select('*');
  if (error) {
    console.error('Supabase fetch error:', error);
    return { recipeData: {} };
  }
  const recipeData = flattenRecipes(rows);
  return { recipeData };
}