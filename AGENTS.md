# AGENTS.md（dsh-writing-workbench）

Project-level instructions for this repository. The global `~/.agents/AGENTS.md` still applies; this file only adds project-specific rules.

## Commands

```bash
npm run check   # node --check for the Host, Client and all lib modules
npm test        # node --test
```

There is no build step and no third-party runtime dependency. Do not add a bundler or framework to a change that can be written by hand. Do not import `@deepseek-ai/*` from the runtime bundle: the Host/Client use service faces (`ctx.get(...)`, `ctx.slots`) and the platform seed modules instead.

## Repository shape

| path | role |
|---|---|
| `lib/index.js` | Host half: HTTP routes, runtime skill, `writing_workbench` tool; action dispatch shared with routes |
| `lib/store.js` | File-backed workbench state: project index, rules, candidates, history, atomic writes, path-safe ids |
| `lib/audit.js` | Deterministic writing audit: reading time, punctuation, duplicate sentences, headings, image checks |
| `lib/wechat.js` | WeChat handoff scaffold: safe article copy + image path rewrite, meta stub, image manifest, md.doocs.org notes |
| `lib/x-articles.js` | X Articles handoff scaffold: safe article copy + image path rewrite, meta stub, image manifest, X paste/handoff notes |
| `lib/x-oauth.js` | X OAuth 1.0a signing, PIN authorization, profile lookup and 0600 credential storage |
| `lib/x-markdown.js` | Pure Markdown → X Articles DraftJS `content_state` conversion |
| `lib/x-api.js` | X media upload, ffmpeg GIF preparation, optional cover upload and draft creation (never publish) |
| `lib/skill.md` | Full writing-workbench skill body registered at runtime |
| `lib/client.js` | Hand-written browser ModuleLoader bundle: sidebar entry + main panel + locale/styles |
| `tests/store.test.mjs` | store invariants, scope semantics, concurrency, malformed state |
| `tests/host.test.mjs` | action dispatch, tool shape, route/skill/tool wiring with fake services |
| `tests/audit.test.mjs` | prose/code split, punctuation counts, reading inputs, missing images |
| `tests/wechat.test.mjs` | image path rewrite, safe article/meta preservation, missing images, handoff generation |
| `tests/x-articles.test.mjs` | X Articles pack preparation/read, safe article/meta preservation, missing images, handoff generation |
| `tests/x-oauth.test.mjs` | OAuth signing reference signatures, PIN exchange, pending retry, credential storage and disconnect |
| `tests/x-markdown.test.mjs` | X block conversion, UTF-16 ranges, media entities, tables/code and validation |
| `tests/x-api.test.mjs` | Fake X API tests for media upload, GIF chunking/status, GIF preparation, cover warnings and no-publish boundary |
| `tests/client.test.mjs` | bundle factory, registrations, prompt/date/HTTP helpers using stub React |
| `docs/DESIGN.md` | Confirmed v1 interaction and scope |
| `docs/CONTRACT.md` | State, routes, tool actions, rule semantics and verification boundary |
| `locale/*.json`, `icon.svg` | Plugin Manager display metadata |

The state file is the workbench index plus the documented workbench-level Library records (sources, materials, links, style cards, voice samples). Article text and project research notes stay in ordinary files under the project directory. Do not add other article text, candidate prompts or UI copy to `state.json` beyond the documented fields.

## DSH coupling

- Recorded test target: DSH `0.4.0-alpha.1` (`engines.dsh: "^0.4.0-alpha.1"`). Re-check the installed build's service and slot contracts before raising the range.
- Host services are optional lookups: `ctx.get('webServer')`, `ctx.get('skills')`, `ctx.get('tools')`. Do not make missing optional services throw at apply. The Host plugin only hard-depends on `webServer` to register its routes.
- The sidebar/main registration follows the current `sidebar.panellist` + `main` pair. Use `ctx.effect` around `ctx.slots.inject`; `apply` is not a generator.
- The conversation buttons use client `ctx.get('uiWorkspace').startSession(undefined, { prompt })`. They intentionally stay optional and do not create custom sessions or session events.
- The state is file-backed; the session log is not a duplicate store. Do not add custom session event types.
- `ctx.skill.register` and `ctx.tools.register` are owned by the Host plugin's context; they unregister on unload.

