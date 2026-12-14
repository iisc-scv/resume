# Subhash Chandra — interactive research exhibition

A research portfolio built as an exhibition rather than a CV. It covers adaptive sensing for visual SLAM, surgical video, plant phenotyping, robotics prototypes and earlier creative work. Every number, figure, video and photo comes from the applicant’s CV, public repositories or public website. Nothing is a stock photo or generated image.

Published at **https://iisc-scv.github.io/resume/mit/** (built output in `mit/`). The main academic site stays at https://iisc-scv.github.io/resume/ and links here with an *MIT Portfolio* button.

---

## 1. Run it locally

Requires Node 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173  (live reload)
npm run build      # type-checks, then writes the static site to dist/
npm run preview    # serves dist/ at http://localhost:4173 to check the production build
```

## 2. Edit the content

| What | Where |
|---|---|
| Projects: titles, status, role, method, evidence, limitations, collaborators, metrics, links, videos, images, missing-media flags | `src/data/projects.ts` |
| Publications, talks, posters, service | bottom of `src/data/projects.ts` |
| Your own statements (home statement, why the Media Lab, fit with each group, per-project relevance) | `narrative` in `src/data/projects.ts` and each project’s `relevance` |
| Timeline | `src/data/journey.ts` |
| Colours, fonts, spacing | the tokens at the top of `src/styles.css` |
| Images | `public/media/` (record every new file in `src/data/assetManifest.json` and `ASSET_MANIFEST.md`) |

**Editing mode.** Add `?edit` to the URL (for example `http://localhost:5173/?edit`). Once on, an *Editing mode* checkbox appears in the footer to turn it off; it stays hidden from visitors. Yellow notes then show:
- every applicant-authored field that is still empty (`null`), such as *Question*, *My role* and *Relevance to Media Lab groups*;
- the media each project still needs;
- the claims you should confirm.

On the public site these notes are hidden, and empty narrative sections do not render. Write these fields yourself: the official portfolio guidance asks for applicant-authored context. Check the current AI-assistance policy at https://www.media.mit.edu/posts/academics-faq/ before you submit.

**Status vocabulary.** Each project shows one status: `accepted`, `under-review`, `prototype`, `proposed`, `ongoing` or `completed`. The Evidence ledger on the home page groups projects by status.

## 3. Publish (this folder lives inside the `iisc-scv/resume` repository as `portfolio-src/`)

GitHub Pages serves the repository root at `https://iisc-scv.github.io/resume/` (the main academic site). This folder holds the editable source of the MIT portfolio; the built copy sits in `mit/`, served at `https://iisc-scv.github.io/resume/mit/`.

```bash
cd portfolio-src
npm install          # first time only
npm run publish-root # builds, then copies dist/ to ../mit/
cd ..
git add -A && git commit -m "Update portfolio" && git push
```

`publish-root` replaces only `mit/`. Everything else in the repository — the main site (`index.html`, `css/`, `js/`, `img/`), `document/`, `gallary.html`, `Game/`, `file/` — is left as it was, so old links keep working.

## 4. Project structure

```
src/
  data/projects.ts        central, editable project + publication data
  data/journey.ts         timeline
  data/assetManifest.json provenance for every image
  pages.tsx               Home, Work index, project pages, Publications, Journey, Contact
  charts.tsx              accessible SVG charts (ROC/PR explorer, calibration, controller matrix, run replay…)
  exhibits.tsx            signal hero, RoboAgent Guard console + digital twin, 3D-scanner loader
  gantry3d.tsx            Three.js simulation of the proposed gantry scanner
  turntable3d.tsx         Three.js simulation of turntable photogrammetry (heritage project)
  smoke.tsx               synthetic smoke-type lab with live PSNR
  constellation.tsx       question → threads → projects → Media Lab groups map
  story.tsx               illustrated scroll story from the personal statement
  motion.tsx              slideshows, generative motifs, count-ups, ticker
  ui.tsx                  lightbox, click-to-play video, status badges, edit-mode notes
  lib.ts                  hash routing, data loading, reduced-motion and resize hooks
  styles.css              design tokens and all styles
public/
  media/                  WebP images (own photos, poster crops, original plots)
  data/                   JSON derived from the public repositories (see §5)
  Subhash_Chandra_CV.pdf
scripts/                  the Python scripts that produced public/media and public/data
```

