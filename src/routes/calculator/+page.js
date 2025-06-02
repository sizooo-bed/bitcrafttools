import recipes from '$lib/recipes.json' assert { type: 'json' };

/**
 * @param {Record<string, Record<string, Array<{ name: string, icon: string }>>>} recipes
 */
function getSidebarCategories(recipes) {
  return Object.entries(recipes).map(([category, itemsObj]) => ({
    name: category,
    items: Object.entries(itemsObj).map(([key, arr]) => {
      const recipe = arr[0];
      return {
        key,
        name: recipe.name,
        icon: recipe.icon
      };
    })
  }));
}

export function load() {
  return {
    recipeData: recipes,
    categories: getSidebarCategories(recipes)
  };
}