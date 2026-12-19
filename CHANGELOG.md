# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/). Current version: `VERSION`. Change it everywhere with `bash tools/bump-version.sh X.Y.Z`, then add the entry here.

## [Unreleased]

### Removed
- IDE-specific workflow folder; its release checklist is now in README, *Maintaining* > *Releasing a new version*. Installer example path for `REPO_FOLDER` made generic.

### Changed (documentation)
- Deployment.md Part 1 is now **Install on a new server, Steps 0-13, installer first**: checklist, package on the PC, signing ID may run agents, create the installer agent, `CHECK`, `NEW` (creates `loginaudit.nsf`, ACL, DXL import of forms, views, library, agents, file resources) with the expected report and an error table for each run, ACL check, settings, schedule and sign (now including the two forms), restart, check five addresses (agents, viewer page, hook file), login form in `domcfg.nsf`, Verse, test, go live. The manual element-by-element installation moved to **Part 2 A** (A.1-A.6); former Part 2 A-C became B (own login form), C (sign-out); the installer section was folded into Part 1. All cross-references, R2 (installer settings added), R4 (installer rows), R5 (upgrade with the installer) and R8 follow the new numbering. README quick start, installer messages and code comments point to the new step numbers.

### Fixed
- Installer stopped with `Error 76 - Path not found` while checking the source files: the manifest path `../domcfg/loginaudit-hook.js` was passed to `Dir$` with `..` in it. Paths starting with `../` are now resolved to the repository root by the installer, and a missing folder is reported as "missing file: <path>" instead of stopping the agent.

### Added
- Installer stage 3 imports the file resources `LoginActivityViewer.html` and `loginaudit-hook.js` into `loginaudit.nsf` (new manifest kind `R`; MIME type from the file extension; file opened as `"binary"`, base64-encoded with `NotesMIMEEntity` and imported as `<fileresource>` DXL with `mimetype` / `charset`; if Domino rejects that, retried once with the minimal `<fileresource name><filedata>` form), and the final check counts them (`File resources: 2 of 2`). Switch off with `INSTALL_RESOURCES = False`. If only this stage fails, the rest of the install stands and the two files are imported by hand. Not yet run on a server: the `<fileresource>` format follows Designer's DXL export, as HCL's online DTD page for that element is unavailable.

### Changed (documentation)
- Part 2 C now replaces Steps 2, 3, 5, 6, 7 and 11; Step 11 and A.1 point 1 say what to skip after the installer; R5 and R8 mention the file resources.

## [4.3.0] - 2026-12-18

### Changed (default host database)
- The tracking design now lives in its **own database, `loginaudit.nsf`**, by default: script library, 6 agents, 4 views, Login Activity page, `loginaudit-hook.js`, logo and picture. The system database `domcfg.nsf` only holds the branded login form `LoginFormBranded` (marked *Prohibit design refresh or replace to modify*) and its Sign In Form Mapping, so a design refresh or replace of `domcfg.nsf` (for example after a server upgrade) can no longer remove the tracking.
- Defaults switched to `/loginaudit.nsf/...`: login page `loginAudit.landingUrl`, `loginaudit-hook.js` `data-landing` / `data-logout`, Verse `applications.json` / `merge-snippet.json` link, installer `TARGET_FILE = "loginaudit.nsf"` with `INSTALL_MODE = "NEW"` for a first install.
- Installer ACL for a new database: `Anonymous` is now **Reader** (was No Access), so the login page can check the `LoginLanding` agent before sign-in. Records stay private (per-record Readers item; agents refuse anonymous callers). The installer warns when `Anonymous` is below Reader.
- Installing into `domcfg.nsf` is still possible (installer `TARGET_FILE = "domcfg.nsf"`, `UPDATE`) and is described as not recommended in Deployment.md Part 2 I.

### Fixed / hardened
- Agent check (`&probe`) is now strict on the login page and in `loginaudit-hook.js`: only the agent's own JSON answer `{"ok":true,...}` turns tracking on. Before, any 2xx/3xx counted, so a login form returned by a database closed to Anonymous would have been taken as success.
- `PurgeLoginAudit` refuses to run when opened from a browser (`?OpenAgent`) and only runs on schedule.

