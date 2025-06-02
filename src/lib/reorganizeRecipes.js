/*import fs from 'fs';

// Load the JSON file
const data = JSON.parse(fs.readFileSync('recipes.json', 'utf-8'));

/** @type {{ [category: string]: { [key: string]: any[] } }} */
const reorganized = {};

// Remove "building" and group by category
/*for (const [key, recipes] of Object.entries(data)) {
  if (!Array.isArray(recipes) || recipes.length === 0) continue;
  for (const recipe of recipes) {
    if (!recipe || typeof recipe !== 'object') continue;
    const { building, ...rest } = recipe;
    const category = rest.category || 'Uncategorized';
    if (!reorganized[category]) reorganized[category] = {};
    if (!reorganized[category][key]) reorganized[category][key] = [];
    reorganized[category][key].push(rest);
  }
}

// Sort categories and recipes alphabetically
/** @type {{ [category: string]: { [key: string]: any[] } }} */
/*const sorted = {};
for (const category of Object.keys(reorganized).sort()) {
  sorted[category] = {};
  for (const recipeName of Object.keys(reorganized[category]).sort()) {
    sorted[category][recipeName] = reorganized[category][recipeName];
  }
}

// Overwrite the original file
fs.writeFileSync('recipes.json', JSON.stringify(sorted, null, 2));
console.log('Reorganized recipes saved to recipes.json');*/