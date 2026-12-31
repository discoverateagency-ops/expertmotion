# Expertmotion website

## What to try

- On the homepage, drag the 12-second timeline. The 3D emblem separates into layers, turns to reveal a play symbol, and reassembles into its original keyframe. The ribbon follows the playhead in either direction. The scene starts loading only when its visual stage intersects the viewport (not just the headline). Playback pauses when the stage leaves the viewport or the tab is hidden. The hero starts automatically even with reduced motion enabled. In that mode pointer and scroll parallax stay off, the captions stay still and other page transitions remain disabled. The play/pause control remembers the last explicit choice for this tab. Use `?motion=play` to restart after a pause or `?motion=pause` for a still first view. With data saving enabled, choose play to load the 3D scene. A local poster covers browsers without WebGL 2.
- Select **Lihat cara kerjanya** and then **Potong pengulangan**. The silent example shortens from 6.6 to 3.4 seconds. Restore the first take or try a different caption style. The example illustrates a workflow without requiring a file or access to the desktop editor.
- In **Satu kalimat, tiga gaya**, enter up to 40 characters. On wide screens, three portraits show the same text with different timing. On phones, tap the style names to compare them. The page renders the input as text locally. It has no upload or storage step. With reduced motion enabled the gallery stays still.
- Under **Fitur**, filter the catalogue of 50 packages by category or name. Under **Harga**, review the existing WhatsApp contact and price confirmation flow. The build still controls approved media, offers and feature visibility.

Each item in the main navigation opens on a distinct 12-second scene. Fitur layers footage, a filmstrip and a waveform. Harga turns a printed license card in its orbit. Blog turns a magazine page along a curved spine. Panduan closes a hinged clapperboard. The six article covers use smaller illustrations of the topic. The section controls use `web.section.stage`, `web.section.play`, `web.section.seek` and `web.section.jump`. Test the keyboard controls with Home, End and the arrow keys. Pause on one page and follow a menu link to check that the preference carries over in the tab.

The secondary page renderer is in `public/assets/js/sections.js`. Each page constructs only its own scene. The transparent WebP stills use its first frame, rendered at 1200 × 960 for menu pages and 1120 × 504 for articles. Use a WebGL 2 canvas with a preserved drawing buffer when refreshing these stills. Draw at phase zero and keep the alpha channel. The live renderer uses the normal transient buffer.

The gallery controls use the website identifiers `web.gallery.text`, `web.gallery.play` and `web.gallery.theme`.

## Build and review

Use the repository's Node 22 toolchain and installed dependencies. Run the following commands from the website directory in a fresh checkout.

```sh
node build.mjs dist-review
node verify.mjs dist-review
node preview.mjs dist-review
```

Open the loopback URL printed by the last command. The local server intentionally marks previews as non-indexable. Use a fresh output directory for each build.

## Production deployment

GitHub Actions runs `.github/workflows/website.yml` when a website or workflow change targets `main`. Pull requests build and check the site without credentials. A push to `main` publishes the checked `website/dist/` output to the existing Worker. To redeploy the current version, select **Actions → Deploy Expertmotion website → Run workflow** on `main`.

Configure the GitHub environment `expertmotion-production` to allow only the branch `main`. It needs two environment secrets, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. In the Worker's settings, use the external CI/CD token with Editor access limited to the Worker named in `wrangler.jsonc`. Keep the custom domain in Cloudflare. Leave native Workers Builds disconnected to avoid duplicate releases. Rotate the token by replacing the environment secret, verifying a deployment and revoking the old token.

Run these steps from a clean `website/` checkout with the Node version from `.nvmrc` to test locally without credentials.

```sh
node --test hosting/motion-viewport.test.mjs hosting/showcase-content.test.mjs
node hosting/build-worker.mjs
npm ci --prefix hosting/cli --ignore-scripts --no-audit --no-fund
hosting/cli/node_modules/.bin/wrangler deploy --dry-run
```

The build checks the sitemap and required files, then publishes static files without the Pages-only handler. Cloudflare Wrangler (MIT or Apache-2.0) and its dependencies are locked under `hosting/cli/`. The deploy job adds an `X-Expertmotion-Revision` response header to the home page and checks the header and HTML at https://expertmotion.biz.id/. If this last check fails, check the active version in Cloudflare before retrying. For a rollback, revert the release commit on `main` or use Cloudflare's previous version while preparing a fix.

## Asset provenance

- The six-frame atlas in `assets/img/reel.webp` and the three fictional presenters in `assets/img/creators.webp` were generated specifically for this website with ChatGPT. The gallery identifies the portraits as AI illustrations.
- The local fallback in `assets/img/keyframe.webp` was rendered from the 3D emblem and atlas. The original Expertmotion identity supplied the reference geometry. The waveform in `assets/img/signal.svg` is an original illustration.
- The local renderer uses [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) under the MIT licence. Keep both unmodified modules and the licence together in `assets/vendor/three-0.180.0/`. The full renderer loads only when the visual stage needs it.
- [Three.js animation and performance guidance](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6) informed the implementation. The website ships its own scene and interaction code.

## Local verification on 30 December 2026

The production configuration built 11 public pages with the existing WhatsApp offer and zero approved media entries. Static checks covered 73 internal links, 31 FAQ entries, 50 catalogue names, gallery markup, media visibility and offer timing. Chromium checks covered the 11 routes and the 404 page at 15 widths from 320 to 1920 px. Separate gallery tests exercised seven input cases at eight widths including long words, emoji and literal markup. Release fixtures covered playback, fallback controls and an expired offer in an open tab.

Review the reports in `evidence/local-static.json`, `evidence/motion-studio.json` and `evidence/motion-release.json`. TypeScript checks passed. A network restriction prevented the full application suite from completing. Production and physical devices still need review.

## Product page review — 31 December 2026

Fitur uses five illustrated groups and native expandable details, while the 50-name motion catalogue remains searchable outside disclosures. Harga separates the licence, external AI costs, PC requirements, payment comparison, FAQ and purchase steps. Both reuse existing art and animation sequences; no new offer or media approval is implied. Deep links and FAQ structured data remain intact.

Before the viewport fix, all 11 live routes passed animation loading/playback and horizontal-overflow checks at 1440 × 900 and 390 × 844. A 568 × 320 landscape viewport reproduced unnecessary homepage scene playback before the visual stage appeared. The regression tests cover stage intersection, tab visibility and explicit pause; the source tests cover preserved product anchors, catalogue, offer hooks and FAQ. Physical phones, Safari, and the Windows app are outside this web audit.
