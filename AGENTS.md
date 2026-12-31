# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code. (Upgraded from SDK 56 to 57 in commit 204b759, 2026-09-03 — `docs/PERFORMANCE_AUDIT.md` and other dated documents that state "Expo SDK 56" are historical records of that point in time, not stale instructions; only this line, which is a live instruction, needed updating.)

## Shoonaya Project Standards

### 1. Native Product and Backend Contract Ownership
- `shoonaya-mobile` owns the active Native product application and is the
  default scope for product UI and client implementation.
- `Sanatan Sangam/Shoonaya` remains the active backend and canonical owner of
  APIs, data, auth, content, notifications, profiles, calendar services, and
  shared contracts.
- The backend repository's PWA/web-app frontend is retired. Do not propose,
  implement, test, build, or report PWA UI work unless the founder explicitly
  requests it in the current conversation.
- Any Native change affecting a backend service or shared contract must be
  audited in both the Native and backend repositories.
- Never maintain manually edited duplicate catalogues when a generated,
  versioned snapshot can provide Native offline support.

### 2. Calendar Governance
- Never derive an observance date in UI code when canonical,
  profile-qualified occurrence data exists.
- Never change `masaName`, evaluator flags, materialisation flags, council
  decisions, locked rows, or manual overrides outside an explicitly scoped
  calendar task.
- Never publish, notify, award karma, or present a final date for unresolved,
  disputed, fallback, unaudited, unverified, or withheld occurrences.
- Distinguish astronomical instant, local civil date, spiritual date,
  calendar profile, sampradaya, location and timezone.
- Calendar migrations must be tested against a shadow/Supabase branch before
  production.

### 3. Spiritual Content Integrity
- Never fabricate scripture, mantra, quotation, translation, ritual rule,
  source, page number, source tier, rights status or council approval.
- Separate verbatim public-domain text, licensed text, sourced translation
  and Shoonaya-curated explanation.
- A public-domain original does not make a modern English translation of it free. Quote scripture English verbatim
  from a translation whose rights allow it, and name the translator where the field can carry a name. Text bundled
  from the backend is corrected there first, then rebuilt here with its generator. Before rebuilding a snapshot,
  check that the backend checkout holds everything the committed file already has: an older one silently removes
  approved content. Origin: on 2026-12-22 Dhammapada English shipped here was found following Acharya
  Buddharakkhita's (c) 1985 translation (free distribution only): a guest verse (defined but not reachable on screen),
  two bundled Dharm Veer quotes, their source data and a withheld festival card mantra. It is now F. Max Müller's
  (Project Gutenberg ebook 2017). The card's mantra has no translator field. Guard:
  `__tests__/dhammapada-translations.test.ts`.
  Same class, 2026-12-27: the guest Gita 2.47 followed a modern copyrighted translation. It is now Annie Besant's (4th edition, 1922),
  read on Wikisource; an unlabelled "public domain" note on a downloaded Gita data set is not evidence. Guard: `__tests__/gita-translations.test.ts`.
- Unsupported content must remain withheld or explicitly labelled, never
  filled with generic prose.
- Tradition-specific claims must carry applicable tradition, sampradaya,
  region and source metadata.
- A verse carries a book, chapter or page credit only when it has been read at that place; a source that is right for a
  story or a ritual is not evidence for the verse beside it. Card text is owned by the backend: fix it there and
  regenerate the snapshot. Origin: 2026-12-22, none of the 25 verses shown on the Ekadashi cards was in the Padma Purana
  chapter it was credited to. Guard: `__tests__/festival-batch1.test.ts` here and the backend's `card-verse-credits.test.ts`.
- The same holds for a list and for a sentence inside a description: a text is credited for a do's, don'ts or samagri list, or
  for a legend, only when the page read gives it. A list kept by household custom carries no credit. Origin: 2026-12-22, the
  Ekadashi cards credited Padma Purana chapters on 77 lists the chapters mostly do not give, and a temple gate legend on the
  Vaikuntha card was credited to the same Purana, where it was not found. Guard: `__tests__/festival-batch1.test.ts`.

- A book named inside card text is a credit too: a card that names a Purana credits that Purana on the same field.
  Origin: 2026-12-28, fourteen Ekadashi cards credited Padma Purana chapters while their stories named another Purana,
  which none of those chapters names. Guard: the backend's `card-purana-credits.test.ts`.

### 4. Database and Auth Safety
- Derive user identity server-side; never trust a request-body user ID.
- Backend routes serving Native must explicitly support Bearer and cookie auth
  through the established helper.
- Private writes must be atomic, idempotent and protected by database
  constraints, not only application checks.
- Every migration requires RLS review, privilege review, rollback guidance,
  generated type updates and applied/unapplied environment reporting.
- **Mandatory Migration Root Cause & Impact Warning (ROC Pre-Flight)**:
  Before requesting approval or applying any database migration to production, always present a clear **Root-Cause Risk Assessment** covering:
  1. **Function Overload Trap (`PGRST203`)**: Does the migration alter argument types, names, defaults, or parameter order of an existing PostgreSQL function? In Postgres, `CREATE OR REPLACE FUNCTION` silently leaves the old signature intact if parameter types or positions change, creating an overload. PostgREST resolves RPCs by named arguments and will fail with `PGRST203` (HTTP 500) whenever two overloads share argument names. Any redefined function MUST explicitly include `DROP FUNCTION IF EXISTS <old_signature>` in the same migration.
  2. **Caller Contract & Mobile Client Compatibility**: Do active client versions (Android, iOS, web, background cron jobs) invoke this function or table with arguments matching the new signature? A breaking signature or return type change immediately breaks production devices.
  3. **User Data & Opt-Out Safety (Rule 6)**: Does the migration alter column defaults or execute data updates? Blanket updates (`WHERE col = false OR col IS NULL`) overwrite explicit user opt-outs and are strictly prohibited. Report pre-flight counts of `true`/`false`/`NULL` before any update.
  4. **Lock Contention & Concurrency**: Does the migration execute heavy DDL on active production tables (`ALTER TABLE ... ADD COLUMN NOT NULL`, index creation without `CONCURRENTLY`) that could cause statement timeouts or block live user traffic?
  5. **Rollback & Reversibility**: Verify that a tested, matching rollback file exists in `supabase/rollbacks/`.
- Never expose service-role credentials or production secrets.
- Don’t run `supabase db push`. It would push every unapplied migration, and production already has history drift. Apply migrations individually or through reviewed target scripts only when explicitly approved.

### 5. Cache and Identity Isolation
- Every persisted client cache must define its key dimensions: user, guest,
  profile, tradition, timezone/location, language and content version.
- Clear private caches on sign-out or account switch.
- Never display one user's cached profile-qualified data to another user.
- Offline data must disclose when timing/date information may be stale.
- Treat cache as a resilience fallback, never as the source of truth: render a
  validated same-identity snapshot immediately when available, then revalidate
  in the background. A successful network response replaces it; a failed or
  cancelled refresh must not erase usable cached content or expose raw transport
  errors to the UI.
- Bound persisted caches by schema/version and age. Encrypt private family,
  health, or user-generated content at rest; exclude credentials and reusable
  invitation secrets. Any stale date-sensitive content must be visibly marked,
  and cached state must never authorize a private mutation.

### 6. Notification Delivery
- Trace notification creation through eligibility, canonical occurrence,
  user preference, OS permission, local timezone, quiet hours, dedupe,
  database insertion, provider send, receipt checking and tap routing.
- Distinguish in-app notification creation from OS push delivery.
- Never claim delivery from token registration or a successful provider
  ticket alone.
- D-7, D-1 and D0 keys must not overlap with legacy tithi or OneSignal keys.
- Real-device evidence is required before calling Android/iOS push
  release-ready.

### 7. Platform and Build Precision
- Keep these states distinct: committed, pushed, deployed, built, installed,
  launched and smoke-tested.
- Distinguish local Android APK/AVD, EAS preview standalone APK,
  Play production AAB, local iOS Simulator build and App Store/TestFlight IPA.
- Never claim an AVD or Simulator is updated without reporting the installed
  artifact/build identity.
- iOS Simulator cannot prove remote push delivery.

### 8. UI and Motion Verification
- Preserve established Shoonaya tokens and shared components.
- Do not redesign unrelated Home, Hero, navigation or profile surfaces.
- Verify Android and iOS, light/dark mode, text scaling, reduced motion,
  loading/error/empty/offline states and 44px touch targets.
- Do not use parity with the retired PWA as a Native acceptance criterion;
  require complete content, actions, states, accessibility and
  platform-appropriate quality.
- Do not add animation dependencies or decorative loops without measured need.

### 9. Performance Evidence
- Measure before and after: request count, query count, render/mount count,
  bundle impact, cache behavior and server timing.
- Do not claim 60fps, 120Hz, lower CPU, lower memory or better battery life
  without repeatable device profiling.
- Prefer removal of redundant work over adding caching or infrastructure.

### 10. Delivery and Repository Hygiene
- Inspect the Native working tree and its active worktrees before editing. Also
  inspect the backend working tree when a backend service or shared contract is
  in scope.
- Preserve unrelated and parallel changes.
- Create a Git branch only when the founder explicitly asks for one. Use a detached checkout for merge verification.
- One scoped objective and one scoped commit per prompt.
- Report every changed file and prove unrelated dirty files were not staged.
- Never push, deploy, apply production migrations, trigger production
  notifications or start paid infrastructure without explicit approval.
- Report test results as passed, failed and skipped; never present only the
  passed count as the full denominator.

### 11. Image and Binary Asset Integrity
- An image's real format must match its file extension. Android's resource
  compiler (AAPT2) rejects a JPEG named `.png` and fails the whole release
  build; iOS and the web accept it, so nothing else will catch it. Never rename
  a file to change its format; re-export it.
- Cut-out art (`assets/relics/`, `assets/icons/`) must be a real PNG or WebP
  with a true alpha channel. Never commit a generator's checkerboard
  "transparency" preview, a screenshot or a flattened JPEG; open the file on a
  contrasting background before committing it.
- Run `npm run check:assets` before committing or copying any image, including
  from the backend repository. The Android build scripts and `npm run
  eas:update` run it first and refuse to start if it fails: an Android build can
  wait hours in the EAS queue before failing on this, and an OTA update skips
  the native build entirely, so it would ship bad art silently. Publish OTA
  updates with `npm run eas:update -- ...`, not bare `eas update`.
- Do not report image work as done, or call assets "transparent" or "verified"
  in a commit message, until the check passes and the art has been viewed in
  light and dark mode on a device or simulator. A green test suite does not
  cover assets (see 7: committed is not built is not smoke-tested).
- Record provenance for generated or third-party art: tool, date and rights
  status (see 3). Assets copied from the backend or any external source carry
  their defects; always run the check again in this repository.
- `__tests__/asset-formats.test.ts` holds a known-broken list that may only
  shrink. Never add a file to it; fix the artwork and delete the entry.
- A picture must show what its file name and its relic say it is. Open every relic before it is committed or referenced;
  a stock emoji renamed after a sacred object is not that object. Origin: on 2026-11-26 the Jain set was found to be
  emoji (`ahimsa-hand` a peace sign, `jain-swastika` a six-pointed star, `siddhachakra-wheel` an atom, `jain-kalasha` a
  Greek vase, `peacock-brush` a peacock, `siddhashila-moon` a cratered moon, `three-jewels` a diamond), copied from the
  backend in `8e21e69` and passing every format check. Replaced the same day here and in the backend, which also serves
  them as earned relics; provenance in `docs/artwork/relics/README.md`. Guard: `__tests__/jain-relic-art.test.ts`.
  Still wrong and not fixed: `clay-kalash` and `ganga-kalash` (the same Greek vase) and `peacock-feather` (a peacock).
- Art that arrives with a baked-in checkerboard is cut out with
  `scripts/relic-cutout/`, then must pass `npm run check:assets`, be viewed over
  a bright contrast colour, and compile with `aapt2`. Prefer the generator's
  original export with a real alpha channel.
- Why this rule exists: Android production build 46 (2026-10-06) failed after a
  ~3 hour EAS queue because eight JPEGs named `.png`, each with a checkerboard
  baked into its pixels, were in `assets/relics/`. They entered the web
  repository on 2026-05-14 (`1723fa6`) and were copied here in `8e21e69`
  (2026-10-05) under a message describing them as transparent assets; no step
  checked them. They were replaced with real transparent cut-outs on
  2026-10-08. This applies equally to human and AI-agent contributors.

## Styling — match existing DNA, never invent

`lib/constants.ts` is the single source of truth: `COLORS`, `themeColor(isDark)`
(the `theme.*` object — `bg/card/border/borderSoft/text/dim/brand/brandSoft/
glass/premiumBorder/accent/earth`), `FONTS`, `TYPE`, `RADII`, `SPACING`,
`SHADOWS`. Every color, font, radius, spacing, and shadow value used anywhere
in the app should trace back to a named export in this one file — never a
fresh hex/rgba literal, never inline opacity math on top of an already-alpha
token (e.g. `opacity: 0.6` on a View whose `backgroundColor` is already
`rgba(...,0.12)` — the two multiply, silently producing ~7% effective alpha).
If a token doesn't exist yet for what you need, add it to `lib/constants.ts`
with a comment explaining where the value came from (an existing sibling token,
an established Native pattern, etc.) — don't invent a one-off in the component
file.

**Before styling anything, grep 2-3 existing screens doing something similar
and copy their exact pattern** (colors, radius, shadow, icon treatment) rather
than deriving a new one. Concretely:
- Decorative backdrop glow/bubbles → copy `app/(tabs)/japa.tsx`'s launcher
  backdrop circles (`theme.brandSoft` + `COLORS.navGlow*Light/Dark`,
  `pointerEvents="none"`, absolutely positioned, bleeding off-edge).
- Card/surface → use the `Card` component (`components/ui/Card.tsx`,
  24px radius) or `Surface`, not a bare `View` with hand-rolled
  border/shadow, unless an existing screen's bare-View pattern is what
  you're matching.
- Icon wells / feature-identity icons → check `components/ui/SacredIcon.tsx`
  first (full-color clay-art assets exist for most features); don't drop
  back to a plain `Feather` glyph if a matching asset already exists.
- Pills/chips/buttons → match `TYPE.chip`/`TYPE.section` and the
  `PressableSurface` component, not ad hoc `Text`+`View` styling.

`docs/NATIVE_VISUAL_DEBT_MATRIX.md` inventories known, already-tracked
styling debt (untokenized rgba literals, bare `COLORS.brandGold` instead of
the theme-aware pair, etc.) — check it before "fixing" something that's
already a deliberate, deferred item there, and update it if you fix one.

If a styling change goes through more than one back-and-forth with the user
in a session, that's the signal to stop iterating on values and instead go
find the actual existing precedent to copy — say explicitly which existing
screen/pattern you matched, so it can be verified without another round
trip.

## graphify

This project has a source-scoped graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- After modifying code files in this session, run `./scripts/graphify-update-source.sh` to keep the graph current (AST-only, no API cost)
- Do not run `graphify update .` directly in this repo; it includes node_modules and produces dependency noise instead of saving tokens.

### 12. Typed Input, Save Errors and Bottom-of-Screen Layout
- A date is chosen with `components/ui/DatePickerField` (a plain-JavaScript calendar), not typed into a bare
  `TextInput`. A native date-picker module would not exist in builds that are already installed, so it could not ship
  as an over-the-air update and would crash or vanish for those users; adding any native module needs a build plan
  first (see 7).
- Any other text a person types for a typed column (a time, a number, an enum) goes through a shared parser that
  returns the database's canonical form before it is stored, sent to an API, or used to derive anything such as age or
  life stage. Dates and times use `lib/date-input.ts`. Never send raw typed text to the database or an API, and never
  write a `date_of_birth`-style field from `value || null`.
- Payload builders re-validate: they normalise or throw (`buildOnboardingProfilePayload` does). A screen that forgets
  the check must still not be able to put raw text in the payload.
- A picker's bounds must not be stricter than the contract behind it. Date of birth is 1920 or later; a Kundali can be
  cast for a family member and the chart engine accepts 1800 or later (`KUNDALI_MIN_BIRTH_DATE`).
- A save failure tells the person what to fix. It never shows `error.message` or provider text (it can carry table,
  column and query detail). A Supabase database error is a plain object, not an `Error`: never branch on
  `error instanceof Error` to decide what to show. Classify by SQLSTATE or HTTP status (`lib/save-error.ts`), and show a
  short support reference. "Check your connection" is only for network failures. Every other failure a screen shows
  goes through `describeFailure(error, 'its own sentence')` (`lib/user-facing-error.ts`); `__tests__/user-facing-errors-guard.test.ts`
  fails if a screen puts an error's message, a status code or a database detail on screen.
- Every typed field has a test with malformed input: the exact string from any incident, dates that do not exist,
  wrong separators, empty and whitespace. When one typed field is fixed, sweep every screen for the same kind of field
  and report the sweep.
- The shared `Screen` reserves only the top safe-area edge. A screen with buttons at or near the bottom must reserve
  `useSafeAreaInsets().bottom` itself (onboarding does this in `OnboardingShell`; the login does it in its scroll
  container). On Android's edge-to-edge layout the content otherwise runs under the system navigation bar. Check it
  with 3-button navigation as well as gesture navigation. Do not change `Screen` globally: tab screens render under the
  floating bottom nav by design.
- Why this rule exists: on 2026-10-09 the last onboarding step failed on every retry on a new Android build. A person
  had typed `18081991`; the app sent it as `profiles.date_of_birth`, Postgres rejected it (22008) and the screen showed
  a generic line, because a database error is not an `Error`. The field had accepted free text with no validation since
  2026-07-09 (`bf7321f`) and the same pattern existed in Personal details, Kundali and Kul. The same week a tester
  reported that Continue and Skip sat under the Android navigation bar on every onboarding page. This applies equally
  to human and AI-agent contributors.

### 13. Closing a Defect
- A defect found by a tester, a device or production is not closed by fixing the instance. In the same change: fix the
  class and report the sweep; add a guard test that fails without the fix and prove it by reverting the fix; and add or
  amend the rule here with the origin (date, symptom, cause). Do this when the fix lands, not later: a rule written
  after the next incident would have been read before it.
- Find the cause in logs, the database or the server before naming one. State what was and was not verified on a
  device (see 7); a green test suite does not show that a screen is usable.
- A feature that passes its tests but has no rule describing how it fails is unfinished. When something starts
  working, record what would make it stop.

### 14. Telemetry and Diagnostic Upload Buffers Must Clear on Confirmed Receipt
- A client buffer that aggregates events locally and uploads a periodic summary (not a per-event queue) must remove
  exactly the events included in a successfully uploaded summary before the next upload — the same guarantee the
  per-event diagnostic queues already give (delete by id after a confirmed response). Reading a buffer is not the same
  as consuming it: a non-destructive read that is re-uploaded on every periodic tick re-reports every event still
  sitting in it.
