// --- Types ---
export type Recipe = {
  ingredients: Record<string, number>;
  output: number;
  category: string;
  name: string;
  icon?: string;
  building?: string;
};

export type RecipeData = Record<string, Recipe>;

export type RecipeNode = {
  key: string; // <-- add this line
  name: string;
  quantity: number;      // requested amount
  rounded: number;       // how many crafts (rounded up)
  excess: number;        // excess produced at this step
  icon?: string;
  building?: string;
  output_min?: number;
  output_max?: number;
  displayQuantity?: string; // <-- add this line
  children?: RecipeNode[];
};

export type MaterialResult = {
  required: number; // how many you actually need (rounded up)
  excess: number;   // how many extra you get due to rounding
};

// --- Calculate total base materials needed ---
/**
 * Recursively calculates the total base materials needed to craft a given quantity of an item.
 * Accepts RecipeVariant[] structure (array per key)
 */
export function calculateMaterialsWithExcess(
  item: string,
  qty: number,
  recipeData: Record<string, any>,
  acc: Record<string, { required: number, excess: number }> = {},
  variantIdx: number = 0
) {
  const recipeArr = recipeData[item];
  const recipe = Array.isArray(recipeArr) ? recipeArr[variantIdx] : recipeArr;
  if (!recipe) return acc;

  // Use min output for conservative calculation
  const craftsNeeded = qty / recipe.output_min;
  const roundedCrafts = Math.ceil(craftsNeeded);
  const totalProduced = roundedCrafts * recipe.output_min;
  const excess = totalProduced - qty;

  if (!recipe.ingredients || Object.keys(recipe.ingredients).length === 0) {
    if (!acc[item]) acc[item] = { required: 0, excess: 0 };
    acc[item].required += qty;
    acc[item].excess += excess;
    return acc;
  }

  for (const [ingredient, amount] of Object.entries(recipe.ingredients)) {
    calculateMaterialsWithExcess(
      ingredient,
      roundedCrafts * (amount as number),
      recipeData,
      acc
    );
  }

  return acc;
}

// --- Build a full recipe tree (including intermediates) ---
/**
 * Builds a recipe tree structure for visualization.
 * Accepts RecipeVariant[] structure (array per key)
 */
export function buildRecipeTree(
  item: string,
  qty: number,
  recipeData: Record<string, any>,
  variantIdx: number = 0
): RecipeNode {
  const recipeArr = recipeData[item];
  const recipe = Array.isArray(recipeArr) ? recipeArr[variantIdx] : recipeArr;

  // If no recipe, treat as a base resource node, but try to get icon from recipeData if possible
  if (!recipe) {
    const fallback = Array.isArray(recipeArr) ? recipeArr[0] : recipeArr;
    return {
      key: item, // <-- add this line for the actual recipe key
      name: item.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      quantity: qty,
      rounded: qty,
      excess: 0,
      icon: fallback?.icon || '/images/default.png',
      building: fallback?.building,
      output_min: fallback?.output_min,
      output_max: fallback?.output_max,
      children: []
    };
  }

  // Use min output for tree calculation
  const craftsNeeded = qty / recipe.output_min;
  const roundedCrafts = Math.ceil(craftsNeeded);
  const totalProduced = roundedCrafts * recipe.output_min;
  const excess = totalProduced - qty;

  const children = Object.entries(recipe.ingredients).map(([ingredient, amount]) =>
    buildRecipeTree(
      ingredient,
      roundedCrafts * (amount as number),
      recipeData
    )
  );

  // If random output, set displayQuantity to output range string for display
  let displayQuantity: string | undefined = undefined;
  if (recipe.output_min !== recipe.output_max) {
    displayQuantity = `${recipe.output_min}\u2013${recipe.output_max}`;
  }

  return {
    key: item, // <-- add this line for the actual recipe key
    name: recipe.name,
    quantity: qty,
    rounded: qty,
    excess,
    icon: recipe.icon || `https://igfaekrfrdwfnehuqlkd.supabase.co/storage/v1/object/public/recipe-images/${item}.png`,
    building: recipe.building,
    output_min: recipe.output_min,
    output_max: recipe.output_max,
    displayQuantity, // <-- add this line
    children
  };
}