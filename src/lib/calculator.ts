// src/lib/calculator.ts

// ========= Types =========
export type RecipeVariant = {
  key: string;
  name: string;
  category: string;
  tier?: string | number;
  icon?: string | undefined;      // never null (we coerce to undefined)
  tag?: string | number;
  rarity?: number;
  building?: string | null;
  output_min: number;             // ≥ 1
  output_max: number;             // ≥ output_min
  ingredients: Record<string, number>;
};

export type RecipeMap = Record<string, RecipeVariant[] | RecipeVariant>;

export type RecipeNode = {
  key: string;                    // recipe id
  name: string;
  quantity: number;               // requested amount for this node
  rounded: number;                // rounded # of crafts for THIS node (conservative)
  excess: number;                 // extra produced due to rounding (min-output basis)
  icon?: string | undefined;      // never null
  building?: string | null;
  output_min?: number;
  output_max?: number;
  displayQuantity?: string;       // e.g. "2–5" for random output
  children: RecipeNode[];
};

export type MaterialResult = {
  required: number;
  excess: number;
};

export type MaterialTotals = Record<string, MaterialResult>;

// ========= Helpers =========
const DEFAULT_ICON = "/images/default.png";

function asId(x: string | number): string {
  return String(x);
}

/** conservative crafts needed to guarantee >= qty */
function craftsNeeded(qty: number, outMin: number, outMax: number) {
  const safeMin = Math.max(1, outMin);
  const safeMax = Math.max(safeMin, outMax);
  const minCrafts = Math.ceil(qty / safeMax);
  const maxCrafts = Math.ceil(qty / safeMin);
  return { crafts: Math.max(1, minCrafts), minCrafts, maxCrafts, outMin: safeMin, outMax: safeMax };
}

function firstVariant(map: RecipeMap, id: string): RecipeVariant | undefined {
  const entry = map[id];
  if (!entry) return undefined;
  return Array.isArray(entry) ? entry[0] : entry;
}

function nthVariant(map: RecipeMap, id: string, idx: number): RecipeVariant | undefined {
  const entry = map[id];
  if (!entry) return undefined;
  if (Array.isArray(entry)) return entry[idx] ?? entry[0];
  return entry;
}

// ========= Materials aggregation (base resources only) =========
/**
 * Recursively accumulate base materials for a requested item quantity,
 * using MIN output to be conservative. Cycle-safe (path guard).
 */
export function calculateMaterialsWithExcess(
  item: string,
  qty: number,
  recipeData: RecipeMap,
  acc: MaterialTotals = {},
  // optional: force a specific variant index for the *root* only
  variantIdx = 0,
  _path: Set<string> = new Set(),
  _depth = 0,
  _maxDepth = 80
): MaterialTotals {
  const id = asId(item);

  // depth fuse
  if (_depth > _maxDepth) {
    // treat as base resource
    if (!acc[id]) acc[id] = { required: 0, excess: 0 };
    acc[id].required += qty;
    return acc;
  }

  // cycle guard → treat as base
  if (_path.has(id)) {
    if (!acc[id]) acc[id] = { required: 0, excess: 0 };
    acc[id].required += qty;
    return acc;
  }

  // pick recipe (root may choose variantIdx, children always 0 unless your UI decides otherwise)
  const recipe =
    _depth === 0 ? nthVariant(recipeData, id, variantIdx) : firstVariant(recipeData, id);

  // no recipe -> base resource
  if (!recipe || !recipe.ingredients || Object.keys(recipe.ingredients).length === 0) {
    if (!acc[id]) acc[id] = { required: 0, excess: 0 };
    acc[id].required += qty;
    return acc;
  }

  const { crafts, outMin } = craftsNeeded(qty, recipe.output_min, recipe.output_max);
  const totalProduced = crafts * outMin;
  const excess = totalProduced - qty;

  // we consider children needs based on crafts * perCraft
  const nextPath = new Set(_path);
  nextPath.add(id);

  for (const [ingKey, perCraft] of Object.entries(recipe.ingredients)) {
    const need = crafts * (perCraft as number);
    if (need <= 0) continue;
    calculateMaterialsWithExcess(
      ingKey,
      need,
      recipeData,
      acc,
      0,
      nextPath,
      _depth + 1,
      _maxDepth
    );
  }

  // we record excess on the *crafted node* itself (useful if caller wants totals per key)
  if (!acc[id]) acc[id] = { required: 0, excess: 0 };
  acc[id].excess += Math.max(0, excess);

  return acc;
}

