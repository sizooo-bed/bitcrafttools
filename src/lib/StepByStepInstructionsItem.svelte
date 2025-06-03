<script lang="ts">
  export let step: any;
  export let collapsed: Record<string, boolean> = {};
  export let checked: Record<string, boolean> = {};
  function handleToggleCollapse() {
    collapsed[step.id] = !collapsed[step.id];
    // Dispatch event for parent to sync if needed
    dispatchEvent(new CustomEvent('toggleCollapse'));
  }
  function handleToggleCheck() {
    checked[step.id] = !checked[step.id];
    dispatchEvent(new CustomEvent('toggleCheck'));
  }
</script>

<li class="step-item">
  <div class="step-header">
    {#if step.substeps && step.substeps.length}
      <button class="collapse-btn" on:click={handleToggleCollapse} aria-label="Toggle step">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: rotate({collapsed[step.id] ? 0 : 90}deg); transition: transform 0.2s;">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </button>
    {/if}
    <input type="checkbox" bind:checked={checked[step.id]} on:change={handleToggleCheck} />
    <img class="step-icon" src={step.icon || '/images/default.png'} alt={step.name} />
    <span class="step-name">{step.name}</span>
    <span class="step-qty">x{step.quantity}</span>
  </div>
  {#if step.substeps && step.substeps.length && !collapsed[step.id]}
    <ul class="steps-list substeps">
      {#each step.substeps as sub (sub.id)}
        <!-- StepItem component is removed as the file is obsolete -->
      {/each}
    </ul>
  {/if}
</li>

<style>
.step-item {
  background: #292a31;
  border-radius: 6px;
  margin-bottom: 0.7rem;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  padding: 0.5rem 0.9rem;
}
.step-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.collapse-btn {
  background: none;
  border: none;
  color: #e9dfc4;
  cursor: pointer;
  display: flex;
  align-items: center;
  margin-right: 0.2rem;
}
.step-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: #18191c;
  object-fit: contain;
  border: 1px solid #35344a;
}
.step-name {
  font-size: 1rem;
  color: #e0e0e0;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.step-qty {
  font-size: 1.05rem;
  color: #7ed957;
  font-weight: 600;
  margin-left: 0.5rem;
}
.substeps {
  margin-top: 0.5rem;
  margin-left: 1.5rem;
}
@media (max-width: 600px) {
  .step-item {
    padding: 0.4rem 0.5rem;
  }
  .step-icon {
    width: 18px;
    height: 18px;
  }
  .step-name {
    font-size: 0.97rem;
  }
  .step-qty {
    font-size: 0.97rem;
  }
}
</style>
