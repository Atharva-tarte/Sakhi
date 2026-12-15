const fs = require('fs');

async function getCategory(url) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (!res.ok) {
      console.log(`Failed ${url}: status ${res.status}`);
      return [];
    }
    const html = await res.text();
    // Match skill cards / links
    // Often /skills/<name>
    const matches = [...html.matchAll(/href=["']\/skills\/([^"']+)["']/g)].map(m => m[1]);
    const cleanMatches = matches.filter(m => !m.startsWith('category/') && !m.startsWith('page/'));
    return [...new Set(cleanMatches)];
  } catch (err) {
    console.error(`Error fetching ${url}:`, err.message);
    return [];
  }
}

async function main() {
  const urls = [
    'https://claudeskills.info/skills/',
    'https://claudeskills.info/skills/category/backend/',
    'https://claudeskills.info/skills/category/security/',
    'https://claudeskills.info/skills/category/testing/'
  ];

  const results = {};
  for (const u of urls) {
    console.log(`Fetching ${u}...`);
    const skills = await getCategory(u);
    console.log(`-> Found ${skills.length} skills in ${u}`);
    results[u] = skills;
  }

  fs.writeFileSync('scratch/claudeskills_found.json', JSON.stringify(results, null, 2));
  console.log('Saved to scratch/claudeskills_found.json');
}

main();
