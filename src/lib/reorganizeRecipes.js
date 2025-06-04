// @ts-nocheck
import fs from 'fs';

// Restore recipes.json from backup if empty
const recipesPath = 'src/lib/recipes.json';
const backupPath = 'src/lib/recipes-backup.json';
const recipesContent = fs.readFileSync(recipesPath, 'utf-8').trim();
if (!recipesContent || recipesContent === '{}' || recipesContent === '[]') {
  fs.copyFileSync(backupPath, recipesPath);
  console.log('recipes.json was empty and has been restored from recipes-backup.json');
  process.exit(0); // Stop script after restore to prevent overwriting with empty data
} else {
  console.log('recipes.json is not empty, no restore needed.');
}

// Load the JSON file
const data = JSON.parse(fs.readFileSync('src/lib/recipes.json', 'utf-8'));

// Reorganize: category (A-Z) -> Tier (Tier 1, Tier 2, ...) -> recipe name (A-Z)
const reorganized = {};
for (const [category, recipesByName] of Object.entries(data)) {
  for (const [recipeName, recipesArr] of Object.entries(recipesByName)) {
    for (const recipe of recipesArr) {
      const tier = recipe.Tier || 'Unknown Tier';
      if (!reorganized[category]) reorganized[category] = {};
      if (!reorganized[category][tier]) reorganized[category][tier] = {};
      if (!reorganized[category][tier][recipeName]) reorganized[category][tier][recipeName] = [];
      reorganized[category][tier][recipeName].push(recipe);
    }
  }
}

// Sort helper for tiers
function tierOrder(tier) {
  const match = /Tier (\d+)/i.exec(tier);
  return match ? parseInt(match[1], 10) : 99;
}

// Sort categories, tiers, and recipe names
const sorted = {};
for (const category of Object.keys(reorganized).sort()) {
  sorted[category] = {};
  const tiers = Object.keys(reorganized[category]).sort((a, b) => tierOrder(a) - tierOrder(b));
  for (const tier of tiers) {
    sorted[category][tier] = {};
    for (const recipeName of Object.keys(reorganized[category][tier]).sort()) {
      sorted[category][tier][recipeName] = reorganized[category][tier][recipeName];
    }
  }
}

// Overwrite the original file
fs.writeFileSync('src/lib/recipes.json', JSON.stringify(sorted, null, 2));
console.log('Reorganized recipes saved to src/lib/recipes.json');