### Changed (documentation)
- Deployment.md rewritten for clarity: **Part 1. Install**, Steps 0-15, one path with no choices; every step names the menu, the exact values to type and what you should see. New *What goes where* table. Step 2 creates `loginaudit.nsf`, Step 3 sets its ACL (with the reason for each level), Steps 5-11 fill it, Step 12 is the only change to `domcfg.nsf` (backup, form, design-refresh protection, mapping). **Part 2. Additional capabilities** A-J: own login form, sign-out from own pages, installer (`NEW`), login page extras, e-mail alerts, proxy, MFA/SSO, reviewer forms, *everything in `domcfg.nsf`* and *moving from 4.0-4.2.2 / 3.x*, diagnostics. **Part 3. Reference** R1-R8: why a separate database, several servers (replicas), settings, test plan (new tests 32-33), troubleshooting, upgrade, uninstall, pasting `.lss` by parts, file list.
- README, login page header comment, agent and library headers follow the new layout.

**Upgrade from 4.0-4.2.2 (tracking in `domcfg.nsf`):** Deployment.md Part 2 I.3. **From 3.x (`loginaudit.nsf`):** installer `UPDATE`, set `Anonymous` to Reader, put the login form into `domcfg.nsf` (Step 12).

## [4.2.2] - 2026-12-18

### Fixed
- Sign-in no longer ends on `Error 404 ... Couldn't find design note - LoginLanding` when the tracking agents are not installed (or unsigned / failing). The branded page and `loginaudit-hook.js` now ask the agent `&probe` first and only rewrite `RedirectTo` (and, for the hook, `?Logout` links) after it answers; otherwise users sign in untracked. Result cached per browser tab. Options: `loginAudit.verifyAgent` (page), `data-verify` (hook); `LoginAuditHook.status()`.
- Branded page fits laptop and desktop screens without scrolling: compact spacing from 1100 px browser height down, a second step below 720 px (checked at 1383x734, 1366x657, 1280x720, 1440x789, 1920x969). An empty quick-links block no longer leaves a 20 px gap.

### Added
- `LoginLanding` and `LogoutLanding` answer `?OpenAgent&probe` with `{"ok":true,"agent":"..."}` and do nothing else (`IsProbe`, `SendProbeReply` in `LoginAuditLib`).
- Deployment.md section 1 *What goes where*: every repository file, its destination (`domcfg.nsf` design element, file resource, form, local scratch database, server disk) and section; probe URLs to check before changing a login form; tests 30-31; troubleshooting rows for the 404 and for a failed page check; hook attribute table (`data-logout`, `data-track-logout`, `data-verify`).

### Changed (branded page defaults)
- Corporate SSO buttons (`sso.enable: false`, no providers; commented example), system status (`systemStatus.enable: false`) and footer links (empty) are optional and off by default. On/Off chips under the form are optional (`features.showStatusChips: false`); the tracking notice line stays and is shown only when tracking is active.
- Suggested form name for option D is a new name (`LoginFormBranded`) so a design refresh never overwrites it.

## [4.2.1] - 2026-12-18

### Fixed (Verse integration)
- Viewer **Sign out** opened from Verse (*More > Login Activity*) now signs out the Verse window through `LogoutLanding` and closes the Login Activity window, instead of showing the login page inside the pop-up while Verse stayed on screen. Without a Verse window (opened directly, or the browser blocks access) it signs out in its own window as before.

### Added
- `tools/validate_verse.py`: checks `verse/applications.json` and `merge-snippet.json` against the HCL Verse rules for `com.ibm.action.link` (required `id`, `type`, `path`, `title`, `payload.link`; order 96000-96999 for the *More* menu; `services` contains `Verse`), HTTPS link to `LoginActivityViewer.html`, matching snippet, optional `--server` host check.

### Changed (documentation and artifacts)
- Deployment.md section 7: table of every extension field with the matching rule from HCL's *Extension Points* and *Domino Server Deployment* pages; same-host requirement for the session cookie; documented no-restart behaviour for `applications.json` edits; sign-out step in the Verse test; time-spent note replaces the old duration note; new troubleshooting rows. Overview diagram shows `LogoutLanding` and idle-session closing.
- `verse/*.json` descriptions mention sign-out and time spent.
- Release checklist (README, *Maintaining*): lists the hook and minified page, current re-deploy steps; release checks include `validate_verse.py` (also in Deployment.md and `bump-version.sh`).

