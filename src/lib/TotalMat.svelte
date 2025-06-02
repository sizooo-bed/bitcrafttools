<script lang="ts">
  export let materials: Record<string, { required: number; excess: number }> = {};
  export let recipeData: Record<string, { icon?: string; name?: string }> = {};
</script>

<div class="materials-container">
  <div class="materials-header">
    <h3>Total Resources Needed</h3>
    <div class="materials-count">{Object.keys(materials).length} materials</div>
  </div>
  
  {#if Object.keys(materials).length}
    <div class="materials-grid">
      {#each Object.entries(materials) as [material, {required, excess}]}
        <div class="material-card">
          <div class="material-icon">
            <img
              src={recipeData[material]?.icon || '/images/default.png'}
              alt={recipeData[material]?.name || material.replace(/_/g, ' ')}
            />
          </div>
          <div class="material-info">
            <div class="material-name">{recipeData[material]?.name || material.replace(/_/g, ' ')}</div>
            <div class="material-quantity">
              <span class="required">{required}</span>
              {#if excess > 0}
                <span class="excess">+{excess}</span>
              {/if}
            </div>
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty-state">
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" fill="none" stroke="#4a5568" stroke-width="1.5"/>
        <line x1="12" y1="8" x2="12" y2="12" stroke="#4a5568" stroke-width="1.5"/>
        <line x1="12" y1="16" x2="12.01" y2="16" stroke="#4a5568" stroke-width="1.5"/>
      </svg>
      <h4>No Materials Found</h4>
      <p>Select items to see required resources</p>
    </div>
  {/if}
</div>

<style>
  .materials-container {
    background: #1e1f25;
    border-radius: 10px;
    padding: 20px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .materials-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 1px solid #2d2e38;
  }

  .materials-header h3 {
    font-size: 1.3rem;
    font-weight: 600;
    color: #e0e0f0;
    margin: 0;
  }

  .materials-count {
    font-size: 0.9rem;
    color: #8a8a9a;
    background: rgba(255, 255, 255, 0.05);
    padding: 4px 10px;
    border-radius: 12px;
  }

  .materials-grid {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 16px;
    overflow-y: auto;
    padding: 4px;
  }

  .material-card {
    display: flex;
    background: #25262e;
    border-radius: 8px;
    padding: 12px;
    border: 1px solid #34353d;
    transition: all 0.2s;
  }

  .material-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
    border-color: #3182ce;
  }

  .material-icon {
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 12px;
    flex-shrink: 0;
  }

  .material-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 4px;
    background: #18191c;
    padding: 4px;
  }

  .material-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    overflow: hidden;
  }

  .material-name {
    font-size: 0.95rem;
    color: #e0e0e0;
    font-weight: 500;
    margin-bottom: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .material-quantity {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .required {
    font-size: 1.1rem;
    font-weight: 700;
    color: #7ed957;
  }

  .excess {
    font-size: 0.85rem;
    color: #b0b0c0;
    background: rgba(255, 255, 255, 0.08);
    padding: 2px 6px;
    border-radius: 4px;
  }

  .empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 30px 0;
    color: #8a8a9a;
    text-align: center;
  }

  .empty-state svg {
    width: 64px;
    height: 64px;
    margin-bottom: 16px;
    opacity: 0.7;
  }

  .empty-state h4 {
    font-size: 1.2rem;
    color: #e0e0e0;
    margin-bottom: 8px;
  }

  .empty-state p {
    font-size: 0.95rem;
    max-width: 300px;
  }
</style>