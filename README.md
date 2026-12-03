# Energy Never Dies — process blog

Process blog for my Bachelor’s thesis **Energy Never Dies** (Mauro Vangheluwe, DEVINE, Howest, 2026–2027), an immersive audiovisual installation for **Transfo Intiem** in Zwevegem.

Built with [Astro](https://astro.build), Markdown content collections, plain CSS and a little [GSAP](https://gsap.com). It is a static site, deployed automatically to GitHub Pages.

- Live site: `https://maurovangheluwe.github.io/energy-never-dies/` (once GitHub Pages is switched on, see [Publishing](#publishing))
- Design: based on my Capita Selecta demos (white, black lines, Archivo + IBM Plex Mono), with a cornflower blue accent (`#6495ED`).

---

## Contents

1. [Quick start](#quick-start)
2. [How the project is structured](#how-the-project-is-structured)
3. [Adding content](#adding-content)
   - [A blog post](#a-blog-post) · [A technical test](#a-technical-test) · [A meeting](#a-meeting-or-feedback-session) · [Working hours](#working-hours) · [Planning items](#planning-items) · [AI usage](#ai-usage) · [Images and videos](#images-and-videos) · [Documents](#documents) · [Tags and categories](#tags-themes-and-categories)
4. [Editing on the site itself](#editing-on-the-site-itself-edit-mode) · [Editing in /admin](#editing-in-the-browser-admin)
5. [Importing Notion content](#importing-notion-content) · [Updating the technical lab](#updating-the-technical-lab)
6. [Previewing](#previewing)
7. [Publishing](#publishing)
8. [How GitHub Actions works](#how-github-actions-works)
9. [Common problems](#common-problems)
10. [Changing the design](#changing-the-design)
11. [Privacy: what is and is not published](#privacy-what-is-and-is-not-published)

---

## Quick start

You need **Node.js 22.12 or newer** (24 recommended) and npm. Check with `node -v`.

```sh
npm install        # once, installs Astro and the other dependencies
npm run dev        # starts the site on http://localhost:4321
```

Stop the server with `Ctrl + C`.

| Command | What it does |
|---|---|
| `npm run dev` | Local development server with live reload |
| `npm run build` | Production build into `dist/` (also validates all content) |
| `npm run preview` | Serves the production build locally |
| `npm run check` | Type and content check |
| `npm run validate` | `check` + `build` |
| `npm run new:post` | New journal post |
| `npm run new:test` | New journal post with a technical test block |
| `npm run new:meeting` | New meeting / feedback session |
| `npm run new:event` | New agenda item |
| `npm run new:time-entry` | Register working hours |
| `npm run new:ai` | New AI usage entry |
| `npm run import:notion` | Import / update content from a Notion export |
| `npm run import:lab -- "<path>"` | Update the list of lab tests |
| `npm run publish` | Validate, commit and push (asks for confirmation) |

---

## How the project is structured

```
.
├── .github/workflows/deploy.yml   GitHub Actions: build + deploy to GitHub Pages
├── docs/briefing.md               The official school briefing
├── public/                        Files copied as-is (favicon, og.png, lab previews, documents)
├── reports/import-report.md       Result of the last Notion import
├── scripts/                       Import script, "new:*" commands, publish command
├── templates/                     Templates used by the "new:*" commands
├── _private/                      NOT in git: raw Notion export, private PDFs (see .gitignore)
└── src/
    ├── config/
    │   ├── site.ts                Project info, navigation, people
    │   └── taxonomy.ts            Pillars, themes, statuses, types (filters)
    ├── content/                   ← ALL CONTENT LIVES HERE
    │   ├── journal/               Blog posts (Markdown), also technical tests
    │   ├── meetings/              Meetings & feedback (Markdown)
    │   ├── agenda/                Planning items (Markdown)
    │   ├── time/entries.json      Working hours
    │   ├── ai/                    AI usage log (Markdown)
    │   └── lab/tests.json         Tests of the technical R&D lab (generated)
    ├── content.config.ts          Schemas: which fields each content type has
    ├── assets/media/              Images used in content (optimised at build time)
    ├── components/                Reusable Astro components
    ├── layouts/BaseLayout.astro   Page shell: <head>, top bar, footer
    ├── lib/                       Helpers (dates, URLs, content queries)
    ├── pages/                     One file per page / route
    ├── scripts/                   Browser scripts: filters, motion, past/upcoming
    └── styles/                    tokens.css (design tokens) + global.css
```

**Content and presentation are separate.** You only touch `src/content/` (and `src/assets/media/` for images) to add or update content. The pages pick everything up automatically.

Every content file starts with **frontmatter** (the part between `---` lines). The fields are validated by `src/content.config.ts`: if a field is missing or wrong, `npm run dev` / `npm run build` shows exactly which file and which field.

---

## Adding content

### A blog post

```sh
npm run new:post
```

Answer the questions (press Enter for the default). This creates `src/content/journal/<title>.md` with all fields and a structure (Context, Process, Result, Reflection).

Important fields:

| Field | Meaning |
|---|---|
| `title`, `summary` | Shown in lists and at the top of the post |
| `date`, `endDate` | `YYYY-MM-DD`. `endDate` is optional (date range) |
| `pillars` | One or more of `experience-design`, `visual-design`, `development` |
| `themes` | Free list, e.g. `Research`, `Testing`. New themes appear in the filters automatically |
| `status` | `Draft` (**never published**), `In Progress` or `Published` |
| `evidence`, `documents`, `sources` | Links shown at the bottom |
| `gallery`, `videos`, `cover` | Images and videos |
| `ai` | AI transparency for this post |
| `related` | Ids (file names without `.md`) of related posts |
| `origin`, `reviewNote` | Where the text comes from; `reviewNote` is shown as a notice at the top |

> A new post starts as **Draft** so unfinished work is never published by accident. Set `status: In Progress` or `status: Published` when it is ready.

Write the text in Markdown under the frontmatter: `## Heading`, `**bold**`, lists, tables, `> quotes`, code blocks with three backticks.

### A technical test

```sh
npm run new:test
```

Same as a post, plus a `test:` block with research question, hypothesis, equipment, setup, procedure, iterations, settings, measurements, data, results, conclusion, limitations and next steps. It is shown as a structured block in the post and the post gets a “Technical test” label in the journal. See `src/content/journal/touchdesigner-first-tests.md` for a complete example.

`evidenceLevel` (1–6) uses the same scale as the R&D lab: 1 concept · 2 code written · 3 runs · 4 tested with simulation · 5 tested on real hardware · 6 tested in the installation.

### A meeting or feedback session

```sh
npm run new:meeting
```

Creates `src/content/meetings/<title>-<date>.md` with Questions / Feedback / Reflection / Next steps. Fields: `type` (Client, Coach, Expert, Location visit, …), `participants`, `pillars`, `status`, `lang` (`en` or `nl`), `gallery`, `related`.

### Working hours

```sh
npm run new:time-entry
```

Asks for date, hours, task, pillar and notes and adds an entry to `src/content/time/entries.json`. The **Time** page then shows the total, hours per day, per week and per pillar, and the list of entries.

You can also edit the JSON directly:

```json
[
  { "id": "2026-12-04-1", "date": "2026-12-04", "hours": 3.5, "task": "Test moment", "pillar": "development", "notes": "Optional" }
]
```

Each `id` must be unique. Only registered hours are shown; days without entries are not counted.

### Planning items

```sh
npm run new:event
```

Creates `src/content/agenda/<title>.md`. Fields: `start` (`2026-12-11T08:30:00+01:00`, or just `2026-12-11` for all day), `end`, `allDay`, `type` (Deadline, Meeting, Expert Desk, Site Visit, Work Session, Other), `pillars`, `priority`, `status`, `location`, `notes`. Text under the frontmatter is shown under “Details”.

Past / upcoming is decided in the visitor’s browser, so the site never shows an old “upcoming” list, even without a rebuild.

### AI usage

```sh
npm run new:ai
```

Creates `src/content/ai/<title>.md`: tools, purposes, summary, related posts, `limitations` (what went wrong) and `decisions` (your own decisions and contribution). Entries without `decisions` show “To be completed by Mauro” on the AI page. Link an entry from a post with `ai.entries: [<id>]`.

### Images and videos

1. Put images in `src/assets/media/<post-id>/` (JPG, PNG or WebP). Astro resizes them, makes responsive versions and removes EXIF/GPS data when building.
2. Use them in the frontmatter:

   ```yaml
   cover:
     src: ../../assets/media/my-post/cover.jpg
     alt: What is in the image
   gallery:
     - src: ../../assets/media/my-post/photo-1.jpg
       alt: What is in the image
       caption: Optional caption
   ```

   or in the text: `![What is in the image](../../assets/media/my-post/photo-1.jpg)`.
3. **Always write an `alt` text** (for screen readers).

Videos: upload to YouTube/Vimeo and link them, or put a small `.mp4` in `public/videos/` and use:

```yaml
videos:
  - url: videos/my-test.mp4       # file in public/videos/, or https://youtu.be/...
    title: Short description
```

Large video files make the repository heavy; prefer an external link for anything over ~20 MB.

### Documents

Put PDFs or data files in `public/documents/<post-id>/` and link them:

```yaml
documents:
  - label: Measurements (CSV)
    url: documents/my-post/measurements.csv
```

Check documents for personal data (names, phone numbers, addresses) before you publish them.

### Tags, themes and categories

- **Themes** are free text in each post. A new theme appears in the filters as soon as a post uses it. To control the order, add it to `themes` in `src/config/taxonomy.ts`.
- **Pillars** are fixed (three, from the briefing) and defined in `src/config/taxonomy.ts` (label, colour, description, and the Notion names that map to them).
- **Meeting types, agenda types and statuses** are free text too; the lists in `taxonomy.ts` only set the order of the filter buttons.

Filters are never hardcoded in pages: they are derived from the content.

---

## Editing on the site itself (edit mode)

Add `?edit` to any page URL, for example `https://maurovangheluwe.github.io/energy-never-dies/?edit`. Edit mode stays on in that browser until you choose *⋯ › Bewerkmodus uit* (or open a URL with `?edit=off`). Visitors never download the editor code.

- **Text:** click a title, summary or text on a post or meeting page and type. Select text for bold, headings, lists, quotes and links.
- **Photos:** add, replace or remove the cover photo and gallery photos right on the page. Photos are resized to max. 2000 px.
- **Gegevens:** all fields of the page (date, status, pillars, themes, links, …).
- **+ Nieuw:** a new post (starts as Draft), meeting or agenda item. **✎ / ×** on rows in lists and the agenda edit or delete them.
- **↶ Ongedaan:** go back one step. *⋯ › Alles terugzetten* drops all unsaved changes.
- **Opslaan:** writes everything as one commit on `main`; the site is live 1–2 minutes later. Needs a GitHub token (asked the first time, kept only in that browser; same token as for /admin).
- **Kopieer:** puts a readable list of all changes on the clipboard, to paste in a chat.

Unsaved changes are kept in the browser (localStorage, photos in IndexedDB), so you can move between pages before saving. The code is in `src/scripts/edit/`.

## Editing in the browser (/admin)

You can add, change and delete journal posts, meetings and agenda items without touching the code:

1. Open **https://maurovangheluwe.github.io/energy-never-dies/admin/**.
2. Click **Sign In Using Access Token** and paste a GitHub token (see below). The browser remembers it.
3. Edit, upload images, and click **Save**. Every save is a commit on `main`; GitHub Actions rebuilds the site and it is live after 1–2 minutes.

Visitors and teachers only see the public site. `/admin` shows a sign-in screen, and only a token with write access to this repository can save anything. The page has `noindex`, so search engines skip it.

**Token (one time):** GitHub → Settings → Developer settings → Personal access tokens → *Fine-grained tokens* → *Generate new token*. Repository access: *Only select repositories* → `energy-never-dies`. Permissions: *Contents: Read and write*. Choose an expiry date after the jury (e.g. 31 January 2027). Never share or commit this token.

- **Draft** posts are saved in the repository but not built, so they never appear on the site.
- Uploaded images go to `src/assets/media/uploads/` and are optimised at build time. Always fill in the image description (alt text).
- Agenda times are entered in Belgian time.
- Empty fields are left out of the file, so they never break the build. If a save breaks the build anyway, the previous version stays online; check the *Actions* tab on GitHub for the error.
- The editor is [Sveltia CMS](https://github.com/sveltia/sveltia-cms). Its configuration is in `public/admin/config.yml`.

### Hidden pages (easy to restore)

The briefing asks for **time tracking** (“an overview of how many hours you spent per day”) and **AI guidance** (“be critical and transparent”). Both pages are hidden for now, not deleted:

- `src/pages/_time.astro` and `src/pages/_ai.astro` (Astro skips files that start with `_`). Rename them back to `time.astro` / `ai.astro` and add them to `nav` in `src/config/site.ts`.
- The previous version of the technical lab page is in `src/pages/_lab-archive.astro`; its data (`src/content/lab/tests.json`) is in the git history (commit 0fcdc6d).

## Importing Notion content

The first import is done. To import again after changing things in Notion:

1. In Notion: **⋯ → Export → Markdown & CSV**, include subpages, and download the zip.
2. Save it as `_private/notion-export.zip` (this folder is never committed).
3. Run:

   ```sh
   npm run import:notion
   # or: npm run import:notion -- path/to/other-export.zip
   # dry run (only the report): npm run import:notion -- --dry-run
   ```

4. Read `reports/import-report.md`.

What the importer does:

- Reads the **Process Journal**, **Meetings & Feedback** and **Project Agenda** databases (names set in `scripts/import.config.json`).
- **No duplicates:** every file remembers its Notion id. An existing entry is updated, not created again, even if you renamed the file.
- **Keeps your own additions:** fields that do not come from Notion (gallery, cover, test, ai, reviewNote, related, …) are kept.
- **Keeps your local edits:** if you edited the text of an imported file in VS Code, the Notion text is *not* applied and the report says so.
- **Attachments are private by default:** they are copied to `_private/attachments/` and listed in the report. To publish one, add its file name to `publishAttachments` in `scripts/import.config.json` and run the import again.
- Maps Notion pillar names (`UX Research`, `Design`, …) to the three pillars, parses Notion dates and times, flags Dutch notes, empty pages, past items still on “Backlog”, and so on.

After the import, Notion is not needed for the website.

---

## Updating the technical lab

The **Lab** page lists the tests of the `Energy-Never-Dies-Technical-RD` lab. To update it after the lab changes:

```sh
npm run import:lab -- "/path/to/Energy-Never-Dies-Technical-RD"
```

This reads every `meta.json`, writes `src/content/lab/tests.json` and copies small previews to `public/lab/`. English names are in `scripts/lab-names.en.json`; add a line there for a new test. When a test reaches level 5 or 6 (real hardware / installation), update its `evidence` in the lab’s `meta.json` and run the command again.

---

## Previewing

- `npm run dev` → http://localhost:4321. Changes appear immediately.
- `npm run build && npm run preview` → the exact production version.
- Drafts (`status: Draft`) are never shown, also not locally. Set the status temporarily to `In Progress` to preview a post.

---

## Publishing

### Every day

```sh
npm run publish
```

This checks and builds the site, shows the changed files, asks for a commit message and asks you to type `yes`. Only then it commits and pushes. GitHub Actions deploys the new version in 1–2 minutes.

You can also do it yourself (or with the Source Control panel in VS Code):

```sh
git add -A
git commit -m "Add coach meeting 4 December"
git push
```

### One-time setup on GitHub

1. The repository is `MauroVangheluwe/energy-never-dies`.
2. **Make it public** (GitHub Pages is free for public repositories): *Settings → General → Danger Zone → Change visibility → Public*.
3. **Switch on Pages:** *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
4. Run the workflow once: *Actions → Deploy to GitHub Pages → Run workflow* (or push a commit).
5. The site is live at `https://maurovangheluwe.github.io/energy-never-dies/`.

---

## How GitHub Actions works

The workflow is `.github/workflows/deploy.yml` (the official Astro approach with `withastro/action`):

1. **Trigger:** every push to `main`, or by hand (*Actions → Deploy to GitHub Pages → Run workflow*).
2. **Build job:** checks out the code, works out the site URL and base path from the repository name, installs the dependencies with the lockfile, runs `npm run build` and uploads `dist/`.
3. **Deploy job:** only runs if the build succeeded, and publishes the build to GitHub Pages.

If the build fails (for example a typo in frontmatter), nothing is deployed and the live site stays as it was. You get an e-mail from GitHub and the red ✕ in the Actions tab shows the error.

Permissions are limited to `contents: read`, `pages: write` and `id-token: write`. No tokens or secrets are needed.

**Base path:** the site lives under `/energy-never-dies/`. All internal links use the `href()` helper (`src/lib/url.ts`), so they work locally (`/`) and online (`/energy-never-dies/`). Use `href()` for every new internal link in a component or page. In Markdown, use relative links like `../other-post/`.

---

## Common problems

| Problem | Solution |
|---|---|
| `InvalidContentEntryDataError` | A frontmatter field is missing or wrong. The message names the file and the field. |
| `ImageNotFound` | The image path is wrong. Paths are relative to the Markdown file, e.g. `../../assets/media/...`. |
| Page works locally but 404 online | Internal link without `href()` / starting with `/`. Use `href('journal/')` in components, relative links in Markdown. |
| CSS or images missing online | Same cause: a hardcoded `/` path. Files in `public/` also need `href()`. |
| Actions: “Get Pages site failed” / deploy error | Pages is not switched on, or the source is not “GitHub Actions” (*Settings → Pages*). |
| Actions: `npm ci` fails | `package-lock.json` is out of date. Run `npm install` locally and commit the lockfile. |
| A post does not appear | Its `status` is `Draft`. |
| Site shows the old version | Wait for the Actions run to finish, then hard refresh (`Cmd + Shift + R`). |
| Warning “collection time is empty” | Normal until you register hours. |
| Custom domain | Add `public/CNAME` with your domain and a repository variable `SITE_URL` (e.g. `https://blog.example.com`). |

---

## Changing the design

- **Colours, fonts, sizes, spacing:** `src/styles/tokens.css`. The accent colour is `--accent` (decorative) and `--accent-text` (a darker version for small text, for contrast).
- **Global styles, Markdown typography, buttons:** `src/styles/global.css`.
- **Components:** each component in `src/components/` has its own scoped styles.
- **Motion:** `src/scripts/motion.ts` (title reveal, scroll reveal, bars). Everything is switched off when the visitor prefers reduced motion. Page transitions use native browser view transitions (`@view-transition` in `global.css`).
- **Navigation and project info:** `src/config/site.ts`.

---

## Privacy: what is and is not published

- `_private/` (raw Notion export, the briefing PDF, Notion attachments) is in `.gitignore` and never pushed.
- The two equipment PDFs from Notion contain names, addresses and phone numbers, so they are **not** published.
- Photos are re-encoded without EXIF/GPS data. The photo of a person from the site visit was left out.
- The soundscape *Breath* itself is not in this repository.
- No credentials or tokens are needed or stored.
