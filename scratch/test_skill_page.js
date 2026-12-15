async function testSkillPage(path) {
  const url = `https://claudeskills.info/skills/${path}`;
  console.log('Fetching', url);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const html = await res.text();
  console.log('Status:', res.status, 'Length:', html.length);

  // Look for github url or raw skill content or markdown
  const ghMatch = html.match(/https:\/\/github\.com\/[^\s"'<>]+/g);
  console.log('GitHub matches:', ghMatch ? [...new Set(ghMatch)].slice(0, 5) : 'none');

  // Look for raw skill.md or code blocks
  const codeBlock = html.match(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/);
  if (codeBlock) {
    console.log('Code block preview (first 200 chars):');
    console.log(codeBlock[1].slice(0, 200));
  }
}

testSkillPage('mattpocock/skills/prototype');
