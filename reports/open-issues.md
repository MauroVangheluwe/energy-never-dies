# Open issues and missing information

Status on 3 December 2026, after the first import and build. Things only Mauro can fill in or decide.

## Missing in the documentation

- **Time tracking.** No hours exist in Notion or the project files. The Time page is empty until hours are registered (`npm run new:time-entry`). No hours were estimated.
- **Meetings without notes:** Coach meeting (13 Nov) and Expert DEV (13 Nov) contain no notes in Notion.
- **Meetings without participants:** Expert DEV (13 Nov, "…"), Expert DEV, Expert Design and Expert UX (27 Nov).
- **Statuses in Notion:** Expert DEV and Expert Design (27 Nov) have notes but status "Not started". Many past agenda items (expert desks, site visit, pitch submission, …) still have status "Backlog". They are shown as they are in Notion.
- **Pillars of agenda items:** 10 agenda items have no pillar in Notion.
- **AI usage:** the tool, prompts and dates of the AI-generated concept visualisations are not documented. The "My decisions & contribution" field of every AI entry is still empty.
- **Final installation:** not documented yet (event on 12 December).
- **Test moment (4 December):** no results yet; lab tests are at evidence level 4 or lower.

## Added from project files, to review

These posts were not in Notion. They are marked on the site ("Drafted from project files" or "AI draft") until reviewed:

| Post | Source | To check |
|---|---|---|
| Listening to Breath | Listening-session slides (Dutch) | English translation; real dates of the sessions (now 27 Nov = upload date) |
| My equipment list | Equipment slides | Date (now 27 Nov = upload date) |
| First TouchDesigner tests with Breath | Night-session log + test notes written by Claude (27 Nov) | Rewrite in your own words |
| AI-generated concept visualisations | Images in project files | Tool, prompts, date |
| A technical R&D lab… | Lab morning report + dev log (1–2 Dec) | Now a Draft (hidden) since the Test lab was emptied |
| Detection benchmark | Lab test P09 | Now a Draft (hidden) since the Test lab was emptied |

When a post is reviewed: remove `reviewNote` and set `origin: manual` (or keep `ai-draft` if the text stays AI-written).

## Language

- Three meetings (Visit on site, Expert UX, Expert DEV of 27 Nov) are written in Dutch. They are shown with a "Notes in Dutch" label. Translate them if the jury needs English.

## Not published on purpose

- `20261212_-_GZ_Cultuur.pdf` and `Gereserveerde_materiaal_Prov._Uitleendienst.pdf`: contain names, addresses and phone numbers. Kept in `_private/attachments/`.
- One site-visit photo with a person in it.
- The soundscape Breath (audio file).

## Deployment

- Live at https://maurovangheluwe.github.io/energy-never-dies/ (public repository, Pages via GitHub Actions).
- The repository is public, so its files (including the `origin`/`notion` fields in the Markdown files) can be read on GitHub. The site itself no longer mentions Notion.

## Required by the briefing, currently hidden

- **Time tracking** (hours per day) and **AI guidance** (critical and transparent) are both required by the briefing. Their pages are hidden (`src/pages/_time.astro`, `src/pages/_ai.astro`), see README > Hidden pages.
- The **Test lab** page is empty until the tests are added.
