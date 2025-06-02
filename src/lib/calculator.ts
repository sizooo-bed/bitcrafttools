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
  name: string;
  quantity: number;      // requested amount
  rounded: number;       // how many crafts (rounded up)
  excess: number;        // excess produced at this step
  icon?: string;         // <-- add this line
  children?: RecipeNode[];
};

export type MaterialResult = {
  required: number; // how many you actually need (rounded up)
  excess: number;   // how many extra you get due to rounding
};

// --- Calculate total base materials needed ---
/**
 * Recursively calculates the total base materials needed to craft a given quantity of an item.
 */
export function calculateMaterialsWithExcess(
  item: string,
  qty: number,
  recipeData: RecipeData,
  acc: Record<string, { required: number, excess: number }> = {}
) {
  const recipe = recipeData[item];
  if (!recipe) return acc;

  const craftsNeeded = qty / recipe.output;
  const roundedCrafts = Math.ceil(craftsNeeded);
  const totalProduced = roundedCrafts * recipe.output;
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
      roundedCrafts * amount,
      recipeData,
      acc
    );
  }

  return acc;
}

// --- Build a full recipe tree (including intermediates) ---
/**
 * Builds a recipe tree structure for visualization.
 */
export function buildRecipeTree(
  item: string,
  qty: number,
  recipeData: RecipeData
): RecipeNode | null {
  const recipe = recipeData[item];
  if (!recipe) return null;

  // How many crafts are needed (rounded up)
  const craftsNeeded = qty / recipe.output;
  const roundedCrafts = Math.ceil(craftsNeeded);
  const totalProduced = roundedCrafts * recipe.output;
  const excess = totalProduced - qty;

  const children = Object.entries(recipe.ingredients).map(([ingredient, amount]) => {
    // Each craft uses 'amount' of ingredient
    return buildRecipeTree(
      ingredient,
      roundedCrafts * amount,
      recipeData
    );
  }).filter(child => child !== null) as RecipeNode[];

  return {
    name: item,
    quantity: qty,
    rounded: totalProduced,
    excess,
    icon: (recipe as any).icon || '/images/default.png', // <-- add this line
    children
  };
}