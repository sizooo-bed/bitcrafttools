<script lang="ts">
  import { calculateMaterialsWithExcess, buildRecipeTree } from '$lib/calculator';
  import RecipeCard from '$lib/RecipeCard.svelte';
  import Sidebar from '$lib/Sidebar.svelte';
  import TotalMat from '$lib/TotalMat.svelte';
  import type { Recipe } from '$lib/calculator';

  export let data: { recipeData: Record<string, Record<string, Recipe[]>> };

  let crafts: { key: string; qty: number; recipeIdx?: number }[] = [];
  let activePanel = "crafting";
  let searchQuery = "";

  // Flatten the nested recipeData structure
  $: flatRecipeData = (() => {
    const flat: Record<string, Recipe[]> = {};
    for (const items of Object.values(data.recipeData)) {
      for (const [key, recipes] of Object.entries(items as Record<string, Recipe[]>)) {
        flat[key] = recipes;
      }
    }
    return flat;
  })();

  // Helper: Build singleRecipeData for a craft (use correct variant for the selected craft)
  function getSingleRecipeDataForCraft(craft: { key: string; qty: number; recipeIdx?: number }) {
    const data: Record<string, Recipe> = {};
    for (const [key, arr] of Object.entries(flatRecipeData)) {
      data[key] = arr[0];
    }
    if (flatRecipeData[craft.key] && flatRecipeData[craft.key][craft.recipeIdx ?? 0]) {
      data[craft.key] = flatRecipeData[craft.key][craft.recipeIdx ?? 0];
    }
    return data;
  }

  // Sidebar categories with search filter
  $: filteredCategories = (() => {
    const cats: Record<string, { key: string, name: string, icon: string }[]> = {};
    for (const [key, recipes] of Object.entries(flatRecipeData)) {
      const rec = recipes[0];
      if (!rec?.category) continue;
      const searchMatch = rec.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          key.toLowerCase().includes(searchQuery.toLowerCase());
      if (!searchQuery || searchMatch) {
        if (!cats[rec.category]) cats[rec.category] = [];
        cats[rec.category].push({ key, name: rec.name, icon: rec.icon ?? '' });
      }
    }
    return Object.entries(cats).map(([name, items]) => ({ name, items }));
  })();

  // Build recipe trees for each craft
  $: recipeTrees = crafts.map(craft =>
    buildRecipeTree(craft.key, craft.qty, getSingleRecipeDataForCraft(craft))
  );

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
    const idx = crafts.findIndex(c => c.key === itemKey);
    const recipes = flatRecipeData[itemKey];
    const hasVariants = Array.isArray(recipes) && recipes.length > 1;
    if (idx !== -1) {
      crafts[idx].qty = qty;
      if (hasVariants && crafts[idx].recipeIdx === undefined) crafts[idx].recipeIdx = 0;
      crafts = [...crafts];
    } else {
      crafts = [...crafts, { key: itemKey, qty, recipeIdx: hasVariants ? 0 : undefined }];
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

  $: totalMatRecipeData = Object.fromEntries(
    Object.entries(flatRecipeData).map(([key, recipes]) => [
      key, { icon: recipes[0]?.icon, name: recipes[0]?.name }
    ])
  );

  function updateCraftQty(idx: number, qty: number) {
    crafts[idx].qty = Math.max(1, qty);
    crafts = [...crafts];
  }
</script>

<!-- Header -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.jpg" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v0.1</span>
    </h1>
    <div class="header-actions">
      <a href="/" class="btn secondary">Home</a>
      <button class="btn secondary disabled" aria-disabled="true">BitcraftTool</button>
    </div>
  </div>
</header>

<div class="app-container">
  <main class="main-content">
    <!-- Sidebar -->
    <aside class="sidebar-section">
      <div class="search-box">
        <input 
          type="text" 
          placeholder="Search items..." 
          bind:value={searchQuery}
          class="search-input"
          aria-label="Search items"
        />
        <button class="search-btn" aria-label="Search">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </button>
      </div>
      <Sidebar 
        categories={filteredCategories}
        onSelect={handleSelect} 
      />
    </aside>

    <!-- Main Panel -->
    <section class="main-panel">
      <div class="panel-tabs">
        <button 
          class:active={activePanel === 'crafting'}
          on:click={() => activePanel = 'crafting'}
        >
          Crafting Tree
        </button>
        <button 
          class:active={activePanel === 'materials'}
          on:click={() => activePanel = 'materials'}
        >
          Total Materials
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
              <p>Select items from the sidebar to start crafting</p>
            </div>
          {:else}
            {#each crafts as craft, idx (craft.key)}
              <div class="craft-item">
                {#if recipeTrees[idx]}
                  <div class="qty-row">
                    <img
                      class="qty-root-icon"
                      src={recipeTrees[idx]?.icon || '/images/default.png'}
                      alt={recipeTrees[idx]?.name}
                    />
                    <span class="qty-root-name">{recipeTrees[idx]?.name}</span>
                    <input
                      id="qty-input-{idx}"
                      type="number"
                      min="1"
                      class="qty-input"
                      value={craft.qty}
                      on:input={(e) => updateCraftQty(idx, +(e.target as HTMLInputElement).value)}
                      aria-label="Quantity"
                    />
                    {#if Array.isArray(flatRecipeData[craft.key]) && ((flatRecipeData[craft.key]?.length ?? 0) > 1)}
                      <select
                        id="variant-select-{idx}"
                        class="variant-select"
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
                  </div>
                  <RecipeCard
                    node={recipeTrees[idx]}
                    isRoot={true}
                  />
                {/if}
                <button
                  class="remove-btn"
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
          {/if}
        </div>
      {:else}
        <div class="materials-container">
          <TotalMat {materials} recipeData={totalMatRecipeData} />
        </div>
      {/if}
    </section>
  </main>

  <!-- Footer -->
  <footer class="app-footer">
    <div class="footer-content">
      <div class="credits">
        Made by Sizooo with Svelte, Vercel & Copilot
      </div>
      <div class="footer-links">
        <a href="https://github.com/">GitHub</a>
        <a href="https://github.com/">Feedback</a>
        <a href="https://github.com/">Donate</a>
      </div>
    </div>
  </footer>
</div>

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
  
  /* Main Content Layout */
  .main-content {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
    padding: 1.5rem;
    flex: 1;
    /*max-width: 1400px;*/
    margin: 0 auto;
    width: 100%;
  }
  
  /* Sidebar Styles */
  .sidebar-section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  
  .search-box {
    display: flex;
    background-color: #25262e;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }
  
  .search-input {
    flex: 1;
    padding: 0.8rem 1rem;
    background: transparent;
    border: none;
    color: #e0e0e0;
    font-size: 1rem;
  }
  
  .search-input:focus {
    outline: none;
  }
  
  .search-input::placeholder {
    color: #8a8a9a;
  }
  
  .search-btn {
    background-color: #3182ce;
    color: white;
    border: none;
    padding: 0 1.2rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  /* Main Panel */
  .main-panel {
    background-color: #25262e;
    border-radius: 10px;
    max-width: 1048px;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.25);
    overflow: hidden;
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
    padding: 1.5rem;
    min-height: 600px;
    /*max-height: 75vh;*/
    overflow-y: auto;
  }
  
  .craft-item {
    position: relative;
    margin-bottom: 1.5rem;
    padding: 1rem;
    background-color: #2d2e38;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }
  
  .remove-btn {
    position: absolute;
    top: 1rem;
    right: 1rem;
    background: #e74c3c;
    color: white;
    border: none;
    border-radius: 6px;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.2s;
  }
  
  .remove-btn:hover {
    background: #c0392b;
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
  
  /* Materials Container */
  .materials-container {
    padding: 1.5rem;
  }
  
  /* Footer Styles */
  .app-footer {
    background-color: #1c1d24;
    border-top: 1px solid #2d2e38;
    padding: 1.5rem 2rem;
    margin-top: auto;
  }
  
  .footer-content {
    max-width: 1400px;
    margin: 0 auto;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .credits {
    color: #8a8a9a;
    font-size: 0.9rem;
  }
  
  .footer-links {
    display: flex;
    gap: 1.5rem;
  }
  
  .footer-links a {
    color: #8a8a9a;
    text-decoration: none;
    transition: color 0.2s;
  }
  
  .footer-links a:hover {
    color: #3182ce;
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
    margin: 0 auto;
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
    .qty-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.qty-root-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: #18191c;
  object-fit: contain;
  border: 1px solid #35344a;
  flex-shrink: 0;
}
.qty-root-name {
  font-size: 1.08rem;
  font-weight: 600;
  color: #e0e0e0;
  margin-right: 8px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  /* Remove flex: 1; */
}
.qty-input {
  width: 70px;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #34353d;
  background: #1e1f25;
  color: #7ed957;
  font-weight: 600;
  font-size: 1rem;
}
.variant-select {
  min-width: 0;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #3d3e48;
  background-color: #34353d;
  color: #e0e0e0;
  font-size: 1rem;
  max-width: 350px;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Responsive Design */
@media (max-width: 900px) {
    .main-content {
      grid-template-columns: 1fr;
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
    .qty-row {
    flex-wrap: wrap;
    gap: 8px;
  }
  .qty-root-name {
    font-size: 1rem;
  }
  .qty-input, .variant-select {
    font-size: 0.97rem;
  }
  }
</style>