- A fleet-level number computed by summing a value across multiple uploaded rows (a percentage, a total count) is only
  valid once each row is known to represent a disjoint set of underlying events. Confirm that before trusting a
  sum-across-rows query against a telemetry or diagnostics table. If it is not guaranteed, deduplicate by device or
  identity and use the latest row only, and say so explicitly in whatever the number is reported as.
- Why this rule exists: on 2026-10-21 an Android cold-start stall rate ("~1 in 5 cold starts need the 6-second
  emergency fallback") was computed by summing `samples`/`emergencyFallbackCount` across every row in
  `native_startup_telemetry_summaries`. The client (`lib/telemetry.ts`) read its local rolling event buffer
  non-destructively on every hourly upload and never trimmed it, so a device with fewer than `MAX_EVENTS` (500)
  lifetime events had the same events included in every summary row it ever uploaded — the quoted rate was inflated by
  re-counting the same cold starts once per upload they happened to ride along in, not a real per-launch measurement.
  An external review caught this. The fix (`removeReportedTelemetryEvents`, called only after a confirmed upload
  response) mirrors the pattern the auth/API diagnostic queues already used correctly
  (`removeUploadedApiRequestDiagnostics`/`removeUploadedAuthDiagnostics`). This applies equally to human and
  AI-agent contributors.

### 15. Separate Auth Preparation and Network Timeouts
- `apiFetch` must bound auth/session preparation and HTTP transport independently. The requested `timeoutMs` is the network budget and starts immediately before the first fetch; auth readiness/session restoration has its own finite timeout. Retries share the original transport deadline.
- A local Panchang calculation may paint while the server resolves a profile or canonical observances, but it must identify the reference location. It must never replace canonical observance dates or imply an unresolved response is complete.
- AI-backed Name Story requests use `AI_CHAT_TIMEOUT_MS`, including the standalone Profile entry point.
- Why this rule exists: on 2026-10-21 a new-user simulator walkthrough found `apiFetch` started its only timer before `waitForAuthReady()` and token restoration, reducing the network time budget. The Panchang screen also had a local calculation but hid it behind a full-screen loader until profile and observance requests completed. Both defects were fixed while preserving finite auth/network deadlines and visibly labelling Ujjain reference timings.

### 16. Lifecycle-Aware Diagnostic Timing and Uploads
- Upload telemetry and request-diagnostic outboxes only after the app is ready and stable in the foreground; do not start network sends on the transition to background. Keep local events until the server acknowledges receipt.
- Mark a diagnostic when a real `background` transition occurred during its measured wall-clock interval. Do not treat iOS `inactive` alone as background; it also occurs for short interruptions such as Control Center and incoming calls.
- Keep the lifecycle marker nullable at the backend so older installed app versions remain compatible, and display unknown separately from a confirmed `no` in admin diagnostics.
- Why this rule exists: on 2026-10-21, production diagnostics showed client request durations at the 180-second storage cap across unrelated routes. The root layout was starting telemetry uploads as the app entered background, while `Date.now()` included suspension time and no event recorded lifecycle transitions. This applies equally to human and AI-agent contributors.

### 17. Row Text Layout and Wrapping Bounds
- Any `<Text>` rendered inside a horizontal container (`flexDirection: 'row'`) alongside an icon, badge, button, or other sibling element must carry `flex: 1` (or `flexShrink: 1`).
- Without `flex: 1`, React Native does not bound the text node's width to the remaining horizontal space of the row; the text expands past parent container padding and clips or wraps abruptly against the card/screen border.
- Pair multi-line text in row items with explicit `lineHeight` to prevent descender clipping or cramped vertical rhythm on custom fonts.
- Why this rule exists: on 2026-10-23, onboarding Step 9 (Location) had text alignment and clipping issues on iOS devices: labels in the feature card ("Accurate sunrise...", "Brahma Muhurta wake-up reminder at your real dawn") lacked `flex: 1`, causing text to bleed past the 20px card padding and touch the right border. This applies equally to human and AI-agent contributors.

### 18. Query Failures Must Not Become Empty State or Authorize Mutations
- Check both `data` and `error` on every Supabase read. A failed read is not a
  missing row, an empty collection, a completed onboarding state, or an unset
  profile preference. Keep the current identity's cached state when it is
  usable; otherwise show a retryable error state and do not offer dependent
  mutations until a successful read establishes the state.
- Auth routing must have an explicit safe outcome when session/profile
  preparation fails. A thrown startup error before the routing dispatcher runs
  must never mark the app ready on the default protected route. A cached
  onboarding result can keep the fast path, but a confirmed server disagreement
  must hold the startup surface until the corrected route is visible.
- Progress mutations must preserve existing progress unless a clearly named
  restart action intentionally resets it. Never let an empty map produced by a
  failed query drive a Day-1 upsert.
- A repo-wide sweep for the same unchecked-`error` shape is not optional once
  one instance is fixed. Classify each hit by what its failure actually
  changes before calling it cosmetic -- a "generic fallback" can be a wrong
  calendar-day boundary (Panchang's tithi/muhurta, Nitya Dincharya's and the
  daily quiz's `spiritualDate(timezone ?? 'UTC')`), not just a blank label.
  A grep match is a candidate, not a confirmed bug: read the surrounding
  code before fixing it -- Vrat's `if (profile)` presence guard already
  skipped applying defaults on a failed read, so despite matching the same
  grep pattern it needed no change; "fixing" it anyway would have been
  needless churn.
- Why this rule exists: on 2026-10-25 a cold-start review found startup errors
  could mark routing ready before any decision; profile query errors could be
  interpreted as no row; and a failed guided-plan read could show a new-plan
  action whose upsert reset saved progress. A similar Ashrama read could show
  setup again, and the dormant AuthCoordinator had the same ignored-error
  adapter. The same-day follow-up sweep found the identical shape in 13 more
  call sites (Panchang, Nitya Dincharya, the quiz, the profile-recovery Retry
  button, KUL enrichment, Mandali reactions and nearby search, another
  profile's viewer check, Live Darshan, Kundali, Zen, and post-Apple-signin
  login) and one false positive (Vrat, already guarded).
  Follow-up 2026-10-30: an audit of `app/shloka.tsx` found `profileResult.error`
  was ignored in `load()`, rendering a false "0 streak / not read today" state
  and enabling the action button on a broken read. The fix keeps today's verse
  visible, hides streak and completion status, disables "Mark as read", and
  presents a retry affordance with `describeFailure(profileError, ...)` with a
  44px touch target. The accompanying repo-wide sweep fixed 5 additional unchecked
  reads: `app/bhakti/insights.tsx` (overwriting streak and seva score to 0),
  `app/(tabs)/tirtha.tsx` (wiping saved places and visits to empty arrays on failure),
  `app/mantras.tsx` (silently overwriting non-Hindu tradition to 'hindu'),
  `app/nitya-karma.tsx` (zeroing life stage to show the 'Set up' badge), and
  `app/seva.tsx` (zeroing monthly count on count query error and writing 0 to cache).
  Guarded by `__tests__/shloka-profile-error.test.ts` with mutation checks. This applies
  equally to human and AI-agent contributors.

### 19. "Not Now" on the Push Prompt Is Not Consent to Every Reminder Category
- `getNotificationPersistencePayload` must not set every reminder flag
  (`wants_festival_reminders`, `wants_vrat_reminders`, `wants_shloka_reminders`,
  `wants_nitya_reminders`, `wants_community_notifications`,
  `quiz_reminder_enabled`, Japa, Brahma Muhurta, family remembrance, etc.) to
  `true` regardless of whether the seeker tapped "Not now" on the OS push
  prompt or completed onboarding without ever seeing it. The OS prompt answers
  one question -- can this app push at all -- and must never stand in for a
  choice about any specific reminder category.
- Preserving an *existing* in-app preference across a re-prompt (so a later
  "Not now" cannot silently erase a choice someone already made in Settings)
  is correct and must stay. Defaulting every category to `true` for a seeker
  who has never been asked at all is a different, separate decision --
  calendar-governance-grade: it must come from an explicit, visible, per-
  category choice during onboarding or a dismissible later prompt, never
  a blanket write baked into the persistence payload.
- Amended 2026-11-12 (founder decision, superseding an earlier core-tier draft): every reminder category may be ON by default EXCEPT
  Brahma Muhurta, which stays an opt-in. The default is acceptable only because onboarding shows each category as its own visible,
  pre-selected choice the person can untick and Settings has a toggle for each; it is never a silent write on "Not now" or on completing
  onboarding without seeing the choices, and the OS push prompt never stands in for any category. Settings' fallback for a missing
  profile value must read the same way (guard: `__tests__/notification-default-tier.test.ts`). Backend: migrations `20261112100000`
  (defaults) and `20261112110000` (Brahma opt-in reset), both APPLIED to production (confirmed in the production migration list on 2026-11-13).
- Amended 2026-12-24 (founder approved the design): "Family birthdays & anniversaries" is also off until the person turns it on, in
  onboarding, Settings and the database (section 61). Guard: `__tests__/notification-default-tier.test.ts`.
- Why this rule exists: on 2026-10-26, the backend half of this same defect
  (nine reminder columns backfilled with `WHERE x = false OR x IS NULL`,
  destroying the record of real opt-outs) was recorded in the Shoonaya
  backend's AGENTS.md section 6. Auditing the Native contract for the same
  shape found `getNotificationPersistencePayload` already did the client-side
  equivalent: every reminder flag set `true` on "Not now" or "unset," making
  the OS prompt's answer carry no information about any individual category.
  This applies equally to human and AI-agent contributors.

### 20. A Notification or Link Must Open the Screen It Promises
- Every URL a backend producer writes into `notifications.action_url` or the push `data.url` has a row in
  `__tests__/notification-routes-contract.test.ts` that names the screen it opens. A new or changed producer URL changes
  that row in the same change, in both repositories (section 1). A destination the app has no screen for is listed
  `noNativeScreen` and opens the inbox with the notification in it; it never silently opens Home.
- Every screen under `app/` is reachable through `resolveNativeRoute` (lib/routes.ts) or is listed in that test with the
  reason it is not a link target. Adding a screen means adding its route, or its reason.
- A tap is read from both `getLastNotificationResponse()` (the tap that launched the app: no listener exists yet when it
  happens, and expo-notifications never replays it to one registered later) and the live listener, held in
  `lib/notificationTap.ts`, and delivered by the root layout only when `canDeliverNotificationTap` allows it. Never call
  `router.push` from the listener itself and never navigate during startup: the index route and the sign-in and
  onboarding redirects run afterwards and take the screen back. A tap made while signed out is held for
  `NOTIFICATION_TAP_HOLD_MS` and delivered after sign-in; it does not carry private data, only a route.
- Links the operating system opens (`https://www.shoonaya.com/...`, `shoonaya://...`) are matched by Expo Router against
  the files in `app/`, not by `resolveNativeRoute`. `app/+native-intent.tsx` renames only exact aliases
  (`lib/systemLinkRoute.ts`) and returns everything else untouched. It must never turn a link into a different target:
  `/panchang/2026-10-29` shown as today's Panchang would present the wrong date as the right one (section 2).
- A query parameter is a destination only if the target screen reads it. `/home?focus=...` was never read by Home, so
  those notifications opened Home and nothing more.
- Why this rule exists: on 2026-10-29 several notification taps were found to open only Home. Causes found in the code:
  the tap was read only by a live listener, so a tap on a closed app was never routed (the app opened at Home);
  `/home?focus=shloka` for the daily shloka reached a Home that ignores `focus`; `/my-progress` (the milestone
  notification) missed a route test that required a trailing slash and opened the inbox; `/nitya-karma/plans` opened
  Nitya Karma instead of the plans screen; and `/festivals/<slug>`, which the backend writes, has no screen of that
  name. The sweep (every backend producer URL against the real router, and every screen against the router) found
  these and `/tirtha`; the two guard tests now fail if any of them returns.
- Closed 2026-10-30 (the follow-up to the above): the weekly summary opens `/my-progress`; Pitru Paksha carries the
  occurrence's civil date to `/panchang?date=YYYY-MM-DD` and the Panchang opens on that date, never on the day of the tap
  (an OS link to `/panchang/<date>` is rewritten to the same form, so a wrong date is still never shown as the right one);
  Mandali notifications carry an exact locator (`/mandali?postId=&commentId=` or `?requestId=`) that the app resolves
  through `/api/mandali/notification-target` on every open, because a locator is never an access grant (membership,
  blocks, mutes, hidden content and deleted comments are re-checked, and a failed safety read fails closed). Block and
  report receipts, and any key format that is not understood, open the sender's own `/notifications?notificationId=`.
  OS links are held in the same queue as taps (`lib/systemLinkIntent.ts`), so sign-in and onboarding cannot erase them;
  that design depends on the installed Expo Router skipping navigation for an empty warm href, which
  `__tests__/system-link-intent.test.ts` pins to its source: re-check it on every Expo Router upgrade.
- A notification's type and key format are read from the trigger or producer that writes them, never assumed. The first
  Mandali routing guessed a `mandali_mention` type that does not exist; the comment notification is `mandali_comment` with
  key `mandali_comment:<comment_id>` (14 of the 31 Mandali notifications in production on 2026-10-30), and its trigger is
  `AFTER INSERT` on `post_comments`, so the comment exists when the row is written. `notify_mandali_comment` exists only
  in production, not in the repository's migrations: a drift to close separately. A request sheet names the OTHER person
  (`counterparty`), never the requester, because for an accepted or declined request the requester is the viewer.
- Still open: broadcast and digest notifications open Home, deliberately; the Android intent filters in `app.json` now claim
  six more website paths (`/home`, `/mandali`, `/my-progress`, `/nitya-karma`, `/notifications`, `/shloka`), which only a new
  native build can deliver (an OTA update cannot), while the iOS file is served by the backend and takes effect on its
  deploy; and none of this has been observed on a device. The simulator build present on 2026-10-30 (`com.shoonaya.app`
  1.0.0, build 7, embedded bundle of 2026-10-29 01:48) predates all of it and proves nothing about it. Real-device
  evidence of cold and warm taps is required before calling tap routing release-ready (sections 6 and 7). The backend and
  the app can ship in either order: an app without these changes opens the same section for every new URL. This applies
  equally to human and AI-agent contributors.

- A subscriber to the held-tap store that throws must not drop a tap or link (2026-11-12): `notify()` in `lib/notificationTap.ts` calls each subscriber
  in its own `try/catch` and logs the error message (never the tap's contents). Origin: Metro logged a subscriber error, with no message, from the
  system-link handler on 2026-11-01 and 2026-11-12; five link opens in the simulator (warm, repeated, and just after load) did not reproduce it, so
  the cause is unknown and this is containment plus diagnosis, not a root-cause fix. Guard: `__tests__/notification-tap-subscribers.test.ts` (3 tests,
  proven red against the old `notify()`). Not verified on a device; look for the new `[notificationTap] a subscriber threw:` line if it recurs.

### 21. A Screen Calls the Route for Its Own Slice, Not the Aggregate
- `/api/native/home-summary` is Home's aggregate (profile, calendar, observances, sadhana, sankalpa, Dharm Veer). A screen that needs one slice of it must call a route that computes only that slice, never `home-summary` with the rest discarded: whatever is slow or failing in an unrelated slice then holds this screen open, and a 503 from the aggregate becomes this screen's error. If no such route exists, add one in the backend (section 1) and keep a 404-only compatibility fallback (`lib/shlokaToday.ts`: `home-summary?skipCalendar=true`) so an over-the-air update shipped before the backend deploy still works. A fallback is for "route not deployed" (404) only; a 401, 503 or network failure is the answer and must reach the screen unchanged.
- The Shloka screen reads today's text from `GET /api/native/shloka/today`. It deliberately has no persisted cache: the text is chosen on the server by `getDayOfYear()` (server-local day) for non-Hindu traditions but by the profile's timezone for Hindu, so a cache keyed by the device's date can show yesterday's or tomorrow's verse as today's. A correct cache needs the server to return the day it computed for (a `dayKey`) and the client to key by user, tradition, language, that `dayKey` and a content version, and to label itself stale (sections 5 and 9). Do not add one without that.
- Why this rule exists: on 2026-10-30 the Shloka screen hung while the Supabase database stalled (23:30-23:34 UTC) because it fetched the whole Home aggregate to read one field, `sacredText`. In the same window a session for a deleted account was answered with the aggregate's retryable 503 (backend `AGENTS.md`, "A Deleted Account Is Not an Outage"). Guard: `__tests__/shloka-today.test.ts` fails if the screen calls `home-summary` again or the fallback widens beyond 404.
- Audited in the same review and not changed (single-slice callers or duplicated fetches, each needs its own measurement and review): `app/my-progress/shields.tsx` could read `/api/native/progress-summary` after checking `highlights.totalSessions` and streak semantics match; the Dharm Veer detail screen refetches a roster it could reuse; the festival-quiz banner and screen could share one cache; `QuizSparkCard` could use `lib/quizCache.ts`; `festival/[slug].tsx` wants a by-slug route after calendar-governance review (section 2).
- Closed 2026-10-30: `app/shloka.tsx` now isolates profile load errors (section 18). Today's verse remains visible while the streak card and "read today" state are hidden; "Mark as read" is disabled until a successful read; an accessible retry affordance displays `describeFailure(profileError, 'Could not load your reading streak. Please try again.')` with a 44px min touch target. A repo-wide sweep fixed 5 additional unchecked Supabase reads (`app/bhakti/insights.tsx`, `app/(tabs)/tirtha.tsx`, `app/mantras.tsx`, `app/nitya-karma.tsx`, `app/seva.tsx`), guarded by `__tests__/shloka-profile-error.test.ts`.
- Not verified on a device: that the Shloka screen renders from the new route, and that a deleted account reaches the sign-in screen. Both are covered by unit tests and by reading `@supabase/auth-js` 2.110.0 (a non-retryable refresh failure removes the session and emits `SIGNED_OUT`), not by running the app. Similarly, rendering of the Shloka profile retry card under error conditions on a physical device/simulator was not verified directly; styling, touch targets, and accessibility bounds were verified via code contracts and test suites. This applies equally to human and AI-agent contributors.

### 22. Narrow Readers Still Need Lifecycle Isolation
 - Auth rejection follow-up (2026-10-31): a terminal backend `401 AUTH_REQUIRED` after the shared refresh/replay path must end the matching local session through Supabase `signOut({ scope: 'local' })`, allowing the root listener to clear private state and route to login. A 503, network failure, unrelated 401 or delayed rejection for a different token must never trigger this. Guard: `__tests__/rejected-session.test.ts`. Device verification remains required.
- Shields renders counters only for the current identity; late responses from a previous identity cannot publish counters or errors. Dharm Veer detail invalidates older story requests when its route or identity changes. A smaller endpoint does not remove either requirement.
- Festival detail must never manufacture resolved or verified occurrences when canonical data is unavailable, or derive Pitru Paksha days from a fixed Gregorian start. Explicit child links are content navigation; date links await canonical results.
- Origin: the 2026-10-31 build review found Shields lacked a post-request identity check, Dharm Veer allowed out-of-order story responses, and festival detail still fabricated verified 2026 dates. Guards: reader-request-lifecycle.test.ts and festival-date-governance.test.ts. Physical-device verification remains separate.

### 23. Private In-Memory Caches Follow the Session
- A cache of private records (Sanskara today) is keyed by user, bounded by age, cleared on every write and on `SIGNED_OUT`, and is not persisted unless it meets section 5 (encrypted, versioned, age-bounded). A read takes a ticket before fetching and stores only if nothing was cleared since (`lib/sanskaraCache.ts`); otherwise a read in flight during a write or sign-out puts old data back.
- A screen that shows private records follows `onAuthStateChange`, not one `getUser()` at mount, drops the previous identity's state when it changes, and publishes a response only if it is still the newest load for the identity still signed in (section 22).
- Origin: the 2026-11-02 review of the Sanskara screen found its 60-second cache was cleared only after a write, never at sign-out; the screen read the user once; and `loadData` published any response. Nothing leaked across users (the key is the user id), but private records stayed in memory after sign-out and a late response could overwrite newer state. Guard: `__tests__/sanskara-cache.test.ts` (each assertion proven red by removing the behaviour). Not verified on a device.

### 24. Every Persisted Private Value Has an Owner
- A value that says anything about a person (a cached API payload, a name story, typed text, a practice choice such as a vrat sankalpa or fasting mode, a reading history) is stored either by a cache module with identity-keyed keys and a purge, or through `lib/userScopedStorage.ts`, whose keys carry the owner, whose writes are skipped once that owner is no longer the current identity, and which every sign-out and account-switch cleanup in `app/_layout.tsx` clears. Never under a fixed AsyncStorage key.
- A screen that paints a saved copy reads it only after identity has resolved, for that identity, drops its state when the identity changes, and publishes a network response only while the identity lease it started with is current (section 22). A saved copy carries a schema version and a save time, is refused past its age bound, and is labelled as saved while on screen (section 5).
- Screens and components may call AsyncStorage directly only for values already keyed by user id, device preferences, or UI flags; the guard keeps a shrink-only list of the files that do, each with its reason.
- A load callback must not depend on the data it sets: My Progress listed `data` in its `loadData` dependencies, so each response re-created the callback, re-ran the effect and fetched again.
- Origin: the 2026-11-03 baseline security brief found My Progress (added 2026-10-31, `cdc12bc`) saved `/api/native/progress` under the fixed key `shoonaya_progress_cache_v2`, rendered it on mount before checking identity, and was not purged at sign-out: on a shared device the next person saw the previous person's practice progress, and kept seeing it if their own fetch failed. The sweep found the same shape in the name story (`shoonaya:last_name_story`, also written by onboarding), Japa's custom mantra, Dharm Veer history, and Vrat fasting mode, sankalpa and read flags; all now go through `lib/userScopedStorage.ts`, and every purge also deletes the old unscoped keys an earlier build left on the device. The remaining direct AsyncStorage callers were classified (user-keyed, device preference or UI flag) and listed. Guard: `__tests__/user-scoped-storage.test.ts` (its source checks fail with the screens reverted). Not verified on a device.

### 25. A Person Can Always Take Their Sanskāra Data and Delete It
- "Your Sanskāra data" (`components/sanskara/SanskaraDataSheet.tsx`, opened from `app/kul/sanskara.tsx`) lists the person's timelines from the
  server's **export**, never from the Sanskāra overview. Export, `delete-mine` and `delete-dependent` work after religious-data consent is
  withdrawn; the overview does not. Rebuilding the list on the overview, or opening the sheet only from the loaded state, hides the buttons
  from exactly the people who withdrew consent and still need to take their data or remove it. The sheet is mounted outside every state
  branch of the screen and the consent card offers it too.
- The export holds private notes. It lives in the sheet's state only while the sheet is open for one identity, is never cached or stored, and is
  dropped when the sheet closes or the identity changes (section 22: a late response is discarded). A downloaded copy lives in one cache directory
  (`sanskara-export`, `lib/sanskaraExportDevice.ts`) and is removed before each new download, after a failed share, after a delete, at sign-out and
  on an account switch. It is deliberately NOT removed when the share sheet resolves: the Expo SDK 57 sharing docs do not say whether that is before
  or after the receiving app has read the file, and an attachment read late would arrive empty.
- A delete says who loses the timeline (any manager deletes it for every manager), that it cannot be undone, and that a downloaded copy is the only
  way back. One request id is made per confirmation and reused on retry, so a lost response replays instead of deleting twice. A 404 means the
  list was stale (another manager deleted it, or the person is no longer a manager): reload, do not loop. A former manager has no delete button.
- Never say "saved" or "downloaded" after the share sheet closes: whether the person saved the file is not reported back.
- Origin: 2026-11-05. Draft privacy wording promised deleting a timeline and downloading a copy; reading the app showed `delete-dependent`,
  `delete-mine` and `export` existed in the API and the contract file but no screen called them, although the authorization contract (E7) promised an
  export before the 12-month former-manager window ends. Guard: `__tests__/sanskara-data.test.ts` (33 mutations each proven to turn a test red).
  Not verified on a device, in light and dark mode, with large text or on 3-button Android navigation, and not in any build or over-the-air update.
- Closed 2026-11-06 (found in the same sweep: two more private files written to the cache and never removed at sign-out): Settings "Download your
  data" wrote `shoonaya-data.json` (the account-wide export) and Profile's sadhana report wrote `sadhana-report.html`, each straight into the cache root.
  Both now go through `lib/privateExportFilesDevice.ts` (rules in `lib/privateExportFiles.ts`): one cache directory (`private-exports`), removed before
  each new export and after a failed share, and purged at sign-out and on an account switch by `app/_layout.tsx`; the purge also removes the two files
  an earlier build left in the cache root. Sharing availability is checked before anything is written. The file is still NOT removed when
  `Sharing.shareAsync` resolves (same reason as above). The account-wide export (`/api/user/export`) holds no Sanskāra data, so the Sanskāra sheet is
  the only way to download it. Any new private file in the cache goes through one of the two purged device modules; `__tests__/private-export-files.test.ts`
  fails for any other file that references `Paths.cache` or `cacheDirectory`, and its list of allowed files (the two purged modules, the public
  `shoonaya-dharmic-calendar.ics`, and the public read-aloud audio `tts_audio_N`) may only shrink. Guard: that test (see the rule below).
- Closed 2026-11-06 (the two classes the first fix could not see, because the libraries write the files, not our code): the share-card images and the
  profile photo picker's copy. `lib/share-card.ts` takes the picture with `react-native-view-shot` (`tmpfile`), which leaves it in the cache root on
  Android (named after the caller's `fileName` plus digits, so the library's own cleanup, which only matches its default prefix, never removes it) and in
  `tmp/ReactNative` on iOS, as a bare path rather than a `file://` uri. The name-story card and its file name carry the person's own name. The card is now
  copied into the same purged `private-exports` directory and the original is deleted; if the copy fails the original is shared exactly as before
  (a leftover file, never a lost share). Sharing availability is now checked before the picture is taken. `expo-image-picker` writes its crop to
  `<cache>/ImagePicker/` on both platforms (read in its Android and iOS sources); the profile picture is uploaded from the base64 the picker returns, so
  `pickAvatar` removes that folder in its `finally` block and the sign-out purge removes it too. Only the folder is ever removed, never a uri a pick
  returns, because an unedited pick can be the person's own photo.
- Rule for the next file: any library that writes its own files (`react-native-view-shot`, `expo-image-picker`, and `expo-print`, `expo-document-picker`,
  `expo-image-manipulator`, `expo-camera`, `expo-media-library` if they are ever added) is listed in `__tests__/private-export-files.test.ts` with the
  files that import it and how its output is purged; a new importer fails the test until it is. Every caller of `Sharing.shareAsync` is likewise
  listed. Guard: that test (50 mutations each proven to turn it red, including reverting Settings, Profile, the layout and `lib/share-card.ts` to
  their previous files).
- Device evidence, iOS Simulator, 2026-11-06 (iPhone 17 Pro Max, iOS 26.5, dev client `com.shoonaya.app` 1.0.0 build 7, JavaScript from a Metro serving
  commit df7eda1, a real account, read-only API calls, no photo upload): the data export, the sadhana report and a share card each opened the system share
  sheet and landed in `Library/Caches/private-exports/`, each replacing the previous file (one private copy at most); the export parsed as JSON; the card
  was 1080x1920 and not blank; `tmp/ReactNative` was empty afterwards, so the iOS bare path was accepted, the copy worked, the original was deleted and the
  fallback did not fire. A file planted in `Caches/ImagePicker/` was removed when `pickAvatar` finished (photo access denied, so the early-return path of
  its `finally`; a control showed the file survives until then).
- Still not verified on any device: the sign-out and account-switch purge, and the removal of an old build's files from the cache root. Two sign-out
  attempts on a second simulator that day were invalid, not failed: the app process was connected to a different Metro (the main checkout, which has none
  of this code), so they exercised nothing. Before a device test, confirm the app is running the intended checkout with `lsof -nP -a -p <app pid> -iTCP`
  (connections to the intended Metro's port); the dev menu's "Connected to" line was misleading. Also unverified: a real photo-picker crop (the folder
  location comes from reading the library's Android and iOS sources), everything on Android (`File.copy` from the cache root or the external cache, and a
  receiving app reading a file after the share sheet resolves) and the added copy per share card, which is unmeasured. In a dev client the purge's lazy
  `import()` may need Metro to be reachable; a release bundle should not (not verified). This applies equally to human and AI-agent contributors.

### 26. A Hand-over Code Needs a Saved Date of Birth, and the Screen Must Say So
- An early Sanskāra hand-over (before 18) accepts a code only from an account whose profile date of birth equals the birth date the managers
  recorded (backend `sanskara_accept_early_handover`, checked again at confirm). A mismatch is answered with the same "not found" as a wrong code
  on purpose, so the code field cannot explain it. `SanskaraBirthDateCard` (`lib/sanskaraBirthDate.ts`) therefore offers to save a date of birth
  above the code field, in accept mode only, and only when a successful profile read shows none. A stored date is never overwritten; a failed read
  or a missing row offers nothing (section 18); the date goes through the shared parser and the profile PATCH, never raw picker text (section 12);
  it is never persisted (section 24).
- The check is identification, not authentication: the profile date of birth is self-declared. The real protections are the one-time code, every
  manager's agreement and the starter's final confirmation. Do not describe the match as proof of identity.
- Account-deletion copy for a sole manager says the child's timeline is permanently deleted when the 30-day grace period ends, in every language,
  using the screen's existing phrasing for permanent removal. Hindi and Punjabi were checked for consistency only; a native speaker has not reviewed them.
- Origin: 2026-11-07 review. Production had 3 of 32 profiles with a date of birth, so almost every child would have met an unexplained "not found".
  Guard: `__tests__/sanskara-birth-date.test.ts` (12 mutations each proven red). Not verified on a device, in light and dark mode, or with large text.

### 27. Punjabi Is Offered to Sikh Profiles Only
- English and Hindi are offered to everyone. Settings lists Punjabi (app, meaning and transliteration language) only when the profile's tradition is Sikh, or when that row already holds Punjabi so a saved choice never disappears (`lib/languageOptions.ts`). A missing, unknown or not-yet-loaded tradition hides Punjabi. Tradition is self-declared: this scopes what is offered and is not a security boundary.
- Only the offer is gated. The `pa` type, generated content, startup scenes, backend producers and notification text stay in place; removing them is a separate decision. Onboarding already offers English and Hindi only.
- Not built: resetting a non-Sikh profile's Punjabi to English. Tradition is locked after signup in Native (`app/(tabs)/profile.tsx`), so no Native screen changes it, and production had no Punjabi profile on 2026-11-10. If a path that changes tradition appears, it must reset `app_language` and `meaning_language` to English in the same write.
- Safety-critical warnings are shown in English only (founder decision 2026-11-10), because neither Hindi nor Punjabi has had a native review. Built for the only such translated copy in Native: the account-deletion warnings and the deletion-pending notice in Settings (`REVIEWED_DELETION_LANGUAGES`, `accountDeletionCopy`, `reviewedDeletionLanguage`; adding a language there is the whole change once reviewed). Consent, Sanskāra hand-over and the date-of-birth card have no Punjabi in Native and are English only. Backend Sanskāra notice text still has Punjabi producers; the founder chose not to gate them (2026-11-10). A new safety-critical string in any language goes through the same allow-list.
- Privacy and policy content is English only; interface text stays translated (founder decision 2026-11-12, narrowed the same day). The
  explanation of what a consent covers is shown in English only: the religious-data consent (`lib/religious-data-consent.ts`, all of it), the
  explanation under "Help improve reminders" (onboarding, inbox card, Settings) and under the onboarding e-mail opt-in. Their titles, labels,
  accessibility hints, buttons and error lines are ordinary interface text and stay translated (Hindi; Punjabi for Sikh profiles where a Punjabi
  string exists; none of these has one yet). A translation of an explanation waits for a native-speaker and counsel review, then goes through the
  same allow-list idea as the deletion warnings. Guard: `__tests__/declaration-english-only.test.ts` fails in both directions (Hindi added to an
  explanation, or a label or button losing its translation; each proven red). Not verified on a device.
- Origin: 2026-11-10 decision to narrow languages to English and Hindi, with Punjabi for Sikh profiles. Guard: `__tests__/language-options.test.ts` (4 mutations each proven red). Not verified on a device.

### 28. A Notification Tap Is Counted Once, for the Signed-In Account, and Only With Consent
- A tap is counted when it is **delivered** (`deliverPendingNotificationTap`'s `onDelivered`, after the navigation succeeded), never when it is merely observed.
  A tap seen while signed out, one held past `NOTIFICATION_TAP_HOLD_MS`, an OS link, and a push sent before the backend put a `notificationKey` in it are not counted.
- What is kept is `{ id, key, tappedAt, launchState }` in `lib/notificationTapQueue.ts`: the backend's notification key, when, and whether the tap launched the
  app. Never a title, body, route, screen, notification type or anything typed. The type a tap has is decided by the server from its own send log; the client's
  `data.type` is used only to avoid queueing what the server would refuse, and is never sent. The upload body is exactly six fields and never carries an account id.
- The queue lives in user-scoped storage (`USER_SCOPED_NAMES.notificationTapQueue`), so sign-out and account switches purge it, and a tap is never filed under an
  account that signed in while storage was being read. Never under a fixed AsyncStorage key.
- Nothing is queued or sent unless the person turned on "Help improve reminders" (`profiles.consent_notification_taps`, default off;
  `lib/notificationTapConsent.ts`). It is its own switch, never pre-selected and never inferred from "Share product usage data",
  "Tradition-aware personalization" or any reminder choice, because practice reminders can reflect religious practice. It is offered in three
  places only: an unticked switch at the end of the onboarding notifications step (written after the profile saves, so it can never fail
  onboarding), Settings, and a one-time card in the notifications inbox (`components/notifications/TapConsentCard.tsx`, rules in
  `lib/notificationTapPrompt.ts`: after a week, only while the server confirms off, "Not now" is remembered, at most twice). A failed
  read is `unavailable`, not off: nothing is shown and this device's copy is left as it was. Turning it off closes the gate, empties the
  queue and (backend trigger) deletes the stored taps. The server decides again on every upload and its answer wins.
- Uploading follows section 16: after the app is ready and settled in the foreground, never at the background edge, and a tap leaves the queue only when the
  server acknowledges it. The event id is derived from the notification response, so a response replayed after a restart is recorded once.
- Why this rule exists: on 2026-11-07 the notification audit found nothing recorded that any notification was tapped, so no change to cadence or wording could be judged.
  Mutation-checking the first version found the queue's size limit was enforced twice (on reading and on writing), so removing either was invisible; each now has its own test.
- Known limits, do not assume them closed: on Android the last notification response can persist until cleared, so an old tap replayed at an ordinary launch that was
  never recorded before could be counted when it did not just happen (the server refuses anything over a week old, and a recorded one is deduplicated). Not verified on a
  device, on Android, in a cold start versus a running app, or in any build. The feature records nothing until the backend migration is applied AND the person has opted in.

### 29. HTML Entities Belong in JSX Text, Not in JavaScript Strings
- JSX decodes `&apos;`, `&amp;` and the like in text and in bare attribute strings (`title="Don&apos;t"`). It never decodes them inside a JavaScript string or a `{'...'}` expression: the characters appear literally on screen. In a JS string write the real character (`’`).
- Origin: 2026-11-12. Home's calendar pill showed "Couldn&apos;t check · Retry" (`app/(tabs)/index.tsx`, since 2026-10-07). A sweep of `app/`, `components/` and `lib/` found no other instance. Guard: `__tests__/entity-in-js-string-guard.test.ts` (proven red with the fix reverted). Not verified on a device after the fix.

### 30. A Consent Is Recorded by the Database, With the Wording the Person Saw
- The four profile consents (`consent_religious_data`, `consent_activity_personalization`, `consent_product_analytics`, `consent_notification_taps`) are
  recorded in the backend's append-only, hash-chained `consent_events` ledger by a trigger on `profiles`, whatever path writes them. A write says which
  screen and wording it was made on: the API takes `consent_context`, a direct profile write carries `consent_context_in` (`lib/consentContext.ts`).
  The app sends only a version; the checksum comes from the database's `consent_wording` registry, so a client cannot choose it.
- Editing the explanation of a consent on screen changes what was consented to. Register the new wording as a new version in the backend registry first,
  then bump `CONSENT_WORDING_VERSION` and the pinned checksums in `lib/consentWording.ts`. `__tests__/consent-wording.test.ts` fails if the text on screen
  no longer hashes to its pinned value, and the backend's `consent-wording.test.ts` pins the same list: keep the two equal (section 1).
- A new consent screen or write path must send the context, and a consent with no registered wording on that screen is simply recorded as having none.
- Origin: 2026-11-12 privacy audit. Consents were yes/no flags with one shared, client-supplied timestamp, and no record of when each was given, which
  wording was shown or on which screen. Backend migration `20261112140000_consent_evidence_ledger` is APPLIED to production (confirmed in the production
  migration list on 2026-11-13), so the database now records the context. Not verified: whether the deployed backend's export and generated types have caught
  up with the ledger, and the Native consent screens on a device. Whether proof of consent should outlive the account is a counsel decision.

### 31. A Signed-Out Person May Read Mandali, and Nothing More
- Founder decision 2026-11-12: a guest sees Mandali posts (`components/mandali/GuestMandaliFeed.tsx`, from the backend's `GET /api/mandali/public-feed`).
  Reacting, commenting, sharing, opening a profile and the post menu show a sign-in prompt; posting, voting and RSVPs need an account, which the
  database enforces. The guest feed carries posts, the author's public username and avatar, and counts. It never carries an account id, a Mandali id,
  the names of people who reacted, comments, poll votes, RSVPs or member lists, and it is never stored on the device.
- A new guest-visible Mandali surface must come from that route (or one built the same way), never from a direct table read. The database also closed
  who-upvoted and who-RSVP'd to signed-in users (backend migration `20261112160000`, APPLIED to production, confirmed 2026-11-13); posts and comments keep a public SELECT for this.
- Guard: `__tests__/mandali-guest-readonly.test.ts` (three mutations proven red). Not verified on a device, in dark mode, with large text, or against the
  deployed route.

### 32. Keep Files Small Enough to Review: Line Limits With a Shrink-Only List
- A hand-written source file under `app/`, `components/`, `hooks/` or `lib/` stays at or under **800 lines for a screen in `app/`** and **600 lines for everything else**. A
  generated snapshot is exempt only by its `.generated.` name and is rebuilt by its generator, never edited. A content table is not exempt: it is listed like any other file,
  and anything that splits verified spiritual content still follows section 3.
- The files already over their limit on 2026-11-12 are listed with a ceiling equal to their size then, in `__tests__/file-size-guard.test.ts`. A ceiling only goes down. A change
  that has to add lines to a listed file takes at least as many out in the same change. Never raise a ceiling, never add a file to the list, and never delete the guard to make a
  change pass. The guard also fails when a listed file shrinks and its ceiling is left more than 25 lines above it (lower it, so it cannot grow back), and when a listed file
  drops under its limit (delete the entry).
- A new file starts under its limit, and a screen that is heading for it is split by responsibility first, not by line count: a file cut into pieces that only re-export each
  other, or code moved into a data file to dodge the count, is not a split. Signs it is time before the limit: a component with more than about 15 `useState` calls, a
  component declared inside another component's body (it remounts on every render), or a screen that draws, loads, saves and animates in one place.
- How to split (the method that worked for `app/(tabs)/japa.tsx`, 4,093 lines to 1,216):
  - Order by risk: pure display first (an animated drawing, a launcher, a ceremony overlay), then storage helpers, then the hook that loads data, last. State stays in the screen;
    a component takes values and callbacks and draws them. A hook that loads private data keeps the identity, stale-response and cache rules of sections 5, 22, 23 and 24 in one place.
  - Move the text verbatim by a script, not by retyping it, and change only what the move forces (imports, props, a storage call swapped for its helper). Run the typecheck with
    `--noUnusedLocals` filtered to the files involved, and the full test suite, after every extraction, never once at the end.
  - A test that reads a file's text is repointed to the file that now holds the code, with the same assertions, and each is proven red by removing the code it pins. A test
    that still passes after a move can be passing on other text: the Japa ambient-sound check matched a code comment and a different button after the launcher moved out, and
    the launcher row was unprotected until it read the launcher file.
  - Check the screen on a device or simulator one input at a time, from a settled screenshot, taking no action that saves. Never edit, even temporarily, a file the running
    Metro bundler is serving to a live app (see the note below).
- Why this rule exists: on 2026-11-12 `app/(tabs)/japa.tsx` had grown to 4,093 lines (43 `useState` calls, 21 effects, a Meru crown component declared inside the screen that
  remounted on every bead tap, 110 tests that read it as text) and splitting it took a whole session, found three tests pinned to its text and one pinned to a code comment, and
  shipped nothing a person could see. At that point 54 hand-written files were over 600 lines and 22 were over 1,000 (`lib/dharm-veer.ts` 4,048, `app/kul.tsx` 3,699, the Mandali,
  Home and Profile screens near 2,000 to 3,000); 48 are listed. Guard: `__tests__/file-size-guard.test.ts` (four violations each proven red on the real tree, and the
  checker is a pure function with its own tests). Not verified on a device: Japa's extracted screens were checked in light mode on the iOS Simulator only, not on Android, in dark
  mode or with large text.
- Two incidents from that session, so they are not repeated: a mutation test that appended code to a file Metro was serving hot-reloaded into the running app and crashed it
  (run mutation checks on the test file or a copy); and a chain of simulator taps on a lagging screen saved a real practice session to the signed-in account (verify each screen
  before each tap, and never tap a control that saves on a real account without saying so).

### 33. Japa Round Handoff and Timer Ownership
- A counted round stays in the current practice until the device queue confirms its write. Keep the same completion ID and payload across local retries. Once queued, a delivery failure or unreadable response must never reopen the same beads for a new submission.
- Only advance the session duration watermark after durable handoff. Reset it together with the clock and counters on every new practice. Before publishing completion context, recheck the original identity lease after parsing the response.
- Cancel automatic beads when the route blurs, the app leaves the foreground, or a sheet interrupts practice. Commit the bead before starting asynchronous haptics. Automatic ceremony dismissal must not open the sign-in prompt.
- Origin: the 2026-11-12 Japa review found lost rounds on queue-write failure, duplicate partials after an unreadable success response, and late context from a prior account. The Japa auto-advance tests exercise the production handoff, reconciliation, identity and timer helpers.

### 34. Onboarding Reminders Require Individual Choices
- Onboarding displays all 18 reminder switches individually and preserves the visible defaults in section 19. An unconfirmed or skipped step saves every reminder off. The app opens OS permission or recovery only when a reminder is selected. Legacy bundled drafts cannot opt someone in. Both Nitya columns mirror the one Nitya choice.
- Keep reminder preferences, notification tap measurement, and optional email consent independent. Verify server-side reminder defaults and eligibility separately from the Native form.
- Origin: the 2026-11-07 notification audit found that bundled switches could enable more reminders than the copy described. Guarded by the onboarding notification and data contract tests.

### 35. A Lock-Screen Privacy Control Needs a Sender Capability
- Enable “Hide notification details” only after an authenticated read from the endpoint that ships with push redaction. An existing profile column cannot prove that the active sender honors the preference. Keep the switch unavailable after an uncertain save until a fresh read confirms the value.
- Origin: the 2026-11-12 branch review found the database column in production before the sender code was deployed. The old column-only readiness check could offer privacy the sender had no code to enforce. Guarded by the Native discretion contract tests and the backend Expo-payload tests.

### 36. Lint Is a Gate, and Its Warnings Only Ratchet Down
- ESLint runs in `npm run prebuild:verify` (so in CI and before every EAS build or OTA update) through `npm run check:lint`
  (`scripts/check-lint-ratchet.ts`, rules in `lib/lintRatchet.ts`, config in `eslint.config.js`, set up as the Expo lint guide describes).
  Never remove it from `prebuild:verify`, and never switch a rule off to make a change pass.
- An **error** is a rule the repo already satisfies, so it stays at zero: `react-hooks/rules-of-hooks` and `react-hooks/static-components`
  (a component declared inside another component remounts on every render). A **warning** is a rule existing code still breaks. Its count
  per rule is recorded in `lint-baseline.json` and may only go down: the gate fails if any rule has more warnings than its baseline, if a
  rule that is not in the baseline has any, and if a baseline is left more than 25 above the real count. After fixing warnings, run
  `npm run check:lint -- --update`; it lowers the baseline and refuses to raise it or add a rule. Never edit the file by hand upward.
- Switched off on purpose, with the reason in `eslint.config.js`: `import/no-unresolved` (the typecheck resolves the `@/` alias, this rule cannot)
  and `react/no-unescaped-entities` (JSX text in React Native is not HTML; entities are guarded by `entity-in-js-string-guard.test.ts`).
- Use `npm run lint` to see every finding. New code should add none: a warning you introduce is a failure of the gate even while the total is
  under the old baseline for that rule.
- Why this rule exists: on 2026-11-13 a review found the repo had no linter, with the bug classes below caught only by hand or by tests that read
  source text. The first run found 0 errors after two real fixes (a function called `useManualCity` that was not a hook and tripped the
  rules-of-hooks check, and `StatBox` declared inside the Mood Insights screen, which remounted on every render, the same class as the Japa
  Meru-crown remount) and a baseline of 1,431 warnings: 476 `react-hooks/refs`, 209 unused variables, 207 `any`, 199 import order, 108
  `set-state-in-effect`, 50 `console.*` other than warn and error, 42 empty `catch {}`, 36 `exhaustive-deps`, and smaller counts.
- Not verified: that the 1,431 warnings are all worth fixing (the React Compiler-era `react-hooks/*` rules are new to this codebase and some
  will be false positives), and the CI run itself: the gate ran locally (`npm run prebuild:verify`), not yet on a pull request.

### 37. Tests Prove Behaviour; Grepping Source Text Only Ratchets Down
- A test that reads a source file and matches a regular expression against it proves a pattern exists, not that the screen works. It passes when
  the behaviour is broken and fails when the code is harmlessly reorganised (the Japa split broke or silently re-pointed several of them). New UI tests
  render the component with `@testing-library/react-native` and press its controls (`__component_tests__/`, run by `npm run test:components`, part of
  `prebuild:verify`), or call the logic directly. Prove each new test red by breaking the behaviour on a scratch copy, never on a file Metro is serving.
- `__tests__/source-text-tests-guard.test.ts` records, per file, how many `assert.match`/`doesNotMatch` calls a test makes in a file that reads source
  (108 files, 1,354 assertions on 2026-11-13). A ceiling only goes down; a new test file gets none; a listed file that drops to zero loses its entry. Never
  raise a ceiling or add a file. Tests that read project configuration (`lint-ratchet.test.ts`) are exempt by name. A check about the whole codebase
  ("no screen calls X") belongs in an ESLint rule, not a regex over one file.
- The harness uses `@react-native/jest-preset` with hand-written mocks in `jest.setup.ts`, NOT `jest-expo`: `jest-expo` fails with a null-path
  TypeError when the checkout path contains parentheses (`/Users/Business(C)/`), because its stack parser strips `(...)` from file names. NativeWind's
  Babel plugin is skipped when `NODE_ENV=test` (`babel.config.js`). A native module a component needs is mocked there as a host-name string.
- Origin: 2026-11-13 review: 122 test files and about 1,450 regex assertions read source text, and there was no render test at all. First conversions:
  the Japa launcher (10 tests) and the bead ring pendant (6 tests) replaced the source-grep assertions for the same behaviour.
- Not done: converting the other ~100 files (the roughly 45 that pin UI layout are the best candidates); component tests run on Node, so they say
  nothing about Android or iOS rendering. Device verification is still required (section 7).
- A component test may take 30 seconds (`testTimeout` in `jest.config.js`), not Jest's 5. Origin: 2026-12-24, a release dry run refused because
  5 of 412 tests passed 5 seconds while the machine's load was about 130 (other sessions testing and building); all 412 passed with a longer
  limit. `npm test` has no such limit. Guard: `__tests__/component-test-time-limit.test.ts`.

### 38. Abort Reasons Must Survive React Native's AbortController
- React Native 0.86 installs the old `abort-controller` package as the global `AbortController`
  (`node_modules/react-native/Libraries/Core/setUpXHR.js`). Its `abort()` takes no argument and its signal has no `reason`, so on a device
  `controller.abort(error)` keeps nothing and `signal.reason` is `undefined`. Node's built-in controller keeps it, so unit tests cannot see this.
- Abort with a reason only through `abortWithReason(controller, reason)` and read one only through `abortReasonOf(signal)` (`lib/abort-reason.ts`).
  Never read `signal.reason` directly or rethrow it: a timeout then rejects with `undefined`, which no caller can classify and no log can name.
- Origin: 2026-11-13, the iOS simulator logged "Failed to persist japa completion undefined" twice (11:14 and 11:18 IST). The device log showed the app
  made no request to the API or Supabase in that window: each of the three attempts gave up in sign-in preparation (`apiFetch`'s 15-second auth phase)
  and rejected with `undefined`. The save stayed queued on the device (uncertain outcomes are never dropped). Sweep: the only direct `reason` reads were in
  `lib/api.ts` (four) and `lib/getRequestSingleFlight.ts` (one); both, and `lib/api-phase-timeout.ts`, now use the helpers. Guard:
  `__tests__/abort-reason-polyfill.test.ts` runs against the real `abort-controller` package (each fix proven red by reverting it).
- A timeout is not a cancellation. `apiFetch`'s timeouts are `AbortError`s marked `timeout: true`; `isFetchTimeout` recognises them and
  `isFetchCancelled` returns false for them (`lib/fetch-error.ts`), so the Japa, Mood, Sankalpa and Mandali write retries keep retrying a timeout and
  log it when they give up, while a request the screen cancelled still stops silently. Guard: `__tests__/fetch-timeout-vs-cancel.test.ts`.
- Supabase's sign-in calls (`/auth/v1/`: token refresh, sign-in, sign-out) have a 20-second deadline in the client's fetch (`lib/fetchDeadline.ts`,
  used by `lib/supabase.ts`). auth-js shares one in-flight token refresh between every caller, so a refresh whose connection hangs would otherwise hold
  every later `getSession()`, and with it every signed-in `apiFetch`, until the app restarts. Guard: `__tests__/supabase-auth-deadline.test.ts`.
- Cause of the stall: not proven. The device log from 11:06 to 11:23 shows no request started except to Metro, so the save waited inside sign-in
  preparation with no network activity; the access token was over an hour old, so `getSession()` needed a refresh, consistent with a refresh begun
  earlier that never settled. The log before 11:06 had already been discarded. If it recurs, the log now names the stalled step.

### 39. Bundled Size and Direct Database Reads Only Ratchet Down
- **Asset budget.** Everything in `assets/` ships in the app and counts against the download. `__tests__/asset-budget-guard.test.ts` gives each folder
  under `assets/` a ceiling equal to its committed size on 2026-11-19, caps any single file at 500,000 bytes (the files already over it are listed at
  their size) and caps the total (113 MB). Measure a ceiling from what is committed (`git ls-tree -r -l HEAD assets`), never from a working tree: the
  first version was measured from a tree holding another stream's uncommitted image shrinks, so CI, which checks the commit, failed on push. A ceiling only goes down: when art is shrunk, lower its number in the same change (the guard asks for it); growing a folder
  means shrinking another or deciding to download it instead of bundling it. Never raise a ceiling. A new folder needs a deliberate entry.
- Origin: the 2026-11-19 audit of the Android bundle found about 80% of the download was `assets/panchatantra/` (83 MB, 593 images, two unconverted JPEGs),
  with nothing in the repository to notice it growing. The guard does not shrink anything; the Panchatantra downscale was in progress by another stream and
  will need its ceiling lowered when it lands. Not measured on a real `.aab` after any change.
- **Fonts.** Import one weight from its own path (`@expo-google-fonts/<family>/<weight>`), in `lib/appFonts.ts`, the one
  list of the fonts the app ships. A family's index requires every weight and Metro packs all of them, loaded or not.
  ESLint refuses the index import (`no-restricted-imports`; guard `__tests__/font-weight-imports.test.ts`, red with the
  rule off). Origin: 2026-12-22, an iOS export carried 38 font files (15.1 MB) for the 9 weights the app loads (3.9 MB),
  and the asset budget did not see it because these files come from `node_modules`, not `assets/`. The smaller app
  reaches people with the next store build: an over-the-air update cannot take files out of an installed one.
- **Direct database reads.** A screen that calls `supabase.from(...)` decides for itself what a failed read means (section 18). `__tests__/direct-database-reads-guard.test.ts`
  lists the 32 files under `app/`, `components/` and `hooks/` that did so on 2026-11-19 (57 calls) with a ceiling each, and fails for any new file or any added call.
  New reads go in `lib/` as a function that returns data or throws, with a test (`lib/dharmVeerProfile.ts` is the pattern). This does not move the existing 57
  calls: each is a separate screen to test on a device.
- Sweep result 2026-11-19 (every call classified by whether its `error` is read): 55 of 57 handle the error. Fixed: `app/dharm-veer.tsx` turned a failed profile read
  into tradition `hindu` and timezone `UTC`, picking another tradition's hero of the day and the wrong spiritual day boundary; it now throws into the existing
  retryable error state (`resolveDharmVeerProfile`, `__tests__/dharm-veer-profile.test.ts`, proven red with the throw removed). Classified, not changed:
  `hooks/useAiChat.ts` (a failed read sends the chat without tradition and city, a hint the server also resolves, and the active language comes from the language context, so
  the answer is generic, not wrong; a user-visible retry needs UI work in two screens), `app/(tabs)/mandali.tsx` connection response (a failed read becomes "request no longer
  pending" and nothing is written), `app/bhakti/zen.tsx` second insert (an intended retry for older databases). The screen wiring of the Dharm Veer fix is not covered by a
  render test, and none of this was checked on a device.

### 40. A Festival Date With a Ritual Window Says When the Ritual May Begin
- When the calendar engine resolves a festival to a day whose ritual may not begin at once, the app shows that time next to
  the date, from the engine's own instant, in the observance's timezone (`lib/ritualWindow.ts`,
  `components/calendar/RitualWindowNote.tsx`, on the Panchang festival row and in the "Why today?" sheet). It never works
  out a time itself (section 2). If the flag arrives without a usable time, it still says to wait for Bhadra to end; a
  flagged date is never shown as if any time that day were fine.
- Today this covers Raksha Bandhan (backend `b433b33`, founder-approved 2026-11-26, not council ratified): when Bhadra fills
  Day 1's afternoon and Purnima lasts under 3 muhurtas after Day 2's sunrise, the date is Day 1, with the ritual after Bhadra
  ends (`raksha_bandhan_after_bhadra`) or in the Bhadra-puccha (`raksha_bandhan_bhadra_puccha`, 72 minutes, PROPOSED). The
  next such year at Ujjain is 2029 (23 Aug, from 19:01 IST). Any other engine branch that sets a ritual start belongs in the
  same module and its test.
- The "Why today?" sheet reads calculation reasons as the API sends them (`code`, `text`); it had read `label` and
  `description`, so every reason card rendered blank. Since 2026-12-14 the `text` is not shown at all (section 49): the
  ritual line above is what tells a person about the Bhadra window.
- Origin: 2026-11-26. Guards: `__tests__/ritual-window.test.ts` and `__component_tests__/why-today-ritual-window.test.tsx`
  (both proven red against the previous code). Not verified on a device: no live observance carries the flag before 2029.

### 41. Every Diagnostic Says Which Build and Update Produced It
- Telemetry summaries, API and sign-in diagnostics, notification taps, product analytics and the consent record send `APP_RELEASE_ID`
  (`lib/appVersion.ts`, built by `buildReleaseId` in `lib/releaseId.ts`), never `APP_VERSION`: `1.0.0+47` for build 47 on its embedded
  bundle, `1.0.0+47.ota.1a2b3c4d` while an over-the-air update runs (the build number is the installed app's own, section 56). `APP_VERSION` stays only for comparing against store versions
  (`lib/updateManager.ts`) and for display. A new upload uses `APP_RELEASE_ID`.
- The form is semver build metadata, at most 32 characters, because that is what the strictest backend endpoints accept (product
  analytics, notification taps) and the API-diagnostics endpoint drops a whole upload that fails it. The function drops the OTA part,
  then the build, rather than exceed the limit. Changing the format means checking every backend `appVersion` validator first (section 1).
- Why this rule exists: on 2026-11-26 a review of production diagnostics found every row from every build said `1.0.0`, so no fix could be
  confirmed from production data, and an OTA update was indistinguishable from the build it ran on. Guard: `__tests__/release-id.test.ts`
  (checks the backend's own pattern and limit; four mutations proven red). Not verified on a device or in a release build: until a build
  or OTA update carrying this ships, production keeps receiving `1.0.0`. No native module was added (`expo-updates` was already
  installed), so an OTA update can deliver it.

### 42. A Shrine's Mantra Is a Recorded Fact, Not a Default for Every Shrine
- The virtual sanctum's floor line (`components/tirtha/VirtualSanctumStage.tsx`) renders `TempleSanctumNode.sanctumFloorMantra` and nothing else; a shrine
  with none shows no line. Never type a mantra, a deity symbol or any tradition-specific phrase into a component that renders for more than one shrine, and
  never fall back to another tradition's text (section 3). Record it on the node, with its tradition and, once one is supplied, its reviewed source.
- Recorded today on the eight shrines of Shiva only (the seven Jyotirlinga nodes and Rameswaram in the Char Dham circuit), with the exact text the stage
  used to print. That choice was made from each node's own deity and Sthala Purana text; no source or council review of the mantra itself is recorded.
  The other seven shrines (Badrinath, Dwarka, Puri Jagannath, the four Panj Takht gurdwaras) now show no floor line: withheld, not filled in.
- Origin: 2026-11-16. The line was hard-coded in the modal for all 15 shrines in three circuits, so Badrinath, Dwarka, Puri and four Gurdwara shrines
  printed "Om Namah Shivaya, Har Har Mahadev". Found while splitting the modal (the split moved it verbatim and flagged it). Guard:
  `__tests__/yatra-sanctum-mantra.test.ts` (which shrines record it, by count and by id) and the "sanctum floor line" render tests in
  `__component_tests__/virtual-sanctum-modal.test.tsx` (seven mutations, each proven red).
- Same class, not changed at the time, needed a founder decision: the Om glyph on the stage was shown for every shrine including the Sikh ones (the app already uses
  the Khanda symbol for Sikh in `app/bhakti/browse.tsx`), and the diya, bell, parikrama and pushpam actions were offered on Gurdwara nodes. The shrine
  node has no tradition field of its own; only its circuit does. Decided and changed 2026-11-17: section 41. Not verified on a device, in dark mode, or with large text.

### 43. A Modal's State Lives in Its Children, So Closing It Starts It Over
- React Native's `Modal` renders nothing while it is hidden: its children are discarded on Android as soon as `visible` is false, and on iOS once the
  dismissal finishes (`node_modules/react-native/Libraries/Modal/Modal.js`, `_shouldShowModal`). A screen that mounts a modal component once and only flips
  `visible` keeps that component's own state across openings, while the modal's pager, scroll position and inputs start fresh. State that describes what is
  on screen (a slide index, a step, a count, a draft, an error line) belongs in a component rendered **inside** the `<Modal>`, so it is built again with the
  content (`AppTourModal` and `AppTourContent`; `VanshAddPersonModal` does the same by returning null before its content component).
- A sheet that keeps such state outside its Modal must reset it on every way of closing, including a parent that flips `visible` itself, or say why carrying
  it over is intended (`MemberInfoSheet` caches its last subject so the closing animation keeps its content). A reset in `onShow`
  (`CalendarDatePicker.handleOpen`) runs after the first frame has been drawn with the old values.
- Test it by re-rendering with `visible` false and then true, and prove each test red against the old structure. Also re-render the open modal with a new
  `onClose` function and a changed language and assert nothing restarts: Profile, Onboarding and Settings pass a new arrow on every render, and a fix that
  remounts on a prop change would restart the tour under the person's finger.
- Origin: 2026-11-16, found while reviewing the tour split; fixed 2026-11-17. `AppTourModal` kept its slide index and bead count in the component that
  Profile, Onboarding and Settings leave mounted. Finishing the tour and opening it again on the same screen showed "TOUR 4 OF 4" and Enter Sanctuary over
  a pager that had restarted on slide 1, and Previous then scrolled to slide 3. The original file behaved the same way; the split moved it unchanged.
  Reproduced in a render test; what the pager does on a device is inferred from `Modal.js`, not observed.
- Sweep, 2026-11-17 (52 files render a Modal, one component each, grouped by structure with a script, then the risky ones read): besides the tour, 11 take a
  visibility prop and keep state outside the Modal with no effect on that prop. Not this defect: `VanshAddPersonModal` (content remounts), `CalendarDatePicker`
  (resets in `onShow`), `AddChildSheet` and `SanskaraHandoverModal` (reset every field in `handleClose`, which a parent that flips `visible` itself would
  skip; the hand-over code stays in memory until then), `ConnectionRequestsSheet`, `SharingSheet`, `PathshalaCompletionModal` and `QuoteCardSheet` (only
  in-flight flags and a format choice), `MemberInfoSheet` (deliberate). Weaker instances left alone, each its own behaviour change: `AuthGate` keeps its last
  "Could not leave guest mode" line until the next attempt, and `SanskaraNodeSheet` keeps unsaved edits to the same record across a close. 11 more reset in
  an effect that mentions `visible`, 7 hold no state, and 22 own their visibility (screens, pickers, buttons); those 22 were grouped, not read one by one.
- Guard: the "opening it again" tests in `__component_tests__/app-tour-modal.test.tsx` (3 red against the old structure, the 4th red against fixes that
  remount on a re-render). Not verified on a device (iOS or Android), in dark mode, or with large text.

### 44. A Shrine's Ritual Controls Follow the Tradition of Its Circuit
- The virtual sanctum (`components/tirtha/VirtualSanctum*`) was written for a Hindu mandir. What it offers is chosen by `sanctumProfileFor(tradition)`
  (`lib/yatra-sanctum-profile.ts`): the symbol over the deity, the mandir ritual set (hanging bell, two diyas, Light Diya, Offer Pushpam, Ring Bell), the
  parikrama tally, the name of the history tab and the line above the circuit map. A shrine records no tradition; its circuit does, so
  `app/yatra/[id].tsx` passes `yatra.tradition` to the modal as a required prop, and the modal hands one `profile` to its four pieces.
- `sanatan` is exactly what the sanctum showed before profiles existed (Om, every ritual control, "Sthala Purana", "SACRED TIRTHA"). `sikh` shows the Khanda (the symbol the
  app already uses for Sikh in `lib/traditions.ts` and `app/bhakti/browse.tsx`), no mandir ritual set, and "History" for the second tab. Any other value
  (Jain has a type but no circuit; a missing or unexpected value) gets the neutral profile: no ritual set, no tally, no symbol. Showing too little is the safe
  failure; never let an unknown tradition fall through to the Hindu profile. A new tradition is a new reviewed profile, and a new circuit is a decision in
  `__tests__/yatra-sanctum-profile.test.ts` (circuits are pinned by id and tradition).
- NOT reviewed by a Sikh reviewer: which sanctum actions, if any, belong at a gurdwara. The mandir ritual set is withheld, not ruled out, and the parikrama
  tally stays on Sikh shrines only because the approved change did not hide it. Do not describe this as a Sikh-approved design. Gurmukhi or Punjabi wording
  needs native review (section 27) and none was written.
- Origin: 2026-11-16 review. After the Shaiva mantra was withheld from non-Shaiva shrines (section 39), the same stage still drew an Om, a hanging bell, two
  ghee diyas, flowers and a parikrama tally on the four Sikh Panj Takht shrines, called their history "Sthala Purana", and the circuit banner said "diya
  lighting" on every circuit. The founder approved withholding the ritual set and swapping the symbol on 2026-11-17.
- Sweep, 2026-11-17: no other screen offers Light Diya, Ring Bell, Offer Pushpam or the Sthala Purana label (searched `app/`, `components/`, `lib/`); the
  other Om glyphs are tradition lookup tables on unrelated screens. Same class, found and not changed, each its own content decision: the Sikh shrine names
  are written in Devanagari, not Gurmukhi; the Akal Takht chant card was titled "Mool Mantar & Ardas" but holds only a Roman-letter Mool Mantar (title closed
  2026-11-17, below), and its recording (Wikimedia Commons) has no rights note recorded (still open); a chant without a recording is read aloud with a Sanskrit voice (`sa-IN`); the modal's
  header tag said "SACRED TIRTHA" for every shrine (closed 2026-11-17, below); and the sanctum's counters (diya, flowers, bell, parikrama) are state of the modal, which the screen
  keeps mounted, so they carry from one shrine to the next (section 40; reproduced in a render test on 2026-11-17 and closed the same day: see the
  "Closed 2026-11-17" bullet at the end of this section).
- Guard: `__tests__/yatra-sanctum-profile.test.ts` (profile table, circuit by id, unknown values), `__component_tests__/virtual-sanctum-modal.test.tsx`
  ("what a shrine offers follows the tradition of its circuit", rendering the same fixture shrine under each tradition and each flag alone) and
  `__component_tests__/yatra-detail-screen.test.tsx` (renders the real screen for each circuit; a screen that hard-codes `tradition="sanatan"` compiles and
  passes every modal test). 21 mutations each proven red (the early return in `VirtualSanctumActions` that avoids an empty row is not covered). The wiring
  test also fails if a piece is not given `profile`. Not verified on a device or simulator: how the stage looks without the bell and diyas (it keeps a
  210-point minimum height with `space-between`), the Khanda glyph on Android fonts, dark mode, or large text.
- Closed 2026-11-17 (counters): the diya, flower, bell and parikrama counts, the open tab and the chant state now live in `SanctumSheet`, rendered inside the
  `<Modal>` of `VirtualSanctumModal` and keyed by shrine id and by an opening count, so a count never carries from one shrine, or one visit, to the next.
  The opening count is what makes it hold on iOS, where the Modal keeps its children while it slides away: a key by shrine alone still reused the old sheet when
  a sanctum was opened again in that moment. State must not be moved back up into `VirtualSanctumModal`. Reproduced first (3 of 4 new render tests red on the
  old structure; the 4th, counts survive a parent re-render, guards against a fix that restarts on every prop change). Guard: "opening a shrine starts the
  sanctum over" in `__component_tests__/virtual-sanctum-modal.test.tsx` and `__component_tests__/virtual-sanctum-modal-lingering.test.tsx` (a Modal that keeps
  its children, as iOS does); 9 breaks each proven red. One behaviour moved, not removed: the Android back button now reaches `onClose` directly, and the chant
  stops one render later, when the sheet is hidden or unmounted (before, the modal stopped it first). Not verified on a device: what the real iOS Modal does
  during its dismissal (read from `Modal.js`, mimicked by a mock), or on Android.
- Closed 2026-11-17 (header tag): the sheet's header reads `<REGION> · <profile.headerTag>`. The Hindu profile keeps exactly "SACRED TIRTHA"; the Sikh and the
  neutral profile say "SACRED SITE", in plain English like the circuit hint, not in a Gurmukhi or Punjabi term (none is reviewed, section 27). "Tirtha" is a
  Hindu word. The English wording was chosen by the engineer, not reviewed by a Sikh reviewer; replace it in `lib/yatra-sanctum-profile.ts` if the reviewer
  prefers another. Sweep (grep for "tirtha" in `app/` and `components/`, 16 files, the
  user-facing strings read): every other hit is the name of the whole feature (the Tirtha tab, catalog and Passport, the `— Shoonaya Tirtha` page title of the
  yatra screen, the Kul links into it) and was left alone, not a label put on one shrine. Same class, not changed, a feature-level wording call: the
  catalog's loader reads "Locating Sacred Tirthas" (`app/(tabs)/tirtha.tsx:815`) and its places carry a `tradition` column (which traditions it holds was not
  checked). Guard: `__tests__/yatra-sanctum-profile.test.ts` and the sanctum render test
  (`expectSacredSiteHeader`); 7 breaks each proven red. Not verified on a device.
- Closed 2026-11-17 (chant title, not the rights note): the Akal Takht card is titled "Mool Mantar", which is what its text and its recording hold; no Ardas text
  is recorded anywhere and none was written (section 3). Still open and not touched: the recording's rights status is not recorded (the file is on Wikimedia
  Commons; its licence page was not checked), and the Mool Mantar's Roman spelling has not had a Sikh reviewer. Sweep of all 11 chant cards: Akal Takht is the only
  Sikh one. Same class, found and not changed, Hindu content for its own review: "Dwarkadhish Aarti & Achyutashtakam" names two texts while its recording is
  filed as `001-Achyutashtakam.mp3` (what the recording holds was not listened to), and "Rama Setu & Shiva Stuti" names two texts over a one-line description.
  Guard: `__tests__/yatra-chant-cards.test.ts` pins the Sikh chant cards by shrine and title, bars "Ardas" and pins the recorded text (4 breaks each proven red).

### 45. Giving One Mode of a Screen Its Own View Must Not Hide What the Old View Held
- When a screen with sections gives one of them a full-screen view and returns early for it (`if (activeSection === "family") return <KulVanshView />`), everything
  the hub drew for that section is gone from the app. It still compiles, lints and passes every test that reads source text or renders one piece alone. Moving a
  section's content to a new view means moving, or deliberately removing, each feature it held, and saying which in the change.
- Kutumb (`app/kul.tsx`): Leave Kutumb, the family Yatra list, the Kuldevi/Kuldevta place links and the lineage's calendar latitude and longitude lived in the hub's
  "family" section, which was unreachable from 27b0127 (2026-11-06) to 2026-11-17. They are `KulLineageCard`, `KulYatraCard` and `KulFamilyAccessCard`
  (`KulFamilyCards`), mounted in the Home section. The Vansh view's Gotra sheet (`KulLineageModal`) is a second, simpler lineage editor over the same state; a change to
  lineage fields goes to both. The Tirtha search runs while the section is "home" or "family" (`app/kul.tsx`); a new section that shows a search field needs the same
  line.
- Guard: `__component_tests__/kul-screen-family-cards.test.tsx` renders the real screen as a guardian and reads and presses Leave Kutumb, the Yatra list and search, the
  Kuldevi link and the lineage coordinates, and checks the Vansh tab still opens the full-screen view. 12 mutations on the real files each turn it red, including the
  old bug (the cards mounted under "family"), which turns 5 of its 6 tests red. A guard written to read the source of the screen would have passed on the dead copy.
- Sweep 2026-11-17 (a script over `app/` and `components/` for an early return keyed on `name === "value"` where the same comparison is rendered later in the file): the one
  hit was this screen. The script reads only single-line conditions, so a multi-line `if` is not covered; a screen with several modes is best checked by rendering it.
- Origin: found 2026-11-17 while splitting `app/kul.tsx`: the split moved the hub's family section verbatim and the type checker, the lint gate and 2,284 tests had nothing to say
  about it, because it was dead code. The founder asked for the features back the same day. Placement in the Home section was chosen by the engineer, not designed or
  reviewed: moving the three cards is a change to one conditional in `app/kul.tsx`.
- Not verified on a device or simulator: how Home looks with three more cards, dark mode, large text, Android, or any of it against the real API. Leaving a Kutumb, Yatra
  mutations and place search were exercised against mocked network calls only.

### 46. Nothing of Ours Comes Before a System Permission Request Unless It Leads Straight to It
- App Store guideline 5.1.1(iv): a message the app shows before a system permission request (a "primer") has exactly one button, it leads
  to the system request, and it cannot be dismissed (`buildPermissionPrimer`, `lib/permissionPrimer.ts`, used by the post-sign-in
  notification message in `app/_layout.tsx`). Never give a primer "Not now", "Cancel", "Later" or a tap-outside dismissal: the system's own
  dialog is where the person says no.
- A menu that can be cancelled (Choose / Remove / Cancel) appears only after the system has already asked. The profile picture's menu is
  offered only when there is a photo to remove and photo access is granted or denied (`shouldOfferAvatarMenu`, `lib/avatarPhotoAccess.ts`);
  otherwise the camera goes straight to the picker, which makes the system ask first. After a refusal, explain how to turn access on and
  offer Open Settings, as Apple suggests.
- A button the person taps for that purpose ("Detect my location", turning a reminder on) may call the system request directly; that is not
  a primer. In-page suggestion cards with a dismiss control were reviewed and kept; reconsider them if App Review names one.
- Origin: App Store rejection of 2026-12-06 (5.1.1(iv)): "Profile picture: Choose how your public profile photo should appear" with Cancel
  appeared before the photo-library request. Sweep of all 13 permission requests found the same shape in the post-sign-in notification
  message ("Not now" / "Enable notifications"); both fixed 2026-12-07. The same review (Guideline 4, iPad Air 11-inch M3) showed a Dharma
  Mitra screen that exists only in iOS builds 28 and earlier, so check which build is attached in App Store Connect before resubmitting.
  Guards: `__tests__/avatar-photo-access.test.ts` and `__tests__/permission-primer.test.ts` (six mutations proven red). Not verified on a
  device or on iPad: simulator access was not granted.

### 47. A Sampradaya Choice Says Whose Festival Dates It Sees
- Profile's sampradaya choices show one line under them (`sampradayaDateMethodNote`, `lib/sampradayaDateMethod.ts`): the Smarta or
  Vaishnava date where traditions keep different dates, and "your tradition's own calendar may differ" for a choice with no method of its
  own. The method comes from `/api/traditions` (the backend's `tradition-profile-lookup.ts`). Never keep a copy of the sampradaya-to-method
  mapping here (section 1); when the server sends no method (offline, an older server), show nothing rather than a guess.
- Origin: 2026-12-08. Ten Hindu choices quietly meant two methods, and six of them meant none (backend `AGENTS.md`, "A Sampradaya Choice
  Always Resolves to a Date Method"). Guard: `__tests__/sampradaya-date-method.test.ts` (4 mutations proven red). Not verified on a device,
  in dark mode or with large text.

### 48. A Mantra Verse Has Its Own Gate, and a Snapshot Sync Must Check It
- A festival mantra's Sanskrit and transliteration are shown only through `resolveFestivalMantraVerse`
  (`lib/festival-content-helpers.ts`), which gates them on the mantra's own translation field. Never read `festival.mantra.sanskrit` or
  `.transliteration` directly. Reviewing a card's prose does not review its verse.
- Regenerating `lib/festival-content.generated.ts` can make many cards publishable at once, and a publishable card shows whatever the
  screen reads from it. Before a snapshot sync, confirm the branch holds the gate and that `__tests__/festival-batch1.test.ts` names every
  reviewed card and field. `__tests__/festival-mantra-verse-gate.test.ts` runs the vrat builder over every published card and fails if one
  shows its withheld verse.
- Origin: 2026-12-15, syncing the snapshot with the 15 December card texts (111 publishable cards, 75 of them new). The gate existed only on
  a local branch (`claude/goofy-hawking-81f3a2`, first written 2026-11-15 as 93df356 with a label for reviewed-but-unsourced text), so a sync
  made on `main` would have put 75 more cards on screen with their unreviewed verses (by code reading, not on a device). The gate alone was
  re-applied here; the unsourced-text label and its source-grepping tests were left out, because no card in the snapshot is
  reviewed-without-sources today and `main` now forbids new tests that grep source. The label and the screen's size ceiling need their own
  change when such a card exists.
- A card's lists (rituals, do's, don'ts, puja items) are the same kind of rule, with its own section: 49. A published page, a series day or
  a published story never clears a field the card withholds.
- The verse gate has a screen-level guard: the sweep in `__component_tests__/festival-unapproved-content.test.tsx` renders every card's page
  and fails if a withheld mantra's Sanskrit or transliteration appears (the helper and the vrat builder are covered by
  `__tests__/festival-mantra-verse-gate.test.ts`). The first version of this section said the screen wiring was verified by reading code
  only; it is now rendered.

### 49. A Withheld List Is Never Read Around the Editorial Gate
- Festival and series text reaches a screen only through the gate helpers (`resolveFestivalText`/`resolveFestivalList`,
  `resolveLocalizedText`/`resolveLocalizedList`, `melaText`/`melaList`). Never read `field.value` to render it. Approval is per
  field: a page with approved significance and rituals (`publishable`), a series day or a published story approves nothing else.
- A published story can carry a copy of a withheld list, and a story takes priority on screen. When any line of a story's
  list, in any language, repeats a line the card has not cleared, that story list is not used (`repeatsWithheldList`). The
  story's own approval does not clear the card's record.
- A withheld card list shows the approved series list if there is one, otherwise nothing. Hand-written app text (the Pitru Paksha
  block in `app/festival/[slug].tsx`, `lib/navratri-content.ts`) never fills a page that has a festival card.
- The card's mantra verse was open here until 2026-12-16 and is closed by section 48 (the festival screen and the Vrat builder). The
  hand-written Pitru Paksha and Navratri text, a story's copies of other withheld fields and Chhath's region scoping are dealt with
  in the "Closed 2026-12-16 (second change)" bullets at the end of this section.
- Published stories, as read from production on 2026-12-14: 31 published, each marked approved in the story table, with notes
  "Manually verified by admin", "bulk approval" or, on 5, "Council verified". Re-read on 2026-12-16 (see the second change below).
- Why this rule exists: on 2026-12-14 the festival screen was found returning the raw value of a withheld list whenever the page was
  a series day, had a published story or was partly approved (added in `d556e1c`, 2026-09-16): 37 pages rendered 136 withheld lists,
  including Jain and Sikh lists the founder had deliberately withheld. Found by reading code, not reported from a device. Guard:
  `__component_tests__/festival-unapproved-content.test.tsx` renders every festival page, plus pages with a published story, and
  fails on any withheld card list (eight breaks each proven red, including restoring the old screen).
- The first version of this fix passed its tests and was still wrong: the tests mocked "no story", and the simulator showed
  `paryushana-day-2` with all four withheld lines, from its published story. A content test must include every source the screen
  reads, and the screen is checked against real data. iOS Simulator, guest, 2026-12-14: that page now shows the approved series
  rituals. Android, dark mode, large text and the other pages were not checked on a device.
- Merged 2026-12-16 from two fixes of this one defect. The first was written on 2026-12-14 in a separate session (worktree
  `distracted-perlman-b63f5d`, never committed there): the screen, `repeatsWithheldList` and `festival-unapproved-content.test.tsx`. The
  second was written on 2026-12-16 on `festival-card-sync` and fixed card lists only, with a test that mocked "no story"; it was dropped
  in favour of the first, whose story handling it lacked, and its fixture tests were kept in `festival-detail-withheld-lists.test.tsx`
  (fixtures for each situation, hand-written Navratri and Pitru text, and every reviewed list still appearing).
- The 15 December card sync made 76 more cards published, so a withheld list that was already reachable became reachable on many more
  pages: run over the post-sync snapshot, 85 cards would have shown a withheld draft before the fix (59 ordinary published cards and 26
  series pages, among them the nine held Ganeshotsav days). By running the screen's logic and rendering it on Node, not on a device.
- A test about one page is a test about that page's data. The sync approved lists for `diwali`, `paryushana-day-2`, `mahalaya-amavasya` and
  both Navratri pages, which made nine of the first fix's tests fail for the right reason. They now read each card's own status
  from the data, and the story tests find a page that still has a withheld card and approved series rituals (today the held Ganeshotsav
  days) instead of naming one. When the held cards are approved, the story tests move to the next such page, or fail loudly if none is left.
- Still ungated and left alone, each a title or a toggle rather than drafted prose: the series group's name (`seriesName` in the screen), the
  Hindi and Punjabi toggle's presence check, and the card name fallback in `lib/vrat-data.ts` (`festival.name.value.en`).
- Closed 2026-12-16 (second change, after the merge above). A story that repeats, word for word and in any one of its languages,
  what the card has not cleared is not used for that field: significance, tagline and the verse (its Sanskrit, transliteration or
  translation) as well as lists (`repeatsWithheldText`, `repeatsWithheldVerse` in `lib/festival-content-helpers.ts`, wired in the
  screen as `storySignificance`, `storyTagline`, `storyVerse`). A story's own text is still shown. Sweep of production on 2026-12-16
  (read only; normalised text compared by hash with what the cards still withhold): of the 31 published stories, 27 repeat a
  withheld mantra verse; nine (the Ganeshotsav days 2 to 10) also repeat the withheld significance and ritual list; ten repeat a
  withheld tagline (those nine and Guru Nanak Gurpurab); four repeat nothing (`aja-ekadashi`, `ekadashi`, `parivartini-ekadashi`,
  `dussehra`). The 12-14 count of 23 copied ritual lists fell to nine because the 15 December sync approved the other cards' lists.
- What a story's "approval" is, read from production on 2026-12-16: 30 of the 31 are `legacy_curated` (`curated-json-v1`) and were
  approved by the shared `admin` login in batches (15 and 16 September, 22 September, 14 October); none records a named reviewer, a
  source or a `reviewRef`, and the five noted "Council verified and published for Ganeshotsav parity" carry no council reference.
  Only `dussehra` was approved by a named person (21 October). So no story's approval is treated as council review of anything a card
  withholds. Still the founder's decision, and a production write that app code cannot do for installed versions: whether to
  unpublish or correct those story rows. Nothing was changed in the database.
- Closed 2026-12-16: hand-written Pitru Paksha and Navratri lists and mantras are shown on no page (section 3: no review record, and
  `lib/navratri-content.ts` says so in its own header). The Pitru block is deleted from the screen (a verbatim copy is kept in a
  private review sheet outside this repository, since it is public); `lib/navratri-content.ts` and its test stay but the screen no
  longer uses them. Those pages keep their reviewed series significance and rituals. Reviewed text comes back through the card data,
  not through the screen. The Hindi and Punjabi toggles no longer treat a Navratri page as having its own text: `sharad-navratri` and
  `chaitra-navratri` now offer English only, because their reviewed content has no Hindi or Punjabi. 35 pages lost the extra lists
  (21 Navratri pages without a card, Sharad and Chaitra, and 14 Pitru Paksha pages, counted from the generated content on 2026-12-16);
  this was a choice made by the engineer on the founder's standing rule, not a reviewed decision, and is undone by reverting one commit.
- Determined 2026-12-16, not a defect: Chhath series text is approved for Bihar, Jharkhand, Eastern Uttar Pradesh and Nepal Terai
  only. A profile holds no region of that kind (its calendar profiles are conventions such as North Indian or Gujarati, and a city is
  not a region). Mapping either to those regions would be a new tradition-and-region claim (section 3), so the screen passes none and
  those four pages show no lists. Closing it takes a region the person states, which is a product decision, not a code change.
- Guard for the second change: the new cases in `__component_tests__/festival-unapproved-content.test.tsx` (a copy in another language
  refuses the list, text and verse; a story's own text and verse are shown; no hand-written text on a Navratri or Pitru Paksha page;
  the toggles) and the two hand-written cases in `festival-detail-withheld-lists.test.tsx`; eight mutations of the screen and helper
  each proven red. Not verified on a device.

- The Vrat pages follow the same rule (2026-12-22): `lookupVratData` returns the card whenever the observance has one. A typed entry
  for the same observance lends only its fasting notes, story link and history id (`TYPED_ENTRY_FOR_CARD`), never its text or
  mantra, and a loose name match never lends another observance's name. Origin: typed entries were tried first and matched by
  substring, so 38 observances with a card showed typed text; a Pitru Paksha Chaturthi shraddha and the waxing-moon Vinayaka
  Chaturthi both appeared as "Sankashti Chaturthi". Guard: `__tests__/vrat-card-first.test.ts` (5 tests; the first four were red on the
  old lookup). Observances with no card (Navratri days 1 to 7) still use typed text. Not verified on a device.

- Card text approved over an older story is marked `replacesStory` in the card data (significance, and a mantra's
  translation), and then no story text or verse takes its place (`repeatsWithheldText`, `repeatsWithheldVerse`). The mark is
  set by an approval, never by a screen. Origin: 2026-12-23, switching on approved text: published stories approved in
  batches in September and October would have been shown instead of the new Ganeshotsav and Paryushana descriptions and
  instead of newly approved verses (found by rendering every page with the 31 published stories, before release). Story
  tagline, rituals and practice lines that the card has not replaced still show as before. Guard: the two "approved over it"
  tests in `__component_tests__/festival-unapproved-content.test.tsx` (both red without the fix). Not verified on a device.
- Home's story cards print the published story the server sends, with no card check of their own. The server applies
  this section's rule there (backend `src/lib/observance-story-gate.ts`); a change to the story helpers in
  `lib/festival-content-helpers.ts` changes that file too, and the other way round. Origin: 2026-12-28, the Aja Ekadashi
  story kept its old Purana on Home after the card was corrected.

### 50. An Over-the-Air Update Is Built With Its Channel's Profile, and Checked Before Upload
- Publish with `npm run eas:update -- --channel <channel> --message "<msg>"`, never bare `eas update` and never a hand-run
  export. `eas update` takes `EXPO_PUBLIC_*` values from the shell and the local `.env` files, or with `--environment` from
  the EAS server; the `env` blocks in `eas.json` reach it through neither. `scripts/eas-update.ts` (rules in
  `lib/updatePublish.ts`) bundles into a new temporary folder with the settings of the profile that owns the channel and
  nothing else, checks every bundle, and uploads only that folder (`--skip-bundler`), so `eas-cli` never bundles.
- The check refuses a bundle that lacks one of the profile's values or holds another profile's (values of 16 characters or
  more; shorter ones are ordinary words). A setting the app stops reading is then reported as missing: remove it from
  `eas.json`. A profile missing a setting that another has, or profiles on one channel that disagree, are refused.
- The bundler cache is always cleared: its key does not include setting values, so a bundle exported with a new value still
  held the previous one (reproduced 2026-12-17).
- Only `--channel`, `--message`, `--platform`, `--rollout-percentage` and a few harmless switches are accepted. `--branch`,
  `--auto`, `--environment`, `--skip-bundler` and `--input-dir` are refused.
- A new setting the app reads goes in the `env` of every `eas.json` build profile. In builds, `eas.json` values win over
  EAS server variables of the same name, so it is the one source for updates too. A variable set only on the server
  reaches builds but not updates. Do not change server variables without the founder's approval.
- Origin: 2026-12-17, found while preparing a release. The local `.env` and the server's `production` environment each held
  a Google web client ID that differs from the `production` profile's, and the server environment has no API address or iOS
  client ID. A production update published either usual way would have carried other settings than the store build
  (`app/(auth)/login.tsx` configures Google sign-in with that ID). Not verified: whether sign-in fails with the other ID, and
  what earlier updates contained. Guard: `__tests__/eas-update-publish.test.ts` (runs the npm script against stand-ins for
  `expo` and `eas`; 17 breaks each proven red). No update has been uploaded by this script yet.

### 51. The Month a Person Sees Is the Lunar Month, and No Year Name Is Shown Without a Source
- `PanchangData.masaName` is the Sun's month, not the lunar month: on a Margashirsha day it says Kartika. Show the month with
  `lunarMonthLabel(instant)` (`lib/lunarMonthLabel.ts`, the same rule as the website), solved for the same instant as the tithi beside
  it: both names when the amanta and purnimanta calendars differ, nothing when it cannot be solved, and no month for a Sikh profile
  (Nanakshahi months are not worked out).
- `PanchangData.samvatName` counts the sixty-year cycle in a way that matches neither the northern nor the southern almanac. Show the
  era and year ("Vikram Samvat 2083") with no year name until a book settles which count each tradition uses. Do not invent a formula.
- ESLint (`no-restricted-syntax` in `eslint.config.js`) fails on either field in `app/`, `components/`, `hooks/` or `lib/`.
- When a value is corrected in one repository, sweep both (section 1), and include routes and text outputs, not only screens.
- Origin: 2026-12-21. The Panchang screen and the website's city pages printed "Kartika" and "Saumya" through Margashirsha. The website
  got a correct month helper on 2026-11-26, the app never did, and the city pages added on 2026-12-11 read the old field again; the
  website's guard read only `.tsx` files, so the text version served to AI tools was missed too. Guard:
  `__component_tests__/lunar-day.test.tsx` and the ESLint rule. Not verified on a device.

### 52. The Vikram Samvat Turns on the Day of Its New Year, and Only the Engine Says Which
- The year on Home and the Panchang screen is `calculatePanchang().samvatYear` from the packed engine; the website calls the
  same function (`vikramSamvatYear`, engine 0.2.7). A screen never adds an offset to the Gregorian year or turns it on a fixed
  date. The year begins on Chaitra Shukla Pratipada at the place's sunrise, the earlier day when neither or both sunrises
  hold it; in a year with an added Chaitra it begins in the added month, while Gudi Padwa stays in the regular one
  (Dharmasindhu; read by an AI assistant, not checked by a pandit).
- Origin: 2026-12-21. The website turned the year on 1 April and engine 0.2.6 at the new moon, a day early in 15 of the 22
  years 2024-2045 at Ujjain. Guard: `__tests__/vikram-new-year.test.ts` (2 of its 3 tests fail against 0.2.6). Not verified
  on a device.
- Open: a Gujarati profile is shown this Chaitra reckoning, though the Gujarati year begins after Diwali.

### 53. A Calendar Screen Reads the API's Field Names, From the Contract
- What a calendar screen reads off an observance is typed from `lib/calendar-contract.ts`, which mirrors the backend's types
  (`packages/dharma-rules/src/conditions/types.ts`, `observance-formatter.ts`, `month-label-resolver.ts`). Never declare a local
  shape for it: `WhyTodayObservance` is a `Pick` of the contract so a field the API does not send fails the typecheck. A change to
  the backend's shape changes the contract file in the same change (section 1).
- The retired web app drew a mapped shape (`why-today-mapper.ts`: `label`, `description`, `title`, `citation`). Those are not the
  API's names. A port reads the raw ones: a reason is `{ code, text, details }`, a source is `{ sourceName, tier, pageOrSection }`
  (`factorLines` and `sourceLines`, `lib/calendarWords.ts`). An entry with nothing readable is dropped and an empty section is
  hidden, never drawn as a blank card.
- A heading over `alternatives` says "Other traditions and customs": the list holds sampradaya variants, candidates still under
  review and family customs (`profile.tradition` "Family custom"), so it must not say "sampradaya" or "recognized". The Vrat screen
  says it in English, Hindi and Punjabi (Punjabi not natively reviewed).
- Origin: 2026-12-13. The "Why today?" sheet drew `title` and `citation` from `sourceRefs`, so every source card showed a bare
  tier number. The same port had blanked the reason cards until 2026-11-26 (section 40), and only that one field was fixed then.
  Guards: `__component_tests__/why-today-api-fields.test.tsx` and `__component_tests__/vrat-alternatives-heading.test.tsx` (7 tests,
  all red against the previous code). Source field names were checked against `/api/calendar/upcoming` in production; the family
  custom was not, because its backend change is unreleased. Not verified on a device, in dark mode or with large text.

### 54. A Calendar Code, Slug or Log Line Is Never Shown
- A value from the calendar API that a person reads goes through `lib/calendarWords.ts`: reasons (`factorLines`), diagnostics
  (`disclosureLines`), sources (`sourceLines`), calendar and tradition names (`profileName`, `profileLabel`). A value with no
  words shows nothing. Never print `reason.text`, a `diagnostics` string, a `variantKey` or a profile slug on a screen, and never
  fall back to the raw value for a code you do not know: the backend adds codes and stores audit tags in the same fields.
- Words are grounded, never invented (section 3). A factor sentence states only what the reason's `details` record, for a
  condition the engine matched; its window names and presence verbs follow `computePeriodWindow` and the presence modes in the
  backend's `evaluator.ts` (change them together, section 1). The engine's MATCHED verdict is only in its log line, so a presence
  reason without it says nothing. A disclosure is the backend mapper's sentence, verbatim. A new sentence needs the founder's
  approval; Hindi and Punjabi need native review, so these sentences are English only.
- One sentence is knowingly imperfect: the incomplete-calendar disclosure says the Ujjain reference calendar is shown, which the
  backend does not do in every case that sets the flag. The founder chose it on 2026-12-14; correct it in the backend mapper
  and here together.
- Origin: 2026-12-14. The "Why today?" sheet printed the engine's log line ("presence mode 'at' during 'sunrise' […]: MATCHED"),
  and for dates under review an internal note; the Vrat screen printed `kshaya_tithi`, `legacy-ujjain` and `standard`; the
  Festival screen printed variant keys. Production's published rows carried audit tags such as `fixture_scoped_approval` in
  `diagnostics`. Guards: `__tests__/calendar-words.test.ts`, `__component_tests__/why-today-api-fields.test.tsx`,
  `why-today-ritual-window.test.tsx`, `vrat-alternatives-heading.test.tsx` and `festival-variant-names.test.tsx` (render tests
  red against the previous screens). Not verified on a device, in dark mode or with large text.


### 55. A Day Is Called Today Only When It Is Today
- A screen or sheet that can show a date other than today (the Panchang screen's chosen date, the "Why ...?" sheet opened from
  the upcoming list) says "today" only after comparing that date with today's civil date in the person's time zone; otherwise it
  names the date or says "this day". That sheet writes its date in words, not as `YYYY-MM-DD`.
- Origin: 2026-12-22. On the simulator the sheet for the Ekadashi of 3 January asked "Why Ekadashi Today?", and Panchang headed
  any chosen date's guidance "Today's guidance". Sweep of on-screen "today" wording: the other uses belong to places that show
  only today, or already switch (`VratFastingCard`). Guard: `__component_tests__/today-wording.test.tsx` (3 of its 4 tests
  fail against the old wording).

### 56. One Version and One Build Number for Both Apps
- The version is `expo.version` in `app.json`, equal to `package.json`. The build number is `build-number.json`, which
  `app.config.js` gives to both `ios.buildNumber` and `android.versionCode` (100 or higher). Never set either in
  `app.json`, give a platform its own `version` or `runtimeVersion`, or use `autoIncrement` (`eas.json` keeps
  `appVersionSource: local`).
- Cut store builds only with `npm run release:store` (`-- --dry-run` first). It refuses a folder with uncommitted work or
  one behind `main`, runs `prebuild:release`, raises the number, commits, tags `v<version>+<build>` and builds both apps.
  It never pushes or submits. The one bare `eas build --profile production` allowed is retrying a failed platform from
  the tagged commit. Keep `docs/RELEASES.md` current: each update published and what the stores show.
- Raise the version only when a store build is cut, on the founder's yes: it moves over-the-air updates to a new lane, so
  installs on the old version stop receiving them. After both stores show it, set `NATIVE_APP_LATEST_VERSION` on the
  website, or no install is told to update.
- The installed version and build number are read from the app itself (`expo-application`, `lib/appVersion.ts`), never
  taken from `Constants.expoConfig` for the build number: while an update runs, that is the publisher's config.
- Origin: 2026-12-24. The version had stayed 1.0.0 while EAS raised a separate number for each store (Android 54, iOS 45),
  so nothing in the repository said what a build was. `expo-constants` has no `nativeBuildVersion` any more, so the app
  read the config: production diagnostics showed iPhones as `1.0.0+7`, from a stale line in `app.json`, and Android with
  no build number (section 41 was not true). Guards: `__tests__/store-release.test.ts` (13 deliberate breaks each turned
  it red) and `__component_tests__/app-version.test.tsx` (red against the old file). Not verified on a device, and no
  build has yet been made with the command.

### 57. The Sides of the Screen Are Safe Areas Too
- `components/ui/RouteFrame.tsx` reserves the left and right safe areas for every screen, and `lib/bottomNavGeometry.ts` centres the
  floating bar in what is left. `Screen` still reserves only the top, and the bottom stays each screen's own business (section 12).
- A Modal is drawn outside that frame: one with controls near a side edge reserves its own side insets. The existing Modals have not
  been checked for this.
- Size from `useWindowDimensions`, never from a value read once at load: a folding iPhone changes size while the app runs.
- Why this rule exists: 2026-12-24, preparing for iPhone Duo. Apple's guidance puts the status bar and camera down the right edge of
  the inner display, and our screens kept clear of the top only. Guard: `__component_tests__/route-frame.test.tsx` and
  `__tests__/bottom-nav-geometry.test.ts`. Not verified on an iPhone Duo or its simulator.

### 58. iOS 27 Builds Need the Scene Life Cycle, and This Change Ships Only in a Store Build
- Every `eas.json` build profile uses an Xcode 27 image, and `expo-build-properties` sets `ios.enableSceneSupport`. An app built with
  the iOS 27 SDK without it does not launch. The option is for SDK 57 only; remove it at SDK 58.
- It came with newer Expo patch versions, which change native code. The runtime version is the app version, so an over-the-air update
  built from this code would reach installed 1.0.0 builds that lack it. Raise the app version with the first store build that carries
  it, and publish no update from this code before then.
- Why this rule exists: 2026-12-24, preparing for iPhone Duo. Built with the older tools the app does not fill the Duo's screens.
  Guard: `__tests__/ios-27-build-settings.test.ts`. Checked: a development build made with Xcode 27.3 launched on the iPhone 17 Pro
  Max simulator (iOS 26.5), ran as a guest and received a link. Not checked: iOS 27, an iPhone Duo, a real phone, sign-in,
  notification taps, a cold start from a link, or an Android build.

### 59. A Formatted Time Is Read With the Shared Clock Parser
- A time that came out of `Intl` (sunrise, sunset, muhurta and Rahu Kaal text from the Panchang engine) is read only with `parseClockMinutes` or
  `parseClockRange` (`lib/solarDay.ts`). Never split it on an ordinary space or compare the piece after it: newer Android puts a narrow no-break
  space (U+202F) before AM/PM, which looks the same on screen. Node and the iOS builds seen so far use an ordinary space, so tests must include both.
- Origin: 2026-12-27, seen on an Android emulator while recording a video: Panchang said "Night" at midday. The screen had its own
  parser that split on a space, so "05:44 PM" became 05:44 and every hour after about 07:45 counted as night. Sweep of `app/`, `components/`,
  `hooks/` and `lib/`: this was the only one; `BrahmaMuhurtaPrompt` and `lib/solarDay.ts` accept any space.
  Guard: `__tests__/sky-phase.test.ts`. Seen fixed on the same emulator (Android 16, 4:57 pm, "Afternoon").

### 60. A Home Screen Widget Shows Confirmed Days Only, and Never the Wrong Person's
- What a widget says comes from `lib/widgets/sacredDays.ts`: days the server returned as `resolved`, counted from the civil date in the
  person's own time zone. It never works out a date (section 2). It says when its saved copy is over 14 days old, and past the last day it was
  fetched for it shows no day at all and asks the person to open the app. A failed refresh keeps the saved days (section 18).
- A widget is drawn while no one has opened the app, so it cannot ask who is signed in. `lib/widgets/store.ts` keeps one record per account,
  and the background task draws nothing when it finds two. `index.js` clears the record and the widget at sign-out and when somebody else
  signs in. Widgets hold day names and dates only: never a name, a family date, a practice or anything typed, because anyone who sees the
  phone sees the widget.
- The iPhone gets one entry per midnight in advance; Android is woken every 30 minutes. New days are fetched at most every 20 hours, when
  Home is open. Do not shorten that without looking at the load on the server.
- An iPhone widget function runs alone, without the rest of its file: no imports, hooks or outside constants. Its colours arrive with its text.
- Widgets are native code. They reach people only in a store build with a new version, and every use is behind `widgetsAvailable`, so an update
  that reaches an older build does nothing there. `index.js` is the app's entry because Android must find the widget task before any screen.
- Never put `x.ts` beside `x.ios.tsx` or `x.android.tsx`: Metro tries every `.ts` name before any `.tsx`, so the phone silently gets the
  shared stand-in. Guard: `__tests__/platform-file-extensions.test.ts`.
- `plugins/with-widget-first-run.js` must stay listed before `expo-widgets`; without it the iPhone widget is a red error box until first opened.
- Test Android widgets in a release-type build. In a development build a widget can start the app before Expo's launcher does: it then
  loads whatever code port 8081 serves, or crashes with "App react context shouldn't be created before".
- Origin: 2026-12-27, first widgets. Guard: `__tests__/sacred-days-widget.test.ts`.
- Amended 2026-12-28 (founder request: Dharm Veer, Panchang, sunrise countdown and Japa widgets, and a backdrop saved to Photos). The four
  card widgets (`lib/widgets/cards.ts`, record in `lib/widgets/extrasStore.ts`, saved by `extrasSync.ts`) follow every rule above:
  one record per account, cleared at sign-out and on an account switch, English and Hindi only.
  - Dharm Veer is the hero Home itself was given by the server, saved with the civil date it was given for. It is named only while that date
    is today in the profile's time zone; any other day the widget asks the person to open the app. A widget never picks a hero (the local
    rotation in `lib/dharm-veer.ts` can disagree with Home).
  - Panchang and the sunrise countdown are worked out in the app from the saved place with the same engine call the screens use. The place
    comes from the profile read in `lib/solarDayLocationLoader.ts`; a failed read keeps the saved place, never the reference. A heading names
    the city only for a place the person saved; the Ujjain reference is labelled "Ujjain reference" (section 15). The city is shown on the
    home screen and so is visible to anyone who sees the phone: that is the founder's choice for these two widgets. They never print
    `masaName` or `samvatName` (section 51).
  - **Japa is a decided exception to "never a practice"**: the widget says only whether today's mala is done and the streak, never a
    count of rounds (no reliable source for one exists on the device or in `progress-summary`). It is registered for the home screen
    family `systemSmall` only, with no lock-screen or inline family on iPhone, and the person chooses to show it by adding it. Anyone who
    sees the home screen can see it. Guard: `__tests__/widget-cards.test.ts` pins the registered families.
  - Backdrop to Photos (`lib/backdropWallpaper.ts`): iOS and Android do not let an app set the wallpaper, so the picker offers "Save to Photos".
    Write-only access, asked for directly by the button (section 46), `expo-media-library` listed in `private-export-files.test.ts`.
  - Not verified on any device, in a release build or in any store build: none of this exists in an installed app until a new version is
    built. The iPhone timelines, the Android card widget, the permission flow and the saved picture have been typechecked and unit-tested only.

### 61. Family Birthday and Anniversary Reminders Are Each Person's Own Choice
- The switch (`wants_family_occasion_reminders`) is separate from "Family remembrance" and off until turned on. The
  reminder text never names anyone. The backend decides who is reminded (backend `AGENTS.md`, "Kutumb Birthday and
  Anniversary Reminders"); the app only offers the switch, the time and, on "Add date", an optional "Who is it for?".
- Its two profile columns are read and written on their own (`lib/familyOccasionReminder.ts`), never added to the
  Settings column list or to the onboarding profile write: an app running before the backend migration must still load
  every other setting and finish onboarding. Only "no such column" (42703) reads as unavailable; any other read failure
  is a failure, never "off" (section 18).
- "Who is it for?" offers living family members only and is cleared when the kind of date changes. Birthdays and
  anniversaries start on "Repeats yearly".
- Release order: the backend migration, then the backend deploy and its setting
  `NOTIFICATION_CANDIDATE_MODE_FAMILY_OCCASION`, then the app update (no native module, so over the air).
- Origin: 2026-12-24. Birthdays and anniversaries could be saved in a Kutumb, but nothing reminded anyone. Guards:
  `__tests__/family-occasion-reminder.test.ts`, `__component_tests__/kul-family-occasion-form.test.tsx`. Not verified on a
  device, in dark mode or with large text.
- The family tree's Date of Birth and Anniversary are entries in "Family dates" linked to the person, not fields on the
  person. The edit form opens with them and changes that entry (`lib/kulTreeDates.ts`); it adds one only when there is
  none, never changes a lunar-tithi entry, and never overwrites an entry it did not show. A date that fails to save is
  said, not swallowed. A person added in the tree keeps "passed away" and the partner link. Closing an edit on "Family
  dates" empties the form.
- Origin: 2026-12-26, found by reading code while reporting these reminders. The edit form opened with empty date fields
  and saving always added another entry, so the wrong date stayed and would have been reminded; adding a person dropped
  "Smriti (Memorial)", so a relative who had died was stored as living. Sweep: the other edit flows (Family dates,
  Mandali post and comment) update in place; only closing a Family dates edit left its values for the next "Add date".
  Guards: `__tests__/kul-tree-dates.test.ts`, `__component_tests__/kul-tree-date-edit.test.tsx`, the closed-edit case in
  `kul-family-occasion-form.test.tsx`, and the backend's `api/native/kul/family/route.test.ts`. Known limits: an app not
  yet updated still adds a second date, and the app receives only the first 100 family dates. Not verified on a device.

### 62. A Step That Waits for a Position Stays Answerable, Ends, and Says What Failed
- Read the current position only through `requireDevicePosition()` or `captureDeviceLocation()` (`lib/locationSync.ts`). `getCurrentPositionAsync` never
  gives up by itself, so a direct call can leave a spinner up for good; ESLint (`no-restricted-syntax`) refuses it. `JoinMandaliPrompt` keeps its own limit
  and says so where it switches the rule off.
- A failure belongs to the try that produced it. After a restart only a refused permission may be shown again, never a saved "it failed" flag: the
  founder's simulator drew a red error on reopening with permission granted and nothing yet tried (2026-12-28).
- While an optional step is searching, its ways out ("Not now", Back) stay pressable, the previous failure is not shown, and the screen reader is told what
  is happening, not "Saving".
- Leaving the step abandons the search: a late answer neither moves the person nor changes their choice. "Not now" also drops a city an earlier try found.
- A success says so too: the step names the city it found and moves on only when the person chooses Continue. The same day the founder pressed
  "Allow location", the app went straight to the next screen, and they could not tell whether anything had happened (iOS asks for permission only once).
- Every "use my location" control says how the tap ended, a success that changed nothing included, and shows a failure in full. Profile's row is
  `components/profile/ProfileLocationRow.tsx` (test: `__component_tests__/profile-location-row.test.tsx`); it had ended a successful tap with no word at
  all and cut its error to one line.
- A simulator has no position until one is chosen, so the step looks broken when nothing is wrong. In a development build the "no position" card says how to
  set one (Features → Location). Whoever tests in a shared simulator leaves a position set: clearing it brought the founder's red box back the same day.
- A failure says which failure it was, chosen from a code (`LocationFailureCode`), never by reading the English reason text. "Not enabled" is said only when
  permission was refused.
- Origin: 2026-12-28, on the iOS Simulator: onboarding step 9 showed "Location not enabled" while a retry said "Finding your city…" and "Not now" was greyed
  out. The simulator had no position set (the device log shows the request timing out) and permission had been granted. The screen kept the old error up
  during the retry, locked the optional way out, called every failure "not enabled" and threw the reason away; a late answer could move a person who had
  pressed Back. Testing the fix found that "Not now" kept a city found earlier, which finishing would then save. Sweep of every position read: the Tirtha tab
  had two with no time limit; the Kundali city finder and the Mandali join prompt already ended.
  Guards: `__component_tests__/onboarding-location-step.test.tsx`, `__component_tests__/location-sync-failures.test.tsx` and the ESLint rule. Seen on the iOS
  Simulator only: not on Android, a real phone, in Hindi, dark mode or with large text. The Hindi lines are not natively reviewed.

### 63. A Guide Tip Points at Its Control, and Docks When It Cannot Be Sure Where That Is
- Home's first-visit guide (`components/home/HomeHeroGuide.tsx`, drawn by `components/home/GuideSpotlight.tsx`, placement rules in
  `lib/homeGuideLayout.ts`) dims Home, lights the control a step is about in a rounded cut-out, and puts the tip beside it with an
  arrow. Home attaches one ref per control through `useHomeGuideTargets` (each with `collapsable={false}`, or Android may flatten the
  view and report no position). A new step needs its ref added there and in Home.
- A control that was not measured, has no size, or is not fully inside the visible area (under the status bar, behind the floating tab
  bar, scrolled away) is NOT lit and no arrow is drawn: the tip docks to the bottom, where the earlier fixed guide sat. Never point an
  arrow at a rectangle that was not checked. Positions come from `measureInWindow` and the overlay subtracts its own window origin.
- Touches outside the cut-out are blocked; touches inside it reach the control (`guideTouchBlockers`). The copy says "tap here", so
  the lit control must stay tappable. Opening a sheet from it hides the guide (`hasBlockingHomeSurface`) and it returns on the same step.
- Motion uses React Native's own `Animated` and `react-native-svg`, no new dependency (section 8). The cut-out glides between steps
  on the JS thread, five numbers for 320 ms, by design (it changes layout values); the tip and the one pulse of the ring use the native
  driver. The pulse plays once per step, never in a loop. Reduce-motion removes the movement, not the pointing.
- Origin: 2026-12-31, the founder found Home's tips static. The guide was one card pinned at the bottom for all four steps, however far
  that was from the mood pill, the greeting pencil, the Panchang pills or the backdrop button it described. Guards:
  `__tests__/home-guide-layout.test.ts` (17 tests) and `__component_tests__/home-hero-guide.test.tsx` (13 tests, six mutations each proven
  red). Seen on the iOS Simulator (iPad Pro 13-inch, build 1.0.0 (101), light mode, English, a signed-in account): each of the four steps lit and
  pointed correctly; a tap on the lit backdrop button opened the picker and the guide came back on the same step; a tap on a dimmed
  control did nothing. Not verified: Android, dark mode, a phone-sized screen, large text, Hindi or Punjabi (copy unchanged), or the
  glide itself (a screenshot cannot show motion).
- Closed 2026-12-31 (the Vansh kinship tip): the generation chip on the floating member card and the title of the bottom inspector now open
  `VanshKinshipTip` (`components/kul/VanshKinshipTip.tsx`, placement in `lib/vanshKinshipTip.ts`) beside the node, with an arrow; the old centred
  `VanshKinshipModal` is deleted. The card, arrow and motion are the shared `AnchoredTip` (`components/ui/AnchoredTip.tsx`, rule in
  `lib/tipPlacement.ts`), the same piece the "i" hints use (section 64). The request carries `{ memberId, generation }`, not just an id, because
  the canvas draws a sample family in place of any real one with under 5 members or under 2 parent-child links (`getEffectiveVanshLayout`,
  `lib/vanshSampleData.ts`, added in the same `7a62408`), and a real member's id then matches no orb: the tip is then centred with no arrow
  and still says the right generation. A tip closes when another member is chosen, when the List view is chosen, and when the canvas asks;
  the orbit pauses while one is open. Origin: `7a62408` removed the opener and left the modal compiling; every test passed because none
  rendered a way to open it. Guards: `__tests__/vansh-kinship-tip.test.ts` (8), `__component_tests__/vansh-kinship-tip.test.tsx` (19, through the
  real `KulVanshView`) and `__component_tests__/vansh-graph-canvas-kinship-tip.test.tsx` (6, the real canvas); about 25 breaks on scratch copies
  each turned a test red, including the original defect (no trigger on the card).
  Found and NOT changed (a founder decision, section 3): the sample family is invented names (Pt. Ramdas Sharma, Savitri Devi, ...) with the
  person's own members injected into its `self` and `patni` slots, and `VanshBottomHud` prints `gotra || 'Kashyapa'`, a hard-coded Gotra, for
  anyone who has not recorded one. Both put lineage the person never entered on screen in a private family tree.
  Not verified on a device or simulator: the tip beside an orbiting orb, the arrow, Android, dark mode, large text, reduce-motion.

### 64. A Term Is Explained From One Glossary, Through One Hint, and the Text Is Content
- Short explanations of terms live in `lib/glossary.ts` and nowhere else; a screen shows one through `InfoHint` (`components/ui/InfoHint.tsx`,
  an "i" with a 44-point touch target that opens an `AnchoredTip` beside it) or, as Panchang's rows do, inline with `glossaryTextForTerm`.
  `InfoButton` is the same circle for a screen that opens its own sheet (Kutumb's header). Never keep a private copy of a term's meaning.
- An entry states what a term means in a tradition, so it is spiritual content (section 3): a source actually read, the tradition it holds for,
  and a native reviewer for Hindi or Punjabi (section 27). Entries are English only. A term with no entry gets no hint, never a generic line.
  Waiting for reviewed text (named in the header of `lib/glossary.ts`): Lagna, Dasha, Ayanamsha and Timing Confidence (Kundali); Gotra, Pravara,
  Kuldevi, Kuldevta (Kutumb); Seva score, karma and shields (My Progress); Sankalpa, Nitya Karma, Ashrama, Japa round.
- A tip never aims at a place that was not checked: a button that was not measured, has no size, or is under a bar is not pointed at and the
  tip sits in the middle (`lib/tipPlacement.ts`, section 63). A tip opens at once and is placed when the reading arrives, so a lost reading
  cannot make a tap do nothing.
- A small circle is not a small target: the visible dot is 20 points with `hitSlop` to 44 (section 8). `PressableSurface` forces `minHeight: 44` and
  ignores a smaller height, so a 20-by-20 `PressableSurface` is a 20-wide, 44-tall pill: Kutumb's "About Kutumb" was exactly that until now.
- Done 2026-12-31: the ten Panchang explanations moved here word for word (checked by comparing the old table with the new, 0 differences),
  the Panchang rows, Solar Day cards and Kundali birth Panchang card read them, and the five Kundali limb names carry an `InfoHint` using the
  Panchang screen's own text. Those hints are English even on a Hindi card, as Panchang's rows already were.
- Guards: `__tests__/glossary.test.ts` (names the screens ask for), `__tests__/tip-placement.test.ts` and `__component_tests__/info-hint.test.tsx`
  (13 tests; 12 breaks on scratch copies each turned one red). Not verified on a device, in dark mode, with large text, or on Android.

### 65. An Icon-Only Button Has a Name
- A `Pressable`, `PressableSurface` or `Touchable*` that draws only an icon or an image needs `accessibilityLabel` saying what it does:
  VoiceOver and TalkBack otherwise say "button" and nothing else. `__tests__/icon-only-controls-labelled.test.ts` reads every file in `app/`
  and `components/` as a syntax tree and fails on one without it (it gives the benefit of the doubt to a spread of props and to a bare
  `{value}` child, which may carry a label or text). It does not check that a label is accurate, translated or well read.
- Origin: 2026-12-31 tooltip audit. A scan that counted about 164 icon-only buttons (a heuristic, not this checker) found 12 with no label: AI chat send and scroll-to-latest, Accept and Decline on Mandali
  connection requests (a person could not tell which was which), the month arrows in Bhakti insights, close buttons in Kundali, the festival quiz, the
  Sanskara milestone sheet, the Vrat prompt and the Japa sound sheet, and Zen reset. All labelled; the checker, run over the code before the fix,
  finds exactly those 12. Labels are English, like the other interface labels in those files. Not verified with a screen reader on a device.

### 66. A Screen's Width Is One of Three Named Classes, and a Background Is Never Bounded
- `reading` (760), `wide` (1100) and `full` (no bound) are in `lib/constants.ts` (`LAYOUT`, `maxWidthFor`, `columnStyle`). A screen picks one by name and
  never writes a number. `Screen` takes `width` (default `reading`, exactly the cap it always had; `fullscreen` still means `full` and wins);
  a screen that does not use `Screen` spreads `columnStyle('reading')` into the container of its content or uses `ContentColumn`
  (`components/ui/ContentColumn.tsx`); every reader page gets its column from `ReaderShell`.
- Bound the content, never the background. `RouteFrame` deliberately adds no cap: it sits outside every screen's own background and outside a
  reader's paper, so bands beside a capped frame would be painted the wrong colour. A list keeps scrolling across the window and bounds its
  `contentContainerStyle`; a screen with a coloured root uses `ContentColumn`, whose outer view takes the colour and whose inner view is the column.
- Every route file in `app/` is placed in `ROUTES` in `__tests__/screen-widths.test.ts`, and the placement is read back from the code (a `Screen`,
  `ContentColumn`, `columnStyle` call or `ReaderShell` in the syntax tree), so it cannot drift from what the screen draws. A screen that draws no
  column is `full` and says why; a new screen fails until it is placed.
- Placed `full` on purpose: Yatra and Lineage (canvases), onboarding, Japa's practice view, the preparation scene.
- Home and Panchang are `reading` since 2026-12-31 (they were `full`, so on an iPad they ran edge to edge beside every other screen's column). They take the
  iPhone's layout in a 760-point column: the hero picture keeps its phone shape and, when there is room beside it, rounds its top corners as Bhakti's does.
  `useColumn` (`hooks/useColumn.ts`, maths in `columnMarginFor`, `lib/constants.ts`) says whether there is room; a screen never derives it from a number.
  Home's hero sits below the safe area already. Panchang's sky stage used to bleed under the status bar, so with room beside it the screen reserves
  the top inset itself and hands the stage `topInset={0}` and `roundedTop`; on a phone nothing changes. `HomeSkeleton` has the same column and corners, so
  the page does not change shape when it loads. The backdrop glows still bleed off the window's edge, not the column's. The floating Dharma Mitra scroll
  stays a window-level control (it is draggable and its place is saved), like the other floating controls.
  Placed `wide`: Solar Day only; it replaced its own negative-margin bleed with `width="wide"`. No other `Screen` was promoted to `wide`: they are
  single columns of cards, and a wider window would only stretch them. Promote one only when its layout is built for the room.
- Not changed, found on the way: a Modal is drawn outside the column.
- Corrected the same day: the first version of this section said `Screen`'s header pads 20 and its content 24. Both are 20 (`SPACING.xl`); the
  claim came from reading the value wrongly and was never measured. Guard: "gives the header and the content the same side inset" in
  `__component_tests__/tablet-screen.test.tsx` (red against a 24-point header).
- Origin: 2026-12-31, the founder noted that on an iPad some pages ran the full width and others sat in large margins. 51 screens had `Screen`'s
  760 cap, Bhakti and Solar Day each worked around it, and 20 had no rule: Notifications showed one card about 914 points wide, reader paragraphs
  ran about 900 points, and the full-screen AI chat, Sanskara and the Pathshala lesson did the same. Now Notifications, the AI chat, Sanskara, the
  lesson and the six reader pages (Festival, Vrat, Mela, Dharm Veer, Stotram, Katha) keep to one column.
- Guards: `__tests__/content-width.test.ts`, `__tests__/screen-widths.test.ts`, and render tests for `Screen`, `ContentColumn`, `ReaderShell`,
  Notifications and the AI chat (`tablet-screen`, `content-column`, `reader-shell-column`, `notifications-column`, `ai-chat-column`); 10 breaks on
  scratch copies each turned one red, and the placement checker, run over the previous version of each of the six files changed, flags every one.
- Seen on the iPad Pro 13-inch simulator (light mode, English, a signed-in account): Notifications in portrait and landscape, the Diwali page in
  portrait, Solar Day in portrait and landscape, the AI chat and Sanskara in landscape. Not seen: the Pathshala lesson (needs a lesson open), the
  other five reader pages (same shell), iPhone with a signed-in account, Android, dark mode, large text, or the reader's floating controls and
  the lesson's bottom controls beside a column (they stay centred on the window by design, not checked on a device).
- Home and Panchang in the column (2026-12-31): seen on the iPad Pro 13-inch simulator (light mode, English, a signed-in account, JavaScript from a Metro
  serving this checkout; the installed build is 1.0.0 (101), whose embedded bundle predates it): Home and Panchang in portrait, Panchang in landscape (the live
  sky scene clipped to the rounded corners), and Home's first tip anchored on the mood pill inside the new layout. Guards: `__tests__/column-margin.test.ts`,
  `__component_tests__/home-panchang-column.test.tsx` (the hook, the loading placeholder and Panchang's stage; five mutations each turned a test red) and the
  `reading` placement of both screens in `__tests__/screen-widths.test.ts`, which reads `columnStyle('reading')` from their syntax trees. The first version said the
  loaded screens themselves were not render-tested; they are now (next bullet).
- Closed 2026-12-31 (second change, the "not covered" list): the real loaded Home and the real Panchang screen are rendered, as a guest, at 390, 1032 and 700 points
  (`__component_tests__/home-screen-column.test.tsx`, 3 column tests, and `panchang-screen-column.test.tsx`, 3 tests). They read the 760 column, the rounded top corners
  that appear only when there is room beside it, and Panchang's `topInset`/`roundedTop` hand-over from what is drawn. Nine breaks on scratch copies each turned the
  expected tests red (Home: no rounding, always rounding, no column, a zero margin; Panchang: no rounding, the inset passed on, no top padding, no column, always
  rounding). A split iPad is covered only as a 700-point render, never as a real Split View window.
  Seen on the iPad Pro 13-inch simulator in dark mode: Home, Panchang with its live scene inside the rounded corners, and Home guide steps 1 to 5. Seen on Android:
  a debug development client (`com.shoonaya.app` 1.0.0, versionCode 101, built 2026-12-31 22:00 from a scratch copy of this uncommitted working tree with
  `expo prebuild` and `assembleDebug`, arm64 only; not an installed store build and not the build 100 the other emulator holds) on an Android 16 emulator, JavaScript from
  a Metro serving this checkout, as a guest, gesture navigation: the nine Home guide steps on a 1080x2400 phone window (below), and Home in a 1200 dp-wide window
  (the same emulator with its display size overridden): the 760 column centred, the hero's top corners rounded, the glows bleeding to the window edge.
  NOT seen: Panchang on a wide Android window (the emulator's system process crashed twice, `DeadSystemException`, with the host's swap 14 to 19 GB in use), Android
  3-button navigation, any real phone or tablet, the guide on an iPhone, dark mode on Android, a real Split View window.
  Found and not changed, both pre-existing and seen on the iPad at accessibility-extra-large text: Home's hero details pills ("Ashtami · VS...") are clipped
  vertically in the details-below layout, and the floating menu's labels overlap and truncate ("Paths", "Mand"). Neither comes from the column change.

### 67. Every Main Screen Has a First-Visit Guide, Built From One Registry, and It Must Always Be Able to End
- Home's tour has nine steps (the four hero controls, then Sacred Days, Dharm Veer, the daily quiz, Dharma Mitra and the bottom menu) and
  Japa, Pathshala, Mandali, Bhakti and Tirtha each have their own. All of them are one `GuideTour` (`components/guide/GuideTour.tsx`) over the
  `GuideSpotlight` of section 63. The steps are data in `lib/screenGuides.ts`; a screen calls `useScreenGuide({ screen, ready, blocked?, scrollRef? })`
  (`components/guide/useScreenGuide.tsx`), puts `{...guideTarget('screen.key')}` on each control a step points at, and draws the returned element as
  the LAST child of its root. `lib/guideTargets.ts` hands out one ref per name, so a step and its control cannot drift apart.
- A step may `scrollIntoView` (the tour scrolls the screen's own ScrollView, then looks again), be `floating` (the control floats over any scroll position,
  so the bottom clearance is dropped), be `optional` (a control that is not always there; the tour gives up after 1.8 s and moves on) or `scrollToTop`
  (the bottom menu folds into one button while Home scrolls down, so its step goes back to the top first). Finishing or skipping returns the screen to the top.
- Seen is kept with Home's own first-use state (`screenGuidesSeen` in `lib/homeDiscovery.ts`): per identity, purged at sign-out and account switch (section 24),
  put back by Settings > About > "Replay first-use tips". A guide shows only for a signed-in or guest identity, only while its screen is in front, loaded and not
  under a sheet. A person who finished the old four-step Home tour will not see the five new steps until they replay it.
- **A guide must always be able to end.** The dimmed layer blocks every touch outside the lit control, so a guide that draws no tip traps the person behind it.
  Two ways that happened on the iPad simulator on 2026-12-31, both fixed:
  (1) the tip's entrance restarted whenever a step switched between lit and docked (a step starts with the previous rectangle in place and docks a moment later):
  stopping a running native-driven animation and resetting its value left the tip at opacity 0, with no Skip or Next. The entrance now runs once per step
  (`GuideSpotlight`, the effect keyed on `stepKey` only); only the ring's pulse reacts to lit/docked. Do not put `anchored` back in that effect.
  (2) the overlay's own window position was read once, at its first layout, while the screen was still settling (42 and 48 against the settled 32), so a header
  button looked "not fully visible" and its step docked. It is now read again as the screen settles and at every step.
- The tip is not one grouped accessibility element. A `View` marked `accessible` becomes a single element on iOS: VoiceOver reads it as one block and cannot press
  Skip or Next inside it. The text and both buttons are separate, named elements (`testID="guide-tip"` is for tests).
- A step's words say only what the control does on the screen as it is (checked against the code, not remembered): the quiz step first promised "your streak
  shows here" when the card shows one only above a streak of 1, and the Pathshala steps said "keeps" where the tab only opens links. Interface wording is English and
  Hindi; neither the new steps' Hindi nor a Punjabi version has had a native review (section 27), so a Punjabi interface falls back to English for the new steps.
- The product's name is "Dharma Mitra", never "AI Guide". ESLint (`no-restricted-syntax` in `eslint.config.js`) refuses the phrase in code strings, JSX text and templates.
- Guards: `__component_tests__/home-hero-guide.test.tsx` (29: the nine steps, scroll-into-view offsets, floating, optional, reduce-motion, the tip's separate buttons),
  `use-screen-guide.test.tsx` (16: identity, focus, blocked, ready, saved), `guide-spotlight-settling.test.tsx` (4: origin read again, entrance started once;
  each proven red by reverting its fix on a scratch copy), `__tests__/screen-guide-targets.test.ts` (every step has its control and every control a step, no
  duplicate target, no "AI guide", every screen draws its guide) and the discovery-state cases in `__tests__/home-discovery.test.ts`. About 25 mutations each turned a test red.
- Observed on the iPad Pro 13-inch simulator (light mode, English, a signed-in account): all nine Home steps, the Japa, Pathshala, Bhakti (3), Tirtha (4) and
  Mandali (3) steps, including the scroll to Sacred Days, Dharm Veer and the quiz, Bhakti's scroll to "Continue your practice", and the bottom-menu step after going back
  to the top; Home's first step again on the new reading column (section 66). Later the same day, on the iPad in dark mode, Home steps 1 to 5, and at
  accessibility-extra-large text the first step only (the tip wraps to four lines, Skip and Next stay visible and pressable). On an Android 16 emulator phone as a guest
  (debug development client described in section 66): all nine Home steps; steps 1 to 8 lit their control with the arrow on it, including Dharm Veer and the quiz after the
  page scrolled and Dharma Mitra's floating scroll, and the ninth (the bottom menu) kept its ring on the folded one-button menu (see the last bullet of this
  section). Pathshala's three steps were walked to "Got it" on the iPad and the tour did not return after leaving and coming back.
  Not observed: any step on an iPhone (an attempt on the iPhone Duo simulator was dropped: its Settings is a two-screen layout where the "Replay first-use tips" row sits
  at the bottom edge), the other screens' guides on Android, large text beyond step 1, reduce motion on a device, Hindi, or the glide (a screenshot cannot show motion;
  the Android emulator was starved of CPU and a glide there was caught half-finished). The Mandali guide ran on a real account: only Next, Skip and Got it were pressed, nothing was posted. The stuck
  tip was seen and its absence after the fix was seen; the Jest tests count how often the entrance starts, because Jest runs Animated on the JS thread and cannot show
  the native driver.
- The guide's overlay is drawn above every control of the screen it guides (`GUIDE_LAYER` in `GuideSpotlight`: zIndex 120 and elevation 30, the same layer as
  `AnchoredTip`). A control with a higher z-order than the overlay stays bright and pressable through the dim layer and can cover a tip's text, Skip or Next, which
  is a guide that cannot end. A step that points at a floating control still reaches it: the control is seen and pressed through the cut-out, the only place the
  dim layer and its blockers leave open (not pressed on a device: that would open the AI chat). Before adding a floating control to a guided screen, give it a
  zIndex below 120, or raise `GUIDE_LAYER`. Origin: 2026-12-31, on the Android phone emulator the Dharma Mitra scroll (zIndex 99) was bright over the dim layer and
  covered "sacred days" in step 3's text; the same was true on the iPad, where it sat in the gutter outside the column and hid nothing. Sweep of every `zIndex` in
  `app/`, `components/`, `lib/` and `hooks/`: in a guided screen only the scroll (99) was ever on screen together with a guide and above it; `ScrollUnrollPanel` (200)
  exists only while the chat is open, when the guide is hidden, and the other values (the menu 50, the Japa practice view 40, the reader and Vansh bars) belong to
  views or screens that have no guide. Guard: "the first-visit guide is drawn above the floating Dharma
  Mitra scroll" in `__component_tests__/home-screen-column.test.tsx` (renders the real Home; three breaks each turned it red: the old style, no elevation, a lower
  zIndex). Seen fixed on the Android emulator (the scroll dimmed with everything else in steps 4 and 5, bright only inside its own cut-out in step 8).
- Known limit, not changed: `GuideTour` reads a step's control when the step starts and again at 0.4, 0.45, 0.9 and 1.4 seconds (the last three only for a step that
  scrolls), and then stops. On an Android emulator that the host had starved of CPU (load average 16 to 27, up to 19.5 GB of 21.5 GB of swap), the bottom-menu step (which first scrolls Home to the top, where the one-button menu unfolds into the bar)
  was last read while the bar was still folded: the ring stayed about 195 points wide around the old button while the bar had grown to the whole width. Seen once, on
  that emulator only; on the iPad the same step was walked and not noted as wrong. The tip's text and "Got it" were right and the guide ended normally. If it is seen on a real device, the
  remedy is to keep reading until two reads agree (bounded), not a longer fixed list; it would need a test with a control that moves for several seconds.

### 68. A Verse Reaches the Screen With Real Line Breaks
- The apps print a verse as the API sends it. A doubled escape in the backend's text (`\\n`) shows the two characters backslash and "n" between the halves of the
  verse. The rule and its guard live in the backend's `AGENTS.md` ("A Verse's Line Breaks Are Real Line Breaks") and `src/lib/sacred-texts/sacred-texts.test.ts`;
  Native holds no copy of those strings (`lib/guestShlokas.ts` uses the single escape) and needs no change. A verse bundled here must carry `\n`, never `\\n`.
- Origin: 2026-12-31, Gita 2.47 on Home and Pathshala for a signed-in person. 196 verse fields in the backend's `hindu.ts` since 2026-11-13. The fix reaches phones
  only when the backend is deployed; not verified on a device after the fix.

### 69. One Brand Voice, From One File
- Before writing anything a person outside the team reads (screen copy about Shoonaya, share text, store text, a post, a picture's headline), read the
  backend's `docs/marketing/BRAND_MESSAGING.md`: it is the one source. In short: the promise **"Know when tomorrow is sacred."** comes first; the
  signature **"Find your infinite."** comes last or beside the logo; the name is **Shoonaya** in a sentence and **Shoonaya: Find Your Infinite** where the
  name is the main place people see the brand (stores, the Instagram name). Screens take the lines from `lib/brand.ts`.
- Retired, never to be put back: "a daily spiritual sanctuary", "ancient foundation, modern doorway", "your daily path to sadhana", "spiritual companion" for
  the app, "ad-free". "Sanctuary" stays only as the name of a real thing (Sanctuary backdrop, Family Sanctuary). Do not say the app is on iPhone until the
  App Store page opens. The lines are English only until a native speaker writes the Hindi and Punjabi (section 27).
- Origin: 2027-01-01, an audit found four different taglines across the app, website, Google Play and Product Hunt; the approved promise was in none of the
  documents other AI sessions read. Guard: the ESLint rule in `eslint.config.js`, and `src/lib/marketing/brand-voice.test.ts` in the backend.
  Not verified on a device: the About screen, the onboarding summary fallback and the tour's last button.
