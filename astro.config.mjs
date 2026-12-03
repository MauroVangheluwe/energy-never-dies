// @ts-check
import { defineConfig } from 'astro/config';

/**
 * Site URL and base path.
 * - Locally both default to the root, so `npm run dev` just works.
 * - On GitHub Actions the workflow passes SITE_URL and BASE_PATH from
 *   `actions/configure-pages`, so the repository name is never hardcoded.
 */
const site = process.env.SITE_URL || 'http://localhost:4321';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  markdown: {
    shikiConfig: { theme: 'github-light' },
  },
  image: {
    // Images in src/assets are resized and re-encoded at build time (this also strips EXIF/GPS data).
    responsiveStyles: true,
  },
  devToolbar: { enabled: false },
});
