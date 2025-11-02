// @ts-nocheck
import { writeFile, mkdir } from 'fs/promises';
import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';

/* ============================
   CONFIG (identique aux autres scripts)
   ============================ */
const MODE = (process.env.MODE ?? 'full').toLowerCase(); // "full" | "update"
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 10);
const MAX_BUILDINGS = Number(process.env.MAX_BUILDINGS ?? 10000); // on ne filtre rien
const ONLY_IDS = process.env.ONLY_IDS ? process.env.ONLY_IDS.split(',').map((s) => s.trim()) : null;

const DOWNLOAD_ICONS = process.env.DOWNLOAD_ICONS === 'true';
const FAST_ICONS = process.env.FAST_ICONS === 'true';
const SKIP_UNCHANGED = process.env.SKIP_UNCHANGED === 'true';

const CACHE_TTL_DAYS = Number(process.env.CACHE_TTL_DAYS ?? (MODE === 'update' ? 1 : 7));
const SLEEP_ON_429_MS = Number(process.env.SLEEP_ON_429_MS ?? 800);

/* ============================
   CONSTANTES
   ============================ */
// Liste des buildings
const LIST_URL = 'https://bitjita.com/api/buildings';
// Détail
const DETAIL_URL = (id) => `https://bitjita.com/api/buildings/${id}`;

const ICON_BASE = 'https://bitjita.com/';

const OUT_DIR = 'static';
const ICON_DIR = path.join(OUT_DIR, 'icons');

// FICHIERS SORTIE DÉDIÉS BUILDINGS
const BUILDINGS_PATH = path.join(OUT_DIR, 'buildings.json');
const BUILDING_RECIPES_PATH = path.join(OUT_DIR, 'building-recipes.json');
const BUILDING_RESOURCES_PATH = path.join(OUT_DIR, 'building-resources.json');

const CACHE_DIR = path.join('.cache', 'bitjita');
const FP_DIR = path.join(CACHE_DIR, 'fingerprints_buildings');

/* ============================
   GLOBALS
   ============================ */
const resourcesById = {};       // ressources (ingrédients) rencontrées dans les recettes liées aux buildings
const pendingResourceIds = new Set();

/* ============================
   UTILS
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

/* ============================
   CACHE
   ============================ */
async function readJsonIfFresh(file, ttlDays) {
  try {
    const st = await fs.promises.stat(file);
    const age = (Date.now() - st.mtimeMs) / (1000 * 60 * 60 * 24);
    if (age > ttlDays) return null;
    const buf = await fs.promises.readFile(file, 'utf-8');
    return JSON.parse(buf);
  } catch { return null; }
}

async function getBuildingDetailCached(id) {
  const f = path.join(CACHE_DIR, `building_${id}.json`);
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
    if (res.status === 429) { await sleep(SLEEP_ON_429_MS * attempt); continue; }
    if (res.status >= 500 && attempt <= 4) { await sleep(300 * attempt); continue; }
    throw new Error(`building detail ${id} failed: ${res.status}`);
  }
}

/* ============================
   ICONES (mêmes normalisations que tes scripts)
   ============================ */