Dependencies: React 18, Vite 5, TypeScript and Three.js, plus self-hosted fonts (Source Serif 4, Source Sans 3, JetBrains Mono). Charts are hand-built SVG. The main bundle is about 80 KB gzipped; Three.js (about 135 KB gzipped) is a separate chunk that loads only when the Shape Growth exhibit approaches the screen.

## 5. Data provenance (interactive charts)

All derived files are produced by `scripts/prep_data.py` from **subhashchandra001/tb4_risk_aware_slam @ 17c1354** and **subhashchandra001/roboagent-guard @ 2856324**. The script only resamples or thins the data; it never synthesises values.

| File | Source | Processing | Check |
|---|---|---|---|
| `signal.json` (home hero) | `data/processed/section14/*_run1_disturbance_samples.csv`, topic `/disturbance/rms` | 0.1 s bins, maximum per bin | — |
| `frontend_run.json` (run replay) | `data/processed/section16/*_s15_square_4x4_run1_section16_samples.csv` | 0.25 s grid, holding the most recent sample | — |
| `roc.json` (threshold explorer) | `data/processed/section17/section17_test_predictions.csv` (9,460 held-out predictions) | ROC/PR via scikit-learn, thinned to ≤400 points; confusion counts at thresholds 0.00–1.00 | reproduces ROC-AUC **0.8813**, PR-AUC **0.9038**, and TP/TN/FP/FN = 3704/3942/833/981 at 0.50, exactly as in `section17_model_metrics.csv` |
| `tables.json` | Section 16/17/19 summary CSVs | copied | 31.33/16.33 → +91.9 % and 30.33/16.33 → +85.8 %, matching the CV |
| `guard.json` (Guard console) | `scenarios/*.yaml` | each scenario run with `PYTHONPATH=src python scripts/run_demo.py --scenario <id> --seed 42` | all 10 decisions equal `expected_decision` |

The early-warning (0.753 → 0.828) and surgical PSNR (+1.70 dB, CI 0.15–3.37) charts show only the values reported in the CV. No raw data or curve points are invented for them.

## 6. Unavailable assets

These are shown as “media needed” in editing mode. Public pages leave them out, and no placeholder pretends to be evidence.

- **Adaptive SLAM:** a system architecture figure; a clip time-synchronised with a logged run (the supplied experiment video is shown as footage beside the log replay, labelled as a separate recording).
- **Surgical smoke:** authorised before/after frames (the paired-image slider stays off until these exist), paper figures, the camera-ready PDF or DOI.
- **Shape Growth:** an original mesh or point cloud (GLB/GLTF/PLY), a photo of a capture setup, pilot renders. The 3D exhibit is a clearly labelled browser simulation of the proposed concept; a real reconstruction can replace its right-hand panel once one is available. The website body could not be read (only its metadata), and no media was retrieved.
- **PACE:** map figures, only after the review period ends (anonymity).
- **FAIR-VR:** simulator screenshots.
- **SMART-TourBot:** a photo of the robot on tour, and the building map with the route. The `smart_tourbot_pkg` folder in the repository is empty, possibly an uncloned submodule.
- **RoboAgent Guard:** a hackathon demo video, if one exists.
- **Cultural heritage digitization:** no collection objects are shown; the 3D studio uses a generic stand-in vessel. The project links to the OU News article about the partnership. Add a public model only with the Delaware Nation’s permission.
- **LinkedIn and the AIROU lab profile** could not be retrieved, so nothing was taken from them.

## 7. Claims and items to confirm

