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
  export let onQtyChange: (qty: number) => void = () => {};
  export let isRoot: boolean = false;
  export let depth: number = 0;
  let expanded = true;
  let localQty = node.quantity ?? node.rounded;
  
  $: if (isRoot && localQty !== node.quantity) localQty = node.quantity;
  
  // Function to format numbers with commas
  const formatNumber = (num: number) => 
    Math.ceil(num) === num ? num.toLocaleString() : num.toFixed(2);
</script>

<div class="recipe-card" class:is-root={isRoot} style={`--depth: ${depth}`}>
  <div 
    class="recipe-header" 
    class:has-children={node.children && node.children.length > 0}
    role="button"
    tabindex="0"
    on:click={() => {
      if (node.children && node.children.length) expanded = !expanded;
    }}
    on:keydown={(e) => {
      if ((e.key === 'Enter' || e.key === ' ') && node.children && node.children.length) {
        expanded = !expanded;
        e.preventDefault();
      }
    }}
  >
    {#if node.children && node.children.length}
      <button class="toggle-btn">
        {#if expanded}
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="18 15 12 9 6 15"></polyline>
          </svg>
        {:else}
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        {/if}
      </button>
    {:else}
      <div class="spacer"></div>
    {/if}
    
    <div class="item-icon">
      <img
        src={node.icon || '/images/default.png'}
        alt={node.name}
        on:error={(e) => { 
          if (e.target) (e.target as HTMLImageElement).src = '/images/default.png'; 
        }}
      />
    </div>
    
    <div class="item-info">
      <div class="item-name">{node.name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</div>
      
      {#if isRoot}
        <div class="qty-control">
          <input
            type="number"
            min="1"
            class="qty-input"
            value={node.quantity}
            on:input={(e) => onQtyChange(+(e.target as HTMLInputElement).value)}
            on:click|stopPropagation
          />
        </div>
      {:else}
        <div class="quantity-display">
          <span class="quantity">x{formatNumber(node.rounded)}</span>
          {#if node.excess > 0}
            <span class="excess">+{formatNumber(node.excess)}</span>
          {/if}
        </div>
      {/if}
    </div>
  </div>
  
  {#if expanded && node.children && node.children.length}
    <div class="children">
      {#each node.children as child}
        {#if child && child.name}
          <RecipeCard node={child} depth={depth + 1} />
        {/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  .recipe-card {
    background: #25262e;
    border-radius: 8px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
    margin-bottom: 12px;
    overflow: hidden;
    transition: all 0.2s;
    border: 1px solid #34353d;
  }
  
  .recipe-card.is-root {
    background: #2d2e38;
    border-color: #3182ce;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
  }
  
  .recipe-header {
    display: flex;
    align-items: center;
    padding: 12px;
    cursor: pointer;
    transition: background 0.2s;
  }
  
  .recipe-header.has-children:hover {
    background: rgba(255, 255, 255, 0.05);
  }
  
  .toggle-btn {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.08);
    border: none;
    border-radius: 4px;
    margin-right: 10px;
    color: #b0b0c0;
    cursor: pointer;
    flex-shrink: 0;
  }
  
  .toggle-btn:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  
  .toggle-btn svg {
    width: 14px;
    height: 14px;
  }
  
  .spacer {
    width: 28px;
    height: 28px;
    margin-right: 10px;
  }
  
  .item-icon {
    width: 42px;
    height: 42px;
    background: #18191c;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 12px;
    flex-shrink: 0;
    border: 1px solid #35344a;
    overflow: hidden;
  }
  
  .item-icon img {
    max-width: 80%;
    max-height: 80%;
    object-fit: contain;
  }
  
  .item-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  
  .item-name {
    font-size: 1rem;
    font-weight: 500;
    color: #e0e0e0;
    margin-bottom: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  
  .qty-control {
    display: flex;
    align-items: center;
  }
  
  .qty-input {
    width: 80px;
    padding: 6px 8px;
    background: #1e1f25;
    border: 1px solid #34353d;
    border-radius: 6px;
    color: #7ed957;
    font-weight: 600;
    font-size: 1rem;
  }
  
  .qty-input:focus {
    outline: none;
    border-color: #3182ce;
    box-shadow: 0 0 0 2px rgba(49, 130, 206, 0.3);
  }
  
  .quantity-display {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .quantity {
    font-size: 1.05rem;
    font-weight: 700;
    color: #7ed957;
    background: rgba(126, 217, 87, 0.1);
    padding: 2px 8px;
    border-radius: 4px;
  }
  
  .excess {
    font-size: 0.85rem;
    color: #b0b0c0;
    background: rgba(255, 255, 255, 0.08);
    padding: 2px 6px;
    border-radius: 4px;
  }
  
  .children {
    padding: 0 12px 12px 58px;
  }
</style>