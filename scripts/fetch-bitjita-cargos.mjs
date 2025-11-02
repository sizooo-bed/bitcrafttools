// @ts-nocheck
import { writeFile, mkdir } from 'fs/promises';
import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';

/* ============================
   CONFIG (mêmes ENV que ton script items)
   ============================ */
const MODE = (process.env.MODE ?? 'full').toLowerCase(); // "full" | "update"
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 10);
const MAX_CARGOS = Number(process.env.MAX_CARGOS ?? 10000); // grand par défaut, on ne filtre rien
const ONLY_IDS = process.env.ONLY_IDS ? process.env.ONLY_IDS.split(',').map((s) => s.trim()) : null;

const DOWNLOAD_ICONS = process.env.DOWNLOAD_ICONS === 'true';
const FAST_ICONS = process.env.FAST_ICONS === 'true';
const SKIP_UNCHANGED = process.env.SKIP_UNCHANGED === 'true';

const CACHE_TTL_DAYS = Number(process.env.CACHE_TTL_DAYS ?? (MODE === 'update' ? 1 : 7));
const SLEEP_ON_429_MS = Number(process.env.SLEEP_ON_429_MS ?? 800);

/* ============================
   CONSTANTES
   ============================ */
const LIST_URL = 'https://bitjita.com/api/cargo';          // liste des cargos
const DETAIL_URL = (id) => `https://bitjita.com/api/cargo/${id}`; // détail d’un cargo
const ICON_BASE = 'https://bitjita.com/';

const OUT_DIR = 'static';
const ICON_DIR = path.join(OUT_DIR, 'icons');

// 👉 fichiers DÉDIÉS cargo (on ne touche pas aux fichiers items)
const CARGOS_PATH = path.join(OUT_DIR, 'cargos.json');
const CARGO_RECIPES_PATH = path.join(OUT_DIR, 'cargo-recipes.json');
const CARGO_RESOURCES_PATH = path.join(OUT_DIR, 'cargo-resources.json');

const CACHE_DIR = path.join('.cache', 'bitjita');
const FP_DIR = path.join(CACHE_DIR, 'fingerprints_cargo');

/* ============================
   GLOBALS
   ============================ */
const resourcesById = {};       // ressources (ingrédients) rencontrées dans les recettes de cargos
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

async function getCargoDetailCached(id) {
  const f = path.join(CACHE_DIR, `cargo_${id}.json`);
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
    throw new Error(`cargo detail ${id} failed: ${res.status}`);
  }
}

/* ============================
   ICONES
   ============================ */
