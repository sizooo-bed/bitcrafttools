<script lang="ts">
  import RecipeCard from './RecipeCard.svelte';
  export let node: {
    name: string;
    rounded: number;
    excess: number;
    quantity: number;
    children?: any[];
    icon?: string;
  };
  // Removed unused export let onQtyChange as it was not used in the component.
  export let isRoot: boolean = false;
  export let depth: number = 0;
  let localQty = node.quantity ?? node.rounded;
  $: if (isRoot && localQty !== node.quantity) localQty = node.quantity;
  const formatNumber = (num: number) =>
    Math.ceil(num) === num ? num.toLocaleString() : num.toFixed(2);
</script>

<div
  class="recipe-row"
  style={`--depth: ${depth}; margin-left: calc(${depth} * 18px);${depth > 0 ? 'border-left:2px solid #3182ce33;' : ''}`}
>
  {#if !isRoot}
    <div class="main-info">
      <img class="item-icon" src={node.icon} alt={node.name} on:error={(e) => { const img = e.target as HTMLImageElement; if (img) img.src = '/images/default.png'; }} />
      <span class="item-name">{node.name}</span>
      <span class="quantity">x{formatNumber(node.rounded)}</span>
      {#if node.excess > 0}
        <span class="excess">+{formatNumber(node.excess)}</span>
      {/if}
    </div>
  {/if}
  {#if node.children && node.children.length}
    <div class="children">
      {#each node.children as child}
        <RecipeCard node={child} depth={depth + 1} />
      {/each}
    </div>
  {/if}
</div>

<style>
.recipe-row {
  margin-left: calc(var(--depth, 0) * 18px);
  padding-left: 8px;
  margin-bottom: 6px;
  max-width: 100%;
}
.main-info {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #23242b;
  border-radius: 6px;
  padding: 7px 10px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}
.item-icon {
  width: 32px;
  height: 32px;
  border-radius: 5px;
  background: #18191c;
  object-fit: contain;
  border: 1px solid #35344a;
  flex-shrink: 0;
}
.item-name {
  font-size: 1rem;
  font-weight: 500;
  color: #e0e0e0;
  /*flex: 1 1 auto;*/
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline;
}

.quantity, .excess {
  font-size: 0.98rem;
  font-weight: 600;
  margin-left: 4px;
  /* Reduce margin to bring quantity closer to name */
}
.excess {
  color: #b0b0c0;
}
.children {
  margin-top: 4px;
}
@media (max-width: 600px) {
  .main-info {
    padding: 5px 5px;
    font-size: 0.97rem;
  }
  .item-name {
    font-size: 0.97rem;
  }
}
</style>