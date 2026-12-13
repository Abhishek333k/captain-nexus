import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');

for (const target of ['captain', 'agent', 'admin']) {
  console.log(`\n[build-portals] Building ${target} -> dist-${target}`);
  execSync('npx vite build', {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, PORTAL_TARGET: target }
  });
}

// Add robots.txt and sitemap.xml ONLY to dist-captain
const captainDist = resolve(rootDir, 'dist-captain');
writeFileSync(
  resolve(captainDist, 'robots.txt'),
  'User-agent: *\nAllow: /\nSitemap: https://silenvault-docs-captain.web.app/sitemap.xml\n',
  'utf8'
);
writeFileSync(
  resolve(captainDist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://silenvault-docs-captain.web.app/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`,
  'utf8'
);

// Disallow indexing on agent and admin dist folders
for (const target of ['agent', 'admin']) {
  writeFileSync(
    resolve(rootDir, `dist-${target}`, 'robots.txt'),
    'User-agent: *\nDisallow: /\n',
    'utf8'
  );
}
console.log('\n[build-portals] All 3 isolated portal builds complete.');

