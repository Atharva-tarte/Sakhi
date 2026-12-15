const fs = require('fs');

async function searchCategory(cat) {
  try {
    const url = `https://claudeskills.info/api/v1/search?category=${encodeURIComponent(cat)}&type=skill&limit=50&sort=stars`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return data.results || [];
  } catch (e) {
    console.error('Error fetching cat', cat, e.message);
    return [];
  }
}

async function main() {
  const categories = ['frontend', 'ui-ux', 'mobile', 'backend', 'security', 'testing'];
  const allResults = {};
  
  for (const cat of categories) {
    console.log(`Searching category ${cat}...`);
    const results = await searchCategory(cat);
    console.log(`-> Found ${results.length} for ${cat}`);
    allResults[cat] = results;
  }

  // Also query keyword searches for ui, web, app
  const keywords = ['web-ui', 'mobile-ui', 'design-system', 'tailwind', 'react', 'nextjs'];
  for (const kw of keywords) {
    const url = `https://claudeskills.info/api/v1/search?q=${encodeURIComponent(kw)}&type=skill&limit=20&sort=stars`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      allResults[kw] = data.results || [];
      console.log(`-> Found ${allResults[kw].length} for keyword ${kw}`);
    } catch (e) {}
  }

  fs.writeFileSync('scratch/category_search_results.json', JSON.stringify(allResults, null, 2));
  console.log('Saved to scratch/category_search_results.json');
}

main();
