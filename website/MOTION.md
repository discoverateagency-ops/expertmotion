# Motion studio website

The public Indonesian marketing site uses the existing Expertmotion lime emblem and black/lime brand palette. The hero contains an original Three.js scene of the diamond keyframe and a continuous film ribbon. The timeline beneath it controls a twelve-second sequence. The scene responds to pointer movement and scroll position, and suspends rendering while offscreen or when the tab is hidden. A still from the same scene supplies the fallback for reduced motion, data saving, and WebGL unavailability.

The interactive editing example is explicitly labelled an illustration. It lets visitors keep or remove a repeated spoken take, compare three caption treatments (Flash Sale, Papan Tulis and Podcast Clip), and scrub its silent timing. It neither edits visitors' files nor reproduces the native application interface. The motion catalogue search filters the existing 50 entries. Navigation, articles, WhatsApp contact, approved pricing logic, release gates, and the original static build and hosting arrangement remain in place.

## Local review and release

From the repository root, install the existing pinned dependencies using the supported Node version. From `website/`, run:

```sh
npm run build
npm run preview
npm run qa
```

The build writes `dist/`; deploy it using the existing hosting configuration after review. When rebuilding into an existing output directory, choose a new `dist-...` directory with `node build.mjs dist-review`, then `node preview.mjs dist-review` and `node verify.mjs dist-review`. The existing build intentionally rejects an existing destination. No desktop code or model assets are changed.

## Assets and dependency provenance

- `assets/img/reel.webp`: new six-image film atlas generated using ChatGPT specifically for this Expertmotion website. Images are illustrative, not documentary footage or product screenshots. No third-party reference image was copied into the atlas.
- `assets/img/keyframe.webp`: poster rendered from the new scene and atlas. The three-dimensional geometry is based on the approved Expertmotion emblem already in the repository.
- `assets/img/signal.svg`: original waveform illustration.
- `assets/vendor/three-0.180.0/`: Three.js 0.180.0, MIT, upstream package https://www.npmjs.com/package/three/v/0.180.0, containing the unmodified minified core and renderer and license from the package. The browser loads these local modules only when the 3D scene is enabled.
- Three.js animation and performance guidance was reviewed from https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6 (MIT). The scene and application-specific behavior are original; no skill code or scripts are shipped.

## Verification (2026-12-29)

The production-style build succeeded for all 11 public pages, with no approved media entries and the existing confirm-via-WhatsApp offer. Static checks covered 73 internal links, 31 FAQs, 50 package names and offer/feature gating. See `evidence/local-static.json`. The Chromium audit checked 180 viewport/page combinations including 404, widths 320 to 1920 px, keyboard navigation, caption selection, catalogue search, pause/seek, offscreen suspension, browser reduced-motion preference, no-WebGL and JavaScript-disabled behavior. No overflowing elements or external runtime requests were recorded. See `evidence/motion-studio.json`. The approved-media fixture and stale-offer behavior were also exercised in the browser: see `evidence/motion-release.json`. This is local verification, not a production deployment or a real-device Safari/Windows GPU test.

The monorepo typecheck completed. The full application test suite was not completed because an unrelated network-based DNS-rebinding test was blocked by the execution environment. No application source changes are included.
