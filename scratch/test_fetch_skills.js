const urls = [
  { name: 'frontend-ui-engineering', url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/frontend-ui-engineering/SKILL.md' },
  { name: 'api-and-interface-design', url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/api-and-interface-design/SKILL.md' },
  { name: 'security-and-hardening', url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/security-and-hardening/SKILL.md' },
  { name: 'apple-hig', url: 'https://raw.githubusercontent.com/nexu-io/open-design/HEAD/skills/apple-hig/SKILL.md' },
  { name: 'framer-motion', url: 'https://raw.githubusercontent.com/calesthio/openmontage/HEAD/.agents/skills/framer-motion/SKILL.md' },
  { name: 'content-design', url: 'https://raw.githubusercontent.com/n8n-io/n8n/HEAD/.agents/skills/content-design/SKILL.md' },
  { name: 'accessibility', url: 'https://raw.githubusercontent.com/microsoft/vscode/HEAD/.github/skills/accessibility/SKILL.md' },
  { name: 'how-to-write-component', url: 'https://raw.githubusercontent.com/langgenius/dify/HEAD/.agents/skills/how-to-write-component/SKILL.md' },
  { name: 'frontend-testing', url: 'https://raw.githubusercontent.com/langgenius/dify/HEAD/.agents/skills/frontend-testing/SKILL.md' },
  { name: 'security-audit', url: 'https://raw.githubusercontent.com/cloudflare/security-audit-skill/HEAD/skills/security-audit/SKILL.md' },
  { name: 'tdd', url: 'https://raw.githubusercontent.com/mattpocock/skills/HEAD/skills/engineering/tdd/SKILL.md' }
];

async function checkAll() {
  for (const item of urls) {
    try {
      const res = await fetch(item.url);
      console.log(`[${res.status === 200 ? 'OK' : 'FAIL ' + res.status}] ${item.name} (${item.url})`);
    } catch (e) {
      console.log(`[ERR] ${item.name}: ${e.message}`);
    }
  }
}

checkAll();
