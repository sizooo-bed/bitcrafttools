<script lang="ts">
  export let categories: { name: string, items: { key: string, name: string, icon?: string }[] }[] = [];
  export let onSelect: (item: string, qty: number) => void;
  let search = '';
  let selectedCategory: string | null = null;
</script>

<div class="sidebar-container">
  <!-- Category Navigation -->
  <div class="category-navigation">
    <button
      class:selected={selectedCategory === null}
      on:click={() => selectedCategory = null}
    >
      All
    </button>
    {#each categories as category}
      <button
        class:selected={selectedCategory === category.name}
        on:click={() => selectedCategory = category.name}
      >
        {category.name}
      </button>
    {/each}
  </div>

  <!-- Item Browser -->
  <div class="item-browser">

    <div class="items-container">
      {#each categories.filter(c => !selectedCategory || c.name === selectedCategory) as category}
        {#if category.items.filter(item => item.name.toLowerCase().includes(search.toLowerCase())).length > 0}
          <div class="category-header">
            <div class="category-title">{category.name}</div>
            <div class="item-count">{category.items.length} items</div>
          </div>
          
          <div class="item-grid">
            {#each category.items.filter(item => item.name.toLowerCase().includes(search.toLowerCase())) as item}
              <button
                type="button"
                class="item-card"
                on:click={() => onSelect(item.key, 1)}
              >
                <div class="item-icon">
                  <img
                    src={item.icon || '/images/default.png'}
                    alt={item.name}
                    on:error={(e) => {
                      const img = e.target as HTMLImageElement;
                      img.src = '/images/default.png';
                    }}
                  />
                </div>
                <div class="item-name">{item.name}</div>
              </button>
            {/each}
          </div>
        {/if}
      {/each}
    </div>
  </div>
</div>

<style>
  .sidebar-container {
    display: flex;
    flex-direction: row;
    background: #1e1f25;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    height: 100%;
  }

  /* Category Navigation */
  .category-navigation {
    display: flex;
    flex-direction: column;
    width: 180px;
    background: #25262e;
    padding: 16px 0;
  }

  .category-navigation button {
    padding: 12px 16px;
    background: transparent;
    border: none;
    color: #b0b0c0;
    text-align: left;
    font-size: 0.95rem;
    cursor: pointer;
    transition: all 0.2s;
    position: relative;
  }

  .category-navigation button:hover {
    background: rgba(255, 255, 255, 0.05);
    color: #e0e0f0;
  }

  .category-navigation button.selected {
    background: rgba(49, 130, 206, 0.2);
    color: #e0e0f0;
    font-weight: 500;
  }

  .category-navigation button.selected::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    background: #3182ce;
  }

  /* Item Browser */
  .item-browser {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: #1e1f25;
  }
  
  .items-container {
    flex: 1;
    overflow-y: auto;
    padding: 0 16px 16px;
  }

  .category-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 20px 0 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid #2d2e38;
  }

  .category-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: #e0e0f0;
  }

  .item-count {
    font-size: 0.85rem;
    color: #8a8a9a;
    background: rgba(255, 255, 255, 0.05);
    padding: 3px 8px;
    border-radius: 12px;
  }

  .item-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    gap: 12px;
  }

  .item-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #25262e;
    border-radius: 8px;
    padding: 12px;
    cursor: pointer;
    transition: all 0.2s;
    border: 1px solid transparent;
  }

  .item-card:hover {
    transform: translateY(-3px);
    background: #2d2e38;
    border-color: #3182ce;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
  }

  .item-icon {
    width: 64px;
    height: 64px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 8px;
  }

  .item-icon img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    border-radius: 4px;
    background: #18191c;
    padding: 4px;
  }

  .item-name {
    font-size: 0.85rem;
    text-align: center;
    color: #e0e0e0;
    line-height: 1.3;
  }

  /* Responsive */
  @media (max-width: 768px) {
    .sidebar-container {
      flex-direction: column;
    }
    
    .category-navigation {
      width: 100%;
      flex-direction: row;
      overflow-x: auto;
      padding: 8px;
    }
    
    .category-navigation button {
      padding: 8px 12px;
      white-space: nowrap;
    }
  }
</style>