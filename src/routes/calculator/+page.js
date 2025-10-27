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

  const items = Array.isArray(itemsJson) ? itemsJson : itemsJson.items ?? [];
  const recipesByItemId = recipesJson?.recipesByItemId ?? {};

  const meta = {};
  for (const it of items) {
    const id = String(it.id);
    meta[id] = {
      key: id,
      name: it.name ?? 'Unknown',
      category: it.mainSkill ?? it.tag ?? 'Misc',
      tier: it.tier != null ? String(it.tier) : '',
      icon: resolveIcon(it.iconAssetName),
      building: null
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
      output_min: Number(v.output_min ?? 1),
      output_max: Number(v.output_max ?? 1),
      ingredients: Object.fromEntries(
        (v.ingredients ?? []).map((ing) => {
          const id = String(ing.itemId ?? ing.key ?? ing.id);
          const q  = Number(ing.qty ?? ing.quantity ?? 1);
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

  return { recipeData, groupedCategories };
}