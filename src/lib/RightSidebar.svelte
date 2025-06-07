<script lang="ts">
  export let open = false;
  export let onClose: () => void;
</script>

{#if open}
  <div class="sidebar-backdrop" on:click={onClose} tabindex="-1" role="presentation"></div>
  <aside class="sidebar-section sidebar-overlay-panel right-sidebar">
    <button class="sidebar-close-btn" on:click={onClose} aria-label="Close sidebar">&gt;</button>
    <!-- Content for experience/effort calculations will go here -->
    <div class="sidebar-content">
      <div class="effort-compact-box">
        <h2 class="effort-title">Effort (UI only)</h2>
        <div class="effort-row">
          <span class="effort-label">Total Effort :</span>
          <span class="effort-value-box">1000</span>
        </div>
        <div class="effort-row">
          <span class="effort-label">Duration :</span>
          <span class="effort-value-box">~2m30s</span>
        </div>
      </div>
      <div class="experience-compact-box">
        <h2 class="effort-title">Experience (UI only)</h2>
        <div class="xp-row">
          <span class="xp-profession">Leatherworking</span>
          <span class="xp-value-box">
            <span class="xp-lvl-label">lvl</span>
            <input class="xp-lvl-input" type="number" min="1" max="100" value="100" />
            <span class="xp-lvl-earned">+10</span>
            <input class="xp-xp-input" type="number" min="0" max="3117430" value="3117429" />
            <span class="xp-xp-label">xp</span>
            <span class="xp-xp-total">/ 3,117,430</span>
            <span class="xp-xp-earned">+72900</span>
          </span>
        </div>
      </div>
    </div>
  </aside>
{/if}

<style>
.right-sidebar {
  position: fixed;
  right: 0;
  top: 15%;
  width: 510px;
  max-width: 90vw;
  height: 75vh;
  background: #23242b;
  box-shadow: -2px 0 16px rgba(0,0,0,0.18);
  z-index: 200;
  display: flex;
  flex-direction: column;
  transition: transform 0.22s cubic-bezier(.4,2,.6,1), box-shadow 0.18s;
  border-radius: 12px 0 0 12px;
  padding: 0 0 0 0;
}
.sidebar-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0,0,0,0.18);
  z-index: 150;
}
.sidebar-close-btn {
  position: absolute;
  left: -36px;
  top: 40%;
  width: 36px;
  height: 100px;
  background: linear-gradient(135deg, #2c5282, #3182ce);
  color: #fff;
  border: none;
  border-radius: 8px 0 0 8px;
  font-size: 1.5rem;
  font-weight: 700;
  box-shadow: 2px 2px 8px rgba(0,0,0,0.13);
  cursor: pointer;
  transition: background 0.18s, color 0.18s;
  outline: none;
  z-index: 201;
}
.sidebar-close-btn:hover {
  background: #3182ce;
}
.sidebar-content {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 0.5rem;
  gap: 0.5rem;
}
.effort-compact-box {
  background: #191a1f;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.10);
  border: 1.5px solid #23242b;
  padding: 1.2rem 1.2rem 0.7rem 1.2rem;
  margin-bottom: 1.2rem;
  width: 100%;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}
.experience-compact-box {
  background: #191a1f;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.10);
  border: 1.5px solid #23242b;
  padding: 1.2rem 1.2rem 0.7rem 1.2rem;
  margin-bottom: 1.2rem;
  width: 100%;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}
.effort-title {
  font-size: 1.18rem;
  font-weight: 700;
  color: #e9dfc4;
  text-align: left;
  letter-spacing: 0.01em;
}
.effort-row {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}
.xp-row {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  margin-bottom: 0.7rem;
  width: 100%;
}
.effort-label {
  font-size: 1.01rem;
  color: #b0b0c0;
  min-width: 90px;
  font-weight: 500;
}
.xp-profession {
  font-size: 1rem;
  color: #b0b0c0;
  min-width: 100px;
}
.effort-value-box {
  background: #23242a;
  color: #7ed957;
  font-size: 1.08rem;
  font-weight: 700;
  border-radius: 8px;
  padding: 0.32rem 0.9rem;
  min-width: 54px;
  text-align: center;
  box-shadow: 0 1px 4px rgba(0,0,0,0.10);
  border: 1.5px solid #34353d;
  display: inline-block;
}
.xp-value-box {
  background: #23242a;
  color: #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem;
  min-width: 180px;
  text-align: left;
  box-shadow: 0 1px 4px rgba(0,0,0,0.10);
  border: 1.5px solid #34353d;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
.xp-lvl-input {
  width: 48px;
  background: #181a22;
  color: #7ed957;
  border: 1px solid #34353d;
  border-radius: 6px;
  font-size: 0.8rem;
  padding: 2px 6px;
}
.xp-xp-input {
  width: 78px;
  background: #181a22;
  color: #7ed957;
  border: 1px solid #34353d;
  border-radius: 6px;
  font-size: 0.8rem;
  padding: 2px 6px;
}
.xp-lvl-label, .xp-xp-label {
  color: #b0b0c0;
  font-size: 0.8rem;
}
.xp-lvl-earned, .xp-xp-earned {
  color: #7ed957;
  font-size: 0.8rem;
}
.xp-xp-total {
  color: #b0b0c0;
  font-size: 0.8rem;
}
.xp-lvl-input::-webkit-outer-spin-button,
.xp-lvl-input::-webkit-inner-spin-button,
.xp-xp-input::-webkit-outer-spin-button,
.xp-xp-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.xp-lvl-input[type=number],
.xp-xp-input[type=number] {
  appearance: textfield;
  -moz-appearance: textfield;
}
@media (max-width: 600px) {
  .right-sidebar {
    width: 98vw;
    min-width: 0;
    border-radius: 0;
  }
  .sidebar-close-btn {
    left: -32px;
    width: 32px;
    height: 40px;
    font-size: 1.2rem;
  }
}
</style>