- PACE final title (an earlier working title was “Same Cost, Different Outcomes …”).
- Shape Growth pilot figures (“560k points / 36k triangles”) are **not displayed** because they are not in the CV. Verify them against the original asset before adding them.
- Ph.D. start date: the CV says May 2026.
- `github.com/subhashchandra001/ou-ai-sp24` (JetBot) asked for authentication when cloned, so it may be private or renamed. `CS-5733-Computer-Vision-For-Autonomous-Vehicles` cloned as an **empty** repository.
- The Reactive TurtleBot year (shown as 2025) is inferred from the course term.
- The “Radio Energy Model” talk photo is assumed to be from the 2017 CSA summer school.
- The year of the radar-SLAM article.
- Photos showing other people (VR lab users, workshop and fellowship group photos): **approved for public use by the applicant on 14 Dec 2026.**
- Reuse of the plots and posters from your own repositories and site is assumed to be fine. Confirm this, and confirm that any co-authors agree.
- Faculty photos from the old site were deliberately **not** used. The VR/PPML GIFs and network backgrounds on the old site appear to be stock imagery and were excluded. `Autonomous Car.gif` was excluded because its origin is unclear.
- External links were not all reachable from the build environment (YouTube, Medium, Imagination in Action, Render). Click through them once before you submit.

## 6a. Text from your statements (14 Dec 2026)

The narrative fields that were empty are now filled from your own **Statement of Objectives** and **Personal Statement**, lightly condensed: the home research statement and vision, the four research threads (constellation), each group’s statement, “Why the Media Lab”, per-project questions and relevance, and the seven-chapter story on the Journey page. The transcript supplied the coursework list and GPA; the diploma supplied the conferral date (15 May 2026). The diploma and transcript images are **not** published.

Two judgement calls to review: the story includes your first F-1 visa refusal (as told in your statement), and the transcript’s individual grades are not shown — only course titles and the GPA. Because the site quotes your application essays, check the MIT Media Lab policy on reusing statement text publicly before you share the site with reviewers.

## 7a. Photos supplied on 14 Dec 2026

| Photo | Used where |
|---|---|
| Studio portrait (suit, burgundy shirt) | **Home hero portrait** (replaces the older sepia photo) |
| Rooftop at dusk, Charles River and Boston skyline | Home “Beyond the lab” (large tile), Journey page banner |
| Reading MIT Media Lab Camera Culture posters | Home “Beyond the lab”, Journey (“Visiting the MIT Media Lab”), Contact page |
| On the Imagination in Action stage | Home “Beyond the lab”, SMART-TourBot page |
| Imagination in Action AI Summit badge (April 2026, Stanford HAI / MIT CSAIL lanyard) | Home, SMART-TourBot page, Journey (Apr 2026 lightning talk) |
| With a Google bike at Google Bay View | Home, Journey (Imagination in Action – Silicon Valley, Sep 2026) |
| Beside the Tresata “NANDini — Data for AI Agents” banner | Home, RoboAgent Guard page, Journey (MIT NANDAHack, Jul 2026) |

**Not used, on purpose:** panel and stage photos of other speakers (they feature other people, not you); the selfie with an unnamed attendee and the group selfies (other people, not identified); the person exercising on a lawn (unrelated); the domed-ceiling shots (location not certain); the Google entrance shot (a near-duplicate of the Bay View photo). Add any of them back in `src/pages.tsx` (`BEYOND`) if you want.

**Please confirm:** which event the stage photo is from (captioned without a date); that the NANDini banner photo is from the NANDAHack (the caption does not name the event); and the date of the Media Lab visit (shown as 2026).

## 8. What was tested

- Production build (`npm run build`) succeeds with no TypeScript errors.
- Desktop (1440×900) and mobile (390×844) on every route: no console errors, no broken images and no horizontal overflow.
- Project filters and search; deep links; browser Back and the in-page Back button; unknown routes.
- Lightbox: opens from the keyboard, arrow keys move between images, Esc closes it, and focus returns to the image that opened it.
- Videos: muted preview starts only while visible and unloads when scrolled away; click switches to sound; an *Open on YouTube* fallback link is always shown; if a thumbnail fails, a styled placeholder replaces it.
- Threshold slider updates the confusion matrix; the Guard console scenarios work.
- Editing mode on and off; visible keyboard focus.
- `prefers-reduced-motion`: the hero replay is shown as a static full trace, the headline is not blurred, reveal animations are off, and nothing auto-animates.

