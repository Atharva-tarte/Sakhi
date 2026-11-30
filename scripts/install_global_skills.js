const fs = require('fs');
const path = require('path');

// Target Global Agent Skill Directories
const TARGET_DIRS = [
  'C:/Users/lenovo/.gemini/config/skills',
  'C:/Users/lenovo/.claude/skills',
  'C:/Users/lenovo/.agents/skills'
];

// Ensure target directories exist
TARGET_DIRS.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`Created directory: ${dir}`);
  }
});

// 1. Local Skills to copy from extracted repos
const LOCAL_SKILLS = [
  {
    name: 'karpathy-guidelines',
    sourceDir: 'C:/Users/lenovo/.tools/andrej-karpathy-skills/skills/karpathy-guidelines'
  },
  {
    name: 'omni-cli-tools',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/omni-cli-tools'
  },
  {
    name: 'omni-routing',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/omni-combos-routing'
  },
  {
    name: 'omni-models',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/omni-models'
  },
  {
    name: 'omni-inference',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/omni-inference'
  },
  {
    name: 'omni-auth',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/omni-auth'
  },
  {
    name: 'cli-resilience',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/cli-resilience'
  },
  {
    name: 'config-codex-cli',
    sourceDir: 'C:/Users/lenovo/.tools/omniroute/skills/config-codex-cli'
  }
];

// 2. Remote Skills to download from verified raw GitHub
const REMOTE_SKILLS = [
  {
    name: 'frontend-ui-engineering',
    url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/frontend-ui-engineering/SKILL.md',
    description: 'Builds production-quality, accessible, responsive user-facing UIs (Addy Osmani)'
  },
  {
    name: 'api-and-interface-design',
    url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/api-and-interface-design/SKILL.md',
    description: 'Guides stable API and interface design (Addy Osmani)'
  },
  {
    name: 'security-and-hardening',
    url: 'https://raw.githubusercontent.com/addyosmani/agent-skills/HEAD/skills/security-and-hardening/SKILL.md',
    description: 'Hardens code against vulnerabilities and exploits (Addy Osmani)'
  },
  {
    name: 'apple-hig',
    url: 'https://raw.githubusercontent.com/nexu-io/open-design/HEAD/skills/apple-hig/SKILL.md',
    description: 'Apple Human Interface Guidelines for iOS, iPadOS, macOS, and multi-platform design'
  },
  {
    name: 'framer-motion',
    url: 'https://raw.githubusercontent.com/calesthio/openmontage/HEAD/.agents/skills/framer-motion/SKILL.md',
    description: 'Disney 12 animation principles with Framer Motion in React'
  },
  {
    name: 'content-design',
    url: 'https://raw.githubusercontent.com/n8n-io/n8n/HEAD/.agents/skills/content-design/SKILL.md',
    description: 'Product content designer for UI copy, error states, and microcopy (n8n)'
  },
  {
    name: 'accessibility',
    url: 'https://raw.githubusercontent.com/microsoft/vscode/HEAD/.github/skills/accessibility/SKILL.md',
    description: 'Primary accessibility skill for web & desktop UIs WCAG 2.1 AA (VS Code)'
  },
  {
    name: 'how-to-write-component',
    url: 'https://raw.githubusercontent.com/langgenius/dify/HEAD/.agents/skills/how-to-write-component/SKILL.md',
    description: 'Production React/TypeScript component design and state patterns (Dify)'
  },
  {
    name: 'frontend-testing',
    url: 'https://raw.githubusercontent.com/langgenius/dify/HEAD/.agents/skills/frontend-testing/SKILL.md',
    description: 'Vitest, Testing Library, and Playwright UI testing patterns (Dify)'
  },
  {
    name: 'security-audit',
    url: 'https://raw.githubusercontent.com/cloudflare/security-audit-skill/HEAD/skills/security-audit/SKILL.md',
    description: 'Security audit of web apps, APIs, services, and authentication (Cloudflare)'
  },
  {
    name: 'tdd',
    url: 'https://raw.githubusercontent.com/mattpocock/skills/HEAD/skills/engineering/tdd/SKILL.md',
    description: 'Test-driven development workflow for UI features and bugfixes (Matt Pocock)'
  },
  {
    name: 'frontend-design-direction',
    url: 'https://raw.githubusercontent.com/affaan-m/ecc/HEAD/skills/frontend-design-direction/SKILL.md',
    description: 'Frontend design direction for production UI work (ECC)'
  },
  {
    name: 'nextjs-turbopack',
    url: 'https://raw.githubusercontent.com/affaan-m/ecc/HEAD/.agents/skills/nextjs-turbopack/SKILL.md',
    description: 'Next.js 16+ Turbopack incremental bundling and developer performance (ECC)'
  },
  {
    name: 'design-is',
    url: 'https://raw.githubusercontent.com/thedotmack/claude-mem/HEAD/plugin/skills/design-is/SKILL.md',
    description: 'Dieter Rams 10 principles of good product and UI design'
  },
  {
    name: 'design-guide',
    url: 'https://raw.githubusercontent.com/paperclipai/paperclip/HEAD/.claude/skills/design-guide/SKILL.md',
    description: 'Design system guide for building consistent, reusable frontend components'
  },
  {
    name: 'artifacts-builder',
    url: 'https://raw.githubusercontent.com/composiohq/awesome-claude-skills/HEAD/artifacts-builder/SKILL.md',
    description: 'Creating elaborate, multi-component interactive HTML artifacts'
  },
  {
    name: 'react',
    url: 'https://raw.githubusercontent.com/lobehub/lobehub/HEAD/.agents/skills/react/SKILL.md',
    description: 'LobeHub modern React TSX component conventions'
  },
  {
    name: 'ux',
    url: 'https://raw.githubusercontent.com/lobehub/lobehub/HEAD/.agents/skills/ux/SKILL.md',
    description: 'LobeHub product design values, UX principles, and checklists'
  }
];