## [4.2.0] - 2026-12-18

### Added (sign-out and time spent)
- `LogoutLanding` agent: records the sign-out on the user's open session (`EndReason=LOGOUT`, `EndTime`, `LogoutTimeUTC`, `DurationSec`), then redirects to Domino `?Logout` with a validated same-site `next`. Anonymous requests are just redirected; errors never block the sign-out.
- Session end without sign-out: the next sign-in on the same browser closes the previous session (`NEW_SIGNIN`); `PurgeLoginAudit` closes sessions idle longer than `SESSION_IDLE_MIN` (`EXPIRED`, `FINALIZE_SESSIONS = True`). For these the end time is the last heartbeat, or not recorded when there was none (never guessed).
- `GetLoginHistory` returns `logoutTime`, `endReason`, `sessionState` (`active`, `open`, `signedOut`, `expired`), `durationExact`, `endEstimated`.
- Viewer: *Signed out* and *Time spent* columns (exact / so far / until last activity / not measured) and a *Time spent* summary card.
- `loginaudit-hook.js`: clicks on same-site `?Logout` links go through `LogoutLanding`, keeping the link's `RedirectTo` (`data-logout`, `data-track-logout`, `LoginAuditHook.logoutHref`).
- `(Sessions)` reviewer view; `LoginEvent` form fields `LogoutTimeUTC`, `DurationSec`; library constants `SESSION_IDLE_MIN`, `LOGOUT_URL`, `LOGOUT_NEXT`.
- Deployment.md section 6.6 *Track sign-out and time spent*, tests 25-29, troubleshooting rows; `docs/screenshots/` (login page, viewer).

### Changed
- Viewer **Sign out** uses `LogoutLanding` instead of a heartbeat plus `?Logout`; the *Duration* column is replaced by *Signed out* and *Time spent*.
- `Heartbeat` `&end=1` ends the session through the same code as `LogoutLanding`.
- Installer imports 4 views and 6 agents (from `MANIFEST.txt`).

## [4.1.0] - 2026-12-18

### Added (branded login page, `domcfg/DominoEmbeddedForm.html`)
- **Showcase layout** (new default, `layout.style = "showcase"`): left panel with a picture (`showcase.heroImageUrl`) and a card, right panel with top bar (language name, system status, theme), company logo, title, security notice, form, options, SSO buttons, footer links and disclaimer. Fully offline: system fonts, no CDN, no external images, local CAPTCHA.
- Picture fallback: the picture is used only after it has loaded; empty, missing or failing URL shows a configurable 5-colour mesh gradient (`showcase.gradient`).
- `branding.appName` with `{app}` / `{company}` placeholders in titles and texts ("Log in to {app}").
- *Shared or public computer* (remembers nothing, disables *Remember me*), *Remember my user name* (user name only, now follows the checkbox), *Access mode* (`accessModes.options`, sets the post-login target; a protected URL wins until the user picks a mode; choice remembered unless shared). None of these controls is posted to Domino.
- `sso.providers` link buttons with neutral icons, `footerLinks`, `disclaimer`, `systemStatus` (static or same-site `checkUrl`).
- Security notice title only on HTTPS; amber "Connection not encrypted" on HTTP.

### Changed
- Defaults: no "Powered by HCL Domino" badge, quick links and password-strength meter off, forgot-password link next to the password label, sign-in button "Log In".
- localStorage access in the new code is wrapped so blocked storage never breaks sign-in.

### Fixed
- The skip link showed a 3 px strip at the top of the page when not focused.
- Installer final message said to sign "the whole database"; it now says to sign only the tracking design elements (required for `domcfg.nsf`).

### Changed (documentation)
- Deployment.md sections 2-7 rewritten as step-by-step procedures: requirements table, deployment worksheet and order of work (2); workstation preparation, creating the installer agent, constants with examples, separate `CHECK` and `UPDATE` runs with expected messages and checkpoints, upgrade and uninstall (3); constants table, signing with the service ID, purge schedule, server security (4); file-resource import with checks (5); finding the login form in use and detailed steps plus a checkpoint for each option A-D, rollback table (6); Verse registration with `set config` commands and a test (7).
- Fixed: the test table was split in two, the troubleshooting table had duplicate rows and a contradictory HTTP 500 row.

