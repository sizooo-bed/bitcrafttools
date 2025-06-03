<script lang="ts">
  export let categories: { name: string, items: { key: string, name: string, icon?: string }[] }[] = [];
  export let onSelect: (item: string, qty: number) => void;
  let search = '';
  let selectedCategory: string | null = null;
</script>
<div class="sidebar-horizontal">
  <!-- Search Bar: always visible at the top -->
  <div class="sidebar-search-bar">
    <input
      type="text"
      placeholder="Search items..."
      bind:value={search}
      class="search-input"
      aria-label="Search items"
    />
  </div>
  <!-- Category Navigation and Item Browser -->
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
  <div class="item-browser-horizontal">
    <div class="items-container-horizontal">
      {#each categories.filter(c => !selectedCategory || c.name === selectedCategory) as category}
        {#if category.items.filter(item => item.name.toLowerCase().includes(search.toLowerCase())).length > 0}
          <div class="category-header-horizontal">
            <div class="category-title">{category.name}</div>
            <div class="item-count">{category.items.length} items</div>
          </div>
          <div class="item-grid-horizontal">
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
  .sidebar-horizontal {
    display: flex;
    flex-direction: row;
    height: 100%;
    width: 100%;
    position: relative;
    overflow: hidden;
  }

  .sidebar-search-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10;
    background: #23242b;
    padding: 12px 16px 8px 16px;
    border-bottom: 1px solid #23242b;
    height: 56px;
    box-sizing: border-box;
  }

  .search-input {
    width: 100%;
    padding: 0.7rem 1rem;
    border-radius: 8px;
    border: 1px solid #34353d;
    background: #18191c;
    color: #e0e0e0;
    font-size: 1rem;
  }

  /* Category Navigation */
  .category-navigation {
    flex: 0 0 180px;
    background: #25262e;
    padding: 16px 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow-y: auto;
    border-right: 1px solid #23242b;
    margin-top: 56px; /* height of search bar */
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
  .item-browser-horizontal {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }
  
  .items-container-horizontal {
    flex: 1;
    overflow-y: auto;
    padding: 0 16px 16px 16px;
    height: 100%;
    margin-top: 56px; /* height of search bar */
    scrollbar-width: thin;
    scrollbar-color: #23242b #18191c;
  }
  .items-container-horizontal::-webkit-scrollbar {
    width: 8px;
    background: #18191c;
  }
  .items-container-horizontal::-webkit-scrollbar-thumb {
    background: #23242b;
    border-radius: 6px;
    border: 2px solid #18191c;
  }
  .items-container-horizontal::-webkit-scrollbar-thumb:hover {
    background: #3182ce;
  }

  .category-header-horizontal {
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

  .item-grid-horizontal {
    display: grid;
    grid-template-columns: repeat(6, 100px);
    gap: 12px;
    justify-content: start;
  }

  .item-card {
    width: 100px;
    min-width: 100px;
    max-width: 100px;
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #25262e;
    border-radius: 8px;
    padding: 12px;
    cursor: pointer;
    transition: all 0.2s;
    border: 1px solid transparent;
    box-sizing: border-box;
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
    display: block;
  }

  .item-name {
    font-size: 0.85rem;
    text-align: center;
    color: #e0e0e0;
    line-height: 1.3;
  }

  /* Make sidebar wide enough for 6x100px cards + gaps + nav */
  :global(.sidebar-overlay-panel) {
    width: 866px !important;
    min-width: 740px !important;
    max-width: 98vw;
  }
  @media (max-width: 900px) {
    .item-grid-horizontal {
      grid-template-columns: repeat(3, 100px);
    }
    :global(.sidebar-overlay-panel) {
      width: 380px !important;
      min-width: 380px !important;
    }
  }
  @media (max-width: 600px) {
    .item-grid-horizontal {
      grid-template-columns: repeat(2, 100px);
    }
    :global(.sidebar-overlay-panel) {
      width: 260px !important;
      min-width: 260px !important;
    }
  }
</style>