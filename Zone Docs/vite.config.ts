import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

type PortalTarget = 'captain' | 'agent' | 'admin';

const portalTarget = (process.env.PORTAL_TARGET as PortalTarget | undefined) ?? 'captain';

const PORTAL_META: Record<PortalTarget, { title: string; headTags: string }> = {
  captain: {
    title: 'AllyDocs — Captain Document Upload Portal',
    headTags: [
      '<meta name="description" content="AllyDocs by SilenVault — Fast, secure document upload portal for Captains. Share Driving Licence, RC, PAN, Aadhaar, Permit, Fitness, and Insurance directly with support executives." />',
      '<meta name="keywords" content="AllyDocs, Ally Docs, SilenVault AllyDocs, Captain Document Upload, Rapido Captain Document Upload, RC Upload, Driving Licence Upload" />',
      '<meta name="robots" content="index, follow" />',
      '<meta name="theme-color" content="#F9C80E" />',
      '<meta property="og:type" content="website" />',
      '<meta property="og:site_name" content="AllyDocs" />',
      '<meta property="og:title" content="AllyDocs — Captain Document Upload Portal" />',
      '<meta property="og:description" content="Upload your Driving Licence, RC, PAN, Aadhaar, and vehicle documents directly to your support executive." />',
      '<meta property="og:url" content="https://allydocs.silenvault.com/" />',
      '<meta property="og:image" content="https://allydocs.silenvault.com/apple-touch-icon.png" />',
      '<meta name="twitter:card" content="summary" />',
      '<meta name="twitter:title" content="AllyDocs — Captain Document Upload Portal" />',
      '<meta name="twitter:description" content="Fast, secure document upload portal for Captains." />',
      '<link rel="canonical" href="https://allydocs.silenvault.com/" />',
      '<link rel="icon" type="image/png" href="/favicon.png" />',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
      '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"AllyDocs","url":"https://allydocs.silenvault.com/","applicationCategory":"BusinessApplication","operatingSystem":"Android, Web","description":"Fast, secure document upload portal for Captains to share verification documents with support executives."}</script>'
    ].join('\n    ')
  },
  agent: {
    title: 'AllyDocs — Executive Desk',
    headTags: '<meta name="robots" content="noindex, nofollow" />'
  },
  admin: {
    title: 'AllyDocs — Admin Ops',
    headTags: '<meta name="robots" content="noindex, nofollow" />'
  }
};

function portalHtmlPlugin(target: PortalTarget): Plugin {
  const meta = PORTAL_META[target] ?? PORTAL_META.captain;
  return {
    name: 'portal-html-meta',
    transformIndexHtml(html, ctx) {
      const filename = (ctx.filename ?? '').replace(/\\/g, '/');
      if (!filename.endsWith('/index.html') || filename.includes('/tools/')) {
        return html;
      }
      return html
        .replace(/<title>.*?<\/title>/i, `<title>${meta.title}</title>`)
        .replace('</head>', `    ${meta.headTags}\n  </head>`);
    }
  };
}

export default defineConfig({
  plugins: [react(), portalHtmlPlugin(portalTarget)],
  build: {
    outDir: process.env.PORTAL_TARGET ? `dist-${portalTarget}` : 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(rootDir, 'index.html'),
        daylight: path.resolve(rootDir, 'tools/daylight/index.html')
      }
    }
  }
});
