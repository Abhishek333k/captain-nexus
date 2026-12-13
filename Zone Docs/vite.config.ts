import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

type PortalTarget = 'captain' | 'agent' | 'admin';

const portalTarget = (process.env.PORTAL_TARGET as PortalTarget | undefined) ?? 'captain';

const PORTAL_META: Record<PortalTarget, { title: string; headTags: string }> = {
  captain: {
    title: 'AllyDocs — Captain Document Upload',
    headTags: [
      '<meta name="description" content="Fast, secure document upload portal for Captains. Upload Driving Licence, RC, PAN, Aadhaar, Permit, Fitness, and Insurance in seconds." />',
      '<meta name="robots" content="index, follow" />',
      '<meta property="og:type" content="website" />',
      '<meta property="og:title" content="AllyDocs — Captain Document Upload" />',
      '<meta property="og:description" content="Upload your Driving Licence, RC, PAN, Aadhaar, and vehicle documents directly to your support executive." />',
      '<meta property="og:url" content="https://silenvault-docs-captain.web.app/" />',
      '<link rel="canonical" href="https://silenvault-docs-captain.web.app/" />'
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
    transformIndexHtml(html) {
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
    emptyOutDir: true
  }
});
