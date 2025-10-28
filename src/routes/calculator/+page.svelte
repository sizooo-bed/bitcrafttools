<script lang="ts">
  import { debounce } from "$lib/utils/debounce";

  import { browser } from "$app/environment";
  import {
    calculateMaterialsWithExcess,
    buildRecipeTree,
  } from "$lib/calculator";
  import Sidebar from "$lib/Sidebar.svelte";
  import ShoppingList from "$lib/ShoppingList.svelte";
  import { onMount } from "svelte";
  import { DEFAULT_ICON, onImgErrorOnce } from "$lib/icons";

  function resolveIcon(raw?: string | null) {
    if (!raw) return DEFAULT_ICON;
    const s = String(raw).trim();
    if (s.startsWith("http") || s.startsWith("/")) return s;
    const path = s.replace(/^\/+|\/+$/g, "");
    return `https://bitjita.com/${path}.webp`;
  }

  let resourcesData: { resourcesById: Record<string, any> } = {
    resourcesById: {},
  };

  // Indexes
  let craftableIndex = new Map<string, any>();
  let resourceIndex = new Map<string, any>();

  const LS_KEYS = {
    crafts: "bt.crafts",
    checked: "bt.checkedSteps",
    stepVars: "bt.stepVariants",
    sidebar: "bt.sidebarOpen",
  };

  // Bâtiments à exclure (insensible à la casse / apostrophes)
  const DISALLOWED_RECIPE_BUILDINGS = new Set([
    "scrapper's workbench",
    "scrappers workbench",
    "scrapper workbench",
  ]);

  function normBuilding(s?: string | null) {
    return String(s ?? "")
      .toLowerCase()
      .replace(/’/g, "'")
      .trim();
  }

  function hasSelfIngredient(v: RecipeVariant, outKey: string) {
    const keys = Object.keys(v?.ingredients ?? {});
    return keys.some((k) => String(k) === String(outKey));
  }

  function isRecraftVariant(v: RecipeVariant, outKey: string) {
    const badBuilding = DISALLOWED_RECIPE_BUILDINGS.has(
      normBuilding(v?.building),
    );
    return badBuilding || hasSelfIngredient(v, outKey);
  }

  function tierFromAny(t?: string | number | null): number | undefined {
    if (t == null) return undefined;
    if (typeof t === "number") return t;
    const m = /tier\s*(\d+)/i.exec(String(t));
    return m ? parseInt(m[1], 10) : undefined;
  }

  // Une "recette d'unpack" = toutes ses entrées sont des IDs inconnus (ni craftables, ni dans resources),
  // typiquement des cargo packages (ex: 150000) => on ne veut PAS considérer ça comme craft.
  function isUnpackLikeVariant(v?: RecipeVariant) {
    if (!v) return false;
    const ing = v.ingredients ?? {};
    const keys = Object.keys(ing);
    if (keys.length === 0) return false;
    // Si TOUS les ingrédients ne sont ni craftables ni connus dans resources → c'est du cargo/unpack
    return keys.every(
      (k) => !flatRecipeData?.[k] && !resourceIndex.has(String(k)),
    );
  }

  // renvoie [{ v: RecipeVariant, iOrig: number }] en excluant les variantes "unpack"
  function getDisplayVariants(key: string) {
    const arr = flatRecipeData[key] ?? [];
    return arr
      .map((v, iOrig) => ({ v, iOrig }))
      .filter(({ v }) => !isUnpackLikeVariant(v) && !isRecraftVariant(v, key));
  }

  function stripBadVariants(
    data: Record<string, RecipeVariant | RecipeVariant[]>,
  ) {
    const out: Record<string, RecipeVariant[]> = {};
    for (const [k, variants] of Object.entries(data)) {
      const arr = Array.isArray(variants) ? variants : [variants];
      const filtered = arr.filter(
        (rv) => !isUnpackLikeVariant(rv) && !isRecraftVariant(rv, k),
      );
      out[k] = filtered.length ? filtered : []; // vide => pas de recette => feuille
    }
    return out;
  }

  // invalide les labels de variants quand les index changent
  $: variantInvalidate = resourceIndex.size + craftableIndex.size;