// ========= Tree building (visualization) =========
/**
 * Build a recipe tree for visualization. Cycle-safe (path guard) with depth fuse.
 * Children variants: we always use the first valid variant; choose per-step variant in the UI if needed.
 */
export function buildRecipeTree(
  rootKey: string,
  qty: number,
  recipeData: RecipeMap,
  // optional: force a specific variant index for the root
  variantIdx = 0,
  _path: Set<string> = new Set(),
  _depth = 0,
  _maxDepth = 80
): RecipeNode {
  const id = asId(rootKey);

  // depth fuse or cycle → treat as leaf/base
  if (_depth > _maxDepth || _path.has(id)) {
    const fallback = firstVariant(recipeData, id);
    return {
      key: id,
      name: fallback?.name ?? humanizeId(id),
      quantity: qty,
      rounded: qty,
      excess: 0,
      icon: (fallback?.icon as string | undefined) ?? DEFAULT_ICON,
      building: fallback?.building ?? null,
      output_min: 1,
      output_max: 1,
      children: []
    };
  }

  const recipe =
    _depth === 0 ? nthVariant(recipeData, id, variantIdx) : firstVariant(recipeData, id);

  // no recipe -> leaf/base resource
  if (!recipe) {
    return {
      key: id,
      name: humanizeId(id),
      quantity: qty,
      rounded: qty,
      excess: 0,
      icon: DEFAULT_ICON,
      building: null,
      output_min: 1,
      output_max: 1,
      children: []
    };
  }

  const { crafts, outMin, outMax } = craftsNeeded(qty, recipe.output_min, recipe.output_max);
  const totalProduced = crafts * outMin;
  const excess = totalProduced - qty;

  const displayQuantity =
    recipe.output_min !== recipe.output_max ? `${recipe.output_min}\u2013${recipe.output_max}` : undefined;

  const nextPath = new Set(_path);
  nextPath.add(id);

  const children: RecipeNode[] = [];
  for (const [ingKeyRaw, perCraft] of Object.entries(recipe.ingredients ?? {})) {
    const ingId = asId(ingKeyRaw);
    const need = crafts * (perCraft as number);
    if (need <= 0) continue;

    // direct self-reference? keep as leaf to break local cycle
    if (ingId === id) {
      const fallback = firstVariant(recipeData, ingId);
      children.push({
        key: ingId,
        name: fallback?.name ?? humanizeId(ingId),
        quantity: need,
        rounded: need,
        excess: 0,
        icon: (fallback?.icon as string | undefined) ?? DEFAULT_ICON,
        building: fallback?.building ?? null,
        output_min: 1,
        output_max: 1,
        children: []
      });
      continue;
    }

    children.push(
      buildRecipeTree(ingId, need, recipeData, 0, nextPath, _depth + 1, _maxDepth)
    );
  }

  return {
    key: id,
    name: recipe.name,
    quantity: qty,
    rounded: crafts, // how many crafts we must perform for THIS node
    excess: Math.max(0, excess),
    icon: (recipe.icon as string | undefined) ?? DEFAULT_ICON,
    building: recipe.building ?? null,
    output_min: outMin,
    output_max: outMax,
    displayQuantity,
    children
  };
}

// ========= Small util =========
function humanizeId(id: string): string {
  return id.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}