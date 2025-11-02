<script lang="ts">
  import { debounce } from "$lib/utils/debounce";
  import { browser } from "$app/environment";
  import { calculateMaterialsWithExcess, buildRecipeTree } from "$lib/calculator";
  import Sidebar from "$lib/Sidebar.svelte";
  import ShoppingList from "$lib/ShoppingList.svelte";
  import { onMount } from "svelte";
  import { DEFAULT_ICON, onImgErrorOnce } from "$lib/icons";

  /** Icons: accept local (/icons/...), absolute, or Bitjita-relative */
  function resolveIcon(raw?: string | null) {
    if (!raw) return DEFAULT_ICON;
    const s = String(raw).trim();
    if (s.startsWith("http") || s.startsWith("/")) return s;
    const path = s.replace(/^\/+|\/+$/g, "");
    return `https://bitjita.com/${path}.webp`;
  }

  // =========================
  // Data from +page.js (load)
  // =========================
  export let data: {
    recipeData: Record<string, RecipeVariant[]>;
    groupedCategories: { name: string; items: any[] }[];
    metaMap: Record<string, any>;
  };

  // We’ll still fetch resource dictionaries on the client (for names/icons of base resources)
  let resourcesDataItems: { resourcesById: Record<string, any> } = { resourcesById: {} };
  let resourcesDataCargo:  { resourcesById: Record<string, any> } = { resourcesById: {} };
  let resourcesDataBuild:  { resourcesById: Record<string, any> } = { resourcesById: {} };

  // Indexes
  let craftableIndex = new Map<string, any>(); // from recipeData (items + cargo: + building:)
  let resourceIndex  = new Map<string, any>(); // merged resources items+cargo+buildings

  const LS_KEYS = {
    crafts: "bt.crafts",
    checked: "bt.checkedSteps",
    stepVars: "bt.stepVariants",
    sidebar: "bt.sidebarOpen",
  };

  // Buildings deny-list (case/quote-insensitive)
  const DISALLOWED_RECIPE_BUILDINGS = new Set([
    "scrapper's workbench",
    "scrappers workbench",
    "scrapper workbench",
  ]);
  const normBuilding = (s?: string | null) =>
    String(s ?? "").toLowerCase().replace(/’/g, "'").trim();

  function hasSelfIngredient(v: RecipeVariant, outKey: string) {
    const keys = Object.keys(v?.ingredients ?? {});
    return keys.some((k) => String(k) === String(outKey));
  }
  function isRecraftVariant(v: RecipeVariant, outKey: string) {
    const badBuilding = DISALLOWED_RECIPE_BUILDINGS.has(normBuilding(v?.building));
    return badBuilding || hasSelfIngredient(v, outKey);
  }

  function tierFromAny(t?: string | number | null): number | undefined {
    if (t == null) return undefined;
    if (typeof t === "number") return t;
    const m = /tier\s*(\d+)/i.exec(String(t));
    return m ? parseInt(m[1], 10) : undefined;
  }

  // “Unpack-like”: every ingredient is unknown (neither craftable nor known resource)
  function isUnpackLikeVariant(v?: RecipeVariant) {
    if (!v) return false;
    const ing = v.ingredients ?? {};
    const keys = Object.keys(ing);
    if (keys.length === 0) return false;
    return keys.every((k) => !flatRecipeData?.[k] && !resourceIndex.has(String(k)));
  }

  // Displayable variants = not-unpack & not-recraft/self
  function getDisplayVariants(key: string) {
    const arr = flatRecipeData[key] ?? [];
    return arr.map((v, iOrig) => ({ v, iOrig }))
              .filter(({ v }) => !isUnpackLikeVariant(v) && !isRecraftVariant(v, key));
  }

  function stripBadVariants(data: Record<string, RecipeVariant | RecipeVariant[]>) {
    const out: Record<string, RecipeVariant[]> = {};
    for (const [k, variants] of Object.entries(data)) {
      const arr = Array.isArray(variants) ? variants : [variants];
      const filtered = arr.filter((rv) => !isUnpackLikeVariant(rv) && !isRecraftVariant(rv, k));
      out[k] = filtered.length ? filtered : [];
    }
    return out;
  }

  // invalidate recipe labels when indexes change
  $: variantInvalidate = resourceIndex.size + craftableIndex.size;

  // Meta lookup: check metaMap (from +page.js), then craftableIndex, then resourceIndex
  function getMeta(id: string | number, fallback?: { name?: string; icon?: string }) {
    const k = String(id);
    const fromLoad = data.metaMap?.[k] || null;
    const craft    = craftableIndex.get(k) || null;
    const res      = resourceIndex.get(k)  || null;

    const name = fromLoad?.name ?? craft?.name ?? res?.name ?? fallback?.name ?? `#${k}`;
    const iconAssetName =
      fromLoad?.iconAssetName ??
      craft?.iconAssetName ??
      res?.iconAssetName ??
      fallback?.icon ??
      DEFAULT_ICON;

    const tier =
      (res?.tier ?? undefined) ??
      tierFromAny(fromLoad?.tier) ??
      tierFromAny(craft?.tier) ??
      undefined;

    const rarity =
      (typeof res?.rarity === "number" ? res.rarity : undefined) ??
      (typeof fromLoad?.rarity === "number" ? fromLoad.rarity : undefined) ??
      (typeof craft?.rarity === "number" ? craft.rarity : undefined);

    const rarityStr = fromLoad?.rarityStr ?? res?.rarityStr ?? (craft as any)?.rarityStr ?? null;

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

  // =========
  // onMount
  // =========
  onMount(() => {
    if (!browser) return;

    // — hash import
    const h = window.location.hash || "";
    const m = h.match(/state=([^&]+)/);
    if (m && m[1]) {
      try {
        const json = decodeURIComponent(escape(atob(m[1])));
        const parsed = JSON.parse(json);
        applySessionSnapshot(parsed);
      } catch {
        console.warn("URL state invalide");
      }
    }

    // crafts
    const savedCrafts = safeParse<typeof crafts>(localStorage.getItem(LS_KEYS.crafts), []);
    if (Array.isArray(savedCrafts)) crafts = savedCrafts;

    // checked steps
    const savedChecked = safeParse<Record<string, boolean>>(localStorage.getItem(LS_KEYS.checked), {});
    if (savedChecked && typeof savedChecked === "object") checkedSteps = savedChecked;

    // step variants
    const savedStepVars = safeParse<Record<string, number>>(localStorage.getItem(LS_KEYS.stepVars), {});
    if (savedStepVars && typeof savedStepVars === "object") stepVariants = savedStepVars;

    // sidebar
    const savedSidebarOpen = safeParse<boolean>(localStorage.getItem(LS_KEYS.sidebar), sidebarOpen);
    sidebarOpen = !!savedSidebarOpen;
  });

  // Load and merge ALL resource dictionaries so ingredient names/icons resolve:
  onMount(async () => {
    try {
      const [r1, r2, r3] = await Promise.allSettled([
        fetch("/resources.json",         { cache: "no-store" }).then(r => r.ok ? r.json() : { resourcesById: {} }),
        fetch("/cargo-resources.json",   { cache: "no-store" }).then(r => r.ok ? r.json() : { resourcesById: {} }),
        fetch("/building-resources.json",{ cache: "no-store" }).then(r => r.ok ? r.json() : { resourcesById: {} }),
      ]);

      resourcesDataItems = (r1.status === "fulfilled" ? r1.value : { resourcesById: {} });
      resourcesDataCargo = (r2.status === "fulfilled" ? r2.value : { resourcesById: {} });
      resourcesDataBuild = (r3.status === "fulfilled" ? r3.value : { resourcesById: {} });

      const merged = {
        ...(resourcesDataItems?.resourcesById ?? {}),
        ...(resourcesDataCargo?.resourcesById ?? {}),
        ...(resourcesDataBuild?.resourcesById ?? {}),
      };

      resourceIndex = new Map(
        Object.entries(merged).map(([id, r]: any) => [
          String(id),
          {
            id: String(id),
            name: r?.name ?? `#${id}`,
            iconAssetName: r?.iconAssetName ?? null,
            tier: tierFromAny(r?.tier),
            rarity: typeof r?.rarity === "number" ? r.rarity : undefined,
            rarityStr: r?.rarityStr ?? null,
          },
        ])
      );
    } catch (e) {
      console.warn("resources *.json introuvables ou invalides", e);
    }
  });

  // craftableIndex from recipeData (first variant of each)
  $: flatRecipeData = data.recipeData;
  $: craftableIndex = new Map(
    Object.entries(flatRecipeData ?? {}).map(([id, variants]) => {
      const v = Array.isArray(variants) ? variants[0] : variants;
      return [
        String(id),
        {
          id: String(id),
          name: v?.name ?? `#${id}`,
          iconAssetName: v?.icon ?? null,
          tier: tierFromAny(v?.tier),
          rarity: typeof v?.rarity === "number" ? v.rarity : undefined,
        },
      ];
    })
  );

  function safeParse<T>(raw: string | null, fallback: T): T {
    try { return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
  }

  // ========
  // Types
  // ========
  interface RecipeVariant {
    key: string;
    name: string;
    category: string;
    tier: string;
    icon?: string;
    tag?: string | number;
    rarity?: number;
    building?: string | null;
    output_min: number;
    output_max: number;
    ingredients: Record<string, number>;
  }

  // UI state
  let crafts: { key: string; qty: number; recipeIdx?: number }[] = [];
  let activePanel = "crafting";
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

  // Pick a single/overridden variant set for a craft
  function getSingleRecipeDataForCraft(craft: { key: string; qty: number; recipeIdx?: number }) {
    const dat: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) dat[key] = arr[0];
    if (flatRecipeData[craft.key]?.[craft.recipeIdx ?? 0]) {
      dat[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return stripBadVariants(dat);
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
    return resolveIcon((meta as any)?.iconAssetName ?? ing?.icon ?? DEFAULT_ICON);
  }

  // Sidebar gets categories from +page.js directly
  $: groupsForSidebar = data.groupedCategories;

  // Per-step variant selection
  let stepVariants: Record<string, number> = {};
  function setStepVariant(key: string, value: number) { stepVariants = { ...stepVariants, [key]: value }; }
  function getStepVariantIdx(stepKey: string, def = 0) { return stepVariants?.[stepKey] ?? def; }

  function getRecipeDataWithStepVariants(craft: { key: string; qty: number; recipeIdx?: number }) {
    const dat: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) dat[key] = arr[getStepVariantIdx(key, 0)];
    if (flatRecipeData[craft.key]?.[craft.recipeIdx ?? 0]) {
      dat[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return stripBadVariants(dat);
  }

  $: recipeTrees = (() => { stepVariants; return crafts.map((c) => buildRecipeTree(c.key, c.qty, getRecipeDataWithStepVariants(c))); })();

  // Shopping list (enriched with meta)
  let shoppingMaterials: ShoppingMaterial[] = [];
  function getMergedBaseMaterials(recipeTrees: any[]) {
    const mats: Record<string, ShoppingMaterial> = {};
    function walk(n: any, parentQty?: number, parentOutputMin?: number, parentOutputMax?: number) {
      const k = String(n.key ?? n.name);
      const displayName = String(n.name ?? k);
      if (!n.children || n.children.length === 0) {
        if (!mats[k]) {
          mats[k] = { key: k, name: displayName, icon: n.icon, quantity: 0, output_min: n.output_min, output_max: n.output_max };
        }
        if (parentQty && parentOutputMin && parentOutputMax && parentOutputMin !== parentOutputMax) {
          mats[k].parentQty = parentQty;
          mats[k].parentOutputMin = parentOutputMin;
          mats[k].parentOutputMax = parentOutputMax;
        }
        mats[k].quantity += n.rounded;
      } else {
        for (const child of n.children) walk(child, n.quantity, n.output_min, n.output_max);
      }
    }
    for (const t of recipeTrees) if (t) walk(t);
    return Object.values(mats);
  }
$: {
  resourceIndex;
  craftableIndex;
  shoppingMaterials = getMergedBaseMaterials(recipeTrees).map((m) => {
    const meta = getMeta(m.key, { name: m.name, icon: m.icon ?? undefined });
    return {
      ...m,
      name: meta?.name ?? m.name ?? m.key,
      icon: resolveIcon((meta as any)?.iconAssetName ?? (m.icon ?? undefined)),
    };
  });
}


  function combineMaterials(list: { key: string; qty: number; recipeIdx?: number }[]) {
    const total: Record<string, { required: number; excess: number }> = {};
    for (const craft of list) {
      const mats = calculateMaterialsWithExcess(craft.key, craft.qty, getSingleRecipeDataForCraft(craft));
      for (const mat in mats) {
        if (!total[mat]) total[mat] = { required: 0, excess: 0 };
        total[mat].required += mats[mat].required;
        total[mat].excess += mats[mat].excess;
      }
    }
    return total;
  }
  $: materials = combineMaterials(crafts);

  function handleSelect(itemKey: string, qty: number) {
    const display = getDisplayVariants(itemKey);
    if (!display.length) return;
    const firstValidIdx = display[0].iOrig;
    const minQty = Math.max(1, flatRecipeData[itemKey]?.[firstValidIdx]?.output_min ?? 1);
    const idx = crafts.findIndex((c) => c.key === itemKey);
    if (idx !== -1) {
      crafts[idx].qty = minQty;
      crafts[idx].recipeIdx = firstValidIdx;
      crafts = [...crafts];
    } else {
      crafts = [...crafts, { key: itemKey, qty: minQty, recipeIdx: firstValidIdx }];
    }
    activePanel = "crafting";
  }

  function removeCraft(i: number) { crafts = crafts.filter((_, idx) => idx !== i); }
  function updateRecipeIdx(craftIdx: number, recipeIdx: number) { crafts[craftIdx].recipeIdx = recipeIdx; crafts = [...crafts]; }
  function formatIngredients(ingredients: Record<string, number>) {
    variantInvalidate;
    return Object.entries(ingredients).map(([key, qty]) => {
      const meta = getMeta(key);
      const name = meta?.name ?? flatRecipeData[key]?.[0]?.name ?? `#${key}`;
      return `${qty} ${name}`;
    }).join(" + ");
  }
  function formatOutput(r: RecipeVariant) { return r.output_min === r.output_max ? `${r.output_min}` : `${r.output_min}–${r.output_max}`; }
  function updateCraftQty(idx: number, qty: number) { crafts[idx].qty = Math.max(1, qty); crafts = [...crafts]; }

  function openSidebar(){ sidebarOpen = true; }
  function closeSidebar(){ sidebarOpen = false; }
  $: sidebarWidth = sidebarOpen ? 832 : 0;

  // Checklist grouping by building
  type Step = {
    key: string; recipeKey: string; name: string; icon?: string;
    quantity: number; output_min?: number; output_max?: number;
    ingredients: any[]; building?: string | null;
  };
  function getMergedChecklist(recipeTrees: any[]) {
    const stepsMap: Record<string, any> = {};
    const order: string[] = [];
    function walk(n: any) {
      if (!n.children || n.children.length === 0) return;
      for (const ch of n.children) walk(ch);
      const key = n.name;
      if (!stepsMap[key]) {
        const ingredientMap: Record<string, any> = {};
        for (const ch of n.children) {
          const ik = ch.name;
          if (!ingredientMap[ik]) ingredientMap[ik] = { ...ch, quantity: 0, key: ch.key || ch.name };
          ingredientMap[ik].quantity += ch.rounded;
        }
        stepsMap[key] = {
          key: n.name, recipeKey: n.key || n.name, name: n.name, icon: n.icon,
          quantity: n.rounded, displayQuantity: n.displayQuantity,
          output_min: n.output_min, output_max: n.output_max,
          ingredients: Object.values(ingredientMap), building: n.building,
        };
        order.push(key);
      } else {
        const step = stepsMap[key];
        step.quantity += n.rounded;
        const existing: Record<string, any> = {};
        for (const ing of step.ingredients) existing[ing.name] = ing;
        for (const ch of n.children) {
          const ik = ch.name;
          if (!existing[ik]) existing[ik] = { ...ch, quantity: 0, key: ch.key || ch.name };
          existing[ik].quantity += ch.rounded;
        }
        step.ingredients = Object.values(existing);
        step.building = n.building;
      }
    }
    for (const t of recipeTrees) if (t) walk(t);
    return order.map((k) => stepsMap[k]);
  }
  let checkedSteps: Record<string, boolean> = {};
  $: steps = getMergedChecklist(recipeTrees);
  $: mid = Math.ceil(steps.length / 2);
  $: groupedByBuilding = (() => {
    const groups: { building: string; steps: Step[] }[] = [];
    const map = new Map<string, Step[]>();
    for (const s of steps) {
      const b = s.building || "General";
      if (!map.has(b)) map.set(b, []);
      map.get(b)!.push(s);
    }
    const seen = new Set<string>();
    for (const s of steps) {
      const b = s.building || "General";
      if (!seen.has(b)) { seen.add(b); groups.push({ building: b, steps: map.get(b)! }); }
    }
    return groups;
  })();

  function clearAllRecipes(){ crafts = []; }
  function resetAllSteps(){ checkedSteps = {}; }

  // Ranges (random outputs)
  function getCraftRangeForOutput(qty: number, min: number, max: number){ return { minCrafts: Math.ceil(qty / max), maxCrafts: Math.ceil(qty / min) }; }
  function getOutputRange(qty: number, min: number, max: number){ return min === max ? `x${qty}` : `x${min}\u2013x${max}`; }
  function getIngredientRange(qty: number, min: number, max: number, per: number){
    if (min === max) return `x${Math.ceil(qty / min) * per}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(qty, min, max);
    return minCrafts === maxCrafts ? `x${minCrafts}` : `x${minCrafts}–x${maxCrafts}`;
  }
  function getOutputRangeTotal(qty: number, min: number, max: number){
    if (min === max) return `x${qty}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(qty, min, max);
    return `x${minCrafts * min}–x${maxCrafts * max}`;
  }

  // Sidebar plumbing
  function shouldShowItem(key: string){ return getDisplayVariants(key).length > 0; }

  // persist UI
  $: if (browser) localStorage.setItem(LS_KEYS.crafts, JSON.stringify(crafts));
  $: if (browser) localStorage.setItem(LS_KEYS.checked, JSON.stringify(checkedSteps));
  $: if (browser) localStorage.setItem(LS_KEYS.stepVars, JSON.stringify(stepVariants || {}));
  $: if (browser) localStorage.setItem(LS_KEYS.sidebar, JSON.stringify(sidebarOpen));

  function buildSessionSnapshot() {
    return { v: 1, ts: Date.now(), crafts, checkedSteps, stepVariants, sidebarOpen };
  }
  function applySessionSnapshot(s: any) {
    if (!s || typeof s !== "object") return;
    crafts = Array.isArray(s.crafts) ? s.crafts : crafts;
    checkedSteps = s.checkedSteps && typeof s.checkedSteps === "object" ? s.checkedSteps : checkedSteps;
    stepVariants = s.stepVariants && typeof s.stepVariants === "object" ? s.stepVariants : stepVariants;
    sidebarOpen = typeof s.sidebarOpen === "boolean" ? s.sidebarOpen : sidebarOpen;
  }
  function exportSession() {
    const blob = new Blob([JSON.stringify(buildSessionSnapshot(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `bitcrafttools-session-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
  }
  function importSessionFromFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        applySessionSnapshot(parsed);
        localStorage.setItem(LS_KEYS.crafts, JSON.stringify(crafts));
        localStorage.setItem(LS_KEYS.checked, JSON.stringify(checkedSteps));
        localStorage.setItem(LS_KEYS.stepVars, JSON.stringify(stepVariants || {}));
        localStorage.setItem(LS_KEYS.sidebar, JSON.stringify(sidebarOpen));
        alert("Session importée ✅");
      } catch { alert("Fichier invalide ❌"); }
    };
    reader.readAsText(file);
  }
</script>

<!-- Header -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.png" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v1</span>
    </h1>
    <div class="header-actions">
      <a href="/" class="btn secondary">Home</a>
      <button class="btn secondary" disabled aria-disabled="true" title="More tools soon">BitcraftTool</button>
    </div>
    <div class="kofi-header-widget">
      <a href="https://ko-fi.com/sizooo" target="_blank" rel="noopener" class="kofi-btn" title="Support me on Ko-fi">
        <img src="https://storage.ko-fi.com/cdn/cup-border.png" alt="Buy Me a Coffee at ko-fi.com" class="kofi-cup" />
        <span>Support me</span>
      </a>
      <a href="https://discord.gg/TwHEMQNdX8" target="_blank" rel="noopener" class="discord-btn" title="Join our Discord">
        <img src="/images/discord.png" alt="Discord" class="discord-icon" />
        <span>Discord</span>
      </a>
    </div>
  </div>
</header>

<div class="app-container">
  <div class="sidebar-toggle-container">
    {#if !sidebarOpen}
      <button class="sidebar-close-btn sidebar-open-btn" on:click={() => (sidebarOpen = true)} aria-label="Open sidebar"></button>
    {/if}
  </div>

  <main class="main-panel">
    <section class="main-panel">
      {#if activePanel === "crafting"}
        <div class="crafting-container">
          {#if crafts.length === 0}
            <div class="empty-state">
              <div class="empty-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              </div>
              <h3>No Recipes Selected</h3>
              <p>👈 Select items from the left sidebar to start crafting</p>
              <p style="margin-top:1rem;">- - - - - -</p>
              <p style="margin-top:1rem;">or import a crafting session 👇</p>
              <label class="btn ghost" style="position:relative; overflow:hidden; margin-top:0.5rem;">
                Import
                <input type="file" accept="application/json" style="position:absolute; inset:0; opacity:0; cursor:pointer;"
                  on:change={(e) => { const file = (e.target as HTMLInputElement).files?.[0]; if (file) importSessionFromFile(file); (e.target as HTMLInputElement).value = ""; }} />
              </label>
            </div>
          {:else}
            <div class="recipe-cards-row">
              {#each crafts as craft, idx (craft.key)}
                <div class="recipe-card card" title={recipeTrees[idx]?.name}>
                  <img class="recipe-card-icon"
                       src={recipeTrees[idx]?.icon || getRecipeImageUrl(recipeTrees[idx]?.key)}
                       alt={recipeTrees[idx]?.name} width="40" height="40" loading="lazy" decoding="async" on:error={onImgErrorOnce}/>
                  <span class="recipe-card-name">{recipeTrees[idx]?.name}</span>

                  {#if flatRecipeData[craft.key]?.[craft.recipeIdx ?? 0]?.output_min > 1}
                    <input id="qty-input-{idx}" type="number"
                           min={flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min}
                           class="input recipe-card-qty-input" value={craft.qty}
                           on:input={(e)=>updateCraftQty(idx, Math.max(flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min, +(e.target as HTMLInputElement).value))}
                           aria-label="Quantity"/>
                    <div class="min-craft-note">Minimum craft: {flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min}</div>
                  {:else}
                    <input id="qty-input-{idx}" type="number" min="1" class="input recipe-card-qty-input" value={craft.qty}
                           on:input={(e)=>updateCraftQty(idx, +(e.target as HTMLInputElement).value)} aria-label="Quantity"/>
                  {/if}

                  {#if getDisplayVariants(craft.key).length > 1}
                    <select id="variant-select-{idx}" class="input recipe-card-variant-select" bind:value={craft.recipeIdx}
                            on:change={(e)=>updateRecipeIdx(idx, +(e.target as HTMLSelectElement).value)}
                            aria-label="Select recipe variant">
                      {#each getDisplayVariants(craft.key) as { v, iOrig }}
                        <option value={iOrig}>{formatIngredients(v.ingredients)}</option>
                      {/each}
                    </select>
                  {/if}

                  <button class="btn warning" on:click={() => removeCraft(idx)} aria-label="Remove recipe" title="Remove recipe">✖</button>
                </div>
              {/each}

              {#if crafts.length > 0}
                <button class="btn ghost" on:click={clearAllRecipes} aria-label="Clear all recipes">Clear Recipes</button>
                <button class="btn ghost" on:click={exportSession} aria-label="Exporter la session">Export</button>
                <label class="btn ghost" style="position:relative; overflow:hidden;">
                  Import
                  <input type="file" accept="application/json" style="position:absolute; inset:0; opacity:0; cursor:pointer;"
                         on:change={(e)=>{ const file = (e.target as HTMLInputElement).files?.[0]; if (file) importSessionFromFile(file); (e.target as HTMLInputElement).value = ""; }}/>
                </label>
                <button class="btn ghost" on:click={exportUrlToClipboard} aria-label="Copier le lien de la session">Share link</button>
              {/if}
            </div>

            <ShoppingList materials={shoppingMaterials} />

            <div class="steps-panel card">
              <div class="steps-header-row">
                <h2 class="steps-title">Step-by-Step Crafting Checklist</h2>
                {#if steps.length > 0}
                  <button class="btn ghost" on:click={resetAllSteps} aria-label="Reset all steps">Reset Steps</button>
                {/if}
              </div>

              {#if crafts.length > 0 && groupedByBuilding.length === 0}
                <div class="steps-panel card">
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div class="skel" style="height:28px; width:60%; margin-bottom:.5rem;"></div>
                    <div class="skel" style="height:20px; width:90%;"></div>
                  </div>
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div class="skel" style="height:28px; width:45%; margin-bottom:.5rem;"></div>
                    <div class="skel" style="height:20px; width:70%;"></div>
                  </div>
                  <div class="step-item card" style="padding: .8rem 1rem;">
                    <div class="skel" style="height:28px; width:50%; margin-bottom:.5rem;"></div>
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
                          <li class="step-item {checkedSteps[step.key] ? 'checked' : ''}">
                            <label class="step-label" title={step.name} data-tip={step.name}>
                              <input type="checkbox" bind:checked={checkedSteps[step.key]} />
                              <img class="step-icon" src={step.icon || getRecipeImageUrl(step.key)} alt={step.name}
                                   width="32" height="32" loading="lazy" decoding="async" on:error={onImgErrorOnce}/>
                              <span class="step-name">{step.name}</span>

                              {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                <span class="step-qty">{getOutputRangeTotal(step.quantity, step.output_min, step.output_max)}</span>
                              {:else}
                                <span class="step-qty">x{step.quantity}</span>
                              {/if}

                              {#if step.building}
                                <span class="step-building">{step.building}</span>
                              {/if}

                              {#if getDisplayVariants(step.recipeKey).length > 1}
                                <select class="recipe-card-variant-select" bind:value={stepVariants[step.recipeKey]}
                                        on:change={(e)=>setStepVariant(step.recipeKey, +(e.target as HTMLSelectElement).value)}
                                        aria-label="Select recipe variant for step">
                                  {#each getDisplayVariants(step.recipeKey) as { v, iOrig }}
                                    <option value={iOrig}>{formatIngredients(v.ingredients)}</option>
                                  {/each}
                                </select>
                              {/if}
                            </label>

                            <div class="step-ingredients">
                              {#each step.ingredients as ing}
                                {#key ing.key}
                                  <span class="ingredient" data-tip={`${getMeta(ing.key, { name: ing.name }).name} · x${ing.quantity}`}>
                                    <img class="ingredient-icon" src={getIngredientIcon(ing)}
                                         alt={getMeta(ing.key, { name: ing.name }).name}
                                         width="32" height="32" loading="lazy" decoding="async" on:error={onImgErrorOnce}/>
                                    <span>{getMeta(ing.key, { name: ing.name }).name}</span>

                                    {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                      <span class="ingredient-qty">
                                        {getIngredientRange(step.quantity, step.output_min, step.output_max, ing.quantity)}
                                      </span>
                                    {:else}
                                      <span class="ingredient-qty">x{ing.quantity}</span>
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
    <div class="sidebar-backdrop" on:click={closeSidebar} tabindex="-1" role="presentation"></div>
    <aside class="sidebar-section sidebar-overlay-panel">
      <Sidebar
        groupedCategories={groupsForSidebar}
        onSelect={handleSelect}
        shouldShowItem={(key) => getDisplayVariants(key).length > 0}
      />
    </aside>
    <button class="sidebar-close-btn" on:click={closeSidebar} aria-label="Close sidebar"></button>
  {/if}
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span><strong>Unofficial Tool Disclaimer:</strong> This tool is a fan-made project
      and is not affiliated with, endorsed by, or supported by Clockwork Labs, the
      developers of BitCraft Online. All BitCraft Online trademarks and assets belong
      to their respective owners.</span>
  </div>
</footer>

<style>
  .skel{background:linear-gradient(90deg,#22242e 25%,#2a2d39 37%,#22242e 63%);background-size:400% 100%;animation:skel 1.1s ease-in-out infinite;border-radius:8px}
  @keyframes skel{0%{background-position:100% 0}100%{background-position:0 0}}
  :global(*){box-sizing:border-box;margin:0;padding:0;font-family:"Segoe UI",Roboto,"Helvetica Neue",sans-serif}
  :root{--divider:#23242b;--muted:#aab2c7;--card:#23242a;--card-border:#2b3146}
  .card{background:var(--card);border:1px solid var(--card-border);border-radius:8px}
  .input{background:#1e1f25;border:1px solid #34353d;color:#e0e0e0;border-radius:8px;padding:.5rem .7rem;font-size:1rem;outline:none}
  .input:focus{border-color:#3182ce;box-shadow:0 0 0 2px rgba(49,130,206,.2)}
  .app-container{display:flex;flex-direction:column;min-height:100vh;background-color:#1a1b20;color:#e0e0e0}
  h1,h3{color:#e9dfc4;font-weight:600}
  .btn{display:inline-flex;align-items:center;gap:.5rem;padding:.5rem 1rem;border-radius:6px;border:1px solid transparent;background:#2a2d3b;color:#e0e0e0;cursor:pointer;transition:.18s ease}
  .btn:hover{filter:brightness(1.05);transform:translateY(-1px)}
  .btn:active{transform:translateY(0)}
  .btn:focus-visible{outline:2px solid #3b82f6;outline-offset:2px}
  .btn.ghost{background:transparent;border-color:#2b3146}
  .btn.ghost:hover{background:#232842;border-color:#36406a}
  .app-header{position:sticky;top:0;z-index:1000;backdrop-filter:blur(8px);background:rgba(20,22,29,.85);border-bottom:1px solid var(--divider)}
  .header-content{max-width:1200px;margin:0 auto;padding:.8rem 1rem;display:flex;align-items:center;justify-content:space-between}
  .app-header h1{display:flex;align-items:center;gap:.6rem;font-size:1.35rem}
  .version{font-size:.95rem;color:var(--muted)}
  .header-actions{display:flex;gap:.8rem}
  .site-logo{height:40px;border-radius:10px}
  .main-panel{flex:1 1 auto;width:100%;background:#181a22;border-radius:12px;box-shadow:0 2px 12px #000a;margin:0 auto;padding:0;display:flex;flex-direction:column}
  .crafting-container{flex:1 1 auto;padding:1.5rem;min-height:600px;overflow-y:auto}
  .recipe-cards-row{display:flex;flex-wrap:wrap;gap:1rem;margin-bottom:1.5rem}
  .recipe-card{display:flex;align-items:center;gap:.6rem;padding:.5rem 1rem;position:relative}
  .recipe-card-icon{width:40px;height:40px;border-radius:10px;object-fit:contain}
  .recipe-card-name{font-size:1.05rem;font-weight:600;color:#e0e0e0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .recipe-card-qty-input{width:54px;color:#7ed957;font-weight:700}
  .recipe-card-variant-select{max-width:220px}
  .steps-panel{margin-bottom:1.2rem;padding:1rem 1.2rem .7rem;box-shadow:0 2px 8px rgba(0,0,0,.13)}
  .steps-title{color:#e9dfc4;font-size:1.18rem;font-weight:700;margin-bottom:.7rem}
  .steps-header-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:.3rem;gap:1rem}
  .steps-list{flex:1 1 0;min-width:0;list-style:none;padding:0;margin:0}
  .step-item{border:1px solid #293047;padding:.6rem .9rem;margin:0 0 .6rem 0;display:flex;flex-direction:column;gap:.3rem}
  .step-label{display:flex;align-items:center;gap:.9rem;font-size:1.12rem;color:#e0e0e0;font-weight:600}
  .step-icon{width:32px;height:32px;min-width:32px;border-radius:6px;object-fit:contain}
  .step-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:1.18rem}
  .step-qty{font-size:1.13rem;color:#7ed957;font-weight:700;margin-left:.2rem}
  .step-building{font-size:1.01rem;font-weight:400;color:#b0b0b0;margin-left:.5rem;font-style:italic;opacity:.7}
  .step-ingredients{display:flex;flex-wrap:wrap;gap:.55rem .9rem;margin-left:2.2rem;margin-top:.1rem}
  .ingredient{display:flex;align-items:center;gap:.5rem;padding:.28rem .6rem;font-size:1.08rem;color:#b0b0c0}
  .ingredient-icon{width:32px;height:32px;min-width:32px;border-radius:6px;object-fit:contain}
  .ingredient-qty{color:#7ed957;font-weight:700;margin-left:.2rem;font-size:1.08rem}
  .step-item.checked{background:#23242a;opacity:.6;filter:grayscale(.6);max-height:42px;overflow:hidden;padding-bottom:.1rem}
  .step-item.checked .step-label{color:#b0b0b0}
  .step-label input[type="checkbox"]{appearance:none;width:22px;height:22px;border:2px solid #7ed957;border-radius:5px;background:#23242a;margin-right:.1rem;transition:border-color .2s,background .2s;cursor:pointer}
  .step-label input[type="checkbox"]:checked{background:linear-gradient(135deg,#7ed957 60%,#3182ce 100%);border-color:#3182ce}
  .step-label input[type="checkbox"]:focus{outline:2px solid #3182ce;outline-offset:2px}
  .empty-state{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:3rem;color:#8a8a9a}
  .empty-icon{margin-bottom:1rem;color:#4a5568}
  .empty-state h3{font-size:1.5rem;margin-bottom:.5rem;color:#e0e0e0}
  .sidebar-section{display:flex;flex-direction:column;gap:1rem}
  .sidebar-overlay-panel{position:fixed;top:72px;left:0;width:866px;height:calc(100vh - 72px);background:#1e1f25;z-index:1202;box-shadow:4px 0 24px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow-y:auto;animation:sidebar-slide-in .22s cubic-bezier(.4,1.3,.6,1) 1}
  .sidebar-backdrop{position:fixed;top:72px;left:0;width:100vw;height:calc(100vh - 72px);background:rgba(20,22,30,.35);z-index:1200}
  .sidebar-close-btn{position:fixed;top:50%;left:866px;transform:translateY(-50%);width:38px;height:100px;background:linear-gradient(135deg,#2c5282,#3182ce);color:#fff;border:none;border-radius:0 10px 10px 0;box-shadow:2px 0 8px rgba(0,0,0,.18);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:2rem;z-index:1300}
  .sidebar-close-btn:after{content:"<";font-size:1.5rem;font-weight:700;color:#fff}
  .sidebar-toggle-container{position:fixed;top:50%;left:0;transform:translateY(-50%);z-index:1201;pointer-events:none}
  .sidebar-open-btn{pointer-events:auto;position:fixed;top:50%;left:0;transform:translateY(-50%);width:38px;height:100px;background:linear-gradient(135deg,#2c5282,#3182ce);color:#fff;border:none;border-radius:0 10px 10px 0;box-shadow:2px 0 8px rgba(0,0,0,.18);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:2rem;z-index:1300}
  .sidebar-open-btn:after{content:">";font-size:1.5rem;font-weight:700;color:#fff}
  .site-footer{width:100%;background:#181a22;color:#b0b0c0;padding:24px 0 18px;text-align:center;font-size:1rem;border-top:1px solid #23242b;margin-top:0;position:relative;z-index:10}
  .footer-content{max-width:900px;margin:0 auto;padding:0 16px}
  .steps-groups{display:flex;flex-direction:column;gap:1rem}
  .step-group{border:1px solid #2b3146;border-radius:8px;background:#23242a;overflow:hidden}
  .step-group-header{position:sticky;top:0;display:flex;align-items:center;gap:.6rem;background:#1f2334;color:#e9dfc4;padding:.5rem .8rem;border-bottom:1px solid #2b3146;z-index:1}
  .step-group-header .dot{width:8px;height:8px;border-radius:999px;background:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.15)}
  .step-group-header .title{font-weight:700;letter-spacing:.2px}
  .step-group-header .count{margin-left:auto;font-size:.85rem;color:#b7c2e0;background:rgba(255,255,255,.06);border:1px solid #2b3146;padding:2px 8px;border-radius:999px}
  .kofi-header-widget{position:absolute;top:1.2rem;right:2.2rem;z-index:100;display:flex;align-items:center;gap:.7rem}
  .kofi-btn,.discord-btn{display:flex;align-items:center;gap:.5rem;color:#fff;border-radius:6px;padding:.38rem 1.1rem .38rem .7rem;font-weight:600;font-size:1.01rem;text-decoration:none;box-shadow:0 1px 4px rgba(0,0,0,.1);border:none;transition:background .18s,color .18s}
  .kofi-btn{background:#f45d22}.kofi-btn:hover{background:#d94c1a}
  .discord-btn{background:#5865f2}.discord-btn:hover{background:#404eed}
  .kofi-cup,.discord-icon{width:22px;height:22px}
  @media (max-width:900px){
    .main-panel{min-width:0;padding:0}
    .app-header h1{font-size:1.4rem}
    .header-actions .btn{padding:.4rem .8rem;font-size:.9rem}
    .sidebar-overlay-panel{width:98vw;min-width:0;max-width:100vw;top:56px;height:calc(100vh - 56px)}
    .sidebar-close-btn{left:98vw;top:calc(56px + 50%)}
    .kofi-header-widget{top:.7rem;right:.7rem}
  }
  @media (max-width:600px){
    .kofi-header-widget{top:.3rem;right:.3rem}
    .kofi-btn,.discord-btn{font-size:.93rem;padding:.28rem .7rem .28rem .5rem}
    .kofi-cup,.discord-icon{width:16px;height:16px}
    .crafting-container{padding:1rem}
  }
</style>