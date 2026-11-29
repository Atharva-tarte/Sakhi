const fs = require('fs');

const files = ['index.html', 'www/index.html'];

files.forEach(filePath => {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');

  // Match:
  // <!-- Status Bar -->
  // <div class="...-top-status-bar">
  //   <span class="status-time">9:41</span>
  //   ...
  // </div>
  const statusBarPattern = /<!--\s*Status Bar\s*-->\s*<div class="[^"]*top-status-bar">[\s\S]*?<\/div>\s*<\/div>/g;
  content = content.replace(statusBarPattern, '');

  // Match without comment
  const genericPattern = /<div class="[^"]*top-status-bar">[\s\S]*?<\/div>\s*<\/div>/g;
  content = content.replace(genericPattern, '');

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Cleaned mock status bars from: ${filePath}`);
});
