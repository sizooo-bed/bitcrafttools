import recipes from '$lib/recipes.json' assert { type: 'json' };

/**
 * @param {any} recipes
 */
function getSidebarCategories(recipes) {
  return Object.entries(recipes).map(([category, tiersObj]) => ({
    name: category,
    items: Object.values(tiersObj).flatMap(tierObj =>
      Object.entries(tierObj).map(([key, arr]) => {
        const recipe = Array.isArray(arr) ? arr[0] : arr;
        return {
          key,
          name: recipe.name,
          icon: recipe.icon
        };
      })
    )
  }));
}

export function load() {
  return {
    recipeData: recipes,
    categories: getSidebarCategories(recipes)
  };
}