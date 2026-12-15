const urls = [
  { name: 'frontend-design-direction', url: 'https://raw.githubusercontent.com/affaan-m/ecc/HEAD/skills/frontend-design-direction/SKILL.md' },
  { name: 'nextjs-turbopack', url: 'https://raw.githubusercontent.com/affaan-m/ecc/HEAD/.agents/skills/nextjs-turbopack/SKILL.md' },
  { name: 'design-is', url: 'https://raw.githubusercontent.com/thedotmack/claude-mem/HEAD/plugin/skills/design-is/SKILL.md' },
  { name: 'design-guide', url: 'https://raw.githubusercontent.com/paperclipai/paperclip/HEAD/.claude/skills/design-guide/SKILL.md' },
  { name: 'studio-ui-patterns', url: 'https://raw.githubusercontent.com/supabase/supabase/HEAD/.claude/skills/studio-ui-patterns/SKILL.md' },
  { name: 'artifacts-builder', url: 'https://raw.githubusercontent.com/composiohq/awesome-claude-skills/HEAD/artifacts-builder/SKILL.md' },
  { name: 'react', url: 'https://raw.githubusercontent.com/lobehub/lobehub/HEAD/.agents/skills/react/SKILL.md' },
  { name: 'ux', url: 'https://raw.githubusercontent.com/lobehub/lobehub/HEAD/.agents/skills/ux/SKILL.md' }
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
