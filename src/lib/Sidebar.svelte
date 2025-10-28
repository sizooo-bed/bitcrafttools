<script lang="ts">
  import { debounce } from "$lib/utils/debounce";
  import { DEFAULT_ICON, onImgErrorOnce } from "$lib/icons";

  /* =========================
   * Palettes (tier -> fond)
   * ========================= */
  const TIER_BG: Record<number, string> = {
    0: "#413a64",
    1: "#636a74",
    2: "#875f45",
    3: "#5c6f4d",
    4: "#49619c",
    5: "#814f87",
    6: "#983a44",
    7: "#947014",
    8: "#538484",
    9: "#464953",
    10: "#97afbe",
  };

  /* =======================================
   * Rareté -> dégradé de bordure (2 couleurs)
   * 0 basic, 1 common, 2 uncommon, 3 rare,
   * 4 epic, 5 legendary, 6 mythic (placeholder)
   * ======================================= */
const RARITY_BORDER: [string, string][] = [
  // 0 Basic (neutre)
  ["#2b2c31", "#8d8e94"],
  // 1 Common (brun chaud)
  ["#3d2f20", "#c09562"],
  // 2 Uncommon (rouge/terre, + contraste)
  ["#3a2320", "#c27a6d"],
  // 3 Rare (bleu froid)
  ["#1f2333", "#6a84b5"],
  // 4 Epic (or sombre → or clair) — inchangé
  ["#3d2929", "#775626"],
  // 5 Legendary (bleu profond → cyan) — inchangé
  ["#093552", "#1299bd"],
  // 6 Mythic (violet profond → lavande)
  ["#3a238a", "#9a7df7"],
];
  const DEFAULT_BORDER: [string, string] = RARITY_BORDER[0];

  // English rarity labels
  const RARITY_LABEL_EN: Record<number, string> = {
    1: "Common",
    2: "Uncommon",
    3: "Rare",
    4: "Epic",
    5: "Legendary",
    6: "Mythic",
  };
  const RARITY_STR_EN: Record<string, string> = {
    Common: "Common",
    Uncommon: "Uncommon",
    Rare: "Rare",
    Epic: "Epic",
    Legendary: "Legendary",
    Mythic: "Mythic",
  };

  // Parse "Tier 5" | 5 -> 5
  function tierNumFrom(t?: string | number) {
    if (typeof t === "number") return t;
    const m = /tier\s*(\d+)/i.exec(String(t ?? ""));
    return m ? parseInt(m[1], 10) : undefined;
  }

  // Map rarity number -> label (use any existing string if present)
  function rarityLabelFrom(item: any): string | undefined {
    // si la donnée fournit déjà un libellé texte:
    if (
      item?.rarityStr &&
      typeof item.rarityStr === "string" &&
      item.rarityStr.trim()
    )
      return item.rarityStr;

    const r = typeof item?.rarity === "number" ? item.rarity : undefined;
    if (r == null) return undefined;

    const labels = [
      undefined,
      "Common",
      "Uncommon",
      "Rare",
      "Epic",
      "Legendary",
    ];
    return labels[r] ?? undefined;
  }

  // 2) Étiquette de tier propre
  function tierLabel(t?: string | number) {
    if (t == null) return "";
    if (typeof t === "number") return `Tier ${t}`;
    const m = /\d+/.exec(t);
    return m ? `Tier ${m[0]}` : String(t);
  }

  function tierShort(t?: string | number) {
    if (t == null) return "";
    const s = String(t);
    const m = /tier\s*(\d+)/i.exec(s);
    return m ? `T${m[1]}` : s;
  }

  // 3) Texte sous le nom (Tier + rareté FR)
  function metaText(it: {
    tier?: string | number;
    rarity?: number;
    rarityStr?: string;
    tag?: string | number;
  }) {
    const tierTxt = tierLabel(it.tier);

    let rarTxt = "";
    if (typeof it.rarity === "number" && it.rarity > 0) {
      rarTxt = RARITY_LABEL_EN[it.rarity] ?? "";
    } else if (it.rarityStr) {
      rarTxt = RARITY_STR_EN[it.rarityStr] ?? it.rarityStr;
    }

    const pieces = [tierTxt, rarTxt].filter(Boolean);
    return pieces.join(" – "); // ex: "Tier 8 – Commun"
  }

  /** Fallback rareté si pas fournie par le JSON. */
  function inferRarity(item: {
    tag?: string | number;
    rarity?: unknown;
  }): number {
    if (typeof item.rarity === "number" && item.rarity >= 0) return item.rarity;
    const tag = (item.tag ?? "").toString().toLowerCase();
    if (tag.includes("legend")) return 5;
    if (tag.includes("epic")) return 4;
    if (tag.includes("rare")) return 3;
    if (tag.includes("uncommon")) return 2;
    if (tag.includes("common")) return 1;
    return 0;
  }

  // Limite d’items par catégorie quand "All" est actif
  const MAX_PER_CAT = 21;

  // ➜ Utilise un record réactif (et pas un Set)
  let expanded: Record<string, boolean> = {};
  const isExpanded = (name: string) => !!expanded[name];
  function toggleCat(name: string) {
    expanded = { ...expanded, [name]: !expanded[name] }; // nouvelle réf → réactif
  }

  // (optionnel) une clé dérivée pour forcer le re-render de la section
  $: expandedKey = Object.keys(expanded)
    .filter((k) => expanded[k])
    .sort()
    .join("|");

  function getRarityIndex(item: {
    rarity?: unknown;
    tag?: string | number;
  }): number {
    const v = (item as any)?.rarity;
    // convertit "2" -> 2, garde 2 si c'est déjà un number, sinon NaN
    const n =
      typeof v === "number" ? v : typeof v === "string" ? parseInt(v, 10) : NaN;

    if (Number.isFinite(n) && n >= 0) return n;
    // fallback: déduction depuis le tag si pas de rareté numérique
    return inferRarity(item);
  }

  export let groupedCategories: {
    name: string;
    items: {
      key: string;
      name: string;
      icon?: string;
      tier?: string | number;
      tag?: string | number;
      rarity?: number;
    }[];
  }[] = [];

  export let onSelect: (itemKey: string, qty: number) => void;

  // Parent can tell us if a key is selectable (e.g. has at least one valid recipe)
  export let shouldShowItem: (key: string) => boolean = () => true;

  // Optional extra deny-list: keys that must be hidden
  export let hiddenKeys: Set<string> = new Set();

  // Recherche & filtres
  let searchRaw = "";
  let search = "";
  const setSearch = (v: string) => (search = v);

  let selectedCategory: string | null = null;
  let selectedTier: number | null = null;
  let compact = false;

  const getTierNumber = (t: unknown): number | null => {
    if (t == null) return null;
    if (typeof t === "number") return t;
    const m = String(t).match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  };

  const matchesTier = (item: { tier?: string | number }) =>
    selectedTier == null || getTierNumber(item.tier) === selectedTier;

  const isDisabled = (item: { tier?: string | number }) => {
    const n = getTierNumber(item.tier);
    return n != null && n > 10; // même logique qu'avant
  };

  function filteredItems(
    items: (typeof groupedCategories)[number]["items"],
    q: string,
    selTier: number | null,
  ) {
    const s = (q ?? "").trim().toLowerCase();

    return items.filter((i) => {
      // name/tier filters
      const nameMatch = !s || i.name.toLowerCase().includes(s);
      const tierNum = getTierNumber(i.tier);
      const tierMatch = selTier == null || tierNum === selTier;

      // new guards
      const notPackage = !/package\b/i.test(i.name); // hide any “Package”
      const notHidden = !hiddenKeys.has(i.key); // explicit deny-list
      const allowed = shouldShowItem(i.key); // parent logic (valid variants)

      return nameMatch && tierMatch && notPackage && notHidden && allowed;
    });
  }

  function compareItems(
    a: { tier?: string | number; name: string; rarity?: number },
    b: { tier?: string | number; name: string; rarity?: number },
  ) {
    // Tier ASC (undefined => très grand)
    const ta = getTierNumber(a.tier) ?? 999;
    const tb = getTierNumber(b.tier) ?? 999;
    if (ta !== tb) return ta - tb;

    // Nom A → Z
    const nameCmp = a.name.localeCompare(b.name, undefined, {
      sensitivity: "base",
    });
    if (nameCmp !== 0) return nameCmp;

    // Rareté ASC (Common→Mythic), avec fallback intelligent
    const ra = getRarityIndex(a);
    const rb = getRarityIndex(b);
    return ra - rb;
  }
