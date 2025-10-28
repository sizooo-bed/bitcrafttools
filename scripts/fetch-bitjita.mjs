// @ts-nocheck
import { writeFile, mkdir } from 'fs/promises';
import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';

/* ============================
   CONFIG
   ============================ */
const MODE = (process.env.MODE ?? 'full').toLowerCase(); // "full" | "update"
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 10);
const MAX_ITEMS = Number(process.env.MAX_ITEMS ?? 7000);
const ONLY_IDS = process.env.ONLY_IDS ? process.env.ONLY_IDS.split(',').map((s) => s.trim()) : null;

const DOWNLOAD_ICONS = process.env.DOWNLOAD_ICONS === 'true';
const FAST_ICONS = process.env.FAST_ICONS === 'true';
const SKIP_UNCHANGED = process.env.SKIP_UNCHANGED === 'true';

const CACHE_TTL_DAYS = Number(process.env.CACHE_TTL_DAYS ?? (MODE === 'update' ? 1 : 7));
const SLEEP_ON_429_MS = Number(process.env.SLEEP_ON_429_MS ?? 800);

/* ============================
   CONSTANTES
   ============================ */
const LIST_URL = 'https://bitjita.com/api/items';
const DETAIL_URL = (id) => `https://bitjita.com/api/items/${id}`;
const ICON_BASE = 'https://bitjita.com/';

const OUT_DIR = 'static';
const ICON_DIR = path.join(OUT_DIR, 'icons');
const ITEMS_PATH = path.join(OUT_DIR, 'items.json');
const RECIPES_PATH = path.join(OUT_DIR, 'recipes.json');
const RESOURCES_PATH = path.join(OUT_DIR, 'resources.json');

const CACHE_DIR = path.join('.cache', 'bitjita');
const FP_DIR = path.join(CACHE_DIR, 'fingerprints');

/* ============================
   VARIABLES GLOBALES
   ============================ */
const resourcesById = {};         // { [id]: { id, name, iconAssetName, tier, rarity, rarityStr } }
const pendingResourceIds = new Set(); // ids vus uniquement par chiffre sans meta
const craftableIds = new Set();   // ids des items craftables (pour ne pas les dupliquer côté resources)

/* ============================
   UTILITAIRES
   ============================ */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runPool(inputs, worker, concurrency = 8) {
  let i = 0, active = 0, results = [];
  return new Promise((resolve, reject) => {
    const next = () => {
      if (i >= inputs.length && active === 0) return resolve(Promise.all(results));
      while (active < concurrency && i < inputs.length) {
        const idx = i++;
        active++;
        const p = Promise.resolve(worker(inputs[idx], idx))
          .catch(reject)
          .finally(() => { active--; next(); });
        results.push(p);
      }
    };
    next();
  });
}