function normalizeIconPath(raw) {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  let s = String(raw).trim();
  if (s.includes(':')) s = s.split(':')[0];
  s = s.replace(/^\/+|\/+$/g, '');
  s = s.replace(/\\/g, '/');

  // Harmonisation
  s = s.replace(/(^|\/)Other\/GeneratedIcons\//i, '$1GeneratedIcons/Other/');
  s = s.replace(/GeneratedIcons\/Other\/GeneratedIcons\//gi, 'GeneratedIcons/');
  s = s.replace(/GeneratedIcons\/GeneratedIcons\//gi, 'GeneratedIcons/');
  s = s.replace(/^GeneratedIcons\/Other\/(?!Buildings\/|Cosmetics\/)/i, 'GeneratedIcons/');
  if (!/^GeneratedIcons\//i.test(s)) s = 'GeneratedIcons/' + s;

  return s;
}

function fixRemoteIconUrl(raw) {
  const s = normalizeIconPath(raw);
  if (!s) return null;
  return `${ICON_BASE}${s}.webp`;
}

async function resolveIcon(raw, id) {
  const s = normalizeIconPath(raw);
  if (!s) return null;

  const webpUrl = `${ICON_BASE}${s}.webp`;
  const pngUrl  = `${ICON_BASE}${s}.png`;

  if (!DOWNLOAD_ICONS) {
    if (FAST_ICONS) return webpUrl;
    try {
      const headWebp = await fetch(webpUrl, { method: 'HEAD' });
      if (headWebp.ok) return webpUrl;
      const headPng = await fetch(pngUrl, { method: 'HEAD' });
      return headPng.ok ? pngUrl : webpUrl;
    } catch { return webpUrl; }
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
    console.log(`🖼️  [building ${id}] Saved icon → ${outPath}`);
    return `/icons/${s}.${ext}`;
  } else {
    console.warn(`⚠️  [building ${id}] Icon not found: ${webpUrl} (and .png)`);
    return webpUrl;
  }
}

/* ============================
   NORMALISATION RECETTES
   ============================ */
function normStack(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map((x) => ({
    itemId: String(x.item_id ?? x.id ?? ''),
    qty: Number(x.quantity ?? x.amount ?? 1),
    name: x.name ?? null,
    icon: x.iconAssetName ?? null
  })).filter((x) => x.itemId);
}

// Fingerprint inclut maintenant aussi la constructionRecipe
function fingerprintBuildingRecipes(detail) {
  const bname = (detail?.building?.name || detail?.name || null);

  const crafts = Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes
               : Array.isArray(detail?.recipes) ? detail.recipes
               : [];

  const craftCompact = crafts.map((r) => ({
    kind: 'crafting',
    out: Number(r.outputQuantity ?? 1),
    b: r.buildingName ?? bname,
    ing: normStack(r.consumedItemStacks ?? r.consumedItems)
          .map(i => [i.itemId, i.qty])
          .sort((a,b)=>a[0].localeCompare(b[0])),
    crafted: normStack(r.craftedItemStacks ?? r.craftedItems)
          .map(i => [i.itemId, i.qty])
          .sort((a,b)=>a[0].localeCompare(b[0]))
  }));

  const cr = detail?.constructionRecipe || null;
  const consCompact = cr ? [{
    kind: 'construction',
    name: cr.name ?? bname ?? null,
    time: Number(cr.timeRequirement ?? 0),
    stamina: Number(cr.staminaRequirement ?? 0),
    lvl: Array.isArray(cr.levelRequirements) ? cr.levelRequirements.map(l => [Number(l.level ?? 0), Number(l.skill_id ?? -1)]) : [],
    tool: Array.isArray(cr.toolRequirements) ? cr.toolRequirements.map(t => [Number(t.level ?? 0), Number(t.tool_type ?? -1), Number(t.power ?? 0)]) : [],
    ing: normStack(cr.consumedItemStacks).map(i => [i.itemId, i.qty]).sort((a,b)=>a[0].localeCompare(b[0]))
  }] : [];

  const compact = [...craftCompact, ...consCompact].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify(compact);
}

/* ============================
   RESSOURCES (ingrédients) LIÉES AUX BUILDINGS
   ============================ */
function registerResourceLite(entry) {
  const rid = String(entry?.id ?? '');
  if (!rid) return;
  if (resourcesById[rid]) return;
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
  if (!rid || resourcesById[rid]) return;
  pendingResourceIds.add(rid);
}

// Hydratation minimale via /items/:id puis /cargo/:id (réutilisation logique)
async function fetchItemOrCargoMeta(id) {
  const sid = String(id);
  // items
  try {
    const r1 = await fetch(`https://bitjita.com/api/items/${sid}`);
    if (r1.ok) {
      const j = await r1.json();
      const d = j?.item ?? j;
      if (d?.id != null) {
        return {
          id: String(d.id), name: d.name ?? `Item #${sid}`,
          iconAssetName: d.iconAssetName ?? null,
          tier: typeof d.tier === 'number' ? d.tier : -1,
          rarity: typeof d.rarity === 'number' ? d.rarity : -1,
          rarityStr: d.rarityStr ?? null,
        };
      }
    }
  } catch {}
  // cargo
  try {
    const r2 = await fetch(`https://bitjita.com/api/cargo/${sid}`);
    if (r2.ok) {
      const d = await r2.json();
      if (d?.id != null) {
        return {
          id: String(d.id), name: d.name ?? `Cargo #${sid}`,
          iconAssetName: d.iconAssetName ?? null,
          tier: typeof d.tier === 'number' ? d.tier : -1,
          rarity: typeof d.rarity === 'number' ? d.rarity : -1,
          rarityStr: d.rarityStr ?? null,
        };
      }
    }
  } catch {}
  return null;
}

async function hydratePendingResources() {
  if (pendingResourceIds.size === 0) return;
  const ids = Array.from(pendingResourceIds);
  pendingResourceIds.clear();

  await runPool(ids, async (rid) => {
    try {
      const meta = await fetchItemOrCargoMeta(rid);
      if (!meta) return;

      const prev = resourcesById[rid] || {};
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
      if (resourcesById[rid] && rid !== meta.id) delete resourcesById[rid];
    } catch {}
  }, Math.min(CONCURRENCY, 8));
}

/* ============================
   NORMALISATION CONSTRUCTION RECIPE
   ============================ */
function normalizeConstructionRecipe(cr, buildingName) {
  if (!cr) return null;
  return {
    kind: 'construction',
    recipe_id: String(cr.id ?? ''),
    name: cr.name ?? buildingName ?? null,
    building: buildingName ?? null,
    output_min: 1,
    output_max: 1,
    timeRequirement: Number(cr.timeRequirement ?? 0),
    staminaRequirement: Number(cr.staminaRequirement ?? 0),
    levelRequirements: Array.isArray(cr.levelRequirements) ? cr.levelRequirements : [],
    toolRequirements: Array.isArray(cr.toolRequirements) ? cr.toolRequirements : [],
    ingredients: normStack(cr.consumedItemStacks ?? []),
    crafted: [] // construction doesn't output items here
  };
}

/* ============================
   MAIN
   ============================ */
async function main() {
  await ensureDirs();

  // MODE=update : réutiliser si fingerprint identique
  let oldBuildingRecipesById = {}, oldBuildings = [];
  if (MODE === 'update') {
    try {
      const prevR = JSON.parse(await fs.promises.readFile(BUILDING_RECIPES_PATH, 'utf-8'));
      oldBuildingRecipesById = prevR?.recipesByBuildingId ?? {};
    } catch {}
    try {
      const prevB = JSON.parse(await fs.promises.readFile(BUILDINGS_PATH, 'utf-8'));
      oldBuildings = Array.isArray(prevB) ? prevB : (prevB.buildings ?? []);
    } catch {}
  }

  console.log(`➡️  Fetching building list... (mode=${MODE})`);
  const listRes = await fetch(LIST_URL);
  if (!listRes.ok) throw new Error(`Building list fetch failed: ${listRes.status}`);
  const listJson = await listRes.json();
  // l’API peut renvoyer un tableau ou un objet avec "buildings" ou "items"
  const buildingsList = Array.isArray(listJson) ? listJson : (listJson.buildings ?? listJson.items ?? []);
  console.log(`🏗️  ${buildingsList.length} buildings (limit ${MAX_BUILDINGS}, concurrency=${CONCURRENCY})`);

  const pool = ONLY_IDS ? buildingsList.filter(b => ONLY_IDS.includes(String(b.id))) : buildingsList;

  const buildingsOut = [];
  const recipesByBuildingId = {};
  let processed = 0, keptUnchanged = 0, changed = 0;

  await runPool(pool.slice(0, MAX_BUILDINGS), async (b) => {
    if (!b?.id) return;
    const id = String(b.id);

    try {
      const detail = await getBuildingDetailCached(id);
      // selon l’API, c’est peut-être { building: {...}, constructionRecipe: {...} } ou directement {...}
      const building = detail?.building ?? detail ?? {};
      const buildingName = building?.name ?? b?.name ?? null;

      // fingerprint des recettes liées à ce building (incluant constructionRecipe)
      const fp = fingerprintBuildingRecipes(detail);
      const fpFile = path.join(FP_DIR, `${id}.txt`);
      let oldFp = null;
      try { oldFp = await fs.promises.readFile(fpFile, 'utf-8'); } catch {}

      const isUnchanged = (MODE === 'update' && SKIP_UNCHANGED && oldFp && oldFp === fp);
      if (isUnchanged) {
        const oldBuilding = oldBuildings.find(x => String(x.id) === id);
        const oldRecipes = oldBuildingRecipesById[id];
        if (oldBuilding && oldRecipes) {
          buildingsOut.push(oldBuilding);
          recipesByBuildingId[id] = oldRecipes;
          keptUnchanged++;
          return;
        }
      } else {
        await fs.promises.writeFile(fpFile, fp, 'utf-8');
        if (MODE === 'update') changed++;
      }

      // icône éventuelle
      const icon = await resolveIcon(building.iconAssetName ?? b.iconAssetName, id);

      // on pousse TEL QUEL (aucun filtre). On garde quelques champs utiles si présents.
      const buildingOut = {
        id,
        name: buildingName ?? `Building #${id}`,
        category: building.category ?? b?.category ?? null,
        type: building.type ?? b?.type ?? null,
        tier: typeof building.tier === 'number' ? building.tier : (typeof b?.tier === 'number' ? b.tier : -1),
        rarity: typeof building.rarity === 'number' ? building.rarity : (typeof b?.rarity === 'number' ? b.rarity : -1),
        rarityStr: building.rarityStr ?? b?.rarityStr ?? null,
        tag: building.tag ?? b?.tag ?? '',
        iconAssetName: icon
      };
      buildingsOut.push(buildingOut);

      // recettes normalisées (aucun filtre) — crafting + construction
      const craftList = Array.isArray(building.craftingRecipes) ? building.craftingRecipes
                      : Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes
                      : Array.isArray(building.recipes) ? building.recipes
                      : [];
      const craftingNormalized = craftList.map((r) => ({
        kind: 'crafting',
        output_min: Number(r.outputQuantity ?? 1),
        output_max: Number(r.outputQuantity ?? 1),
        ingredients: normStack(r.consumedItemStacks ?? r.consumedItems),
        building: r.buildingName ?? buildingOut.name ?? null,
        crafted: normStack(r.craftedItemStacks ?? r.craftedItems)
      }));

      const construction = normalizeConstructionRecipe(detail?.constructionRecipe, buildingOut.name);
      const normalized = construction ? [...craftingNormalized, construction] : craftingNormalized;

      recipesByBuildingId[id] = normalized;

      // collecte des ressources (ingrédients) — inclut aussi la construction
      for (const r of normalized) {
        for (const s of r.ingredients) {
          if (s.name || s.icon) {
            registerResourceLite({ id: s.itemId, name: s.name, iconAssetName: s.icon });
          } else {
            queueResourceId(s.itemId);
          }
        }
      }

      processed++;
      if (processed % 25 === 0) {
        console.log(`… processed ${processed}/${Math.min(pool.length, MAX_BUILDINGS)} (kept=${keptUnchanged}, changed=${changed})`);
      }
    } catch (err) {
      console.warn(`⚠️  Building ${id} error:`, err?.message ?? err);
    }
  }, CONCURRENCY);

  // hydrater noms/icônes des ressources vues seulement par ID
  await hydratePendingResources();

  // Écritures DÉDIÉES buildings
  await writeFile(BUILDINGS_PATH, JSON.stringify({ buildings: buildingsOut }, null, 2));
  await writeFile(BUILDING_RECIPES_PATH, JSON.stringify({ recipesByBuildingId }, null, 2));
  await writeFile(BUILDING_RESOURCES_PATH, JSON.stringify({ resourcesById }, null, 2));

  console.log(`✅ Done buildings. total=${buildingsOut.length}, kept=${keptUnchanged}, changed=${changed}`);
}

/* run */
main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});