function getMeta(id: string | number, fallback?: { name?: string; icon?: string }) {
  const k = String(id);
  const craft = craftableIndex.get(k) || null;
  const res   = resourceIndex.get(k)  || null;

  const name = craft?.name ?? res?.name ?? fallback?.name ?? `#${k}`;
  const iconAssetName =
    craft?.iconAssetName ?? res?.iconAssetName ?? fallback?.icon ?? DEFAULT_ICON;

  // ✅ tier: préfère resources, sinon parse la recette, sinon undefined
  const tier =
    (res?.tier ?? undefined) ??
    tierFromAny(craft?.tier) ??
    undefined;

  // ✅ rarity: préfère resources puis craft; undefined si inconnu
  const rarity =
    (typeof res?.rarity === "number" ? res.rarity : undefined) ??
    (typeof craft?.rarity === "number" ? craft.rarity : undefined);

  const rarityStr = res?.rarityStr ?? (craft as any)?.rarityStr ?? null;

  return { id: k, name, iconAssetName, tier, rarity, rarityStr };
}


  function exportUrlToClipboard() {
    try {
      const state = buildSessionSnapshot();
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      const u = new URL(window.location.href);
      u.hash = `state=${encoded}`;
      navigator.clipboard.writeText(u.toString());
      alert("Lien copié dans le presse-papiers ✅");
    } catch {
      alert("Impossible de générer le lien ❌");
    }
  }

  onMount(() => {
    if (!browser) return;
    const h = window.location.hash || "";
    const m = h.match(/state=([^&]+)/);
    if (m && m[1]) {
      try {
        const json = decodeURIComponent(escape(atob(m[1])));
        const parsed = JSON.parse(json);
        applySessionSnapshot(parsed);
        // (facultatif) nettoyer le hash après import :
        // history.replaceState(null, '', window.location.pathname);
      } catch {
        console.warn("URL state invalide");
      }
    }

    // crafts
    const savedCrafts = safeParse<typeof crafts>(
      localStorage.getItem(LS_KEYS.crafts),
      [],
    );
    if (Array.isArray(savedCrafts)) crafts = savedCrafts;

    // checked steps
    const savedChecked = safeParse<Record<string, boolean>>(
      localStorage.getItem(LS_KEYS.checked),
      {},
    );
    if (savedChecked && typeof savedChecked === "object")
      checkedSteps = savedChecked;

    // step variants
    const savedStepVars = safeParse<Record<string, number>>(
      localStorage.getItem(LS_KEYS.stepVars),
      {},
    );
    if (savedStepVars && typeof savedStepVars === "object") {
      stepVariants = savedStepVars;
    }

    // sidebar
    const savedSidebarOpen = safeParse<boolean>(
      localStorage.getItem(LS_KEYS.sidebar),
      sidebarOpen,
    );
    sidebarOpen = !!savedSidebarOpen;
  });

  // -- récupère resources.json (non-craftables) et alimente resourceIndex --
  onMount(async () => {
    try {
      const res = await fetch("/resources.json", { cache: "no-store" });
      if (res.ok) {
        resourcesData = await res.json(); // { resourcesById: { "11001": { name, iconAssetName, ... }, ... } }
        // (re)construire resourceIndex
        // -- récupère resources.json ...
        resourceIndex = new Map(
          Object.entries(resourcesData?.resourcesById ?? {}).map(
            ([id, r]: any) => [
              String(id),
              {
                id: String(id),
                name: r?.name ?? `#${id}`,
                iconAssetName: r?.iconAssetName ?? null,
                tier: tierFromAny(r?.tier), // ✅ parse, pas -1
                rarity: typeof r?.rarity === "number" ? r.rarity : undefined,
                rarityStr: r?.rarityStr ?? null, // ✅ on garde
              },
            ],
          ),
        );
      }
    } catch (e) {
      console.warn("resources.json introuvable ou invalide", e);
    }
  });

  // -- construit/maj craftableIndex depuis les recettes (craftables) --
  $: craftableIndex = new Map(
    Object.entries(flatRecipeData ?? {}).map(([id, variants]) => {
      const v = Array.isArray(variants) ? variants[0] : variants;
      return [
        String(id),
        {
          id: String(id),
          name: v?.name ?? `#${id}`,
          iconAssetName: v?.icon ?? null,
          tier: tierFromAny(v?.tier), // ✅ parse “Tier X”
          rarity: typeof v?.rarity === "number" ? v.rarity : undefined,
        },
      ];
    }),
  );

  function safeParse<T>(raw: string | null, fallback: T): T {
    try {
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  // Recipe type for new structure
  interface RecipeVariant {
    key: string;
    name: string;
    category: string;
    tier: string;
    icon?: string;
    tag?: string | number;
    rarity?: number;
    building?: string;
    output_min: number;
    output_max: number;
    ingredients: Record<string, number>;
  }

  export const resourceDictionary: Record<
    string,
    {
      id: string | number;
      name: string;
      icon: string;
      tier: number;
      rarity: number;
    }
  > = {};

  export let data: { recipeData: Record<string, RecipeVariant[]> };

  let crafts: { key: string; qty: number; recipeIdx?: number }[] = [];
  let activePanel = "crafting";
  let searchQuery = "";
  let sidebarOpen = false;

  type ShoppingMaterial = {
    key: string;
    name: string;
    icon?: string | null;
    quantity: number;
    output_min?: number;
    output_max?: number;
    parentQty?: number;
    parentOutputMin?: number;
    parentOutputMax?: number;
  };

  let shoppingMaterials: ShoppingMaterial[] = [];

  // flatRecipeData is now just data.recipeData
  $: flatRecipeData = data.recipeData;

  // Helper: Build singleRecipeData for a craft (use correct variant for the selected craft)
  function getSingleRecipeDataForCraft(craft: {
    key: string;
    qty: number;
    recipeIdx?: number;
  }) {
    const data: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) {
      data[key] = arr[0];
    }
    if (
      flatRecipeData[craft.key] &&
      flatRecipeData[craft.key][craft.recipeIdx ?? 0]
    ) {
      data[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return stripBadVariants(data);
  }

  // Sidebar categories with search filter
  function tierOrder(tier?: string) {
    const match = /Tier (\d+)/i.exec(tier || "");
    return match ? parseInt(match[1], 10) : 99;
  }

  function iconFromKey(key?: string) {
    if (!key) return DEFAULT_ICON;
    const v = flatRecipeData[key]?.[0];
    return (v?.icon as string) || DEFAULT_ICON;
  }

  function getRecipeImageUrl(key: string) {
    return iconFromKey(key);
  }

  function getIngredientIcon(ing: any) {
    const id = String(ing?.key ?? ing?.name ?? "");
    const meta = getMeta(id, { name: ing?.name, icon: ing?.icon });
    return resolveIcon(
      (meta as any)?.iconAssetName ?? ing?.icon ?? DEFAULT_ICON,
    );
  }

  $: filteredCategories = (() => {
    // catName -> Map<itemKey, itemPreview>
    const catsMap: Record<
      string,
      Map<
        string,
        {
          key: string;
          name: string;
          icon: string;
          tier?: string | number; // ← autorise number OU "Tier X"
          tag?: string | number;
          rarity?: number; // 1..5
          rarityStr?: string; // ← ✅ on l’ajoute ici
        }
      >
    > = {};

    const q = (searchQuery || "").toLowerCase();

    for (const [key] of Object.entries(flatRecipeData)) {
      // variantes réellement affichables (déjà : pas unpack, pas recraft/self)
      const disp = getDisplayVariants(key);
      if (!disp.length) continue;

      // on prend la 1ère variante valide pour l’aperçu
      const rec = disp[0].v;
      const cat = rec?.category || "Misc";

      // filtre recherche
      const match =
        !q ||
        rec.name.toLowerCase().includes(q) ||
        key.toLowerCase().includes(q);
      if (!match) continue;

      // ✅ déduplication par key : une seule tuile par item
      if (!catsMap[cat]) catsMap[cat] = new Map();
      if (!catsMap[cat].has(key)) {
        // 🔹 Pull proper meta (name, icon, tier, rarity, rarityStr) from indexes
        const meta = getMeta(key, { name: rec.name, icon: rec.icon });

        const name = meta?.name ?? rec.name ?? key;
        const icon = resolveIcon(
          (meta as any)?.iconAssetName ?? rec.icon ?? DEFAULT_ICON,
        );

        // Prefer numeric tier from meta; else fall back to the recipe's "Tier X" string
        const tierNum =
          typeof (meta as any)?.tier === "number"
            ? (meta as any).tier
            : undefined;
        const tier = tierNum != null ? tierNum : rec.tier; // Sidebar accepts number | string

        const rarity =
          typeof (meta as any)?.rarity === "number" && (meta as any).rarity >= 0
            ? (meta as any).rarity
            : typeof rec.rarity === "number"
              ? rec.rarity
              : undefined;

        const rarityStr = (meta as any)?.rarityStr ?? undefined;

        catsMap[cat].set(key, {
          key,
          name,
          icon,
          tier, // number if we have it; else your "Tier X" string
          tag: rec.tag,
          rarity, // number 1..5 (or undefined)
          rarityStr, // lets Sidebar print "Common", etc.
        });
      }
    }

    // Transformer en tableau + tri (Tier asc puis Nom A→Z)
    return Object.entries(catsMap).map(([name, m]) => {
      const items = Array.from(m.values());
      items.sort((a, b) => {
        const ta = tierFromAny(a.tier) ?? 99;
        const tb = tierFromAny(b.tier) ?? 99;
        const td = ta - tb;
        if (td) return td;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });

      return { name, items };
    });
  })();

  // --- Track selected variants for each step (by step key) ---
  let stepVariants: Record<string, number> = {};

  function setStepVariant(key: string, value: number) {
    // Update to a new object reference to trigger Svelte reactivity
    stepVariants = { ...stepVariants, [key]: value };
  }

  // Helper: Get the correct variant index for a step
  function getStepVariantIdx(stepKey: string, defaultIdx = 0) {
    return stepVariants?.[stepKey] ?? defaultIdx;
  }

  // Helper: Get recipe data for checklist with per-step variants
  function getRecipeDataWithStepVariants(craft: {
    key: string;
    qty: number;
    recipeIdx?: number;
  }) {
    const data: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) {
      // Use stepVariants if set, else default to first variant
      data[key] = arr[getStepVariantIdx(key, 0)];
    }
    // For the root craft, use the selected variant from crafts
    if (
      flatRecipeData[craft.key] &&
      flatRecipeData[craft.key][craft.recipeIdx ?? 0]
    ) {
      data[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return stripBadVariants(data);
  }

  // Build recipe trees for each craft, using per-step variants
  $: recipeTrees = (() => {
    stepVariants; // ensure reactivity
    return crafts.map((craft) =>
      buildRecipeTree(
        craft.key,
        craft.qty,
        getRecipeDataWithStepVariants(craft),
      ),
    );
  })();

  // -- Matériaux enrichis (nom + icône via getMeta) pour la Shopping List --
  $: {
    // on force la dépendance réactive sur ces deux index
    resourceIndex;
    craftableIndex;

    shoppingMaterials = getMergedBaseMaterials(recipeTrees).map((m) => {
      const meta = getMeta(m.key, { name: m.name, icon: m.icon });
      return {
        ...m,
        name: meta?.name ?? m.name ?? m.key,
        icon: resolveIcon((meta as any)?.iconAssetName ?? m.icon),
      };
    });
  }

  // Combine materials for all crafts
  function combineMaterials(
    crafts: { key: string; qty: number; recipeIdx?: number }[],
  ) {
    const total: Record<string, { required: number; excess: number }> = {};
    for (const craft of crafts) {
      const mats = calculateMaterialsWithExcess(
        craft.key,
        craft.qty,
        getSingleRecipeDataForCraft(craft),
      );
      for (const mat in mats) {
        if (!total[mat]) total[mat] = { required: 0, excess: 0 };
        total[mat].required += mats[mat].required;
        total[mat].excess += mats[mat].excess;
      }
    }
    return total;
  }
  $: materials = combineMaterials(crafts);

  // Handle selecting a recipe from the sidebar
  function handleSelect(itemKey: string, qty: number) {
    const display = getDisplayVariants(itemKey); // ⟵ variantes valides
    if (display.length === 0) return; // sécurité (ne devrait pas arriver)

    const recipes = flatRecipeData[itemKey];
    const firstValidIdx = display[0].iOrig; // index d’origine de la 1re variante valide
    const recipe = Array.isArray(recipes) ? recipes[firstValidIdx] : recipes;

    const minQty =
      recipe?.output_min && recipe.output_min > 1 ? recipe.output_min : 1;
    const idx = crafts.findIndex((c) => c.key === itemKey);
    const hasVariants = display.length > 1;

    if (idx !== -1) {
      crafts[idx].qty = minQty;
      crafts[idx].recipeIdx = firstValidIdx; // ⟵ forcer sur une variante valide
      crafts = [...crafts];
    } else {
      crafts = [
        ...crafts,
        {
          key: itemKey,
          qty: minQty,
          recipeIdx: hasVariants ? firstValidIdx : firstValidIdx,
        },
      ];
    }
    activePanel = "crafting";
  }

  function removeCraft(idx: number) {
    crafts = crafts.filter((_, i) => i !== idx);
  }

  function updateRecipeIdx(craftIdx: number, recipeIdx: number) {
    crafts[craftIdx].recipeIdx = recipeIdx;
    crafts = [...crafts];
  }

  function formatIngredients(ingredients: Record<string, number>): string {
    // forcer la réactivité si les index changent (re-render des labels)
    variantInvalidate; // ← défini plus bas

    return Object.entries(ingredients)
      .map(([key, qty]) => {
        const meta = getMeta(key);
        const name = meta?.name ?? flatRecipeData[key]?.[0]?.name ?? `#${key}`;
        return `${qty} ${name}`;
      })
      .join(" + ");
  }

  function formatOutput(recipe: RecipeVariant): string {
    return recipe.output_min === recipe.output_max
      ? `${recipe.output_min}`
      : `${recipe.output_min}–${recipe.output_max}`;
  }

  function updateCraftQty(idx: number, qty: number) {
    crafts[idx].qty = Math.max(1, qty);
    crafts = [...crafts];
  }

  function openSidebar() {
    sidebarOpen = true;
  }
  function closeSidebar() {
    sidebarOpen = false;
  }
  $: sidebarWidth = sidebarOpen ? 832 : 0;

  // --- MERGED SHOPPING LIST AND CHECKLIST HELPERS ---
  // Merge all recipe trees into a single shopping list
  function getMergedBaseMaterials(recipeTrees: any[]) {
    const mats: Record<
      string,
      {
        key: string; // ← sera l’ID si dispo
        name: string; // libellé humain (provisoire)
        icon?: string;
        quantity: number;
        output_min?: number;
        output_max?: number;
        parentQty?: number;
        parentOutputMin?: number;
        parentOutputMax?: number;
      }
    > = {};

    function walk(
      n: any,
      parentQty?: number,
      parentOutputMin?: number,
      parentOutputMax?: number,
    ) {
      const k = String(n.key ?? n.name); // ← priorise l’ID si présent
      const displayName = String(n.name ?? k);

      if (!n.children || n.children.length === 0) {
        if (!mats[k]) {
          mats[k] = {
            key: k,
            name: displayName,
            icon: n.icon,
            quantity: 0,
            output_min: n.output_min,
            output_max: n.output_max,
          };
        }
        if (
          parentQty &&
          parentOutputMin &&
          parentOutputMax &&
          parentOutputMin !== parentOutputMax
        ) {
          mats[k].parentQty = parentQty;
          mats[k].parentOutputMin = parentOutputMin;
          mats[k].parentOutputMax = parentOutputMax;
        }
        mats[k].quantity += n.rounded;
      } else {
        for (const child of n.children) {
          walk(child, n.quantity, n.output_min, n.output_max);
        }
      }
    }

    for (const tree of recipeTrees) {
      if (tree) walk(tree);
    }
    return Object.values(mats);
  }

  // Merge all recipe trees into a single topologically sorted checklist (no duplicate steps)
  function getMergedChecklist(recipeTrees: any[]) {
    type StepRecord = Record<string, any>;
    const stepsMap: StepRecord = {}; // <— objet, pas array
    const order: string[] = [];

    function walk(n: any) {
      if (!n.children || n.children.length === 0) return;
      for (const child of n.children) walk(child);

      const key = n.name;

      if (!stepsMap[key]) {
        const ingredientMap: Record<string, any> = {};
        for (const child of n.children) {
          const ik = child.name;
          if (!ingredientMap[ik]) {
            ingredientMap[ik] = {
              ...child,
              quantity: 0,
              key: child.key || child.name,
            };
          }
          ingredientMap[ik].quantity += child.rounded;
        }

        stepsMap[key] = {
          key: n.name,
          recipeKey: n.key || n.name,
          name: n.name,
          icon: n.icon,
          quantity: n.rounded,
          displayQuantity: n.displayQuantity,
          output_min: n.output_min,
          output_max: n.output_max,
          ingredients: Object.values(ingredientMap),
          building: n.building,
        };
        order.push(key);
      } else {
        const step = stepsMap[key];
        step.quantity += n.rounded;

        const existing: Record<string, any> = {};
        for (const ing of step.ingredients) existing[ing.name] = ing;

        for (const child of n.children) {
          const ik = child.name;
          if (!existing[ik]) {
            existing[ik] = {
              ...child,
              quantity: 0,
              key: child.key || child.name,
            };
          }
          existing[ik].quantity += child.rounded;
        }

        step.ingredients = Object.values(existing);
        step.building = n.building;
      }
    }

    for (const tree of recipeTrees) if (tree) walk(tree);
    return order.map((k) => stepsMap[k]);
  }

  // Track checked state for each step by key
  let checkedSteps: Record<string, boolean> = {};

  type Step = {
    key: string;
    recipeKey: string;
    name: string;
    icon?: string;
    quantity: number;
    output_min?: number;
    output_max?: number;
    ingredients: any[];
    building?: string | null;
  };

  // steps déjà calculés :
  $: steps = getMergedChecklist(recipeTrees);
  $: mid = Math.ceil(steps.length / 2);

  // NEW: groupage par building (ordre d’apparition)
  $: groupedByBuilding = (() => {
    const groups: { building: string; steps: Step[] }[] = [];
    let map = new Map<string, Step[]>();
    for (const s of steps) {
      const b = s.building || "General";
      if (!map.has(b)) map.set(b, []);
      map.get(b)!.push(s);
    }
    // conserver l’ordre d’apparition de steps
    const seen = new Set<string>();
    for (const s of steps) {
      const b = s.building || "General";
      if (!seen.has(b)) {
        seen.add(b);
        groups.push({ building: b, steps: map.get(b)! });
      }
    }
    return groups;
  })();

  // Clear all recipes
  function clearAllRecipes() {
    crafts = [];
  }

  // Reset all checklist steps
  function resetAllSteps() {
    checkedSteps = {};
  }

  // --- RANGE HELPERS FOR RANDOM OUTPUT RECIPES ---
  function getCraftRangeForOutput(
    qty: number,
    output_min: number,
    output_max: number,
  ) {
    const minCrafts = Math.ceil(qty / output_max);
    const maxCrafts = Math.ceil(qty / output_min);
    return { minCrafts, maxCrafts };
  }

  function getOutputRange(qty: number, output_min: number, output_max: number) {
    if (output_min === output_max) return `x${qty}`;
    // Always show the recipe's output range for a single craft, not the requested qty
    return `x${output_min}\u2013x${output_max}`;
  }

  function getIngredientRange(
    qty: number,
    output_min: number,
    output_max: number,
    ingredientPerCraft: number,
  ) {
    if (output_min === output_max)
      return `x${Math.ceil(qty / output_min) * ingredientPerCraft}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(
      qty,
      output_min,
      output_max,
    );
    if (minCrafts === maxCrafts) return `x${minCrafts}`;
    return `x${minCrafts}–x${maxCrafts}`;
  }

  function getOutputRangeTotal(
    qty: number,
    output_min: number,
    output_max: number,
  ) {
    if (output_min === output_max) return `x${qty}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(
      qty,
      output_min,
      output_max,
    );
    const minOutput = minCrafts * output_min;
    const maxOutput = maxCrafts * output_max;
    return `x${minOutput}–x${maxOutput}`;
  }

  // --- Checklist UI: Add variant selector to each step with multiple variants ---
  function hasStepVariants(stepKey: string) {
    return (
      Array.isArray(flatRecipeData[stepKey]) &&
      flatRecipeData[stepKey].length > 1
    );
  }

  $: if (browser) localStorage.setItem(LS_KEYS.crafts, JSON.stringify(crafts));
  $: if (browser)
    localStorage.setItem(LS_KEYS.checked, JSON.stringify(checkedSteps));
  $: if (browser)
    localStorage.setItem(LS_KEYS.stepVars, JSON.stringify(stepVariants || {}));
  $: if (browser)
    localStorage.setItem(LS_KEYS.sidebar, JSON.stringify(sidebarOpen));

  function buildSessionSnapshot() {
    return {
      v: 1,
      ts: Date.now(),
      crafts,
      checkedSteps,
      stepVariants,
      sidebarOpen,
    };
  }

  function applySessionSnapshot(s: any) {
    if (!s || typeof s !== "object") return;
    crafts = Array.isArray(s.crafts) ? s.crafts : crafts;
    checkedSteps =
      s.checkedSteps && typeof s.checkedSteps === "object"
        ? s.checkedSteps
        : checkedSteps;
    stepVariants =
      s.stepVariants && typeof s.stepVariants === "object"
        ? s.stepVariants
        : stepVariants;
    sidebarOpen =
      typeof s.sidebarOpen === "boolean" ? s.sidebarOpen : sidebarOpen;
  }

  function exportSession() {
    const data = buildSessionSnapshot();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bitcrafttools-session-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importSessionFromFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        applySessionSnapshot(parsed);
        // on sauve aussi en localStorage
        localStorage.setItem(LS_KEYS.crafts, JSON.stringify(crafts));
        localStorage.setItem(LS_KEYS.checked, JSON.stringify(checkedSteps));
        localStorage.setItem(
          LS_KEYS.stepVars,
          JSON.stringify(stepVariants || {}),
        );
        localStorage.setItem(LS_KEYS.sidebar, JSON.stringify(sidebarOpen));
        alert("Session importée ✅");
      } catch (e) {
        alert("Fichier invalide ❌");
      }
    };
    reader.readAsText(file);
  }
</script>

<!-- Header -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.jpg" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v1</span>
    </h1>
    <div class="header-actions">
      <a href="/" class="btn secondary">Home</a>
      <button
        class="btn secondary"
        disabled
        aria-disabled="true"
        title="More tools soon">BitcraftTool</button
      >
    </div>
    <div class="kofi-header-widget">
      <a
        href="https://ko-fi.com/sizooo"
        target="_blank"
        rel="noopener"
        class="kofi-btn"
        title="Support me on Ko-fi"
      >
        <img
          src="https://storage.ko-fi.com/cdn/cup-border.png"
          alt="Buy Me a Coffee at ko-fi.com"
          class="kofi-cup"
        />
        <span>Support me</span>
      </a>
      <a
        href="https://discord.gg/TwHEMQNdX8"
        target="_blank"
        rel="noopener"
        class="discord-btn"
        title="Join our Discord"
      >
        <img src="/images/discord.png" alt="Discord" class="discord-icon" />
        <span>Discord</span>
      </a>
    </div>
  </div>
</header>

<div class="app-container">
  <div class="sidebar-toggle-container">
    {#if !sidebarOpen}
      <button
        class="sidebar-close-btn sidebar-open-btn"
        on:click={() => (sidebarOpen = true)}
        aria-label="Open sidebar"
      ></button>
    {/if}
  </div>

  <main class="main-panel">
    <!-- Tabs -->
    <section class="main-panel">
      <!-- Crafting Panel -->
      {#if activePanel === "crafting"}
        <div class="crafting-container">
          {#if crafts.length === 0}
            <div class="empty-state">
              <div class="empty-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              </div>
              <h3>No Recipes Selected</h3>
              <p>👈 Select items from the left sidebar to start crafting</p>
              <p style="margin-top:1rem;">- - - - - -</p>
              <p style="margin-top:1rem;">or import a crafting session 👇</p>
              <label
                class="btn ghost"
                data-tip="Importer une session depuis un fichier JSON"
                style="position:relative; overflow:hidden; margin-top:0.5rem;"
              >
                Import
                <input
                  type="file"
                  accept="application/json"
                  style="position:absolute; inset:0; opacity:0; cursor:pointer;"
                  on:change={(e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) importSessionFromFile(file);
                    (e.target as HTMLInputElement).value = "";
                  }}
                />
              </label>
            </div>
          {:else}
            <!-- Recipe cards row -->
            <div class="recipe-cards-row">
              {#each crafts as craft, idx (craft.key)}
                <div class="recipe-card card" title={recipeTrees[idx]?.name}>
                  <img
                    class="recipe-card-icon"
                    src={recipeTrees[idx]?.icon ||
                      getRecipeImageUrl(recipeTrees[idx]?.key)}
                    alt={recipeTrees[idx]?.name}
                    width="40"
                    height="40"
                    loading="lazy"
                    decoding="async"
                    on:error={onImgErrorOnce}
                  />

                  <span class="recipe-card-name">{recipeTrees[idx]?.name}</span>

                  {#if flatRecipeData[craft.key]?.[craft.recipeIdx ?? 0]?.output_min > 1}
                    <input
                      id="qty-input-{idx}"
                      type="number"
                      min={flatRecipeData[craft.key][craft.recipeIdx ?? 0]
                        .output_min}
                      class="input recipe-card-qty-input"
                      value={craft.qty}
                      on:input={(e) =>
                        updateCraftQty(
                          idx,
                          Math.max(
                            flatRecipeData[craft.key][craft.recipeIdx ?? 0]
                              .output_min,
                            +(e.target as HTMLInputElement).value,
                          ),
                        )}
                      aria-label="Quantity"
                    />
                    <div class="min-craft-note">
                      Minimum craft: {flatRecipeData[craft.key][
                        craft.recipeIdx ?? 0
                      ].output_min}
                    </div>
                  {:else}
                    <input
                      id="qty-input-{idx}"
                      type="number"
                      min="1"
                      class="input recipe-card-qty-input"
                      value={craft.qty}
                      on:input={(e) =>
                        updateCraftQty(
                          idx,
                          +(e.target as HTMLInputElement).value,
                        )}
                      aria-label="Quantity"
                    />
                  {/if}

                  {#if getDisplayVariants(craft.key).length > 1}
                    <select
                      id="variant-select-{idx}"
                      class="input recipe-card-variant-select"
                      bind:value={craft.recipeIdx}
                      on:change={(e) =>
                        updateRecipeIdx(
                          idx,
                          +(e.target as HTMLSelectElement).value,
                        )}
                      aria-label="Select recipe variant"
                    >
                      {#each getDisplayVariants(craft.key) as { v, iOrig }}
                        <option value={iOrig}
                          >{formatIngredients(v.ingredients)}</option
                        >
                      {/each}
                    </select>
                  {/if}

                  <button
                    class="btn warning"
                    on:click={() => removeCraft(idx)}
                    aria-label="Remove recipe"
                    title="Remove recipe">✖</button
                  >
                </div>
              {/each}

              {#if crafts.length > 0}
                <button
                  class="btn ghost"
                  on:click={clearAllRecipes}
                  aria-label="Clear all recipes">Clear Recipes</button
                >
                <button
                  class="btn ghost"
                  on:click={exportSession}
                  aria-label="Exporter la session">Export</button
                >
                <label
                  class="btn ghost"
                  data-tip="Importer une session depuis un fichier JSON"
                  style="position:relative; overflow:hidden;"
                >
                  Import
                  <input
                    type="file"
                    accept="application/json"
                    style="position:absolute; inset:0; opacity:0; cursor:pointer;"
                    on:change={(e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) importSessionFromFile(file);
                      (e.target as HTMLInputElement).value = "";
                    }}
                  />
                </label>
                <button
                  class="btn ghost"
                  on:click={exportUrlToClipboard}
                  aria-label="Copier le lien de la session">Share link</button
                >
              {/if}
            </div>

            <!-- Merged Shopping List -->
            <ShoppingList materials={shoppingMaterials} />

            <!-- Merged Step-by-Step Checklist -->
            <div class="steps-panel card">
              <div class="steps-header-row">
                <h2 class="steps-title">Step-by-Step Crafting Checklist</h2>
                {#if steps.length > 0}
                  <button
                    class="btn ghost"
                    on:click={resetAllSteps}
                    aria-label="Reset all steps">Reset Steps</button
                  >
                {/if}
              </div>

              <!-- Skeletons quand on a des crafts mais pas encore les steps -->
              {#if crafts.length > 0 && groupedByBuilding.length === 0}
                <div class="steps-panel card">
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div
                      class="skel"
                      style="height:28px; width:60%; margin-bottom:.5rem;"
                    ></div>
                    <div class="skel" style="height:20px; width:90%;"></div>
                  </div>
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div
                      class="skel"
                      style="height:28px; width:45%; margin-bottom:.5rem;"
                    ></div>
                    <div class="skel" style="height:20px; width:70%;"></div>
                  </div>
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div
                      class="skel"
                      style="height:28px; width:50%; margin-bottom:.5rem;"
                    ></div>
                    <div class="skel" style="height:20px; width:80%;"></div>
                  </div>
                </div>
              {/if}

              {#if groupedByBuilding.length > 0}
                <div class="steps-groups">
                  {#each groupedByBuilding as group}
                    <div class="step-group">
                      <div class="step-group-header" data-tip={group.building}>
                        <span class="dot"></span>
                        <span class="title">{group.building}</span>
                        <span class="count">{group.steps.length}</span>
                      </div>
                      <ul class="steps-list">
                        {#each group.steps as step (step.key)}
                          <li
                            class="step-item {checkedSteps[step.key]
                              ? 'checked'
                              : ''}"
                          >
                            <label
                              class="step-label"
                              title={step.name}
                              data-tip={step.name}
                            >
                              <input
                                type="checkbox"
                                bind:checked={checkedSteps[step.key]}
                              />
                              <img
                                class="step-icon"
                                src={step.icon || getRecipeImageUrl(step.key)}
                                alt={step.name}
                                width="32"
                                height="32"
                                loading="lazy"
                                decoding="async"
                                on:error={onImgErrorOnce}
                              />

                              <span class="step-name">{step.name}</span>

                              {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                <span class="step-qty"
                                  >{getOutputRangeTotal(
                                    step.quantity,
                                    step.output_min,
                                    step.output_max,
                                  )}</span
                                >
                              {:else}
                                <span class="step-qty">x{step.quantity}</span>
                              {/if}

                              {#if step.building}
                                <span class="step-building"
                                  >{step.building}</span
                                >
                              {/if}

                              {#if getDisplayVariants(step.recipeKey).length > 1}
                                <select
                                  class="recipe-card-variant-select"
                                  bind:value={stepVariants[step.recipeKey]}
                                  on:change={(e) =>
                                    setStepVariant(
                                      step.recipeKey,
                                      +(e.target as HTMLSelectElement).value,
                                    )}
                                  aria-label="Select recipe variant for step"
                                >
                                  {#each getDisplayVariants(step.recipeKey) as { v, iOrig }}
                                    <option value={iOrig}
                                      >{formatIngredients(
                                        v.ingredients,
                                      )}</option
                                    >
                                  {/each}
                                </select>
                              {/if}
                            </label>

                            <div class="step-ingredients">
                              {#each step.ingredients as ing}
                                {#key ing.key}
                                  <span
                                    class="ingredient"
                                    data-tip={`${getMeta(ing.key, { name: ing.name }).name} · x${ing.quantity}`}
                                  >
                                    <img
                                      class="ingredient-icon"
                                      src={getIngredientIcon(ing)}
                                      alt={getMeta(ing.key, { name: ing.name })
                                        .name}
                                      width="32"
                                      height="32"
                                      loading="lazy"
                                      decoding="async"
                                      on:error={onImgErrorOnce}
                                    />
                                    <span
                                      >{getMeta(ing.key, { name: ing.name })
                                        .name}</span
                                    >

                                    {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                      <span class="ingredient-qty">
                                        {getIngredientRange(
                                          step.quantity,
                                          step.output_min,
                                          step.output_max,
                                          ing.quantity,
                                        )}
                                      </span>
                                    {:else}
                                      <span class="ingredient-qty"
                                        >x{ing.quantity}</span
                                      >
                                    {/if}
                                  </span>
                                {/key}
                              {/each}
                            </div>
                          </li>
                        {/each}
                      </ul>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </section>
  </main>

  {#if sidebarOpen}
    <div
      class="sidebar-backdrop"
      on:click={closeSidebar}
      tabindex="-1"
      role="presentation"
    ></div>
    <aside class="sidebar-section sidebar-overlay-panel">
      <Sidebar
        groupedCategories={filteredCategories}
        onSelect={handleSelect}
        shouldShowItem={(key) => getDisplayVariants(key).length > 0}
      />
    </aside>
    <button
      class="sidebar-close-btn"
      on:click={closeSidebar}
      aria-label="Close sidebar"
    ></button>
  {/if}
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span>
      <strong>Unofficial Tool Disclaimer:</strong> This tool is a fan-made project
      and is not affiliated with, endorsed by, or supported by Clockwork Labs, the
      developers of BitCraft Online. All BitCraft Online trademarks and assets belong
      to their respective owners.
    </span>
  </div>
</footer>

<style>
  .skel {
    background: linear-gradient(90deg, #22242e 25%, #2a2d39 37%, #22242e 63%);
    background-size: 400% 100%;
    animation: skel 1.1s ease-in-out infinite;
    border-radius: 8px;
  }
  @keyframes skel {
    0% {
      background-position: 100% 0;
    }
    100% {
      background-position: 0 0;
    }
  }

  /* Global */
  :global(*) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  }
  :root {
    --divider: #23242b;
    --muted: #aab2c7;
    --card: #23242a;
    --card-border: #2b3146;
  }
  .card {
    background: var(--card);
    border: 1px solid var(--card-border);
    border-radius: 8px;
  }
  .input {
    background: #1e1f25;
    border: 1px solid #34353d;
    color: #e0e0e0;
    border-radius: 8px;
    padding: 0.5rem 0.7rem;
    font-size: 1rem;
    outline: none;
  }
  .input:focus {
    border-color: #3182ce;
    box-shadow: 0 0 0 2px rgba(49, 130, 206, 0.2);
  }

  .app-container {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background-color: #1a1b20;
    color: #e0e0e0;
  }
  h1,
  h3 {
    color: #e9dfc4;
    font-weight: 600;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    font-weight: 600;
    color: #e0e0e0;
    background: #34353d;
    border: 1px solid #495164;
    cursor: pointer;
    transition:
      transform 0.08s ease,
      background 0.18s ease,
      border-color 0.18s ease;
  }
  .btn:hover {
    background: #2d2e38;
    border-color: #3182ce;
    transform: translateY(-1px);
  }
  .btn:active {
    transform: translateY(0);
  }
  .btn.secondary {
    background: transparent;
    color: #e9dfc4;
    border: 2px solid #2a3146;
  }
  .btn.secondary:hover {
    background: #212537;
  }
  /* Tooltips légers basés sur data-tip (no-js) */
  [data-tip] {
    position: relative;
  }
  [data-tip]:hover::after {
    content: attr(data-tip);
    position: absolute;
    bottom: calc(100% + 8px);
    left: 50%;
    transform: translateX(-50%);
    background: #0f111a;
    color: #eaeefb;
    font-size: 0.85rem;
    padding: 0.35rem 0.5rem;
    border: 1px solid #2b3146;
    border-radius: 6px;
    white-space: nowrap;
    pointer-events: none;
    z-index: 10;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  }
  [data-tip]:hover::before {
    content: "";
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    border: 6px solid transparent;
    border-top-color: #2b3146;
  }
  /* Base */
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid transparent;
    background: #2a2d3b;
    color: #e0e0e0;
    cursor: pointer;
    transition: 0.18s ease;
  }
  .btn:hover {
    filter: brightness(1.05);
    transform: translateY(-1px);
  }
  .btn:active {
    transform: translateY(0);
  }
  .btn:focus-visible {
    outline: 2px solid #3b82f6;
    outline-offset: 2px;
  }

  /* Variantes */
  .btn.ghost {
    background: transparent;
    border-color: #2b3146;
  }
  .btn.ghost:hover {
    background: #232842;
    border-color: #36406a;
  }

  /* Désactivé */
  .btn[disabled],

  /* Header */
  .app-header {
    position: sticky;
    top: 0;
    z-index: 1000;
    backdrop-filter: blur(8px);
    background: rgba(20, 22, 29, 0.85);
    border-bottom: 1px solid var(--divider);
  }
  .header-content {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0.8rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .app-header h1 {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.35rem;
  }
  .version {
    font-size: 0.95rem;
    color: var(--muted);
  }
  .header-actions {
    display: flex;
    gap: 0.8rem;
  }
  .site-logo {
    height: 40px;
    border-radius: 10px;
  }

  /* Main panel */
  .main-panel {
    flex: 1 1 auto;
    width: 100%;
    background: #181a22;
    border-radius: 12px;
    box-shadow: 0 2px 12px #000a;
    margin: 0 auto;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .crafting-container {
    flex: 1 1 auto;
    padding: 1.5rem;
    min-height: 600px;
    overflow-y: auto;
  }

  /* Recipe cards ribbon */
  .recipe-cards-row {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  .recipe-card {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 1rem;
    position: relative;
  }
  .recipe-card-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    object-fit: contain;
  }
  .recipe-card-name {
    font-size: 1.05rem;
    font-weight: 600;
    color: #e0e0e0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recipe-card-qty-input {
    width: 54px;
    color: #7ed957;
    font-weight: 700;
  }
  .recipe-card-variant-select {
    max-width: 220px;
  }

  /* Steps / checklist */
  .steps-panel {
    margin-bottom: 1.2rem;
    padding: 1rem 1.2rem 0.7rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.13);
  }
  .steps-title {
    color: #e9dfc4;
    font-size: 1.18rem;
    font-weight: 700;
    margin-bottom: 0.7rem;
  }
  .steps-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.3rem;
    gap: 1rem;
  }

  .steps-list {
    flex: 1 1 0;
    min-width: 0;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .step-item {
    border: 1px solid #293047;
    padding: 0.6rem 0.9rem;
    margin: 0 0 0.6rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .step-label {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    font-size: 1.12rem;
    color: #e0e0e0;
    font-weight: 600;
  }
  .step-icon {
    width: 32px;
    height: 32px;
    min-width: 32px;
    border-radius: 6px;
    object-fit: contain;
  }
  .step-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.18rem;
  }
  .step-qty {
    font-size: 1.13rem;
    color: #7ed957;
    font-weight: 700;
    margin-left: 0.2rem;
  }
  .step-building {
    font-size: 1.01rem;
    font-weight: 400;
    color: #b0b0b0;
    margin-left: 0.5rem;
    font-style: italic;
    opacity: 0.7;
  }
  .step-ingredients {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem 0.9rem;
    margin-left: 2.2rem;
    margin-top: 0.1rem;
  }

  .ingredient {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.28rem 0.6rem;
    font-size: 1.08rem;
    color: #b0b0c0;
  }
  .ingredient-icon {
    width: 32px;
    height: 32px;
    min-width: 32px;
    border-radius: 6px;
    object-fit: contain;
  }

  .ingredient-qty {
    color: #7ed957;
    font-weight: 700;
    margin-left: 0.2rem;
    font-size: 1.08rem;
  }

  /* Collapsed/checked */
  .step-item.checked {
    background: #23242a;
    opacity: 0.6;
    filter: grayscale(0.6);
    max-height: 42px;
    overflow: hidden;
    padding-bottom: 0.1rem;
  }
  .step-item.checked .step-label {
    color: #b0b0b0;
  }

  /* Custom checkbox */
  .step-label input[type="checkbox"] {
    appearance: none;
    width: 22px;
    height: 22px;
    border: 2px solid #7ed957;
    border-radius: 5px;
    background: #23242a;
    margin-right: 0.1rem;
    transition:
      border-color 0.2s,
      background 0.2s;
    cursor: pointer;
  }
  .step-label input[type="checkbox"]:checked {
    background: linear-gradient(135deg, #7ed957 60%, #3182ce 100%);
    border-color: #3182ce;
  }
  .step-label input[type="checkbox"]:focus {
    outline: 2px solid #3182ce;
    outline-offset: 2px;
  }
  .step-label input[type="checkbox"]:checked::after {
    display: none;
  }

  /* Tooltips (simple) */
  [data-tip] {
    position: relative;
  }
  [data-tip]:hover::after {
    content: attr(data-tip);
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: calc(100% + 6px);
    background: #11131a;
    color: #e0e0e0;
    font-size: 0.85rem;
    padding: 0.28rem 0.5rem;
    border-radius: 6px;
    border: 1px solid #2b3146;
    white-space: nowrap;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    pointer-events: none;
    z-index: 5;
  }

  /* Empty state */
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 3rem;
    color: #8a8a9a;
  }
  .empty-icon {
    margin-bottom: 1rem;
    color: #4a5568;
  }
  .empty-state h3 {
    font-size: 1.5rem;
    margin-bottom: 0.5rem;
    color: #e0e0e0;
  }

  /* Sidebar overlay bits (unchanged from you) */
  .sidebar-section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .sidebar-overlay-panel {
    position: fixed;
    top: 72px;
    left: 0;
    width: 866px;
    height: calc(100vh - 72px);
    background: #1e1f25;
    z-index: 1202;
    box-shadow: 4px 0 24px rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    animation: sidebar-slide-in 0.22s cubic-bezier(0.4, 1.3, 0.6, 1) 1;
  }
  .sidebar-backdrop {
    position: fixed;
    top: 72px;
    left: 0;
    width: 100vw;
    height: calc(100vh - 72px);
    background: rgba(20, 22, 30, 0.35);
    z-index: 1200;
  }
  .sidebar-close-btn {
    position: fixed;
    top: 50%;
    left: 866px;
    transform: translateY(-50%);
    width: 38px;
    height: 100px;
    background: linear-gradient(135deg, #2c5282, #3182ce);
    color: #fff;
    border: none;
    border-radius: 0 10px 10px 0;
    box-shadow: 2px 0 8px rgba(0, 0, 0, 0.18);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    z-index: 1300;
  }
  .sidebar-close-btn:after {
    content: "<";
    font-size: 1.5rem;
    font-weight: 700;
    color: #fff;
  }
  .sidebar-toggle-container {
    position: fixed;
    top: 50%;
    left: 0;
    transform: translateY(-50%);
    z-index: 1201;
    pointer-events: none;
  }
  .sidebar-open-btn {
    pointer-events: auto;
    position: fixed;
    top: 50%;
    left: 0;
    transform: translateY(-50%);
    width: 38px;
    height: 100px;
    background: linear-gradient(135deg, #2c5282, #3182ce);
    color: #fff;
    border: none;
    border-radius: 0 10px 10px 0;
    box-shadow: 2px 0 8px rgba(0, 0, 0, 0.18);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    z-index: 1300;
  }
  .sidebar-open-btn:after {
    content: ">";
    font-size: 1.5rem;
    font-weight: 700;
    color: #fff;
  }

  /* Footer */
  .site-footer {
    width: 100%;
    background: #181a22;
    color: #b0b0c0;
    padding: 24px 0 18px;
    text-align: center;
    font-size: 1rem;
    border-top: 1px solid #23242b;
    margin-top: 0;
    position: relative;
    z-index: 10;
  }
  .footer-content {
    max-width: 900px;
    margin: 0 auto;
    padding: 0 16px;
  }

  /* Responsive */
  @media (max-width: 900px) {
    .main-panel {
      min-width: 0;
      padding: 0;
    }
    .app-header h1 {
      font-size: 1.4rem;
    }
    .header-actions .btn {
      padding: 0.4rem 0.8rem;
      font-size: 0.9rem;
    }
    .sidebar-overlay-panel {
      width: 98vw;
      min-width: 0;
      max-width: 100vw;
      top: 56px;
      height: calc(100vh - 56px);
    }
    .sidebar-close-btn {
      left: 98vw;
      top: calc(56px + 50%);
    }
  }
  @media (max-width: 600px) {
    .header-content {
      flex-direction: column;
      gap: 0.8rem;
      text-align: center;
    }
    .crafting-container {
      padding: 1rem;
    }
  }

  .kofi-header-widget {
    position: absolute;
    top: 1.2rem;
    right: 2.2rem;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  .kofi-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #f45d22;
    color: #fff;
    border-radius: 6px;
    padding: 0.38rem 1.1rem 0.38rem 0.7rem;
    font-weight: 600;
    font-size: 1.01rem;
    text-decoration: none;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
    border: none;
    transition:
      background 0.18s,
      color 0.18s;
  }
  .kofi-btn:hover {
    background: #d94c1a;
    color: #fff;
  }
  .kofi-cup {
    width: 22px;
    height: 22px;
  }
  .discord-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #5865f2;
    color: #fff;
    border-radius: 6px;
    padding: 0.38rem 1.1rem 0.38rem 0.7rem;
    font-weight: 600;
    font-size: 1.01rem;
    text-decoration: none;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
    border: none;
    transition:
      background 0.18s,
      color 0.18s;
  }
  .discord-btn:hover {
    background: #404eed;
    color: #fff;
  }
  .discord-icon {
    width: 22px;
    height: 22px;
  }

  .steps-groups {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .step-group {
    border: 1px solid #2b3146;
    border-radius: 8px;
    background: #23242a;
    overflow: hidden;
  }

  .step-group-header {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: #1f2334;
    color: #e9dfc4;
    padding: 0.5rem 0.8rem;
    border-bottom: 1px solid #2b3146;
    z-index: 1;
  }
  .step-group-header .dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15);
  }
  .step-group-header .title {
    font-weight: 700;
    letter-spacing: 0.2px;
  }
  .step-group-header .count {
    margin-left: auto;
    font-size: 0.85rem;
    color: #b7c2e0;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid #2b3146;
    padding: 2px 8px;
    border-radius: 999px;
  }

  @media (max-width: 900px) {
    .kofi-header-widget {
      top: 0.7rem;
      right: 0.7rem;
    }
  }
  @media (max-width: 600px) {
    .kofi-header-widget {
      top: 0.3rem;
      right: 0.3rem;
    }
    .kofi-btn,
    .discord-btn {
      font-size: 0.93rem;
      padding: 0.28rem 0.7rem 0.28rem 0.5rem;
    }
    .kofi-cup,
    .discord-icon {
      width: 16px;
      height: 16px;
    }
  }
</style>