async function ensureDirs() {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(ICON_DIR, { recursive: true });
  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir(FP_DIR, { recursive: true });
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// essaie d'abord /items/:id puis /cargo/:id et retourne un objet uniforme
async function fetchItemOrCargoMeta(id) {
  const sid = String(id);
  // 1) items
  try {
    const j = await getJSON(`https://bitjita.com/api/items/${sid}`);
    const d = j?.item ?? j;
    if (d?.id != null) {
      return {
        kind: 'item',
        id: String(d.id),
        name: d.name ?? `Item #${sid}`,
        iconAssetName: d.iconAssetName ?? null,
        tier: typeof d.tier === 'number' ? d.tier : -1,
        rarity: typeof d.rarity === 'number' ? d.rarity : -1,
        rarityStr: d.rarityStr ?? null,
      };
    }
  } catch {}
  // 2) cargo
  try {
    const d = await getJSON(`https://bitjita.com/api/cargo/${sid}`);
    if (d?.id != null) {
      return {
        kind: 'cargo',
        id: String(d.id),
        name: d.name ?? `Item #${sid}`,
        iconAssetName: d.iconAssetName ?? null,
        tier: typeof d.tier === 'number' ? d.tier : -1,
        rarity: typeof d.rarity === 'number' ? d.rarity : -1,
        rarityStr: d.rarityStr ?? null,
      };
    }
  } catch {}

  return null;
}

/* ============================
   MAPPING SKILLS
   ============================ */
const SKILL_ID_NAME = {
  1: 'Carpentry',
  2: 'Forestry',
  3: 'Carpentry',
  4: 'Fishing',
  5: 'Mining',
  6: 'Smithing',
  7: 'Scholar',
  8: 'Leatherworking',
  9: 'Hunting',
  10: 'Weaving',
  11: 'Farming',
  12: 'Alchemy',
  13: 'Cooking',
  14: 'Masonry',
  15: 'Construction',
  16: 'Tailoring',
  17: 'Taming',
  18: 'Navigation',
  19: 'Merchanting'
};

const PREFERRED_RELATED = new Set([
  'Smithing', 'Carpentry', 'Leatherworking', 'Cooking', 'Alchemy', 'Tailoring',
  'Weaving', 'Masonry', 'Farming', 'Hunting', 'Forestry', 'Mining', 'Scholar', 'Taming', 'Fishing'
]);

function mostCommon(arr) {
  if (!arr?.length) return null;
  const m = new Map();
  for (const v of arr) m.set(v, (m.get(v) || 0) + 1);
  let best = null, bestN = -1;
  for (const [v, n] of m) if (n > bestN) { best = v; bestN = n; }
  return best;
}

/* ============================
   NORMALISATION RECETTES
   ============================ */
/** @typedef {{ item_id?: string|number, id?: string|number, quantity?: number, amount?: number, name?: string, iconAssetName?: string }} StackRow */
/** @param {unknown} arr */
function normStack(arr) {
  if (!Array.isArray(arr)) return [];
  return /** @type {StackRow[]} */(arr)
    .map((x) => ({
      itemId: String(x.item_id ?? x.id ?? ''),
      qty: Number(x.quantity ?? x.amount ?? 1),
      name: x.name ?? null,
      icon: x.iconAssetName ?? null
    }))
    .filter((x) => x.itemId);
}

function fingerprintRecipes(detail, id) {
  const crafts = Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes : [];
  const mine = crafts.filter(
    (r) =>
      Array.isArray(r.craftedItemStacks) &&
      r.craftedItemStacks.some((s) => String(s.item_id ?? s.id) === id)
  );
  const compact = mine.map((r) => ({
    out: Number(r.outputQuantity ?? 1),
    b: r.buildingName ?? null,
    ing: normStack(r.consumedItemStacks ?? r.consumedItems).map(i => [i.itemId, i.qty]).sort((a, b) => a[0].localeCompare(b[0]))
  })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify(compact);
}

/* ============================
   FETCH & CACHE
   ============================ */
async function readJsonIfFresh(file, ttlDays) {
  try {
    const st = await fs.promises.stat(file);
    const age = (Date.now() - st.mtimeMs) / (1000 * 60 * 60 * 24);
    if (age > ttlDays) return null;
    const buf = await fs.promises.readFile(file, 'utf-8');
    return JSON.parse(buf);
  } catch {
    return null;
  }
}

async function getItemDetailCached(id) {
  const f = path.join(CACHE_DIR, `${id}.json`);
  const fresh = await readJsonIfFresh(f, CACHE_TTL_DAYS);
  if (fresh) return fresh;

  let attempt = 0;
  while (true) {
    attempt++;
    const res = await fetch(DETAIL_URL(id));
    if (res.ok) {
      const j = await res.json();
      await fs.promises.writeFile(f, JSON.stringify(j));
      return j;
    }
    if (res.status === 429) {
      await sleep(SLEEP_ON_429_MS * attempt);
      continue;
    }
    if (res.status >= 500 && attempt <= 4) {
      await sleep(300 * attempt);
      continue;
    }
    throw new Error(`detail ${id} failed: ${res.status}`);
  }
}

/* ============================
   ICONES
   ============================ */
async function resolveIcon(raw, id) {
  if (!raw) return null;

  // --- Nettoyage de base ---
  let s = String(raw).trim();
  if (s.includes(':')) s = s.split(':')[0];
  s = s.replace(/^\/+|\/+$/g, '');
  s = s.replace(/\\/g, '/');

  // 1️⃣ "Other/GeneratedIcons/..." -> "GeneratedIcons/Other/..."
  s = s.replace(/(^|\/)Other\/GeneratedIcons\//i, '$1GeneratedIcons/Other/');

  // 2️⃣ "GeneratedIcons/Other/GeneratedIcons/..." -> "GeneratedIcons/..."
  s = s.replace(/GeneratedIcons\/Other\/GeneratedIcons\//gi, 'GeneratedIcons/');

  // 3️⃣ "GeneratedIcons/GeneratedIcons/..." -> "GeneratedIcons/..."
  s = s.replace(/GeneratedIcons\/GeneratedIcons\//gi, 'GeneratedIcons/');

  // 4️⃣ Enlever "Other/" sauf pour Buildings/ ou Cosmetics/
  s = s.replace(/^GeneratedIcons\/Other\/(?!Buildings\/|Cosmetics\/)/i, 'GeneratedIcons/');

  // 5️⃣ Préfixe si besoin
  if (!/^GeneratedIcons\//i.test(s)) {
    s = 'GeneratedIcons/' + s;
  }

  const baseUrl = `${ICON_BASE}${s}`;
  const webpUrl = `${baseUrl}.webp`;
  const pngUrl  = `${baseUrl}.png`;

  if (!DOWNLOAD_ICONS) {
    if (FAST_ICONS) return webpUrl;
    try {
      const headWebp = await fetch(webpUrl, { method: 'HEAD' });
      if (headWebp.ok) return webpUrl;
      const headPng = await fetch(pngUrl, { method: 'HEAD' });
      return headPng.ok ? pngUrl : webpUrl;
    } catch {
      return webpUrl;
    }
  }

  const localWebp = path.join(ICON_DIR, `${s}.webp`);
  const localPng  = path.join(ICON_DIR, `${s}.png`);
  await mkdir(path.dirname(localWebp), { recursive: true });

  if (fs.existsSync(localWebp)) return `/icons/${s}.webp`;
  if (fs.existsSync(localPng))  return `/icons/${s}.png`;

  let buf = null, ext = 'webp';
  let res = await fetch(webpUrl);
  if (res.ok) {
    buf = await res.arrayBuffer(); ext = 'webp';
  } else {
    const resPng = await fetch(pngUrl);
    if (resPng.ok) { buf = await resPng.arrayBuffer(); ext = 'png'; }
  }

  if (buf) {
    const outPath = (ext === 'webp') ? localWebp : localPng;
    await fs.promises.writeFile(outPath, Buffer.from(buf));
    console.log(`🖼️  [${id}] Saved icon → ${outPath}`);
    return `/icons/${s}.${ext}`;
  } else {
    console.warn(`⚠️  [${id}] Icon not found: ${webpUrl} (and .png)`);
    return webpUrl;
  }
}

// Version "sans download" pour transformer vite fait un chemin API en URL affichable
function fixRemoteIconUrl(raw) {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  let s = String(raw).trim();
  if (s.includes(':')) s = s.split(':')[0];
  s = s.replace(/^\/+|\/+$/g, '');
  s = s.replace(/\\/g, '/');
  s = s.replace(/(^|\/)Other\/GeneratedIcons\//i, '$1GeneratedIcons/Other/');
  s = s.replace(/GeneratedIcons\/Other\/GeneratedIcons\//gi, 'GeneratedIcons/');
  s = s.replace(/GeneratedIcons\/GeneratedIcons\//gi, 'GeneratedIcons/');
  s = s.replace(/^GeneratedIcons\/Other\/(?!Buildings\/|Cosmetics\/)/i, 'GeneratedIcons/');
  if (!/^GeneratedIcons\//i.test(s)) s = 'GeneratedIcons/' + s;

  return `${ICON_BASE}${s}.webp`;
}

/* ============================
   COLLECTE DES RESSOURCES DE BASE
   ============================ */
function registerResourceLite(entry) {
  // entrée riche issue de r.consumedItems : { id, name, iconAssetName, ... }
  const rid = String(entry?.id ?? '');
  if (!rid || craftableIds.has(rid)) return;   // ne pas dupliquer les craftables
  if (resourcesById[rid]) return;              // garder la 1ère version

  resourcesById[rid] = {
    id: rid,
    name: entry.name || 'Unknown',
    iconAssetName: fixRemoteIconUrl(entry.iconAssetName || ''),
    tier: typeof entry.tier === 'number' ? entry.tier : -1,
    rarity: typeof entry.rarity === 'number' ? entry.rarity : -1,
    rarityStr: entry.rarityStr ?? null
  };
}

function queueResourceId(idMaybe) {
  const rid = String(idMaybe ?? '');
  if (!rid || craftableIds.has(rid)) return;
  if (!resourcesById[rid]) pendingResourceIds.add(rid);
}

async function hydratePendingResources() {
  if (pendingResourceIds.size === 0) return;
  const ids = Array.from(pendingResourceIds);
  pendingResourceIds.clear();

  await runPool(
    ids,
    async (rid) => {
      try {
        const meta = await fetchItemOrCargoMeta(rid);
        if (!meta) return;

        const prev = resourcesById[rid] || {};
        // si on a déjà téléchargé localement (/icons/...), ne refais pas
        const icon =
          prev.iconAssetName && String(prev.iconAssetName).startsWith('/icons/')
            ? prev.iconAssetName
            : await resolveIcon(meta.iconAssetName || prev.iconAssetName || '', meta.id);

        resourcesById[meta.id] = {
          id: meta.id,
          name: meta.name || prev.name || 'Unknown',
          iconAssetName: icon,
          tier: typeof meta.tier === 'number' ? meta.tier : (typeof prev.tier === 'number' ? prev.tier : -1),
          rarity: typeof meta.rarity === 'number' ? meta.rarity : (typeof prev.rarity === 'number' ? prev.rarity : -1),
          rarityStr: meta.rarityStr ?? prev.rarityStr ?? null,
        };

        // si la clé normalisée diffère (ex: tu avais "4295317295"), on peut nettoyer l’ancienne entrée
        if (resourcesById[rid] && rid !== meta.id) {
          delete resourcesById[rid];
        }
      } catch {
        // silencieux : on gardera la version "lite" si on en a une
      }
    },
    Math.min(CONCURRENCY, 8)
  );
}


/* ============================
   MAIN
   ============================ */
async function main() {
  await ensureDirs();

  // En mode update, on réutilise si fingerprint identique
  let oldRecipesByItemId = {}, oldItems = [];
  if (MODE === 'update') {
    try {
      const prevR = JSON.parse(await fs.promises.readFile(RECIPES_PATH, 'utf-8'));
      oldRecipesByItemId = prevR?.recipesByItemId ?? {};
    } catch {}
    try {
      const prevI = JSON.parse(await fs.promises.readFile(ITEMS_PATH, 'utf-8'));
      oldItems = Array.isArray(prevI) ? prevI : (prevI.items ?? []);
    } catch {}
  }

  console.log(`➡️  Fetching item list... (mode=${MODE})`);
  const listRes = await fetch(LIST_URL);
  if (!listRes.ok) throw new Error(`List fetch failed: ${listRes.status}`);
  const listJson = await listRes.json();
  const items = Array.isArray(listJson) ? listJson : (listJson.items ?? []);
  console.log(`📦 ${items.length} items total (limit ${MAX_ITEMS}, concurrency=${CONCURRENCY})`);

  const pool = ONLY_IDS ? items.filter(it => ONLY_IDS.includes(String(it.id))) : items;

  const recipesByItemId = {};
  const processedItems = [];

  let processed = 0, keptUnchanged = 0, changed = 0, skippedNonCraft = 0;

  await runPool(pool.slice(0, MAX_ITEMS), async (it) => {
    if (!it?.id) return;
    const id = String(it.id);

    try {
      const detail = await getItemDetailCached(id);

      // On ne garde que les items qui ont AU MOINS une recette craftable produisant cet item
      const crafts = Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes : [];
      const mine = crafts.filter(
        (r) =>
          Array.isArray(r.craftedItemStacks) &&
          r.craftedItemStacks.some((s) => String(s.item_id ?? s.id) === id)
      );
      if (mine.length === 0) { skippedNonCraft++; return; }

      // Fingerprint pour short-circuit en update
      const fp = fingerprintRecipes(detail, id);
      const fpFile = path.join(FP_DIR, `${id}.txt`);
      let oldFp = null;
      try { oldFp = await fs.promises.readFile(fpFile, 'utf-8'); } catch {}

      const isUnchanged = (MODE === 'update' && SKIP_UNCHANGED && oldFp && oldFp === fp);
      if (isUnchanged) {
        const oldItem = oldItems.find(x => String(x.id) === id);
        const oldRecipes = oldRecipesByItemId[id];
        if (oldItem && oldRecipes) {
          processedItems.push(oldItem);
          recipesByItemId[id] = oldRecipes;
          keptUnchanged++;
          return;
        }
      } else {
        await fs.promises.writeFile(fpFile, fp, 'utf-8');
        if (MODE === 'update') changed++;
      }

      // Skills (depuis levelRequirements), fallback relatedSkills
      const recipeSkillNames = [];
      for (const r of mine) {
        const lvls = Array.isArray(r.levelRequirements) ? r.levelRequirements : [];
        for (const lr of lvls) {
          const nm = lr?.skill?.name || SKILL_ID_NAME[Number(lr?.skill_id)] || null;
          if (nm) recipeSkillNames.push(nm);
        }
      }
      let mainSkill = mostCommon(recipeSkillNames);
      if (!mainSkill) {
        const related = Array.isArray(detail.relatedSkills) ? detail.relatedSkills : [];
        mainSkill =
          related.find((s) => s?.name && PREFERRED_RELATED.has(s.name))?.name ||
          related[0]?.name ||
          'Misc';
      }
      const skills = Array.from(new Set(
        recipeSkillNames.length
          ? recipeSkillNames
          : (Array.isArray(detail.relatedSkills) ? detail.relatedSkills.map((s) => s.name) : [])
      ));

      // Icône
      const icon = await resolveIcon(detail.item?.iconAssetName ?? it.iconAssetName, id);

      // Enregistre l'item craftable
      processedItems.push({
        id,
        name: detail.item?.name ?? it.name ?? 'Unknown',
        tier: detail.item?.tier ?? it.tier ?? '',
        tag: detail.item?.tag ?? it.tag ?? '',
        rarity: Number(detail.item?.rarity ?? it.rarity ?? -1),
        rarityStr: detail.item?.rarityStr ?? it.rarityStr ?? null,
        skills,
        mainSkill,
        iconAssetName: icon
      });

      craftableIds.add(id);

      // Collecte des ressources de base référencées par ces recettes
      for (const r of mine) {
        const rich = Array.isArray(r.consumedItems) ? r.consumedItems : [];
        for (const ci of rich) registerResourceLite(ci);
        const stacks = normStack(r.consumedItemStacks ?? r.consumedItems);
        for (const s of stacks) if (!resourcesById[s.itemId]) queueResourceId(s.itemId);
      }

      // Recettes normalisées
      recipesByItemId[id] = mine
        .map((r) => ({
          output_min: Number(r.outputQuantity ?? 1),
          output_max: Number(r.outputQuantity ?? 1),
          ingredients: normStack(r.consumedItemStacks ?? r.consumedItems),
          building: r.buildingName ?? null
        }))
        .filter((x) => x.ingredients.length > 0);

      processed++;
      if (processed % 25 === 0) {
        console.log(`… processed ${processed}/${Math.min(pool.length, MAX_ITEMS)} (kept=${keptUnchanged}, changed=${changed})`);
      }
    } catch (err) {
      console.warn(`⚠️  Error ${id}:`, err);
    }
  }, CONCURRENCY);

  // Hydrate les ids de ressources vus sans meta (nom/icône)
  await hydratePendingResources();

  // Écritures
  await writeFile(ITEMS_PATH, JSON.stringify({ items: processedItems }, null, 2));
  await writeFile(RECIPES_PATH, JSON.stringify({ recipesByItemId }, null, 2));
  await writeFile(RESOURCES_PATH, JSON.stringify({ resourcesById }, null, 2));

  console.log(`✅ Done. craftable=${processedItems.length}, non-craft skipped=${skippedNonCraft}, unchanged kept=${keptUnchanged}, changed=${changed}`);
}

/* run */
main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});