function normalizeIconPath(raw) {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  let s = String(raw).trim();
  if (s.includes(':')) s = s.split(':')[0];
  s = s.replace(/^\/+|\/+$/g, '');
  s = s.replace(/\\/g, '/');

  // Harmonisation comme ton script items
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
    console.log(`🖼️  [cargo ${id}] Saved icon → ${outPath}`);
    return `/icons/${s}.${ext}`;
  } else {
    console.warn(`⚠️  [cargo ${id}] Icon not found: ${webpUrl} (and .png)`);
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

// Empreinte compacte des recettes d’un cargo (pour MODE=update)
function fingerprintCargoRecipes(detail) {
  const crafts = Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes : [];
  const compact = crafts.map((r) => ({
    out: Number(r.outputQuantity ?? 1),
    b: r.buildingName ?? null,
    ing: normStack(r.consumedItemStacks ?? r.consumedItems)
          .map(i => [i.itemId, i.qty])
          .sort((a,b)=>a[0].localeCompare(b[0]))
  })).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify(compact);
}

/* ============================
   RESSOURCES (ingrédients) DES CARGOS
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

// Hydratation minimale via /items/:id puis /cargo/:id (comme ton script items)
async function fetchItemOrCargoMeta(id) {
  const sid = String(id);
  try {
    const j = await getJSON(`https://bitjita.com/api/items/${sid}`);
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
  } catch {}
  try {
    const d = await getJSON(`https://bitjita.com/api/cargo/${sid}`);
    if (d?.id != null) {
      return {
        id: String(d.id), name: d.name ?? `Cargo #${sid}`,
        iconAssetName: d.iconAssetName ?? null,
        tier: typeof d.tier === 'number' ? d.tier : -1,
        rarity: typeof d.rarity === 'number' ? d.rarity : -1,
        rarityStr: d.rarityStr ?? null,
      };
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

      // si déjà une icône locale, on garde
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
   MAIN
   ============================ */
async function main() {
  await ensureDirs();

  // MODE=update : réutilisation si fingerprint identique
  let oldCargoRecipesById = {}, oldCargos = [];
  if (MODE === 'update') {
    try {
      const prevR = JSON.parse(await fs.promises.readFile(CARGO_RECIPES_PATH, 'utf-8'));
      oldCargoRecipesById = prevR?.recipesByCargoId ?? {};
    } catch {}
    try {
      const prevC = JSON.parse(await fs.promises.readFile(CARGOS_PATH, 'utf-8'));
      oldCargos = Array.isArray(prevC) ? prevC : (prevC.cargos ?? []);
    } catch {}
  }

  console.log(`➡️  Fetching cargo list... (mode=${MODE})`);
  const listRes = await fetch(LIST_URL);
  if (!listRes.ok) throw new Error(`Cargo list fetch failed: ${listRes.status}`);
  const listJson = await listRes.json();
  const cargosList = Array.isArray(listJson) ? listJson : (listJson.cargos ?? listJson.items ?? []);
  console.log(`📦 ${cargosList.length} cargos total (limit ${MAX_CARGOS}, concurrency=${CONCURRENCY})`);

  const pool = ONLY_IDS ? cargosList.filter(c => ONLY_IDS.includes(String(c.id))) : cargosList;

  const cargosOut = [];
  const recipesByCargoId = {};
  let processed = 0, keptUnchanged = 0, changed = 0;

  await runPool(pool.slice(0, MAX_CARGOS), async (c) => {
    if (!c?.id) return;
    const id = String(c.id);

    try {
      const detail = await getCargoDetailCached(id);
      // l’API peut renvoyer { cargo: {...} } ou directement {...}
      const cargo = detail?.cargo ?? detail ?? {};

      // fingerprint des recettes du cargo (pas de filtre : on prend tout)
      const fp = fingerprintCargoRecipes(detail);
      const fpFile = path.join(FP_DIR, `${id}.txt`);
      let oldFp = null;
      try { oldFp = await fs.promises.readFile(fpFile, 'utf-8'); } catch {}

      const isUnchanged = (MODE === 'update' && SKIP_UNCHANGED && oldFp && oldFp === fp);
      if (isUnchanged) {
        const oldCargo = oldCargos.find(x => String(x.id) === id);
        const oldRecipes = oldCargoRecipesById[id];
        if (oldCargo && oldRecipes) {
          cargosOut.push(oldCargo);
          recipesByCargoId[id] = oldRecipes;
          keptUnchanged++;
          return;
        }
      } else {
        await fs.promises.writeFile(fpFile, fp, 'utf-8');
        if (MODE === 'update') changed++;
      }

      // icône
      const icon = await resolveIcon(cargo.iconAssetName ?? c.iconAssetName, id);

      // on pousse TEL QUEL (aucun filtre)
      const cargoOut = {
        id,
        name: cargo.name ?? c.name ?? `Cargo #${id}`,
        tier: cargo.tier ?? c.tier ?? -1,
        rarity: Number(cargo.rarity ?? c.rarity ?? -1),
        rarityStr: cargo.rarityStr ?? c.rarityStr ?? null,
        tag: cargo.tag ?? c.tag ?? '',
        iconAssetName: icon
      };
      cargosOut.push(cargoOut);

      // recettes normalisées (sans filtre)
      const crafts = Array.isArray(cargo.craftingRecipes) ? cargo.craftingRecipes : (Array.isArray(detail?.craftingRecipes) ? detail.craftingRecipes : []);
      const normalized = crafts.map((r) => ({
        output_min: Number(r.outputQuantity ?? 1),
        output_max: Number(r.outputQuantity ?? 1),
        ingredients: normStack(r.consumedItemStacks ?? r.consumedItems),
        building: r.buildingName ?? null,
        // on garde aussi ce qui pourrait être utile si présent
        crafted: normStack(r.craftedItemStacks ?? r.craftedItems)
      }));

      recipesByCargoId[id] = normalized;

      // collecte des ressources (ingrédients)
      for (const r of normalized) {
        for (const s of r.ingredients) {
          // si on a un nom/icon dans le stack → lite
          if (s.name || s.icon) {
            registerResourceLite({ id: s.itemId, name: s.name, iconAssetName: s.icon });
          } else {
            queueResourceId(s.itemId);
          }
        }
      }

      processed++;
      if (processed % 25 === 0) {
        console.log(`… processed ${processed}/${Math.min(pool.length, MAX_CARGOS)} (kept=${keptUnchanged}, changed=${changed})`);
      }
    } catch (err) {
      console.warn(`⚠️  Cargo ${id} error:`, err?.message ?? err);
    }
  }, CONCURRENCY);

  // hydrate les ressources rencontrées (nom + icône)
  await hydratePendingResources();

  // Écritures fichiers DÉDIÉS cargos
  await writeFile(CARGOS_PATH, JSON.stringify({ cargos: cargosOut }, null, 2));
  await writeFile(CARGO_RECIPES_PATH, JSON.stringify({ recipesByCargoId }, null, 2));
  await writeFile(CARGO_RESOURCES_PATH, JSON.stringify({ resourcesById }, null, 2));

  console.log(`✅ Done cargos. total=${cargosOut.length}, kept=${keptUnchanged}, changed=${changed}`);
}

/* run */
main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});