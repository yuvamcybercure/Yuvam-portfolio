# Yuvam Kumar — 3D portfolio

A local, offline portfolio built on the source site's 3D/animation system. The models, WebGPU/WebGL engine, GSAP motion stack, fonts, palette and texture/grain layers are kept; the copy, links, wordmark and content are now Yuvam Kumar's résumé. Input is deliberately single-smoothed so fast wheel/clicks stay responsive.

## Run

Double-click `START.bat`, or from this folder:

```powershell
python serve.py
```

Then open **http://localhost:5173/**.

The server is required because the 3D engine fetches `.glb` / `.bin` files. If port 5173 is busy, set `PORT=8080` before starting.

## Pages

| URL | What it shows |
| --- | --- |
| `/` | 3D hero with skull/mask/body viewer, Yuvam wordmark, headline reveal, scroll story, project card strip, red section and footer. |
| `/work` | Full project index: Kinetik HRM, JobSync AI, Divya, FarmGenius — descriptions, stacks, stats and every project link from the résumé. Also experience, education, skills, honors and contact links. |
| `/about` | Animated ticket "Profile" with résumé metrics and skill columns, plus an interactive project-notes game. Each note has a working project link. |
| `/contact` | The flipping green folder card with email, phone, GitHub and LinkedIn. |

The phone gate has been removed. Phones load the same portfolio; the light rotating skull is used only by the page loader. `/work` sets `<base href="/">` so its CSS, fonts and scripts resolve correctly on Netlify clean URLs (`/work/`).

## Résumé content used

- **Name / roles:** Yuvam Kumar · Software Developer · Full Stack Engineer · AI Builder
- **Contact:** yuvamk6@gmail.com · +91 86508 25573 · GitHub · LinkedIn · Portfolio
- **Experience:** CyberCure Technologies Pvt. Ltd., Software Developer, May 2025–Present
- **Education:** Chaudhary Charan Singh University, B.Tech Information Technology, CGPA 7.07, Sep 2021–May 2025
- **Projects:** Kinetik HRM, JobSync AI, Divya, FarmGenius
- **Skills:** languages, frontend/mobile, backend/APIs, databases, AI/ML, cloud/DevOps
- **Honors:** Smart India Hackathon Top 1 of 25, GDG Design Head, Python & Django and Full-Stack MERN certifications

All ten hyperlinks embedded in `Yuvam_Resume002.pdf` are wired into the site.

## What stayed from the source design

- Original 3D engine `js/vendor/neuroform3d.js` (three.js r186, WebGPU with WebGL fallback) and `js/ticket3d.js`.
- Original models: `models/skull_hero.glb`, `skull.glb`, `mask.glb`, `body.glb`, `bake.bin`, `assets/skull-lo.bin`.
- Original motion: GSAP 3.12.5, ScrollTrigger and CustomEase, vendored under `js/vendor/cdn/`. Lenis is kept in the vendor folder for reference but is not started: `js/scroll.js` is the page's only smooth-scroll clock.
- Original loader, intro, liquid headline, HUD reveals, scroll story, red section, footer heart, grain/noise and texture layers.
- Original palette: black `#000000`, ink `#fdf4df`, line `#56524a`, accent red `#ff0000`, green `#00c05a`.
- Original PP Formula Condensed Black font — the Yuvam wordmark and lockups were regenerated from its outlines.

## Performance tuning

- The wheel/touch clock now retargets a single value immediately; a short damp (20/s) closes the gap, instead of restarting a 0.9 s GSAP tween on every wheel event. Lenis no longer adds a second easing layer on top of it.
- Both 3D engines render at a capped 1.15× device pixel ratio (down from 1.75×/2×) with MSAA off on the hero, and step to 30 fps while idle instead of redrawing at full rate. Input wakes them to full rate in ~220 ms.
- The preloader/work skull uses a 2×2 average instead of 4×4, a coarser block on `/work`, and stops drawing when the tab is hidden.
- Story, grain, noise, About-game and Contact loops skip redundant DOM/style writes and full-canvas redraws while nothing is moving.

## Verification

All four pages were rendered headlessly at 1440×900 after the performance pass; no JavaScript exceptions or failed resource requests were reported. On the home page, 19 wheel steps now carry `p` from 0 to 20 through the mask, dive, red section and final card (previously the story files were empty and the page stopped after the mask). Home and Work were also checked at 390×844: no gate DOM or `nf-gate` class, the loader skull canvas is present, and the Work CSS applies (fixed nav, condensed font, black background). The local tree was compared with `https://www.neuroformtech.com/`: no zero-byte files, no unexpected source differences, and all 73 referenced local assets resolve, including the About page's template-built ticket images and the four skeleton poses.

## Credit

The 3D/animation system is derived from the original Neuroform site; the résumé content belongs to Yuvam Kumar. This is a local study/portfolio build.
# Yuvam-portfolio

## Live deployment

- Production site: https://yuvam-portfolio.netlify.app
- Deployed with `npx netlify deploy --dir . --no-build --prod` from this folder.
