# dsh-writing-workbench

A **writing workbench** for DeepSeek Harness: a standalone space for long-form technical articles, review, an evolving shared rulebook, and publication packs for WeChat and X Articles.

English | [中文](README.zh.md)

## Current shape

- Independent left-sidebar entry: **Writing workbench**.
- Project list, project creation, and a project page.
- A workbench-level **Library** for reusable sources and materials. A material has a concept form (`fact`, `quote`, `data`, `example`, `counterexample`, `definition`, `question`, `idea`, `experience`), a source link with locator, confidence, status and tags. Sources can be pinned directly to a project before any material is extracted. Directed links (`supports`, `contradicts`, `qualifies`, `example-of`, `defines`, `causes`, `part-of`, `related`, `responds-to`) form a visual concept map: nodes are grouped by form and arrows show relationships. Search, form/status/project filters and a **Review queue** for inbox or unverified/single-source/disputed materials sit above the map.
- A **Styles** library for annotated style cards, voice samples and before/after examples. Cards record a dimension, context, reader effect, short excerpt and source, annotation, transferable move, avoid/when-not-to-use, tags and project pins. Voice samples record a register (`conversational`, `reflective`, `explaining`, `argumentative`, `narrative`, `other`) in addition to excerpt, note and provenance. They guide review and revision; they are not copied into articles.
- **Review comments** on the article: **Read & comment** opens a read-only reader for `article.md`. Select a passage or a few sentences for an inline comment, or comment on the whole article. You and AI can both author comments, append replies and resolve comments; resolved comments show who resolved them. The sidebar separates **Open** and **Resolved** comments into two tabs with counts, marks the author and status, and supports replying, editing, resolving or reopening, and deleting. Article highlights follow the active tab. Comments live in `reviews/comments.json`; after the article changes, selection comments relocate by quote and context, and an unmatched comment stays visible with its original quote. During revision AI resolves comments it has actually addressed; for a comment it rejects or defers it may reply with the reason but leaves it open. Open comments block approval.
- **AI extraction drafts** for both Library and Styles. Start an extraction for a project or for **Workbench (no project)**, attach historical or research documents in the opened DSH session, and the extraction workflow asks the model to propose source/material/link or style-card/voice-sample drafts with provenance. Drafts stay outside the Library and Styles until you Edit, Accept or Reject them in the Workbench; project drafts are accepted pinned to the project, workbench-only drafts are accepted unpinned. AI cannot accept or reject drafts.
- Sources, materials, style cards and voice samples can be pinned to projects. Project pages show visible research sources (directly pinned or referenced by pinned materials), the pinned materials summary, and style/voice references; project-scoped state exposes only those visible records, never unpinned or other-project records.
- Archive and restore projects. Archived projects are hidden from the active list by default, are read-only, and keep their files, rules and history. Delete is available only on an archived project's page: the folder moves to `<workbench root>/.trash/`, project-only rules and pending candidates are removed with a history snapshot, and the project id is never reused. The model tool cannot delete projects.
- The project page shows the stage (with a **Stage** select to change it directly, including marking published work **Done**), next action, which deliverables exist, project exceptions and shared rules.
- Reusable lessons from a review appear as **rule candidates**. They become rules only after you confirm them in the UI. Rules can be revoked; changes stay in the evolution record.
- The `writing-workbench` skill covers brief, research, outline, draft, review, revision, WeChat handoff and X Articles handoff.
- The `writing_workbench` tool reads and updates projects, stage, rules and candidates; it can also save sources, materials, links, style cards and voice samples, create AI review comments, edit its own comment notes, reply to comments, resolve comments addressed during revision, write project-scoped extraction drafts, pin records to the current project, and build the WeChat and X Articles handoff packs. Destructive library deletes, review-comment deletion/reopening and editing another author's note, and draft accept/reject are UI-only.
- The `writing_audit` tool checks countable constraints: reading time, semicolons, multiple colons, full-width parentheses, em dashes, duplicate sentences, headings, and missing relative images.
- The WeChat end is a local pack: `publish/wechat/article.md`, `meta.json`, `images.json`, `handoff.md`. `prepare-wechat` copies the source and rewrites relative image paths, but never overwrites an existing adapted article, metadata or the source. **WeChat pack** opens an in-workbench mobile preview (generating the pack locally when missing) with **Copy rich text** for pasting into the WeChat editor; local images, including GIFs, are embedded into the copied rich text so the WeChat editor uploads them on paste; GIFs over the WeChat paste limits (≤4.8 MB, ≤300 frames, width ≤1080) are flagged in the preview with **Optimize GIFs for WeChat**, which writes compliant copies under `publish/wechat/figures/` using the host's ffmpeg and rewrites only the pack's image references, while missing or rejected images must still be uploaded or replaced in the WeChat editor. [md.doocs.org](https://md.doocs.org/) is optional, and there is no automatic login or publishing.
- The X Articles end is a second local pack: `publish/x-articles/article.md`, `meta.json` (`title`, `cover`, `source`), `images.json`, `handoff.md`. **X Articles pack** generates or opens the pack and shows a local preview. The preview offers **Copy for X** for manual transfer and **Connect X → Create X draft** when an X developer app is configured. The API path uploads body images and GIFs through X's media endpoints, prepares GIFs over X's 1280×1080 / 350-frame / 15 MB recommendations with local ffmpeg, optionally uploads a local cover, converts the pack Markdown to X's DraftJS `content_state`, and calls the official Articles endpoint to create a draft. It never publishes; review and publishing stay manual. X OAuth 1.0a app credentials and user access tokens are stored only in `<workbench root>/x-auth.json` (mode 0600), never in project state or model context. The manual copy path omits the leading H1, keeps H2/H3, makes deeper headings bold, converts tables to lists and code blocks to quotes, and replaces body images with `[Image N]` placeholders; X's rich-text paste does not carry images or GIFs. The preview's Images card lists each image with **Copy image** and **Download** (GIFs are tagged). In X, set the title and upload the cover separately when using Copy for X, and use X's Insert menu for native tables, code blocks and dividers.
- Xiaohongshu, auto-publish and a dedicated article editor are not in v1.

## Install

```bash
dsh plugin --profile desktop add /absolute/path/to/dsh-writing-workbench
```

You can also add this local directory through **Plugins → Add plugin** in DSH.

After installation a **Writing workbench** entry appears in the left sidebar.

## Workbench folder

The default root is:

```text
~/writing-workbench
```

It is created on the first project. Open the workbench **Settings** tab and use **Change folder…**, or set the plugin's `root` option, for another absolute or `~/…` path. The dialog's **Choose folder…** uses DSH's directory picker: the native OS chooser on macOS, Windows and desktop Linux with Zenity/KDialog, and an in-app folder browser on the browse backend (remote or headless hosts). You can also type the path directly. Changing the folder only switches where the workbench reads; files in the previous folder stay where they are. Existing data in the old default `~/git/src/github.com/flyer103/writing` is moved to the new default once when no explicit `root` is configured.

```text
writing-workbench/
  state.json
  x-auth.json                # optional X API credentials; mode 0600; never in project state
  projects/
    <project-id>/
      BRIEF.md
      sources/
      OUTLINE.md
      article.md
      reviews/                 # *.md reports and comments.json
      publish/wechat/
      publish/x-articles/
```

`state.json` holds the project index, rules, candidates, history, pending extraction drafts and the workbench-level Library (sources, materials, links, style cards, voice samples). Article and project research notes remain ordinary Markdown files you can edit directly. A state file from an earlier version without `library` or `extractionDrafts` is read with an empty library or draft list.

## Use

1. Open **Writing workbench** from the left sidebar.
2. Use **New project** to create a project. It starts in the `brief` stage.
3. On the project page, **Continue writing** opens a normal DSH session and pre-fills the composer with the prompt. Press Send, and the conversation handles brief, research, outline and drafting.
4. Open **Library** to add sources and materials, link them into a concept map, and pin the ones the current article should use. A source row can be pinned to a project on its own; a material is pinned separately. Use **AI extract research materials**, choose a project or **Workbench (no project)** as the target, attach documents in the opened session, then Edit / Accept / Reject the pending drafts at the top of Library; source/material/link drafts do not enter the Library until accepted, and workbench-only records are not pinned to a project. **Review queue** filters to inbox or single-source/unverified/disputed materials. The map is a filterable graph, not a bookmark wall: materials without links still appear, but are not presented as connected evidence.
5. Open **Styles** to keep annotated style cards, voice samples and before/after examples. Style cards are grouped by dimension and voice samples by voice register, each with per-group counts and collapsible sections, dimension/register filters and search auto-expansion. Use the project pin checkboxes to make them available to a project. **AI extract style references** opens a document-extraction session for a selected project or **Workbench (no project)**; attach your own history, then review style-card/voice-sample drafts with exact excerpts and provenance (title, location, optional URL). Nothing enters Styles until you accept it; workbench-only records can be pinned later. A project page shows visible sources, pinned materials, form counts, combined links, style cards and voice samples, with **Open in Library** / **Open styles** buttons. Its project filter in Library shows the same visible sources.
6. **Deliverables** shows a **Review loop** after `reviews/` once an article exists: `Review ⇄ Revise → Approve`. **Read & comment** opens a read-only reader for `article.md`; select a passage or a few sentences for an inline comment, or write a whole-article comment. You and AI can both annotate (AI comments are created during review), reply and resolve; replies appear under each comment and resolved comments show whether you or AI resolved them. The sidebar marks author and open/resolved and lets you reply, edit, resolve/reopen or delete. During **Revise**, AI resolves each comment it has actually addressed; for a comment it rejects or defers it may reply with the reason but must leave it open. Open comments block **Approve** until resolved or deleted. Review and revision repeat until you click **Approve**; any later edit to the article, including your own requested revision, makes the approval stale and returns to **Needs re-review**. **Revise** is available whenever an article exists; unresolved comments are treated as your selected revision requests, and without comments or a specific request it lists the latest report's findings and waits for your selection. Loop buttons open a DSH session with the matching prompt; **Approve** is a workbench-only action, not available to the model tool. Review and revision prompts point at the project's pinned Library items and style references; the skill uses a severity-based review rubric and asks for a response table when revising.
7. **Output channels** below Deliverables has a **WeChat** tile: open or prepare the pack there. Check the article, click **Copy rich text**, paste into the WeChat editor, replace any missing or rejected images, fill the title/digest/author/cover from `meta.json`, then publish in WeChat. The preview and copied rich text render the body only: a leading level-1 title heading in the pack article is omitted, so set the title from `meta.json` in the WeChat editor. **Copy rich text** embeds local images (including GIFs) as data URLs; if an image cannot be embedded the copy still succeeds with a partial-copy warning. If a local GIF exceeds the WeChat paste limits (≤4.8 MB, ≤300 frames, width ≤1080), the Images card lists its size, frames and width and offers **Optimize GIFs for WeChat**: the host runs ffmpeg to create compliant copies in `publish/wechat/figures/` and updates only the pack image references (the source article and original GIFs stay untouched). **Adapt with AI** is optional for adapting the article first. After publishing, choose **Done** in the project page's **Stage** select; stage changes can be made at any time.
8. The **X Articles** tile in **Output channels** generates `publish/x-articles/` locally if needed and opens the preview. To have body images and GIFs appear in the draft automatically, click **Connect X**, complete the PIN authorization, then click **Create X draft**; the workbench uploads the media and creates a private X Article draft, and never publishes it. Check the draft in X and publish it manually, then set the stage to **Done**. Without an X connection, click **Copy for X**, paste the body into the X Articles editor, and use the Images card's **Copy image** at the matching `[Image N]` placeholder or **Download** plus X's Insert → Media; GIFs should use Download if clipboard paste loses animation. When using Copy for X, fill the title from `meta.json` and upload the cover separately; use X's Insert menu for native tables, code blocks and dividers. **Adapt with AI** is optional for adapting the article first.
9. Rule candidates live on the **Evolution** page. Nothing becomes active before you confirm it; confirmed rules can be revoked from **Rules**.

Rule scope:

- `workbench`: shared across articles, the default.
- `project`: an exception for one project, shown explicitly on that project page and in Rules.
- A one-off edit instruction is not a rule.

## X API drafts

The X draft path is optional and UI-only: the `writing_workbench` tool cannot read the credentials, start authorization or create a draft.

1. In the [X developer portal](https://developer.x.com/en/portal/dashboard), create or select an app, enable **OAuth 1.0a**, set app permissions to **Read and write**, and set a callback URL (required even for PIN authorization). The app's API plan must permit user-context Articles requests; X may require a paid plan.
2. In the X Articles preview, click **Connect X**, enter the app's Consumer Key and Consumer Secret, click **Get X PIN**, open the X authorization page, approve the app, and enter the numeric PIN shown by X. **Disconnect** removes the stored credentials.
3. Review `meta.json` and the pack, then click **Create X draft**. The workbench uploads body images/GIFs, optionally uploads a local cover, and creates a private draft. X-API failures, missing or remote body images, unsupported files and GIF preparation errors are shown without creating a draft. At most eight inline body images are sent.
4. Open X Articles, check the draft's formatting and images/GIFs, and publish manually. The workbench has no publish action.

Credentials and tokens live in `<workbench root>/x-auth.json`, mode 0600, and are never returned by the status route, written to `state.json` or sent to the model. A GIF that exceeds X's recommendations is resized/recompressed into a temporary copy for upload; the project's source image is not changed. GIFs are uploaded as `tweet_gif`; if X rejects the media category or the app's API access, X's error is shown and no draft is created.

## Known boundaries

- The project-page actions call `uiWorkspace.startSession(undefined, { prompt })` to open a new session. They do not record a session id or permanently bind a DSH session to a project.
- Archive is a state and UI guard. The plugin's tool refuses project writes on archived projects, but ordinary file tools can still edit files in an archived folder.
- Delete moves the folder to `.trash/`; there is no UI to empty it. Close any active writing session for the project before deleting, because a session still writing to the old path can recreate an orphan folder.
- Each action prompt carries the project id, and the skill passes it to `writing_workbench state`. That returns a project-scoped view: the current project, shared workbench rules, shared candidate texts, this project's own candidates and history, only the Library records visible to this project (directly pinned sources, sources referenced by pinned materials, pinned materials, links whose endpoints are both pinned, style cards and voice samples), and that project's pending extraction drafts. Other projects' descriptions, candidate evidence, history, unpinned library records and drafts stay out of the session context.
- The model tool's `state` without a project id returns an empty Library and no extraction drafts. Library writes require a live `projectId`; saving with it pins accepted records to that project. Updating by id is limited to materials, style cards and voice samples already pinned to that project, or a source directly pinned or referenced there. Extraction drafts are project-scoped or workbench-level; the model can create or update pending drafts with `save-extraction-draft`, omitting `projectId` for a workbench-level draft. Workbench-level drafts never enter project-scoped views and cannot reference project records. Accepting or rejecting drafts is UI-only; the extraction workflow (prompt and skill) asks the model to propose drafts instead of calling the ordinary formal save actions, though those actions remain available for other writing work. Pinning an arbitrary existing global record, unpinning and deleting Library records are workbench-UI actions; the UI and HTTP API remain the author's global curation surface.
- Creating a project only creates its folder and state. The writing session produces `BRIEF.md`, `OUTLINE.md`, `article.md` and the rest; a missing file means the stage has not been reached.
- **Continue writing** has been verified through opening a new session, pre-filling the prompt, and sending it: the `writing-workbench` skill read the workbench state and rules, drafted `BRIEF.md`, and stopped at the confirmation gate. A disposable sample project also verified the review flow: the review wrote a report without changing the article, proposed three candidates, and one candidate was confirmed and revoked through the Evolution and Rules UI. The test project was then removed.
- Rule candidates after a review depend on the model following the skill and calling `writing_workbench`. The plugin does not force a review turn to produce them.
- There is no UI yet for importing an individual existing project folder; choosing a workbench folder reads its `state.json` and `projects/`.
- Review approval is recorded only through the workbench's **Approve** button; the model tool cannot approve a review, and editing the article after approval invalidates it.
- Only Chinese and English UI are provided. There is no standalone article editor or multi-user collaboration.
- WeChat final publishing is still manual in the official-account editor. The workbench now prepares the pack locally and provides a mobile preview with **Copy rich text**, so md.doocs.org is optional; local images (for example `figures/fig.png`) are embedded as data URLs in the copied rich text, leaving image upload to the WeChat editor on paste; GIFs must satisfy the WeChat paste limits (≤4.8 MB, ≤300 frames, width ≤1080), which the preview flags and can fix with ffmpeg-generated copies; missing or rejected images must still be uploaded or replaced there, and the workbench does not log in or publish automatically. A real paste into the WeChat editor and a published WeChat draft were not verified; the skill asks for an `images.json` inventory.
- X Articles final publishing is still manual in X. With an X connection, the workbench uploads body images/GIFs and asks the official X Articles API to create a private draft; without one, X's rich-text paste still carries no images or GIFs, so the preview offers placeholders plus per-image **Copy image** and **Download**. Native tables, code blocks and dividers still need X's Insert menu in the manual path, the title and cover are separate when using Copy for X, and the cover is uploaded only when a local file is configured for API draft creation. Live OAuth 1.0a PIN authorization and uploads of six body images (including four chunked `tweet_gif` GIFs) were verified for `@flyer103`, but X rejected `POST /2/articles/draft` with `403 You are not authorized to create or publish articles. A Premium subscription is required.` even though `/2/users/me` reported `subscription_type: PremiumPlus`. A minimal valid text-only draft was also rejected with the same 403, so the block is not caused by the article content or media. No X draft was created. Successful API draft creation, X's acceptance of the uploaded media in Articles, and the appearance of images/GIFs in X remain unverified; check the developer app's Articles/API access or X's entitlement. Unit tests use a fake X API, and GIF preparation was checked locally with ffmpeg. Copying an image to the clipboard requires a focused workbench window. The workbench never publishes automatically.

## Development

```bash
npm run check   # node --check for the Host, Client and library modules
npm test        # node --test; host, store and client unit tests
```

There is no build step and no third-party runtime dependency. Unit tests do not replace GUI verification after installing; see `AGENTS.md`.

- [docs/DESIGN.md](docs/DESIGN.md) — interaction direction, Library/style model and acceptance scope.
- [docs/CONTRACT.md](docs/CONTRACT.md) — state, HTTP routes, tool actions, Library semantics and rule behavior.

## License

MIT
