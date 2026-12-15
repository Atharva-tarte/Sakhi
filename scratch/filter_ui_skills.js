const fs = require('fs');
const d = JSON.parse(fs.readFileSync('scratch/category_search_results.json'));
const all = [];
Object.values(d).forEach(arr => all.push(...arr));

const uiSkills = all.filter(s => {
  const t = (s.name + ' ' + (s.description || '')).toLowerCase();
  return (
    t.includes('design') ||
    t.includes('ui') ||
    t.includes('frontend') ||
    t.includes('css') ||
    t.includes('tailwind') ||
    t.includes('component') ||
    t.includes('mobile') ||
    t.includes('layout') ||
    t.includes('web') ||
    t.includes('html') ||
    t.includes('react') ||
    t.includes('next') ||
    t.includes('vue') ||
    t.includes('svelte') ||
    t.includes('animation')
  );
});

const installed = JSON.parse(fs.readFileSync('scratch/installed_skills.json'));
const allInstalled = new Set([...installed.gemini, ...installed.claude, ...installed.agents].map(s => s.toLowerCase()));

const missingUi = [];
const seen = new Set();
for (const s of uiSkills) {
  if (seen.has(s.name.toLowerCase())) continue;
  seen.add(s.name.toLowerCase());
  if (!allInstalled.has(s.name.toLowerCase())) {
    missingUi.push(s);
  }
}

console.log('Total unique missing UI/Web/App skills:', missingUi.length);
missingUi.sort((a,b) => (b.stars || 0) - (a.stars || 0));
missingUi.slice(0, 30).forEach((s, i) => {
  console.log(`${i+1}. [${s.name}] (${s.category}) ${s.stars} stars: ${(s.description || '').slice(0, 75)}...`);
  console.log(`   URL: ${s.source.url}`);
});
fs.writeFileSync('scratch/missing_ui_skills.json', JSON.stringify(missingUi, null, 2));
