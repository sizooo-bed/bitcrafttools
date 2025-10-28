<script lang="ts">
  // ✅ Matériaux (tu l'avais déjà)
  export let materials: Array<{
    key: string;
    name?: string;      // ← rendre optionnel, on va le remplir via metaMap si absent
    icon?: string | null;
    quantity: number;
    output_min?: number;
    output_max?: number;
    parentQty?: number;
    parentOutputMin?: number;
    parentOutputMax?: number;
  }> = [];

  // ✅ NOUVEAU : dictionnaire id -> {name, icon}
  // Il vient du parent (voir étape 2 plus bas)
  export let metaMap: Record<string, { name?: string; icon?: string | null }> = {};

  // État visuel "coché" par item (inchangé)
  let checked: Record<string, boolean> = {};
  $: materials.forEach(mat => { if (!(mat.key in checked)) checked[mat.key] = false; });

  let collapsed = false;
  function toggleCollapse() { collapsed = !collapsed; }

  // --- Ingredient range helper (inchangé) ---
  function getIngredientRange(qty: number, output_min?: number, output_max?: number) {
    if (!output_min || !output_max || output_min === output_max) return `x${qty}`;
    const minCrafts = Math.ceil(qty / output_max);
    const maxCrafts = Math.ceil(qty / output_min);
    if (minCrafts === maxCrafts) return `x${minCrafts}`;
    return `x${minCrafts}–x${maxCrafts}`;
  }

  // ✅ NOUVEAU : on enrichit chaque item avec le nom + l’icône depuis metaMap
  // puis on trie par nom pour un rendu plus propre.
  $: rows = (materials ?? []).map((mat) => {
    const meta = metaMap?.[mat.key] ?? {};
    return {
      ...mat,
      name: meta.name ?? mat.name ?? mat.key,          // fallback: id si rien
      icon: meta.icon ?? mat.icon ?? '/images/default.png'
    };
  }).sort((a, b) => String(a.name).localeCompare(String(b.name)));
</script>


<div class="shopping-list-panel">
  <button class="collapse-btn" on:click={toggleCollapse} aria-label="Toggle shopping list">
    <span>{collapsed ? 'Show' : 'Hide'} Shopping List</span>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: rotate({collapsed ? 0 : 90}deg); transition: transform 0.2s;">
      <polyline points="9 18 15 12 9 6"></polyline>
    </svg>
  </button>
  {#if !collapsed}
    <ul class="shopping-list">
      {#each materials as mat (mat.key)}
        <li class="shopping-list-item {checked[mat.key] ? 'checked' : ''}">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="shopping-list-label">
            <span class="checkbox-wrapper" tabindex="0" role="checkbox" aria-checked={checked[mat.key]} on:click={() => checked[mat.key] = !checked[mat.key]} on:keydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { checked[mat.key] = !checked[mat.key]; e.preventDefault(); } }}>
              <span class="custom-checkbox {checked[mat.key] ? 'checked' : ''}"></span>
            </span>
            <img class="shopping-list-icon" src={mat.icon || '/images/default.png'} alt={mat.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
            <span class="shopping-list-name">{mat.name}</span>
            {#if mat.parentQty && mat.parentOutputMin && mat.parentOutputMax && mat.parentOutputMin !== mat.parentOutputMax}
              <span class="shopping-list-qty">{getIngredientRange(mat.parentQty, mat.parentOutputMin, mat.parentOutputMax)}</span>
            {:else}
              <span class="shopping-list-qty">x{mat.quantity}</span>
            {/if}
          </label>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
.shopping-list-panel {
  background: #23242a;
  border-radius: 8px;
  margin-bottom: 1.2rem;
  box-shadow: 0 2px 8px rgba(0,0,0,0.13);
  padding: 1rem 1.2rem 0.7rem 1.2rem;
}
.collapse-btn {
  background: none;
  border: none;
  color: #e9dfc4;
  font-size: 1.1rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  margin-bottom: 0.7rem;
}
.shopping-list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem 1.2rem;
}
.shopping-list-item {
  background: #292a31;
  border-radius: 6px;
  margin-bottom: 0.7rem;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  padding: 0.5rem 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  transition: opacity 0.2s, filter 0.2s;
}
.shopping-list-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1rem;
  color: #e0e0e0;
  font-weight: 500;
  position: relative;
}
.shopping-list-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  object-fit: contain;
}
.shopping-list-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.shopping-list-qty {
  font-size: 1.05rem;
  color: #7ed957;
  font-weight: 600;
  margin-left: 0.3rem;
}
.custom-checkbox {
  width: 22px;
  height: 22px;
  border: 2px solid #7ed957;
  border-radius: 5px;
  background: #23242a;
  display: inline-block;
  vertical-align: middle;
  position: relative;
  transition: border-color 0.2s, background 0.2s;
  margin-right: 0.5rem;
  box-sizing: border-box;
}
.custom-checkbox.checked {
  background: linear-gradient(135deg, #7ed957 60%, #3182ce 100%);
  border-color: #3182ce;
}
.checkbox-wrapper {
  position: relative;
  display: inline-block;
  outline: none;
}
.checkbox-wrapper:focus .custom-checkbox {
  outline: 2px solid #3182ce;
  outline-offset: 2px;
}
/* Collapse and grey out completed shopping list items */
.shopping-list-item.checked {
  background: #23242a;
  /* Remove opacity and filter so checkbox remains clickable */
  /* opacity: 0.55; */
  /* filter: grayscale(0.7); */
  transition: background 0.2s;
}
.shopping-list-item.checked .shopping-list-label .shopping-list-name,
.shopping-list-item.checked .shopping-list-label .shopping-list-icon,
.shopping-list-item.checked .shopping-list-label .shopping-list-qty {
  color: #b0b0b0;
  opacity: 0.55;
  filter: grayscale(0.7);
}
@media (max-width: 600px) {
  .shopping-list-panel {
    padding: 0.7rem 0.5rem 0.5rem 0.5rem;
  }
  .shopping-list-item {
    min-width: 120px;
    padding: 0.4rem 0.5rem;
  }
}
</style>