function copyFolderRecursiveSync(source, target) {
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
  const files = fs.readdirSync(source);
  files.forEach(file => {
    const curSource = path.join(source, file);
    const curTarget = path.join(target, file);
    if (fs.lstatSync(curSource).isDirectory()) {
      copyFolderRecursiveSync(curSource, curTarget);
    } else {
      fs.copyFileSync(curSource, curTarget);
    }
  });
}

async function installAll() {
  console.log('=== GLOBAL MULTI-AGENT SKILL INSTALLER ===\n');
  const summary = {
    installed: [],
    skipped: [],
    failed: []
  };

  // 1. Process Local Skills
  console.log('--- Processing Local Extracted Skills ---');
  for (const s of LOCAL_SKILLS) {
    if (!fs.existsSync(s.sourceDir)) {
      console.warn(`[WARN] Source directory not found for ${s.name}: ${s.sourceDir}`);
      summary.failed.push({ name: s.name, reason: 'Source directory missing' });
      continue;
    }

    for (const baseDir of TARGET_DIRS) {
      const targetSkillDir = path.join(baseDir, s.name);
      const skillFile = path.join(targetSkillDir, 'SKILL.md');

      if (fs.existsSync(skillFile)) {
        console.log(`[SKIP - ALREADY INSTALLED] ${s.name} in ${baseDir}`);
        summary.skipped.push({ name: s.name, target: baseDir });
      } else {
        try {
          copyFolderRecursiveSync(s.sourceDir, targetSkillDir);
          console.log(`[INSTALLED] ${s.name} -> ${baseDir}`);
          summary.installed.push({ name: s.name, target: baseDir });
        } catch (e) {
          console.error(`[ERROR] Failed to install ${s.name} in ${baseDir}: ${e.message}`);
          summary.failed.push({ name: s.name, target: baseDir, error: e.message });
        }
      }
    }
  }

  // 2. Process Remote Skills
  console.log('\n--- Processing Curated Claudeskills (UI/UX/Web/App/Backend/Testing) ---');
  for (const s of REMOTE_SKILLS) {
    let content = null;

    // Check if needed in ANY of the target directories
    const neededIn = TARGET_DIRS.filter(baseDir => {
      const skillFile = path.join(baseDir, s.name, 'SKILL.md');
      return !fs.existsSync(skillFile);
    });

    if (neededIn.length === 0) {
      console.log(`[SKIP - ALREADY INSTALLED EVERYWHERE] ${s.name}`);
      for (const baseDir of TARGET_DIRS) {
        summary.skipped.push({ name: s.name, target: baseDir });
      }
      continue;
    }

    // Download content once
    try {
      console.log(`Downloading ${s.name} from ${s.url}...`);
      const res = await fetch(s.url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      content = await res.text();
    } catch (err) {
      console.error(`[FAIL] Could not fetch ${s.name}: ${err.message}`);
      summary.failed.push({ name: s.name, error: err.message });
      continue;
    }

    // Install to needed directories
    for (const baseDir of TARGET_DIRS) {
      const targetSkillDir = path.join(baseDir, s.name);
      const skillFile = path.join(targetSkillDir, 'SKILL.md');

      if (fs.existsSync(skillFile)) {
        console.log(`[SKIP - ALREADY INSTALLED] ${s.name} in ${baseDir}`);
        summary.skipped.push({ name: s.name, target: baseDir });
      } else {
        try {
          if (!fs.existsSync(targetSkillDir)) {
            fs.mkdirSync(targetSkillDir, { recursive: true });
          }
          fs.writeFileSync(skillFile, content, 'utf8');
          console.log(`[INSTALLED] ${s.name} -> ${baseDir}`);
          summary.installed.push({ name: s.name, target: baseDir });
        } catch (e) {
          console.error(`[ERROR] Write error for ${s.name} in ${baseDir}: ${e.message}`);
          summary.failed.push({ name: s.name, target: baseDir, error: e.message });
        }
      }
    }
  }

  console.log('\n=== INSTALLATION SUMMARY ===');
  console.log(`Total Install Actions: ${summary.installed.length}`);
  console.log(`Total Skipped (Already Present): ${summary.skipped.length}`);
  console.log(`Total Failed: ${summary.failed.length}`);

  fs.writeFileSync('scratch/install_summary.json', JSON.stringify(summary, null, 2));
}

installAll();