## [4.0.0] - 2026-11-22

### Changed (breaking)
- **Login tracking is independent of the login page and lives in `domcfg.nsf` by default.** The installer's default target is now `TARGET_FILE = "domcfg.nsf"`, `INSTALL_MODE = "UPDATE"`. For `domcfg.nsf` it never creates the database, never changes its title, `-Default-` or `Anonymous`, and only adds or raises `SIGNER_ID` and `REVIEW_GROUP` to Editor; `NEW` is refused. A dedicated `loginaudit.nsf` still works as before (set `TARGET_FILE`). `CHECK` and the final report show the `-Default-` / `Anonymous` levels with a warning when they are too low.
- Default landing URL is `/domcfg.nsf/LoginLanding?OpenAgent` (branded page, hook, Verse link). Upgrading from 3.x: Deployment.md section 3.7.
- Agents and viewer no longer assume a database name: URLs come from `NotesDatabase.FilePath` (`DbUrlPath`) and the viewer's own location; the "not me" mail names the actual database.

### Added
- `domcfg/loginaudit-hook.js`: one `<script>` line connects **any** login form (template `$$LoginUserForm`, pass-thru HTML, third-party page). Rewrites `RedirectTo` on `?Login` forms, adds the field if missing, keeps the original target (form value, `?RedirectTo=`, or the protected URL Domino served the form at), drops external targets. Configurable with `data-*` attributes or `window.LoginAuditHookConfig`.
- `LoginLanding`: `FORCE_LOGIN` (default on). An anonymous request is redirected to the same URL with `&Login`, so the entry URL `/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` records logins without changing the login form; loop-safe. `DIAG_MODE` shows the database URL path and the self login URL.
- Deployment.md section 6: four ways to connect a login form (entry URL, hook, `RedirectTo` formula, branded page); new tests 20-24 and troubleshooting rows.
- `tools/build_login_page.py`: builds `domcfg/DominoEmbeddedForm.min.html` (indentation and comments removed, lines never joined; checks ids, script blocks, multi-line template literals and, with Node, JavaScript syntax). `bump-version.sh` runs it and versions the hook.

### Changed (login page performance)
- No external requests: the Google Fonts stylesheet and preconnects were removed (system font stack, Inter if installed locally).
- The card's `backdrop-filter` blur is applied only when `effects.glassMorphism` is `true` (the setting was ignored and the blur always on).
- Debug `console.log` calls removed (one ran on every keystroke).
- Unused dark-theme CSS rules removed; config text is no longer written with `innerHTML` (logo fallback, split-layout tagline).
- The page uses the protected URL it is served at as the post-login target when no `RedirectTo` is given (previously always `defaultNext`).
- Deployable build is 35% smaller (185 KB source -> 120 KB `.min.html`).

### Fixed
- Logo `<img src="">` fired an `onerror` after the script had replaced it (console `TypeError`); the empty `src` is gone and the handler is null-safe.

## [3.2.0] - 2026-10-29

### Changed
- **Login Activity viewer** (`nsf/WebContent/LoginActivityViewer.html`): the user's name is now a prominent header line (common name, full name as tooltip) with "Your last N successful sign-ins" below it. The name was grey on the dark header (the generic `.sub` colour won over `.hdr .sub`).
- **Login page** (`domcfg/DominoEmbeddedForm.html`) is more compact: card 360 px wide (was 420), padding 26 px (was 48), smaller logo, title, fields and button, no hover lift, tighter footer. Mobile keeps 16 px inputs (no iOS zoom).

### Added
- Information row below the form: chips **Sign-in tracking / MFA / CAPTCHA: On|Off** and, when tracking is on, one sentence telling users that sign-ins are recorded (time, IP, browser) and where to review them. Driven by the existing `features.enableLoginAudit`, `loginAudit.enable`, `features.enableMFA` / `mfa.enable` and `features.enableCaptcha` settings. English text is built in; other languages fall back to English until `auditChip*` / `auditInfoText` keys are added to their `strings`.

## [3.1.2] - 2026-10-29