## 9. Motion and autoplay

Everything that moves plays only while it is on screen, stops for good the moment a visitor touches it ("take control" pill), and is switched off entirely under `prefers-reduced-motion`.

| Where | What plays by itself |
|---|---|
| Home hero | real disturbance signal; headline blur; "From the field" photo slideshow; facts ticker; count-up figures |
| Videos | the visible video plays **muted and looped**; click for sound. The home reel advances every 14 s until the visitor scrolls it |
| Run replay | replays the real run, alternating smooth and uneven floors |
| ROC explorer | sweeps the decision threshold and alternates ROC / PR |
| Controller matrix, calibration | cycle environments / bins |
| Guard console | tours all ten recorded scenarios with a progress bar |
| Shape Growth 3D scanner (Three.js, lazy-loaded) | a four-leg gantry moves a hanging camera through a 4×4 top grid, then rings of 8 views at 0.62 / 0.42 / 0.24 / 0.09 m; a camera-feed inset shows what the camera sees; the point cloud and camera poses grow alongside. Both views can be orbited and zoomed; phase buttons and a slider jump to any capture |
| Heritage photogrammetry studio (Three.js, lazy-loaded) | a DSLR on a tripod photographs a stand-in vessel on a turntable: side rings at four heights, a 45° ring, overhead shots on a boom; the vessel is flipped and the sequence repeats. The point cloud grows in two chunks (upright / inverted) with the camera dome, then shows “aligned & merged”. Orbit, zoom, phase buttons, slider, DSLR-view inset |
| SLAM experiment footage | the TurtleBot 4 experiment video loops muted beside the log replay; the recorded feature count, inlier ratio and blur are shown next to it (separate recordings, not synchronised) |
| Guard digital twin | per scenario: lighting, floor, obstacle distance, person / private zone and raw-camera request from the recorded inputs; a ghost robot shows the requested motion and a solid robot performs the action the Guard allowed |
| Smoke lab | three synthetic smoke types drift over a generated test chart; a draggable clean/smoked divider; PSNR computed live |
| Project headers and cards | Ken Burns slideshows of each project's own images; projects with no images get a generative animation labelled "Illustrative animation · no data shown" |
| Research constellation | tours the four threads, sending signal pulses from the question to each thread's projects and lighting the Media Lab groups they feed; hover/focus/tap takes over; phones get tappable thread cards |
| Story (Journey page; 5-chapter teaser on home) | a sticky illustrated stage changes scene as each chapter scrolls into view: monsoon village, school under a tree, engineering, IISc VR lab, visa and flight, MIT library at night, Shape Growth |
| Journey | the timeline line fills as you scroll; photos drift slowly |

Muted autoplay of YouTube embeds works in all current browsers. Only videos on screen load an embed (the home reel previews one at a time); scrolled-away videos unload.

## 10. Design notes

Classic palette: ivory paper (#f7f4ee), navy ink (#1d2430), deep blue accent (#23506f), copper for live elements (#b8693e) and deep navy (#161c27) for the dark lab-bench bands. Tokens are at the top of `src/styles.css`; the “CLASSIC PASS” block at the end of that file holds the current overrides.


The look is a warm off-white editorial page with near-black type and a deep-green accent; dark “lab bench” bands hold the interactive data. The hero replays the robot’s real disturbance signal, and the headline blurs in step with it, echoing the motion-blur problem the research studies. Hovering over the headline steadies it; the replay can be paused and is off under reduced motion. Lab bands carry film grain and a slow light drift; a reading-progress bar runs along the top. There are no MIT logos and nothing implies affiliation.
