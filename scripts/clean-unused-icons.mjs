import fs from "fs";
import path from "path";

const ICON_DIR = "static/icons";
const ITEMS_PATH = "static/items.json";

async function main() {
  if (!fs.existsSync(ITEMS_PATH)) {
    console.error("❌ items.json not found.");
    process.exit(1);
  }

  const items = JSON.parse(fs.readFileSync(ITEMS_PATH, "utf-8"));
  const used = new Set();

  for (const it of items.items ?? []) {
    if (it.iconAssetName && it.iconAssetName.startsWith("/icons/")) {
      used.add(it.iconAssetName.replace(/^\/icons\//, ""));
    }
  }

  let removed = 0;
  async function walk(dir) {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else if (e.isFile() && /\.(png|webp)$/i.test(e.name)) {
        const rel = path.relative(ICON_DIR, full).replace(/\\/g, "/");
        if (!used.has(rel)) {
          await fs.promises.unlink(full);
          console.log("🗑️  removed:", rel);
          removed++;
        }
      }
    }
  }

  await walk(ICON_DIR);
  console.log(`✅ Done. ${removed} unused icons removed.`);
}

main().catch((err) => {
  console.error("❌ Error:", err);
});