### Fixed
- **Installer: `582 You are not authorized to perform that operation`** on every form and view. `SetupACL` set each ACL entry to an exact level, so when `SIGNER_ID` was the same person as the ID running the installer (written in another name format) the Manager entry was lowered to Editor and the import lost design rights. ACL entries are now only raised, never lowered (`EnsureLevel`); the signer is compared as a Notes name; the running ID must still be Manager before `-Default-` is lowered.
- The installer now checks the running ID's access level **before** importing and stops with the level and the fix when it is below Designer. A 582 in the importer log now says what to check.
- Recovery for a database already locked out by 3.1.0/3.1.1: Deployment.md section 10.

## [3.1.1] - 2026-10-29

### Fixed
- **3.1.0 did not compile on import** (importer: `7118 Unexpected: list; Expected: Identifier` in `LoginAuditLib`, then `12051 Syntax Error` on all 5 agents, which cascade from the library). Cause: a variable named `list` in `IsTrustedProxy`; `List` is a LotusScript keyword. Renamed to `proxyList`. Do not deploy 3.1.0.
- `PurgeLoginAudit`: variable `log` shadowed the built-in `Log` function; renamed to `auditLog` (not reported yet, would have failed next).
- Installer: the version in an `.lss` header is the first word after the colon, so a trailing note can no longer cause "header Version is 3.1.0 but project version is 3.1.0".

### Changed
- `tools/lint_lss.py` rejects LotusScript keywords and built-in function names used as variable or parameter names (`list`, `log`, `left`, `name`, `date`, ...) and header lines with text after the version number.

## [3.1.0] - 2026-10-29

### Added
- DXL installer `installer/Agent0_Installer_DXL.lss`: creates `loginaudit.nsf` with ACL, forms `LoginEvent` / `AuditError`, views `(LoginsByUser)` / `(NotMeReports)` / `(AuditErrors)`, script library `LoginAuditLib` and 5 agents. Forms and views are DXL files; the library and agents are generated from the `.lss` files at install time.
- `tools/lint_lss.py`, `tools/validate_dxl.py` (static checks), `tools/build_docs.py` (Deployment.html).

### Changed
- **Repository reorganized:** `nsf/` (everything imported into `loginaudit.nsf`: `MANIFEST.txt`, `Forms/`, `Views/`, `ScriptLibraries/`, `Agents/`, `WebContent/`), `installer/`, `domcfg/` (login page, was `login-forms/`), `verse/` (was `verse-extension/`, viewer moved to `nsf/WebContent/`), `tools/` (scripts and `github-sync.sh`), `archive/` (EVALUATION.md).
- **Documentation reduced to one guide:** `Deployment.md` (and `Deployment.html`, generated) replaces `docs/01-Overview`, `02-Deployment-Guide`, `03-Verse-Extension`, `04-DXL-Install`. The changelog moved here from the README.
- `tools/github-sync.sh` never commits a folder that has its own `.git` (unstages it with a warning and the `.gitignore` command).
- `DominoPasswordReset-March2026/` (reference project with its own repo) is git-ignored and no longer tracked; it had been committed as an empty submodule pointer.

### Fixed
- `.lss` sources are ASCII-only (em dashes in comments).
- `JsonEscape` escapes `<` and `>` as `<` / `>` (the replace calls were no-ops).

## [3.0.0] - 2026-10-28

### Added
- Server-side login audit (`loginaudit.nsf`): successful logins only, server time, trusted-proxy aware IP, parsed User-Agent, access source, new-IP / new-device flags, approximate duration, "This wasn't me", retention purge.

### Changed
- Verse viewer rewritten (reads only the new agent; no `localStorage` fallback). Client-side session-warning timer disabled by default.

### Security
- Removed the anonymous client-triggered tracking agent (forgeable, attempt-only) and the partial-name history lookup; debug output removed; the login page no longer sends tracking data.

### Removed
- Modular login form and its `config.js` / `js` / `css` / `i18n` / `samples` / `preview-server.js`, `EnterpriseLoginForm.html`, `DominoEmbeddedForm-AlphaCaptcha.html` (alpha CAPTCHA remains a config option), `names.nsf` Person-document storage, last-login `localStorage` banner.

Earlier history: see git log (2.x).
