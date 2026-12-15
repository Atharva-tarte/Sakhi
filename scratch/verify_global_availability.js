const fs = require('fs');
const path = require('path');

const repos = [
  'C:/Users/lenovo/.tools/andrej-karpathy-skills',
  'C:/Users/lenovo/.tools/freellmapi',
  'C:/Users/lenovo/.tools/omniroute'
];

console.log('--- REPOSITORIES STATUS ---');
repos.forEach(r => {
  const exists = fs.existsSync(r);
  console.log(`[${exists ? 'EXISTS' : 'MISSING'}] ${r}`);
});

const sampleSkills = [
  'karpathy-guidelines',
  'frontend-ui-engineering',
  'api-and-interface-design',
  'security-and-hardening',
  'apple-hig',
  'framer-motion',
  'accessibility',
  'content-design',
  'how-to-write-component',
  'frontend-testing',
  'security-audit',
  'tdd',
  'frontend-design-direction',
  'nextjs-turbopack',
  'design-is',
  'design-guide',
  'artifacts-builder',
  'react',
  'ux',
  'omni-cli-tools',
  'omni-routing',
  'omni-models',
  'omni-inference',
  'omni-auth',
  'cli-resilience',
  'config-codex-cli'
];

const targetDirs = [
  { name: 'Gemini (.gemini/config/skills)', dir: 'C:/Users/lenovo/.gemini/config/skills' },
  { name: 'Claude (.claude/skills)', dir: 'C:/Users/lenovo/.claude/skills' },
  { name: 'Agents (.agents/skills)', dir: 'C:/Users/lenovo/.agents/skills' }
];

console.log('\n--- SKILLS AVAILABILITY ACROSS ALL 3 AGENT SYSTEMS ---');
let allOk = true;

sampleSkills.forEach(s => {
  const status = targetDirs.map(t => {
    const p = path.join(t.dir, s, 'SKILL.md');
    return fs.existsSync(p);
  });
  const ok = status.every(Boolean);
  if (!ok) allOk = false;
  console.log(`[${ok ? 'ALL 3 AGENTS' : 'PARTIAL'}] ${s}`);
});

console.log(`\nOverall multi-agent readiness: ${allOk ? 'VERIFIED 100% READY' : 'ISSUES DETECTED'}`);
