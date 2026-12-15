const fs = require('fs');

const catResults = JSON.parse(fs.readFileSync('scratch/category_search_results.json'));
const installed = JSON.parse(fs.readFileSync('scratch/installed_skills.json'));

const geminiSet = new Set(installed.gemini.map(s => s.toLowerCase()));
const claudeSet = new Set(installed.claude.map(s => s.toLowerCase()));
const agentsSet = new Set(installed.agents.map(s => s.toLowerCase()));

// Map of unique skills
const uniqueSkills = new Map();

for (const [key, list] of Object.entries(catResults)) {
  for (const item of list) {
    if (!item.name || !item.source || !item.source.url) continue;
    const nameLower = item.name.toLowerCase();
    
    // Check if installed anywhere
    const isInstalled = geminiSet.has(nameLower) || claudeSet.has(nameLower) || agentsSet.has(nameLower);

    if (!uniqueSkills.has(nameLower)) {
      uniqueSkills.set(nameLower, {
        name: item.name,
        slug: item.slug,
        category: item.category,
        description: item.description,
        url: item.source.url,
        stars: item.stars,
        isInstalled,
        foundIn: [key]
      });
    } else {
      uniqueSkills.get(nameLower).foundIn.push(key);
    }
  }
}

const allList = [...uniqueSkills.values()];
const installedList = allList.filter(s => s.isInstalled);
const missingList = allList.filter(s => !s.isInstalled);

console.log('Total unique skills scanned from claudeskills:', allList.length);
console.log('Already installed:', installedList.length);
console.log('Missing skills to consider:', missingList.length);

// Sort missing skills by stars descending
missingList.sort((a, b) => (b.stars || 0) - (a.stars || 0));

// Filter top UI / Web / App / Backend / Security / Testing skills
const topWebUiSkills = missingList.filter(s => {
  const text = (s.name + ' ' + s.description + ' ' + s.category).toLowerCase();
  return (
    text.includes('ui') ||
    text.includes('ux') ||
    text.includes('design') ||
    text.includes('frontend') ||
    text.includes('web') ||
    text.includes('app') ||
    text.includes('css') ||
    text.includes('component') ||
    text.includes('react') ||
    text.includes('next') ||
    text.includes('mobile') ||
    text.includes('backend') ||
    text.includes('api') ||
    text.includes('security') ||
    text.includes('test')
  );
});

console.log('Top relevant missing web/app UI & fullstack skills:', topWebUiSkills.length);
fs.writeFileSync('scratch/selected_missing_skills.json', JSON.stringify({
  topWebUiSkills: topWebUiSkills.slice(0, 30),
  installedCount: installedList.length,
  missingCount: missingList.length
}, null, 2));

console.log('\nTop 15 missing candidates:');
topWebUiSkills.slice(0, 15).forEach((s, idx) => {
  console.log(`${idx + 1}. [${s.name}] (${s.category}, ${s.stars} stars) - ${s.description.slice(0, 80)}... URL: ${s.url}`);
});
