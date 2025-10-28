// @ts-nocheck

function resolveIcon(raw) {
  if (!raw) return null;

  let s = String(raw).trim();

  // Si c’est déjà un chemin local généré par le fetch-bitjita (ex: "/icons/GeneratedIcons/Items/...")
  if (s.startsWith('/icons/')) return s;

  // Si c’est déjà une URL complète (ex: "https://bitjita.com/GeneratedIcons/...")
  if (/^https?:\/\//.test(s)) return s;

  // Nettoyage (supprime les ":1" et les slashes)
  if (s.includes(':')) s = s.split(':')[0];
  s = s.replace(/^\/+|\/+$/g, '');

  // Ajoute le préfixe manquant pour les icônes Bitjita
  if (!s.startsWith('GeneratedIcons')) s = 'GeneratedIcons/' + s;

  // Retourne une URL Bitjita complète
  return `https://bitjita.com/${s}.webp`;
}


export async function load({ fetch }) {
  const itemsJson = await (await fetch('/items.json', { cache: 'no-store' })).json();
  const recipesJson = await (await fetch('/recipes.json', { cache: 'no-store' })).json();
  const resourcesJson = await (await fetch('/resources.json', { cache: 'no-store' })).json();

  const items = Array.isArray(itemsJson) ? itemsJson : itemsJson.items ?? [];
  const recipesByItemId = recipesJson?.recipesByItemId ?? {};
  const resourcesById = resourcesJson?.resourcesById ?? {};

  // petit helper: transforme “legendary”, “Legendary” -> 5 (si tu veux un fallback)
  const rarityFromTag = (t) => {
    const s = String(t ?? '').toLowerCase();
    if (s.includes('mythic')) return 6;
    if (s.includes('legend')) return 5;
    if (s.includes('epic')) return 4;
    if (s.includes('rare')) return 3;
    if (s.includes('uncommon')) return 2;
    if (s.includes('common')) return 1;
    return undefined;
  };

  // 1) Meta pour les items craftables
  const meta = {};
  for (const it of items) {
    const id = String(it.id);
    const res = resourcesById[id] ?? {};
    const rarity =
      (typeof it.rarity === 'number' ? it.rarity : undefined) ??
      (typeof res.rarity === 'number' ? res.rarity : undefined) ??
      rarityFromTag(it.tag);
    const rarityStr = it.rarityStr ?? res.rarityStr ?? undefined;

    meta[id] = {
      key: id,
      name: it.name ?? 'Unknown',
      category: it.mainSkill ?? it.tag ?? 'Misc',
      tier: it.tier != null ? String(it.tier) : '',
      icon: resolveIcon(it.iconAssetName),
      building: null,
      tag: it.tag ?? null,
      rarity,
      rarityStr
    };
  }

  // 2) Compléter avec les ressources non-craftables (si absentes)
  for (const [rid, r] of Object.entries(resourcesById)) {
    const id = String(rid);
    if (meta[id]) continue; // priorité aux craftables
    meta[id] = {
      key: id,
      name: r?.name ?? `Item ${id}`,
      category: 'Resource',
      tier: r?.tier != null ? String(r.tier) : '',
      icon: resolveIcon(r?.iconAssetName), // URL absolue propre
      building: null,
      tag: r?.tag ?? null,
      rarity: (typeof r?.rarity === 'number' ? r.rarity : undefined),
      rarityStr: r?.rarityStr ?? undefined
    };
  }

  const recipeData = {};
  for (const [itemId, variants] of Object.entries(recipesByItemId)) {
    const m = meta[itemId] ?? { key: itemId, name: `Item ${itemId}`, tier: '', icon: null };
    recipeData[itemId] = (variants ?? []).map((v) => ({
      key: m.key,
      name: m.name,
      category: m.category,
      tier: m.tier,
      icon: m.icon,
      building: v.building ?? m.building ?? null,
      tag: m.tag ?? null,
      rarity: (typeof v.rarity === 'number' ? v.rarity : undefined) ?? m.rarity,
      rarityStr: v.rarityStr ?? m.rarityStr ?? undefined,
      output_min: Number(v.output_min ?? 1),
      output_max: Number(v.output_max ?? 1),
      ingredients: Object.fromEntries(
        (v.ingredients ?? []).map((ing) => {
          const id = String(ing.itemId ?? ing.key ?? ing.id);
          const q = Number(ing.qty ?? ing.quantity ?? 1);
          return [id, q];
        })
      )
    }));
  }

  // regroupement par catégorie (skill)
  const categories = {};
  for (const item of Object.values(meta)) {
    const cat = item.category || 'Misc';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  }

  const groupedCategories = Object.entries(categories)
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // 5) Expose aussi meta pour l’UI (clé → {name, icon,...})
  return { recipeData, groupedCategories, metaMap: meta };
}