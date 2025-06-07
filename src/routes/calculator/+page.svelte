<script lang="ts">
  import { calculateMaterialsWithExcess, buildRecipeTree } from '$lib/calculator';
  import Sidebar from '$lib/Sidebar.svelte';
  import ShoppingList from '$lib/ShoppingList.svelte';
  import RightSidebar from '$lib/RightSidebar.svelte';
  import { writable } from 'svelte/store';

  // Recipe type for new structure
  interface RecipeVariant {
    key: string;
    name: string;
    category: string;
    tier: string;
    icon?: string;
    building?: string;
    output_min: number;
    output_max: number;
    ingredients: Record<string, number>;
  }

  export let data: { recipeData: Record<string, RecipeVariant[]> };

  let crafts: { key: string; qty: number; recipeIdx?: number }[] = [];
  let activePanel = "crafting";
  let searchQuery = "";
  let sidebarOpen = false;
  let rightSidebarOpen = false;

  // flatRecipeData is now just data.recipeData
  $: flatRecipeData = data.recipeData;

  // Helper: Build singleRecipeData for a craft (use correct variant for the selected craft)
  function getSingleRecipeDataForCraft(craft: { key: string; qty: number; recipeIdx?: number }) {
    const data: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) {
      data[key] = arr[0];
    }
    if (flatRecipeData[craft.key] && flatRecipeData[craft.key][craft.recipeIdx ?? 0]) {
      data[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return data;
  }

  // Sidebar categories with search filter
  function tierOrder(tier?: string) {
    const match = /Tier (\d+)/i.exec(tier || '');
    return match ? parseInt(match[1], 10) : 99;
  }

  $: filteredCategories = (() => {
    const cats: Record<string, { key: string, name: string, icon: string, tier?: string }[]> = {};
    for (const [key, recipes] of Object.entries(flatRecipeData)) {
      const rec = recipes[0];
      if (!rec?.category) continue;
      const searchMatch = rec.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          key.toLowerCase().includes(searchQuery.toLowerCase());
      if (!searchQuery || searchMatch) {
        if (!cats[rec.category]) cats[rec.category] = [];
        // Use Supabase image URL as fallback if icon is missing
        cats[rec.category].push({
          key,
          name: rec.name,
          icon: rec.icon || `https://igfaekrfrdwfnehuqlkd.supabase.co/storage/v1/object/public/recipe-images/${key}.png`,
          tier: rec.tier
        });
      }
    }
    // Sort items in each category by tier (asc) then name (A-Z)
    return Object.entries(cats).map(([name, items]) => ({
      name,
      items: items.slice().sort((a, b) => {
        const tierDiff = tierOrder(a.tier) - tierOrder(b.tier);
        if (tierDiff !== 0) return tierDiff;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      })
    }));
  })();

  // --- Track selected variants for each step (by step key) ---
  let stepVariantsObj: Record<string, number> = {};
  const stepVariantsStore = writable(stepVariantsObj);
  let stepVariants: Record<string, number>;
  stepVariantsStore.subscribe(val => { stepVariants = val; });

  function setStepVariant(key: string, value: number) {
    // Update to a new object reference to trigger Svelte reactivity
    stepVariants = { ...stepVariants, [key]: value };
  }

  // Helper: Get the correct variant index for a step
  function getStepVariantIdx(stepKey: string, defaultIdx = 0) {
    return stepVariants?.[stepKey] ?? defaultIdx;
  }

  // Helper: Get recipe data for checklist with per-step variants
  function getRecipeDataWithStepVariants(craft: { key: string; qty: number; recipeIdx?: number }) {
    const data: Record<string, RecipeVariant> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) {
      // Use stepVariants if set, else default to first variant
      data[key] = arr[getStepVariantIdx(key, 0)];
    }
    // For the root craft, use the selected variant from crafts
    if (flatRecipeData[craft.key] && flatRecipeData[craft.key][craft.recipeIdx ?? 0]) {
      data[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return data;
  }

  // Build recipe trees for each craft, using per-step variants
  $: recipeTrees = (() => {
    stepVariants; // ensure reactivity
    return crafts.map(craft =>
      buildRecipeTree(craft.key, craft.qty, getRecipeDataWithStepVariants(craft))
    );
  })();

  // Combine materials for all crafts
  function combineMaterials(crafts: { key: string; qty: number; recipeIdx?: number }[]) {
    const total: Record<string, { required: number, excess: number }> = {};
    for (const craft of crafts) {
      const mats = calculateMaterialsWithExcess(
        craft.key,
        craft.qty,
        getSingleRecipeDataForCraft(craft)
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
    const recipes = flatRecipeData[itemKey];
    const recipe = Array.isArray(recipes) ? recipes[0] : recipes;
    const minQty = recipe?.output_min && recipe.output_min > 1 ? recipe.output_min : 1;
    console.log('handleSelect called:', { itemKey, qty, exists: !!flatRecipeData[itemKey], variants: flatRecipeData[itemKey]?.length, minQty });
    const idx = crafts.findIndex(c => c.key === itemKey);
    const hasVariants = Array.isArray(recipes) && recipes.length > 1;
    if (idx !== -1) {
      crafts[idx].qty = minQty;
      if (hasVariants && crafts[idx].recipeIdx === undefined) crafts[idx].recipeIdx = 0;
      crafts = [...crafts];
    } else {
      crafts = [...crafts, { key: itemKey, qty: minQty, recipeIdx: hasVariants ? 0 : undefined }];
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
    return Object.entries(ingredients)
      .map(([key, value]) => `${value} ${flatRecipeData[key]?.[0]?.name || key}`)
      .join(' + ');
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

  function openSidebar() { sidebarOpen = true; }
  function closeSidebar() { sidebarOpen = false; }
  $: sidebarWidth = sidebarOpen ? 832 : 0;

  // --- MERGED SHOPPING LIST AND CHECKLIST HELPERS ---
  // Merge all recipe trees into a single shopping list
  function getMergedBaseMaterials(recipeTrees: any[]) {
    const mats: Record<string, { key: string, name: string, icon?: string; quantity: number; output_min?: number; output_max?: number; parentQty?: number; parentOutputMin?: number; parentOutputMax?: number }> = {};
    function walk(n: any, parentQty?: number, parentOutputMin?: number, parentOutputMax?: number) {
      if (!n.children || n.children.length === 0) {
        if (!mats[n.name]) mats[n.name] = { key: n.name, name: n.name, icon: n.icon, quantity: 0, output_min: n.output_min, output_max: n.output_max };
        // For base mats, store parent recipe info for range calculation
        if (parentQty && parentOutputMin && parentOutputMax && parentOutputMin !== parentOutputMax) {
          mats[n.name].parentQty = parentQty;
          mats[n.name].parentOutputMin = parentOutputMin;
          mats[n.name].parentOutputMax = parentOutputMax;
        }
        mats[n.name].quantity += n.rounded;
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
    const steps: any[] = [];
    const seen = new Map<string, { quantity: number, ingredients: Record<string, any> }>();
    function walk(n: any) {
      if (!n.children || n.children.length === 0) return;
      for (const child of n.children) walk(child);
      if (n.children.length > 0) {
        if (!seen.has(n.name)) {
          const ingredientMap: Record<string, any> = {};
          for (const child of n.children) {
            ingredientMap[child.name] = { ...child, quantity: 0, key: child.key || child.name };
            ingredientMap[child.name].quantity += child.rounded;
          }
          seen.set(n.name, { quantity: n.rounded, ingredients: ingredientMap });
          steps.push({
            key: n.name,
            recipeKey: n.key || n.name, // Use .key if present, else .name
            name: n.name,
            icon: n.icon,
            quantity: n.rounded,
            displayQuantity: n.displayQuantity, // propagate displayQuantity
            output_min: n.output_min,
            output_max: n.output_max,
            ingredients: Object.values(ingredientMap),
            building: n.building
          });
        } else {
          // If already seen, sum quantity and sum ingredients proportionally
          const idx = steps.findIndex(s => s.key === n.name);
          if (idx !== -1) {
            steps[idx].quantity += n.rounded;
            // Proportionally add this node's ingredients
            const ingredientMap = { ...seen.get(n.name)!.ingredients };
            for (const child of n.children) {
              if (!ingredientMap[child.name]) {
                ingredientMap[child.name] = { ...child, quantity: 0, key: child.key || child.name };
              }
              ingredientMap[child.name].quantity += child.rounded;
            }
            seen.get(n.name)!.quantity += n.rounded;
            seen.get(n.name)!.ingredients = ingredientMap;
            steps[idx].ingredients = Object.values(ingredientMap);
            steps[idx].building = n.building; // <-- Ensure building is updated on merge
          }
        }
      }
    }
    for (const tree of recipeTrees) {
      if (tree) walk(tree);
    }
    // Topological order: as collected
    return steps;
  }

  // Track checked state for each step by key
  let checkedSteps: Record<string, boolean> = {};

  // --- FIX: Move steps and mid to reactive statements ---
  $: steps = getMergedChecklist(recipeTrees);
  $: mid = Math.ceil(steps.length / 2);

  // Clear all recipes
  function clearAllRecipes() {
    crafts = [];
  }

  // Reset all checklist steps
  function resetAllSteps() {
    checkedSteps = {};
  }

  // --- RANGE HELPERS FOR RANDOM OUTPUT RECIPES ---
  function getCraftRangeForOutput(qty: number, output_min: number, output_max: number) {
    const minCrafts = Math.ceil(qty / output_max);
    const maxCrafts = Math.ceil(qty / output_min);
    return { minCrafts, maxCrafts };
  }

  function getOutputRange(qty: number, output_min: number, output_max: number) {
    if (output_min === output_max) return `x${qty}`;
    // Always show the recipe's output range for a single craft, not the requested qty
    return `x${output_min}\u2013x${output_max}`;
  }

  function getIngredientRange(qty: number, output_min: number, output_max: number, ingredientPerCraft: number) {
    if (output_min === output_max) return `x${Math.ceil(qty / output_min) * ingredientPerCraft}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(qty, output_min, output_max);
    if (minCrafts === maxCrafts) return `x${minCrafts}`;
    return `x${minCrafts}–x${maxCrafts}`;
  }

  function getIngredientIcon(ing: any) {
    // Try to get icon from flatRecipeData, fallback to ing.icon, then default
    return flatRecipeData[ing.key]?.[0]?.icon || ing.icon || '/images/default.png';
  }

  function getOutputRangeTotal(qty: number, output_min: number, output_max: number) {
    if (output_min === output_max) return `x${qty}`;
    const { minCrafts, maxCrafts } = getCraftRangeForOutput(qty, output_min, output_max);
    const minOutput = minCrafts * output_min;
    const maxOutput = maxCrafts * output_max;
    return `x${minOutput}–x${maxOutput}`;
  }

  // --- Checklist UI: Add variant selector to each step with multiple variants ---
  // Helper: Check if a step has multiple variants in flatRecipeData
  function hasStepVariants(stepKey: string) {
    return Array.isArray(flatRecipeData[stepKey]) && flatRecipeData[stepKey].length > 1;
  }

  // Helper: Get image URL from recipe key
  function getRecipeImageUrl(key: string) {
    if (!key) return "/images/default.png";
    // Ensure only one slash between bucket and filename
    return `https://igfaekrfrdwfnehuqlkd.supabase.co/storage/v1/object/public/recipe-images/${key}.png`;
  }
</script>

<!-- Header -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.jpg" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v0.2.2</span>
    </h1>
    <div class="header-actions">
      <a href="/" class="btn secondary">Home</a>
      <button class="btn secondary disabled" aria-disabled="true">BitcraftTool</button>
    </div>
  </div>
</header>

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

<div class="app-container">
  <div class="sidebar-toggle-container">
    {#if !sidebarOpen}
        <button class="sidebar-close-btn sidebar-open-btn" on:click={() => sidebarOpen = true} aria-label="Open sidebar"></button>
    {/if}
  </div>
  <div class="right-sidebar-toggle-container">
    {#if !rightSidebarOpen}
      <button class="right-sidebar-open-btn" on:click={() => rightSidebarOpen = true} aria-label="Open experience sidebar">&lt;</button>
    {/if}
  </div>
  <main class="main-panel">
    <!-- Main Panel -->
    <section class="main-panel">
      <div class="panel-tabs">
        <button 
          class:active={activePanel === 'crafting'}
          on:click={() => activePanel = 'crafting'}
        >
          Crafting Tree
        </button>
      </div>

      <!-- Crafting Panel -->
      {#if activePanel === 'crafting'}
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
            </div>
          {:else}
            <!-- Recipe cards row -->
            <div class="recipe-cards-row">
              {#each crafts as craft, idx (craft.key)}
                <div class="recipe-card">
                  <img
                    class="recipe-card-icon"
                    src={recipeTrees[idx]?.icon || getRecipeImageUrl(recipeTrees[idx]?.key)}
                    alt={recipeTrees[idx]?.name}
                    on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }}
                  />
                  <span class="recipe-card-name">{recipeTrees[idx]?.name}</span>
                  {#if flatRecipeData[craft.key]?.[craft.recipeIdx ?? 0]?.output_min > 1}
                    <input
                      id="qty-input-{idx}"
                      type="number"
                      min={flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min}
                      class="recipe-card-qty-input"
                      value={craft.qty}
                      on:input={(e) => updateCraftQty(idx, Math.max(flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min, +(e.target as HTMLInputElement).value))}
                      aria-label="Quantity"
                    />
                    <div class="min-craft-note">Minimum craft: {flatRecipeData[craft.key][craft.recipeIdx ?? 0].output_min}</div>
                  {:else}
                    <input
                      id="qty-input-{idx}"
                      type="number"
                      min="1"
                      class="recipe-card-qty-input"
                      value={craft.qty}
                      on:input={(e) => updateCraftQty(idx, +(e.target as HTMLInputElement).value)}
                      aria-label="Quantity"
                    />
                  {/if}
                  {#if Array.isArray(flatRecipeData[craft.key]) && ((flatRecipeData[craft.key]?.length ?? 0) > 1)}
                    <select
                      id="variant-select-{idx}"
                      class="recipe-card-variant-select"
                      bind:value={craft.recipeIdx}
                      on:change={e => updateRecipeIdx(idx, +(e.target as HTMLSelectElement).value)}
                      aria-label="Select recipe variant"
                    >
                      {#each flatRecipeData[craft.key] as recipe, ridx}
                        <option value={ridx}>
                          {formatIngredients(recipe.ingredients)}
                        </option>
                      {/each}
                    </select>
                  {/if}
                  <button
                    class="recipe-card-remove-btn"
                    on:click={() => removeCraft(idx)}
                    aria-label="Remove recipe"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18"></line>
                      <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                  </button>
                </div>
              {/each}
              {#if crafts.length > 0}
                <button class="btn clear-btn" on:click={clearAllRecipes} aria-label="Clear all recipes">Clear Recipes</button>
              {/if}
            </div>
            <!-- Merged Shopping List -->
            <ShoppingList materials={getMergedBaseMaterials(recipeTrees)} />
            <!-- Merged Step-by-Step Checklist -->
            <div class="steps-panel">
              <div class="steps-header-row">
                <h2 class="steps-title">Step-by-Step Crafting Checklist</h2>
                {#if steps.length > 0}
                  <button class="btn reset-btn" on:click={resetAllSteps} aria-label="Reset all steps">Reset Steps</button>
                {/if}
              </div>
              {#if steps.length > 0}
                <div class="steps-columns">
                  <ul class="steps-list">
                    {#each steps.slice(0, mid) as step (step.key)}
                      <li class="step-item {checkedSteps[step.key] ? 'checked' : ''}">
                        <label class="step-label">
                          <input type="checkbox" bind:checked={checkedSteps[step.key]} />
                          <img class="step-icon" src={step.icon || getRecipeImageUrl(step.key)} alt={step.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
                          <span class="step-name">{step.name}</span>
                          {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                            <span class="step-qty">{getOutputRangeTotal(step.quantity, step.output_min, step.output_max)}</span>
                          {:else}
                            <span class="step-qty">x{step.quantity}</span>
                          {/if}
                          {#if step.building}
                            <span class="step-building">{step.building}</span>
                          {/if}
                          {#if hasStepVariants(step.recipeKey)}
                            <select
                              class="recipe-card-variant-select"
                              bind:value={stepVariants[step.recipeKey]}
                              on:change={e => setStepVariant(step.recipeKey, +(e.target as HTMLSelectElement).value)}
                              aria-label="Select recipe variant for step"
                            >
                              {#each flatRecipeData[step.recipeKey] as recipe, ridx}
                                <option value={ridx}>{formatIngredients(recipe.ingredients)}</option>
                              {/each}
                            </select>
                          {/if}
                        </label>
                        <div class="step-ingredients">
                          {#each step.ingredients as ing}
                            <span class="ingredient">
                              <img class="ingredient-icon" src={getIngredientIcon(ing) || getRecipeImageUrl(ing.key)} alt={flatRecipeData[ing.key]?.[0]?.name || ing.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
                              <span>{flatRecipeData[ing.key]?.[0]?.name || ing.name}</span>
                              {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                <span class="ingredient-qty">{getIngredientRange(step.quantity, step.output_min, step.output_max, ing.quantity)}</span>
                              {:else}
                                <span class="ingredient-qty">x{ing.quantity}</span>
                              {/if}
                            </span>
                          {/each}
                        </div>
                      </li>
                    {/each}
                  </ul>
                  <ul class="steps-list">
                    {#each steps.slice(mid) as step (step.key)}
                      <li class="step-item {checkedSteps[step.key] ? 'checked' : ''}">
                        <label class="step-label">
                          <input type="checkbox" bind:checked={checkedSteps[step.key]} />
                          <img class="step-icon" src={step.icon || getRecipeImageUrl(step.key)} alt={step.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
                          <span class="step-name">{step.name}</span>
                          {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                            <span class="step-qty">{getOutputRangeTotal(step.quantity, step.output_min, step.output_max)}</span>
                          {:else}
                            <span class="step-qty">x{step.quantity}</span>
                          {/if}
                          {#if step.building}
                            <span class="step-building">{step.building}</span>
                          {/if}
                          {#if hasStepVariants(step.recipeKey)}
                            <select
                              class="recipe-card-variant-select"
                              bind:value={stepVariants[step.recipeKey]}
                              on:change={e => setStepVariant(step.recipeKey, +(e.target as HTMLSelectElement).value)}
                              aria-label="Select recipe variant for step"
                            >
                              {#each flatRecipeData[step.recipeKey] as recipe, ridx}
                                <option value={ridx}>{formatIngredients(recipe.ingredients)}</option>
                              {/each}
                            </select>
                          {/if}
                        </label>
                        <div class="step-ingredients">
                          {#each step.ingredients as ing}
                            <span class="ingredient">
                              <img class="ingredient-icon" src={getIngredientIcon(ing) || getRecipeImageUrl(ing.key)} alt={flatRecipeData[ing.key]?.[0]?.name || ing.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
                              <span>{flatRecipeData[ing.key]?.[0]?.name || ing.name}</span>
                              {#if step.output_min && step.output_max && step.output_min !== step.output_max}
                                <span class="ingredient-qty">{getIngredientRange(step.quantity, step.output_min, step.output_max, ing.quantity)}</span>
                              {:else}
                                <span class="ingredient-qty">x{ing.quantity}</span>
                              {/if}
                            </span>
                          {/each}
                        </div>
                      </li>
                    {/each}
                  </ul>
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
        categories={filteredCategories}
        onSelect={handleSelect} 
      />
    </aside>
    <button class="sidebar-close-btn" on:click={closeSidebar} aria-label="Close sidebar"></button>
  {/if}
  <RightSidebar open={rightSidebarOpen} onClose={() => rightSidebarOpen = false} />
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span>
      <strong>Unofficial Tool Disclaimer:</strong> This tool is a fan-made project and is not affiliated with, endorsed by, or supported by Clockwork Labs, the developers of BitCraft Online. All BitCraft Online trademarks and assets belong to their respective owners.
    </span>
  </div>
</footer>

<style>
  /* Global Styles */
  :global(*) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  }
  
  .app-container {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background-color: #1a1b20;
    color: #e0e0e0;
  }
    h1, h3 {
    color: #e9dfc4;
    font-weight: 600;
  }
    .btn {
    display: inline-block;
    padding: 12px 30px;
    border-radius: 6px;
    font-weight: 500;
    font-size: 1.1rem;
    cursor: pointer;
    transition: all 0.2s;
    text-decoration: none;
    text-align: center;
  }
  
  .btn.secondary {
    background: transparent;
    color: #e9dfc4;
    border: 2px solid #e9dfc4;
  }
  
  .btn.secondary:hover {
    background: rgba(233, 223, 196, 0.1);
    transform: translateY(-2px);
  }
    .btn.secondary.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    pointer-events: none;
    border: none;
  }
  /* Sidebar Styles */
  .sidebar-section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  /* Main Panel */
  .main-panel {
    flex: 1 1 auto;
    width: 100%;
    max-width: 100%;
    background: #181a22;
    border-radius: 12px;
    box-shadow: 0 2px 12px 0 #000a;
    margin: 0 auto;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  
  .panel-tabs {
    display: flex;
    background-color: #1c1d24;
    border-bottom: 1px solid #34353d;
  }
  
  .panel-tabs button {
    flex: 1;
    padding: 1rem;
    background: none;
    border: none;
    color: #8a8a9a;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    position: relative;
  }
  
  .panel-tabs button.active {
    color: #e0e0e0;
  }
  
  .panel-tabs button.active::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 3px;
    background-color: #3182ce;
  }
  
  .panel-tabs button:hover:not(.active) {
    background-color: #2d2e38;
  }
  
  /* Crafting Container */
  .crafting-container {
    flex: 1 1 auto;
    padding: 1.5rem;
    min-height: 600px;
    /*max-height: 75vh;*/
    overflow-y: auto;
  }
  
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

  /* Header Styles */
  .app-header {
    background: linear-gradient(135deg, #2c5282, #3182ce);
    color: white;
    padding: 1rem 2rem;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
  }
  
  .header-content {
    max-width: 1400px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .app-header h1 {
    display: flex;
    align-items: center;
    font-size: 1.8rem;
    font-weight: 600;
    line-height: 1.2;
    gap: 10px;
  }
  
  .version {
    font-size: 1rem;
    opacity: 0.8;
    margin-left: 0.5rem;
  }
  
  .header-actions {
    display: flex;
    gap: 0.8rem;
  }
  
  .btn {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    border: none;
  }
  .site-logo {
  height: 40px;
  vertical-align: middle;
  display: inline-block;
  border-radius: 10px;
}
.steps-panel {
  background: #23242a;
  border-radius: 8px;
  margin-bottom: 1.2rem;
  box-shadow: 0 2px 8px rgba(0,0,0,0.13);
  padding: 1rem 1.2rem 0.7rem 1.2rem;
}
.steps-title {
  color: #e9dfc4;
  font-size: 1.18rem;
  font-weight: 700;
  margin-bottom: 0.7rem;
}
.steps-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.step-item {
  background: #292a31;
  border-radius: 6px;
  margin-bottom: 0.7rem;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  padding: 0.5rem 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.step-label {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 1.18rem;
  color: #e0e0e0;
  font-weight: 500;
}
.step-icon {
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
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
  font-weight: 600;
  margin-left: 0.3rem;
}
.step-building {
  font-size: 1.01rem;
  font-weight: 400;
  color: #b0b0b0;
  margin-left: 0.5rem;
  font-family: inherit;
  font-style: italic;
  opacity: 0.7;
}
.step-ingredients {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem 1.2rem;
  margin-left: 2.2rem;
  margin-top: 0.1rem;
}
.ingredient {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #23242a;
  border-radius: 4px;
  padding: 0.28rem 0.9rem;
  font-size: 1.08rem;
  color: #b0b0c0;
}
.ingredient-icon {
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  border-radius: 6px;
  object-fit: contain;
}
.ingredient-qty {
  color: #7ed957;
  font-weight: 600;
  margin-left: 0.2rem;
  font-size: 1.08rem;
}
@media (max-width: 600px) {
  .steps-panel {
    padding: 0.7rem 0.5rem 0.5rem 0.5rem;
  }
  .step-item {
    padding: 0.4rem 0.5rem;
  }
  .step-icon {
    width: 22px;
    height: 22px;
  }
  .step-name {
    font-size: 1.01rem;
  }
  .step-qty {
    font-size: 1.01rem;
  }
  .step-building {
    font-size: 0.93rem;
  }
  .step-ingredients {
    margin-left: 1.2rem;
    gap: 0.4rem 0.7rem;
  }
  .ingredient {
    font-size: 1.01rem;
    padding: 0.15rem 0.4rem;
  }
  .ingredient-icon {
    width: 22px;
    height: 22px;
  }
}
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
  }
  
  @media (max-width: 600px) {
    .header-content {
      flex-direction: column;
      gap: 0.8rem;
      text-align: center;
    }
    
    .app-header h1 {
      margin-bottom: 0.5rem;
    }
    
    .crafting-container {
      padding: 1rem;
    }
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
  box-shadow: 2px 0 8px rgba(0,0,0,0.18);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  transition: background 0.2s;
  z-index: 1300;
}
.sidebar-close-btn:after {
  content: '<';
  font-size: 1.5rem;
  font-weight: 700;
  color: #fff;
}
.sidebar-overlay-panel {
  position: fixed;
  top: 72px; /* below header */
  left: 0;
  width: 866px;
  height: calc(100vh - 72px);
  background: #1e1f25;
  z-index: 1202;
  box-shadow: 4px 0 24px rgba(0,0,0,0.35);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  animation: sidebar-slide-in 0.22s cubic-bezier(.4,1.3,.6,1) 1;
}
.sidebar-backdrop {
  position: fixed;
  top: 72px; /* below header */
  left: 0;
  width: 100vw;
  height: calc(100vh - 72px);
  background: rgba(20,22,30,0.35);
  z-index: 1200;
}
@media (max-width: 900px) {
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
  .sidebar-overlay-panel {
    width: 98vw;
    min-width: 0;
    max-width: 100vw;
    top: 48px;
    height: calc(100vh - 48px);
  }
  .sidebar-close-btn {
    height: 48px;
    width: 32px;
    font-size: 1.5rem;
    left: 98vw;
    top: calc(48px + 50%);
  }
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
    /* Use the same styles as .sidebar-close-btn, but flip the arrow */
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
    box-shadow: 2px 0 8px rgba(0,0,0,0.18);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    transition: background 0.2s;
    z-index: 1300;
}
.sidebar-open-btn:after {
    content: '>';
    font-size: 1.5rem;
    font-weight: 700;
    color: #fff;
}
@media (max-width: 900px) {
    .sidebar-open-btn {
        height: 48px;
        width: 32px;
        font-size: 1.5rem;
        top: 70px;
    }
}
@media (max-width: 600px) {
    .sidebar-open-btn {
        height: 48px;
        width: 32px;
        font-size: 1.5rem;
        top: 70px;
    }
}
/* Add styles for recipe cards row */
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
  background: #23242a;
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.10);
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
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid #34353d;
  background: #1e1f25;
  color: #7ed957;
  font-weight: 600;
  font-size: 1rem;
}
.recipe-card-variant-select {
  min-width: 0;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid #3d3e48;
  background-color: #34353d;
  color: #e0e0e0;
  font-size: 1rem;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.recipe-card-remove-btn {
  background: #e74c3c;
  color: white;
  border: none;
  border-radius: 6px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
  margin-left: 0.2rem;
}
.recipe-card-remove-btn:hover {
  background: #c0392b;
}
/* Custom styled checkboxes for checklist */
.step-label input[type="checkbox"] {
  appearance: none;
  width: 22px;
  height: 22px;
  border: 2px solid #7ed957;
  border-radius: 5px;
  background: #23242a;
  margin-right: 0.5rem;
  display: inline-block;
  vertical-align: middle;
  position: relative;
  transition: border-color 0.2s, background 0.2s;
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
/* Remove checkmark symbol */
.step-label input[type="checkbox"]:checked::after {
  display: none;
}
/* Collapse and grey out completed steps */
.step-item.checked {
  background: #23242a;
  opacity: 0.55;
  filter: grayscale(0.7);
  transition: opacity 0.2s, filter 0.2s;
  min-height: 0;
  max-height: 38px;
  overflow: hidden;
  padding-bottom: 0.1rem;
}
.step-item.checked .step-label {
  color: #b0b0b0;
}
.clear-btn, .reset-btn {
    margin-left: 1rem;
    background: #34353d;
    color: #e0e0e0;
    border: 1.5px solid #7ed957;
    font-size: 0.98rem;
    padding: 0.4rem 1.1rem;
    border-radius: 6px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.18s, border-color 0.18s;
    box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  }
  .clear-btn:hover, .reset-btn:hover {
    background: #23242a;
    border-color: #3182ce;
    color: #7ed957;
  }
  .steps-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.3rem;
    gap: 1rem;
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
    box-shadow: 0 1px 4px rgba(0,0,0,0.10);
    border: none;
    transition: background 0.18s, color 0.18s;
  }
  .kofi-btn:hover {
    background: #d94c1a;
    color: #fff;
  }
  .kofi-cup {
    width: 22px;
    height: 22px;
    display: inline-block;
    vertical-align: middle;
  }
  .discord-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #5865F2;
    color: #fff;
    border-radius: 6px;
    padding: 0.38rem 1.1rem 0.38rem 0.7rem;
    font-weight: 600;
    font-size: 1.01rem;
    text-decoration: none;
    box-shadow: 0 1px 4px rgba(0,0,0,0.10);
    border: none;
    transition: background 0.18s, color 0.18s;
  }
  .discord-btn:hover {
    background: #404eed;
    color: #fff;
  }
  .discord-icon {
    width: 22px;
    height: 22px;
    display: inline-block;
    vertical-align: middle;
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
    .kofi-btn, .discord-btn {
      font-size: 0.93rem;
      padding: 0.28rem 0.7rem 0.28rem 0.5rem;
    }
    .kofi-cup, .discord-icon {
      width: 16px;
      height: 16px;
    }
  }
  /* Steps two-column layout */
.steps-columns {
  display: flex;
  gap: 2.5rem;
  align-items: flex-start;
}
.steps-list {
  flex: 1 1 0;
  min-width: 0;
}
@media (max-width: 900px) {
  .steps-columns {
    flex-direction: column;
    gap: 0.5rem;
  }
}
/* Shopping List and Checklist - Make images, names, and text bigger */
.step-icon, .ingredient-icon {
  width: 32px !important;
  height: 32px !important;
  min-width: 32px;
  min-height: 32px;
  border-radius: 6px;
  object-fit: contain;
}
.step-label {
  font-size: 1.18rem;
  gap: 1rem;
}
.step-name {
  font-size: 1.18rem;
}
.step-qty {
  font-size: 1.13rem;
}
.ingredient {
  font-size: 1.08rem;
  padding: 0.28rem 0.9rem;
  gap: 0.5rem;
}
.ingredient-qty {
  font-size: 1.08rem;
}
/* ShoppingList styles (if not already present) */
@media (max-width: 600px) {
  .step-label, .step-name, .step-qty, .ingredient, .ingredient-qty{
    font-size: 1.01rem !important;
  }
  .step-icon, .ingredient-icon {
    width: 22px !important;
    height: 22px !important;
    min-width: 22px;
    min-height: 22px;
  }
}
.min-craft-note {
  font-size: 0.92rem;
  color: #e0a957;
  margin-top: 2px;
  margin-bottom: 2px;
}
.site-footer {
  width: 100%;
  background: #181a22;
  color: #b0b0c0;
  padding: 24px 0 18px 0;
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
@media (max-width: 600px) {
  .site-footer { font-size: 0.93rem; padding: 18px 0 14px 0; }
}

/* Right Sidebar Toggle Button */
.right-sidebar-toggle-container {
  position: fixed;
  top: 50%;
  right: 0;
  z-index: 120;
  transform: translateY(-50%);
}
.right-sidebar-open-btn {
  background: linear-gradient(135deg, #2c5282, #3182ce);
  color: #fff;
  border: none;
  border-radius: 8px 0 0 8px;
  font-size: 1.5rem;
  font-weight: 700;
  width: 36px;
  height: 100px;
  box-shadow: 2px 2px 8px rgba(0,0,0,0.13);
  cursor: pointer;
  outline: none;
  transition: background 0.18s, color 0.18s;
}
.right-sidebar-open-btn:hover {
  background: #3182ce;
}
@media (max-width: 600px) {
  .right-sidebar-toggle-container {
    top: auto;
    bottom: 1.2rem;
    right: 0.5rem;
    transform: none;
  }
  .right-sidebar-open-btn {
    width: 32px;
    height: 40px;
    font-size: 1.2rem;
  }
}
</style>

{#if sidebarOpen}
  <div class="sidebar-backdrop" on:click={closeSidebar} tabindex="-1" role="presentation"></div>
  <aside class="sidebar-section sidebar-overlay-panel">
    <Sidebar 
      categories={filteredCategories}
      onSelect={handleSelect} 
    />
  </aside>
  <button class="sidebar-close-btn" on:click={closeSidebar} aria-label="Close sidebar"></button>
{/if}