</script>

<div class="sidebar">
  <!-- Barre fixe: recherche + filtres -->
  <div class="sidebar-top card">
    <div class="row">
      <input
        class="input"
        type="text"
        placeholder="🔍 Search items…"
        bind:value={searchRaw}
        on:input={(e) => setSearch((e.target as HTMLInputElement).value)}
        aria-label="Search items"
      />

      <select
        class="input tier-select"
        aria-label="Filter by tier"
        on:change={(e) => {
          const v = (e.target as HTMLSelectElement).value;
          selectedTier = v === "" ? null : parseInt(v, 10);
        }}
      >
        <option value="">All Tiers</option>
        {#each Array.from({ length: 10 }, (_, i) => i + 1) as t}
          <option value={t}>Tier {t}</option>
        {/each}
      </select>
    </div>

    <div class="row between">
      <div class="cats" role="tablist" aria-label="Categories">
        <button
          class="chip {selectedCategory === null ? 'active' : ''}"
          on:click={() => (selectedCategory = null)}
          aria-pressed={selectedCategory === null}
        >
          All
        </button>
        {#each groupedCategories as c}
          <button
            class="chip {selectedCategory === c.name ? 'active' : ''}"
            on:click={() => (selectedCategory = c.name)}
            aria-pressed={selectedCategory === c.name}
          >
            {c.name}
          </button>
        {/each}
      </div>

      <label class="toggle">
        <input type="checkbox" bind:checked={compact} />
        <span>Compact view</span>
      </label>
    </div>
  </div>

  <!-- Liste -->
  <div class="sidebar-list">
    {#each groupedCategories.filter((c) => !selectedCategory || c.name === selectedCategory) as category}
      {#if filteredItems(category.items, search, selectedTier).length > 0}
        {#key `${selectedCategory ?? "ALL"}|${expandedKey}`}
          <!-- si All (selectedCategory === null) on tronque; sinon on montre tout -->

          {@const allItems = filteredItems(
            category.items,
            search,
            selectedTier,
          )}
          {@const showingAll =
            selectedCategory !== null || isExpanded(category.name)}
          {@const sortedItems = allItems.slice().sort(compareItems)}
          {@const items = showingAll
            ? sortedItems
            : sortedItems.slice(0, MAX_PER_CAT)}

          <h3 class="cat-title">
            <span class="cat-name">{category.name}</span>
            <span class="badge" title="Visible items in this category">
              {allItems.length}
            </span>

            {#if selectedCategory === null && allItems.length > MAX_PER_CAT}
              <button
                class="btn-showmore"
                on:click={() => toggleCat(category.name)}
                aria-expanded={showingAll}
              >
                {showingAll ? "Reduce" : `Show all (${allItems.length})`}
              </button>
            {/if}
          </h3>

          <div class={compact ? "grid grid-compact" : "grid"}>
            {#each items as item}
              {@const tierNum = getTierNumber(item.tier) ?? 0}
              {@const bg = TIER_BG[tierNum] ?? "var(--card)"}
              {@const rarityIdx =
                typeof item.rarity === "number" && item.rarity >= 0
                  ? item.rarity
                  : inferRarity(item)}
              {@const r = Math.max(0, Math.min(6, rarityIdx))}
              {@const grad = RARITY_BORDER[r]}

              <button
                type="button"
                class="item card hover-scale colored"
                data-tip={item.name}
                on:click={() => !isDisabled(item) && onSelect(item.key, 1)}
                disabled={isDisabled(item)}
                aria-label={`Select ${item.name}`}
                on:keydown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (!isDisabled(item)) onSelect(item.key, 1);
                  }
                }}
              >
                <div
                  class="icon-frame"
                  style={`--rar1:${grad[0]}; --rar2:${grad[1]}; --tier:${bg};`}
                >
                  <div class="icon-fill"></div>
                  <img
                    class="icon"
                    src={item.icon || DEFAULT_ICON}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    on:error={onImgErrorOnce}
                  />
                </div>

                {#if !compact}
                  <div class="meta">
                    <div class="name" title={item.name}>{item.name}</div>
                    <div class="sub">
                      {metaText(item) || "\u00A0"}
                    </div>
                  </div>
                {/if}
              </button>
            {/each}
          </div>
        {/key}
      {/if}
    {/each}
  </div>
</div>

<style>
  :root {
    --divider: #23242b;
    --muted: #aab2c7;
    --card: #23242a;
    --card-border: #2b3146;
    --text: #e0e0e0;
  }

  .card {
    background: var(--card);
    border: 1px solid var(--card-border);
    border-radius: 8px;
  }
  .input {
    background: #1e1f25;
    border: 1px solid #34353d;
    color: var(--text);
    border-radius: 8px;
    padding: 0.5rem 0.7rem;
    font-size: 1rem;
    outline: none;
    min-height: 38px;
  }
  .input:focus {
    border-color: #3182ce;
    box-shadow: 0 0 0 2px rgba(49, 130, 206, 0.2);
  }

  .hover-scale {
    transition:
      transform 0.08s ease,
      border-color 0.18s ease,
      background 0.18s ease;
  }
  .hover-scale:hover {
    transform: translateY(-2px);
    border-color: #3182ce;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 22px;
    height: 22px;
    padding: 0 0.45rem;
    font-size: 0.8rem;
    font-weight: 700;
    color: #dbeafe;
    background: #293356;
    border: 1px solid #3b82f6;
    border-radius: 999px;
  }

  .sidebar {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    height: 100%;
  }
  .sidebar-top {
    position: sticky;
    top: 0;
    z-index: 2;
    padding: 0.75rem;
    background: var(--card);
    border: 1px solid var(--card-border);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
    transition: none !important; /* <- stop anim */
  }

  .sidebar-top:hover,
  .sidebar-top:focus-within {
    transform: none !important; /* <- pas d’élévation */
    filter: none !important;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2); /* valeur fixe */
  }

  .row {
    display: flex;
    gap: 0.6rem;
    align-items: center;
  }
  .row.between {
    justify-content: space-between;
    align-items: center;
    margin-top: 0.55rem;
  }
  .tier-select {
    max-width: 140px;
  }

  /* Catégories multi-lignes */
  .cats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem 0.5rem;
    margin-top: 0.4rem;
  }
  .chip {
    --chip-h: 30px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--chip-h);
    padding: 0.18rem 0.56rem;
    border-radius: 999px;
    border: 1px solid var(--card-border);
    background: #1c2030;
    color: #cfd6ea;
    font-weight: 600;
    font-size: 0.9rem;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease;
  }
  .chip:hover {
    background: #232842;
    border-color: #36406a;
    color: #e5ecff;
  }
  .chip.active {
    background: #293356;
    border-color: #3b82f6;
    color: #dbeafe;
  }
  .btn-showmore {
    margin-left: auto;
    padding: 0.2rem 0.6rem;
    font-size: 0.85rem;
    border-radius: 999px;
    border: 1px solid var(--card-border);
    background: #1c2030;
    color: #cfd6ea;
    cursor: pointer;
  }
  .btn-showmore:hover {
    background: #232842;
    border-color: #36406a;
    color: #e5ecff;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--muted);
    font-size: 0.95rem;
    user-select: none;
  }

  /* Checkbox custom (toutes plateformes) */
  .toggle input[type="checkbox"] {
    appearance: none;
    -webkit-appearance: none;
    width: 18px;
    height: 18px;
    border: 2px solid #3b4a6b;
    border-radius: 4px;
    background: #1a1d28;
    display: inline-block;
    position: relative;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      background 0.15s ease,
      box-shadow 0.15s ease;
  }

  .toggle input[type="checkbox"]:hover {
    border-color: #4c5f8a;
  }

  .toggle input[type="checkbox"]:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.35);
  }

  /* état coché */
  .toggle input[type="checkbox"]:checked {
    background: #3b82f6;
    border-color: #3b82f6;
  }

  /* petit “check” blanc */
  .toggle input[type="checkbox"]::after {
    content: "";
    position: absolute;
    inset: 3px;
    background: #fff;
    border-radius: 2px;
    transform: scale(0);
    transition: transform 0.12s ease;
  }
  .toggle input[type="checkbox"]:checked::after {
    transform: scale(1);
  }

  /* Texte à droite */
  .toggle > span {
    line-height: 1;
  }

  .sidebar-list {
    padding: 0.25rem 0.5rem 0.9rem;
    overflow-y: auto;
  }

  .cat-title {
    margin: 0.7rem 0.25rem 0.45rem;
    font-size: 1.05rem;
    font-weight: 800;
    color: #e9dfc4;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border-bottom: 1px solid var(--divider);
    padding-bottom: 0.25rem;
  }
  .cat-name {
    letter-spacing: 0.2px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.6rem;
  }
  .grid-compact {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.5rem;
  }

  .item {
    display: flex;
    gap: 0.6rem;
    align-items: center;
    padding: 0.5rem;
    text-align: left;
    width: 100%;
    background: var(--card);
    border: 1px solid var(--card-border);
    border-radius: 8px;
  }
  .item[disabled] {
    opacity: 0.48;
    filter: grayscale(0.8);
    cursor: not-allowed;
  }

  .icon {
    width: 48px;
    height: 48px;
    border-radius: 8px;
    object-fit: contain;
  }
  .meta {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
    min-width: 0;
  }
  .name {
    font-weight: 700;
    font-size: 0.98rem;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    font-size: 0.85rem;
    color: var(--muted);
  }

  .grid-compact .item {
    padding: 0.35rem;
    justify-content: center;
  }
  .grid-compact .icon {
    width: 44px;
    height: 44px;
  }
  .grid-compact .meta {
    display: none;
  }

  /* Cadre autour de l’icône (rareté) */
  .icon-frame {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    border-radius: 12px;
    flex-shrink: 0;

    border: 0px solid transparent;
    background: linear-gradient(
        45deg,
        var(--rar1, #2b3146),
        var(--rar2, #2b3146)
      )
      border-box;
  }
  /* Fond de tier derrière l’icône */
  .icon-fill {
    position: absolute;
    inset: 4px;
    border-radius: 8px;
    background: var(--tier, var(--card));
    z-index: 1;
  }
  .icon-frame .icon {
    position: relative;
    z-index: 2;
    width: 88%;
    height: 88%;
    object-fit: contain;
    transition: transform 0.12s ease;
  }
  .item:hover .icon-frame .icon {
    transform: scale(1.05);
  }

  .grid-compact .icon-frame {
    width: 44px;
    height: 44px;
    border-radius: 10px;
  }
  .grid-compact .icon-fill {
    inset: 3px;
    border-radius: 7px;
  }

  @media (max-width: 1100px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .grid-compact {
      grid-template-columns: repeat(4, 1fr);
    }
  }
  @media (max-width: 700px) {
    .grid {
      grid-template-columns: 1fr;
    }
    .grid-compact {
      grid-template-columns: repeat(3, 1fr);
    }
  }
</style>