## Verification expectations

- `npm test` covers store, Host action wiring and the Client factory with stubs. It is not a browser test.
- After installing or changing Client code, verify in the running DSH Web GUI (Desktop or `dsh web`): sidebar entry, empty state, new-project form, created project page, Library/Styles, Rules and Evolution. Record what was actually observed.
- The initial installed check observed the sidebar entry, empty page, new-project form, a created project page, Rules and Evolution. **Continue writing** was additionally verified through opening a new session, pre-filling the prompt, sending it, and receiving a skill-led draft `BRIEF.md` that stopped at the confirmation gate. A disposable project verified review → three candidates → confirm via Evolution → revoke via Rules; the article was not changed by the review. The fixture was removed and state restored. A headless Chrome import of the full article into md.doocs.org rendered its headings, tables, code blocks and four images without browser errors; the test used local absolute image URLs. The relative-image upload flow and final WeChat publishing remain unverified. Treat README and CONTRACT verification claims as the source of truth and update them when more is verified.
- Keep README (en + zh), DESIGN and CONTRACT consistent when a route, action, state field or visible behavior changes. README summarizes; CONTRACT owns semantics.
- X API draft work must stay UI-only in the model boundary. Unit tests use a fake X API; do not present them as a live OAuth/draft test. A live PIN authorization and six body-media uploads (including chunked `tweet_gif` GIFs) succeeded for `@flyer103`, but `POST /2/articles/draft` returned `403 A Premium subscription is required` even though the account reported `PremiumPlus`; a minimal valid text-only draft was rejected the same way, so this is an X entitlement/app-access issue rather than content or media. No draft was created. Do not present live draft creation as working. After the developer app's Articles/API access or X entitlement changes, verify draft creation, Articles acceptance of `tweet_gif` media and the absence of any `/publish` call, then record it in CONTRACT.
- The skill has now driven one real review/candidate/confirmation/revocation loop on a disposable project; keep such smoke tests clearly separated from the user's projects.

## Security and state

- Never accept a project directory from a request; ids are generated by the server and checked against `[a-z0-9][a-z0-9-]{0,63}`.
- Request bodies are limited to 1 MiB and must be valid JSON. Do not add file-content upload routes.
- State writes are queue-serialized and atomic via temp file + rename. Do not turn candidate confirmation or revocation into read-modify-write outside `WorkbenchStore.mutate`.
- Rule candidates never become rules without confirmation. A project-scoped rule is an exception and must never mutate a shared workbench rule.
- History is append-only and bounded to the latest 500 entries; revocation stores the removed rule.
- X app credentials and user access tokens belong only in `<workbench root>/x-auth.json` (mode 0600), never in `state.json`, project folders, logs, tool results or chat. `x-auth` status returns only connection metadata. Pending request tokens stay in memory. `x-draft` may create a private X Article draft through the documented Articles endpoint but must never call its publish endpoint or expose an arbitrary API base/proxy to the client.

## Release

Releases are managed by Release Please. `.github/workflows/release.yml` runs on every push to
`main`: it runs `npm run check` and `npm test`, then release-please reads the Conventional
Commits since the last tag and opens or updates a Release PR that bumps `package.json` and
`dsh.plugin.json` and writes `CHANGELOG.md`. Nothing is published yet. Merging that Release PR
triggers the same workflow: release-please creates the `vX.Y.Z` tag and GitHub release, and the
workflow publishes the version to npm through Trusted Publishing (GitHub OIDC, no `NPM_TOKEN`)
when the registry does not have it yet. Never bump versions, tag, release or publish by hand.

- Write commits as Conventional Commits: `fix:` bumps patch, `feat:` bumps minor, `feat!:` or
  `BREAKING CHANGE:` bumps major; commits that do not match (docs, chore, ci) do not trigger a
  release.
- Release notes are generated from those commit messages. Edit the Release PR body before
  merging if release-time details (for example a Verification section) must be recorded.
- Do not commit, tag, push or publish without an explicit request.
