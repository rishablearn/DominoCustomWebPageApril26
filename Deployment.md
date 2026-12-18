# HCL Domino Login Tracking + Login Activity: Deployment Guide

> **Version:** 4.2.2 | **Last Updated:** 2026-12-18 | **Targets:** HCL Domino 12.0.1+ / 14.x, HCL Verse on-premises 3.2.x (developed against 3.2.7)  
> Written to documented HCL behaviour; **not yet executed on a server**. Items marked *(verify)* must be confirmed in testing. Use a non-production server first.

Placeholders used below: `<SERVER>`, `<SERVICE_ID>` (the ID that signs the agents), `<REPO_FOLDER>` (this repository on the admin workstation), `<PROXY_IP_1>`, `<HOST>` (the host database, `domcfg.nsf` by default). Never put real credentials in these files.

## Contents

1. Overview
2. Requirements and preparation (worksheet, order of work)
3. Install the tracking design with the DXL installer
4. Configure, compile and sign
5. File resources (viewer, hook)
6. Connect a login form (any form), track sign-out (6.6)
7. Verse extension
8. Test plan
9. Production notes and go-live checklist
10. Troubleshooting
- Appendix A. Manual installation into `domcfg.nsf` (without the installer)
- Appendix B. DXL reference
- Appendix C. Optional: dedicated database `loginaudit.nsf` instead of `domcfg.nsf`

---

## 1. Overview

A **server-side login audit** that works with **any Domino login form**: users see their last 5 successful logins (IP, sign-in and sign-out time, time spent, access source, new-IP / new-device flags) in an HCL Verse **Login Activity** window and can report a sign-in as **This wasn't me**.

Everything lives in **`domcfg.nsf`**, the database that already holds your login form; no extra database and no custom login page are needed. **This guide describes `domcfg.nsf` throughout.** Install the design with the installer (section 3) or by hand (Appendix A). Only if login data must not replicate with `domcfg.nsf`, use a dedicated database instead (Appendix C lists every difference). The branded page `domcfg/DominoEmbeddedForm.html` is optional.

```
Browser --POST /names.nsf?Login (any login form)--> Domino authenticates (password [+ TOTP])
        <-- redirect: RedirectTo = /domcfg.nsf/LoginLanding?OpenAgent&next=/verse
Browser --> LoginLanding agent   identity = server-set Remote_User (not client data)
                                 writes a LoginEvent document: server time, IP, User-Agent,
                                 access source, new-IP / new-device flags
        <-- redirect to /verse
Verse > More > Login Activity --> /domcfg.nsf/LoginActivityViewer.html
                                  +- GetLoginHistory  (last 5, exact user match)
                                  +- Heartbeat        (last activity while the page is open)
                                  +- NotMe            ("This wasn't me" report)
Sign out (viewer, own links, hooked ?Logout links)
        --> LogoutLanding agent  records sign-out time and time spent --> /names.nsf?Logout
Nightly: PurgeLoginAudit closes idle sessions, deletes events older than the retention period.
```

**How the browser gets to `LoginLanding`** (section 6 has the details):

| Option | Change to the login form | How |
|---|---|---|
| **A. Entry URL** | **none** | Users start at `/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` (bookmark, portal link, Internet Site home URL, IdP post-login URL). Anonymous requests are sent to the same URL with `&Login`, Domino shows whatever login form is configured, then returns to the agent. |
| **B. Hook script** | one line | Add `<script src="/domcfg.nsf/loginaudit-hook.js" defer></script>` to any login form. It rewrites `RedirectTo` on every `?Login` form, whichever URL the user started from. |
| **C. RedirectTo formula** | one field formula | For Notes-designed forms (e.g. the DOMCFG5.NTF `$$LoginUserForm`): wrap the `RedirectTo` field formula. No JavaScript. |
| **D. Branded page** | use the page | `domcfg/DominoEmbeddedForm.min.html` has the logic built in. |

Use **A** together with **B** or **C** for the best coverage.

### What goes where

Everything below goes into **`domcfg.nsf`** on the Domino server unless the row says otherwise. Install it in this order: tracking design first, then file resources, then the login form, then Verse.

| # | Repository file | Where it goes | How | Section |
|---|---|---|---|---|
| 1 | `installer/Agent0_Installer_DXL.lss` | an agent in a **local scratch database** on the admin workstation (not on the server, not in `domcfg.nsf`) | paste into a new LotusScript agent, run once from the Notes client | 3.3 |
| 2 | `nsf/` (2 forms, 4 views, `LoginAuditLib`, 6 agents incl. `LoginLanding` and `LogoutLanding`) | design elements in `domcfg.nsf` | the installer from row 1 imports them (`UPDATE`), **or create them by hand** (Appendix A); then recompile and **sign** with the service ID | 3 or App. A, 4 |
| 3 | `nsf/WebContent/LoginActivityViewer.html` | `domcfg.nsf` > **Resources > Files**, name `LoginActivityViewer.html` | Designer import | 5 |
| 4 | `domcfg/loginaudit-hook.js` (option B only) | `domcfg.nsf` > **Resources > Files**, name `loginaudit-hook.js`; then one `<script>` line at the end of your login form | Designer import + Pass-Thru HTML line | 5, 6.2 |
| 5 | `domcfg/DominoEmbeddedForm.min.html` (option D only) | a **form** in `domcfg.nsf` (for example `LoginFormBranded`), content pasted as **Pass-Thru HTML**; a **Sign In Form Mapping** points to it | Designer new form + mapping | 6.4 |
| 6 | Your logo and picture (option D) | `domcfg.nsf` > **Resources > Files** (flat names, e.g. `logo.png`, `login-hero.jpg`) | Designer import | 6.4 |
| 7 | `verse/applications.json` | a file on the **Domino server's disk** (or a web server), registered with `VOP_Extensibility_*` lines in `notes.ini` | copy + `set config` | 7 |

**Check after row 2, before you change any login form:** open `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&probe=1` and `https://<SERVER>/domcfg.nsf/LogoutLanding?OpenAgent&probe=1`. Each must show `{"ok":true,...}`.

| You see | Meaning | Fix |
|---|---|---|
| `{"ok":true,"agent":"LoginLanding"}` | installed and signed | continue |
| `Error 404 ... Couldn't find design note - LoginLanding` | the agent is not in this database | install it into `domcfg.nsf` (section 3 or Appendix A); check the agent name is exactly `LoginLanding` |
| `Error 500` / "Document is not signed" | installed, not signed or not allowed to run | section 4.2 (sign) and 4.4 (signer rights) |

The branded page (D) and the hook (B) run this same check themselves before they send anyone through the agent. While it fails they leave `RedirectTo` and sign-out links unchanged, so users sign in normally (untracked) instead of reaching an error page. Option A and C have no such check: set them up only after the probe answers.

### Repository layout

```
nsf/                        the tracking design that goes INTO the host database
  MANIFEST.txt              what the installer imports, in order
  Forms/  Views/            DXL (*.form, *.view)
  ScriptLibraries/          LoginAuditLib.lss
  Agents/                   LoginLanding, LogoutLanding, GetLoginHistory, Heartbeat, NotMe, PurgeLoginAudit (*.lss)
  WebContent/               LoginActivityViewer.html (imported by hand as a file resource)
installer/                  Agent0_Installer_DXL.lss, runs once in a Notes client
domcfg/                     loginaudit-hook.js            generic hook for ANY login form (file resource)
                            DominoEmbeddedForm.html       optional branded login page, readable source
                            DominoEmbeddedForm.min.html   the same page, built for pasting (35% smaller)
verse/                      applications.json, merge-snippet.json (Verse registration)
tools/                      bump-version.sh, lint_lss.py, validate_dxl.py, validate_verse.py,
                            build_docs.py, build_login_page.py, github-sync.sh
archive/                    EVALUATION.md (review that led to this design)
README.md  Deployment.md  Deployment.html  CHANGELOG.md  VERSION
```

Code lives in `.lss` files only (one copy). The installer imports forms and views as DXL and **generates the DXL for the script library and agents from the `.lss` files** at install time, so nothing is maintained twice. No code depends on the host's file name: agents build URLs from `NotesDatabase.FilePath`, the viewer from its own URL.

### Design rules

| Rule | Why |
|---|---|
| Identity comes from the server (`Remote_User`), never from the browser | A client-supplied username can be forged |
| Record only after authentication (landing agent) | Entries are real, successful logins |
| Independent of the login form | The form only chooses where Domino redirects after sign-in; it never sends tracking data |
| Server time, server-side User-Agent parsing | Client clocks and fields are user-controlled |
| One document per login, Readers-protected; no writes to the Domino Directory | A user sees only own events, also in `domcfg.nsf` where Anonymous is Reader |
| Agents run as a least-privilege signer and fail closed on unknown identity | `EffectiveUserName` is the signer in that mode and is never used |
| Open-redirect and CSRF guards, input caps | Landing, NotMe and Heartbeat are reachable by any user |

### Why `domcfg.nsf` works as the host

- It already exists on every server that uses session authentication, and Anonymous must be able to read it for the login form, so the file resources load before sign-in.
- Event and error documents carry a `Readers` item (the user plus `REVIEW_GROUP`), so Anonymous or `-Default-` Reader access does not expose them.
- The installer never creates `domcfg.nsf`, never changes its title, `-Default-` or `Anonymous`, and only **adds or raises** `<SERVICE_ID>` and `REVIEW_GROUP` to Editor.
- `domcfg.nsf` usually replicates to all servers in the domain, so events follow it. If you do not want login data replicated with your login configuration, use a dedicated database (Appendix C).
- **Design refresh** *(verify)*: the tracking elements are not in the DOMCFG5.NTF template. Design elements a template does not contain are normally kept by a refresh/replace; confirm on a copy that a `load design` run leaves them in place. If not, tick *Prohibit design refresh or replace to modify* on the imported elements, or use a dedicated database (Appendix C).

### Known limitations

- Only **successful** web logins are recorded; a failed login never reaches the landing agent.
- Time spent is **exact** only when the user signs out through a tracked sign-out link (section 6.6). Without a tracked sign-out the session is closed after `SESSION_IDLE_MIN` minutes of inactivity or by the next sign-in on the same browser, and time spent runs to the last heartbeat (viewer open) or shows "Not measured".
- With option A alone, a user who bookmarks another URL (for example `/mail/jdoe.nsf`) and signs in there is not recorded; add option B or C.
- Notes-client, mobile-sync and API logins are not web form logins and are not recorded. SSO/OIDC logins are recorded only when the post-login URL goes through `LoginLanding` (option A).
- Behind a reverse proxy the real client IP depends on your proxy setup (section 9.1).

## 2. Requirements and preparation

### 2.1 What you need

| Item | Detail |
|---|---|
| Domino server | HCL Domino 12.0.1+ or 14.x, HTTP task running, **session authentication** on (Internet Site or Server document > *Domino Web Engine* > *Session authentication*: Single Server or Multiple Servers (SSO)) |
| `domcfg.nsf` | Created from *Domino Web Server Configuration* (DOMCFG5.NTF). If it does not exist yet: Notes client > **File > Application > New**, server `<SERVER>`, file name `domcfg.nsf`, template *Domino Web Server Configuration* (tick *Show advanced templates*) |
| HCL Verse | On-premises 3.2.x, only for the Login Activity window (section 7) |
| Admin workstation | Notes client with Domino Designer; this repository copied to a local folder (`<REPO_FOLDER>`) |
| Admin ID | **Designer or Manager** in the `domcfg.nsf` ACL (for a dedicated database: the right to create databases on `<SERVER>`) |
| `<SERVICE_ID>` | A dedicated Notes ID that signs the tracking design. It must be a **member of `LocalDomainAdmins`** (Readers fields also apply to agents) and be allowed to run restricted agents (section 4.4). You need its ID file and password on the workstation to sign |
| Host ACL | `Anonymous` at least **Reader** in `domcfg.nsf` (the login form and hook load before sign-in), `-Default-` at least **Reader** (signed-in users call the agents). The installer reports both and never changes them |
| Optional | Python 3 for `tools/*.py`; Node.js so `tools/build_login_page.py` can syntax-check the page |

### 2.2 Deployment worksheet

Fill this in before you start; every later step uses these values. Keep real values out of the repository.

| Value | Example | Your value |
|---|---|---|
| `<SERVER>` (host name in URLs) | `mail.example.com` | |
| Domino server name (for the installer) | `CN=Mail01/O=Example` | |
| Host database | `domcfg.nsf` | |
| `<SERVICE_ID>` | `CN=LoginAudit Signer/O=Example` | |
| Reviewer group | `LocalDomainAdmins` | |
| Security mailbox for "not me" reports | `security@example.com` or empty | |
| Reverse proxy IPs (production) | `10.0.0.5,10.0.0.6` or empty | |
| Retention | 180 or 365 days | |
| Start page after sign-in | `/verse` | |
| Login form connection | A + B (recommended), A + C, or D | |

### 2.3 Order of work

| Step | Section | Who | Result |
|---|---|---|---|
| 1 | Back up `domcfg.nsf` (copy or replica on the admin workstation) | Admin | Restore point |
| 2 | Install the design into `domcfg.nsf`: with the installer (section 3) **or** by hand (Appendix A) | Admin | Forms, views, library, agents in `domcfg.nsf` |
| 3 | Set constants, recompile, sign, schedule purge, allow the signer | Admin | Agents can run |
| 4 | Import the viewer and hook as file resources | Admin | Two URLs answer |
| 5 | Check the probe URLs (section 1, *What goes where*), then connect the login form (A, B, C or D) | Admin | Sign-ins pass through `LoginLanding` |
| 6 | Register the Verse extension | Admin | *More > Login Activity* in Verse |
| 7 | Run the test plan | Admin + 2 test users | Section 8 recorded |
| 8 | Production settings and go-live checklist | Admin + privacy owner | Section 9 |

Do steps 1–7 on a non-production server first.

## 3. Install the tracking design with the DXL installer

One LotusScript agent, `installer/Agent0_Installer_DXL.lss`, runs in the Notes client and imports the design into `domcfg.nsf` with `NotesDXLImporter`. **Prefer to do it by hand, or not allowed to run the installer?** Follow Appendix A instead (same result) and continue with section 4. **Not yet run on a Domino server**; use a non-production server first and back up `domcfg.nsf`. It never touches `names.nsf`, never imports documents and never changes a login form. It does **not** import the two file resources (section 5).

### 3.1 What it creates

| Element in `domcfg.nsf` | What the installer does |
|---|---|
| Database | must exist (created from DOMCFG5.NTF); title unchanged |
| ACL | **additive only**: `<SERVICE_ID>` Editor with *Create documents* and *Delete documents* (purge agent), `REVIEW_GROUP` (`LocalDomainAdmins`) Editor. Entries are only added or raised, never lowered; `-Default-`, `Anonymous` and all others unchanged |
| Forms (2) | `LoginEvent`, `AuditError` |
| Views (4) | `(LoginsByUser)`, `(NotMeReports)`, `(AuditErrors)`, `(Sessions)` |
| Script library (1) | `LoginAuditLib` |
| Agents (6) | `LoginLanding`, `LogoutLanding`, `GetLoginHistory`, `Heartbeat`, `NotMe`, `PurgeLoginAudit`: trigger *Action menu selection*, target None, **not** run as web user |

(Dedicated database: Appendix C.)

These names do not exist in DOMCFG5.NTF. Run `CHECK` first and make sure none of them is already used in your `domcfg.nsf` by something else, because same-named design elements are replaced.

### 3.2 Prepare the workstation

1. Copy the repository to the admin workstation, for example `C:\Temp\DominoCustomWebPage` (Windows) or `/Users/<you>/CascadeProjects/DominoCustomWebPageApril26` (macOS). This folder is `<REPO_FOLDER>`; it must contain the `nsf` and `installer` folders.
2. Check the version: `VERSION` and the first lines of `nsf/ScriptLibraries/LoginAuditLib.lss` (`' Version`) must show the same number as `INSTALLER_VERSION` in the installer. They match in every release; a mismatch means files from different releases were mixed.
3. Optional, if Python 3 is installed, from `<REPO_FOLDER>` (both must end without errors):

```bash
python3 tools/lint_lss.py .
```

```bash
python3 tools/validate_dxl.py nsf
```

4. **Back up the host.** Notes client > **File > Application > New Copy** of `domcfg.nsf` to the workstation (*Database design and documents*, *Access Control List* ticked), or make a local replica. Keep it until go-live.

### 3.3 Create the installer agent

1. Notes client > **File > Application > New**: server *Local*, title `Installer scratch`, file name `installer_scratch.nsf`, template *-Blank-*. This database is only a container for the installer; it is **not** the host.
2. Open `installer_scratch.nsf` in Domino Designer > **Code > Agents > New Agent** (older Designer: *Shared Code > Agents*):
   - Name `Installer`, type **LotusScript**.
   - Agent properties, *Basics* tab: Trigger **On event > Action menu selection**, Target **None**.
3. Open `installer/Agent0_Installer_DXL.lss` in a text editor and copy it into the agent in parts:

| Part of the file | Goes into (Designer agent objects list) |
|---|---|
| Lines under `'(Options)` (`Option Public`, `Option Declare`) | **(Options)** |
| Lines under `'(Declarations)` (`Const ...`, `Dim ...`) up to `Sub Initialize` | **(Declarations)** |
| `Sub Initialize ... End Sub` | **Initialize** (replace the empty one) |
| Every other `Sub` / `Function ... End Sub/Function` | its own entry: paste it below `End Sub` of Initialize and Designer creates the entry *(verify on your Designer version; otherwise create each one by hand)* |

4. **File > Save** (Ctrl+S). Designer compiles on save; any error in the *Problems* panel means the copy is incomplete. Fix it before you continue.

### 3.4 Set the installer constants

Edit the block between `DEPLOYMENT SETTINGS` lines in **(Declarations)**. The installer refuses to run while any `<PLACEHOLDER>` is left.

| Constant | Set to | Example |
|---|---|---|
| `TARGET_SERVER` | Domino server name of `<SERVER>`, or `LOCAL` for a database on this workstation | `"Mail01/Example"` |
| `TARGET_FILE` | `domcfg.nsf` (default, leave it) | `"domcfg.nsf"` |
| `REPO_FOLDER` | `<REPO_FOLDER>` exactly as this workstation sees it (the folder that **contains** `nsf`) | `"C:\Temp\DominoCustomWebPage"` |
| `SIGNER_ID` | `<SERVICE_ID>` full name | `"LoginAudit Signer/Example"` |
| `REVIEW_GROUP` / `SERVER_GROUP` | defaults `LocalDomainAdmins` / `LocalDomainServers`; `REVIEW_GROUP` must equal `READER_ADMIN_GROUP` in `LoginAuditLib.lss` | |
| `INSTALL_MODE` | `CHECK` for the first run; then `UPDATE`. (`NEW` is only for a dedicated database, Appendix C, and is refused for `domcfg.nsf`) | `"CHECK"` |
| `APPLY_ACL` | leave `False` (for `domcfg.nsf` the additive ACL step always runs) | `False` |
| `INSTALL_DESIGN`, `INSTALL_CODE` | `True`, `True` (stage 1 forms and views, stage 2 library and agents) | |
| `AGENTS_UNRESTRICTED` | `False`; `True` only if testing shows a restricted-operation error | `False` |

Save after every change.

### 3.5 Run CHECK (changes nothing)

1. Notes client: open `installer_scratch.nsf` > **Actions > Installer**.
2. Expected dialog: `CHECK ONLY - nothing was changed.`, followed by the server and path of the database it opened, its `-Default-` and `Anonymous` levels, and how many tracking elements already exist (`0 of 2` forms etc. on a first install).
3. Check before you go on:
   - The server and file shown are **exactly** the host you want. If it says `NOT FOUND`, fix `TARGET_SERVER` / `TARGET_FILE`.
   - No warning that `-Default-` or `Anonymous` is below Reader; if there is one, raise that entry in the host ACL yourself (**File > Application > Access Control**).
   - On a first install no tracking element is found; if some are, another application uses the same names (section 3.1).

### 3.6 Run UPDATE (installs)

1. Set `INSTALL_MODE = "UPDATE"` (dedicated new database: `"NEW"`), save.
2. **Actions > Installer.** Before changing anything it checks the settings, that installer and files have the same version, and that every file in `nsf/MANIFEST.txt` exists.
3. A confirmation shows version, mode, target, the ACL changes (`<SERVICE_ID>` and `REVIEW_GROUP` added or raised to Editor) and the element counts. The default answer is **No**; read it and answer **Yes** only if the target is right.
4. Stage 1 imports forms and views, stage 2 the library and agents. A message `imported WITH WARNINGS` means a compile error: open the log it names, fix the first error, run `UPDATE` again.
5. Final report, expected: `Installer finished and VERIFIED.`, then `Forms: 2 of 2 found`, `Views: 3 of 3 found`, `Script libraries: 1 of 1 found`, `Agents: 5 of 5 found`, plus the `-Default-` / `Anonymous` levels.
6. Logs and the exact DXL sent are in `<REPO_FOLDER>/installer_*.log` (git-ignored). Keep them until go-live.
7. **Checkpoint.** Open the host database in Designer (exactly the server and path the report names): the 2 forms, 4 views, `LoginAuditLib` and 6 agents are listed. **File > Application > Access Control**: `<SERVICE_ID>` and `LocalDomainAdmins` are Editor, `-Default-` and `Anonymous` unchanged.
8. Delete `installer_scratch.nsf` (or at least its `Installer` agent) after section 4 is done.

### 3.7 Upgrade

1. Back up the host database (section 3.2 step 4). Note your production constants in `LoginAuditLib` and `LoginLanding` (section 4.1): an upgrade **replaces** them.
2. Create the installer agent again from the **new** release (section 3.3); its `INSTALLER_VERSION` must equal the `' Version` header of the new `LoginAuditLib.lss`.
3. `INSTALL_MODE = "UPDATE"`, run (section 3.6).
4. Re-apply your constants, then recompile and re-sign (sections 4.1–4.2). Re-import the file resources if they changed (`CHANGELOG.md` says so). Event documents are untouched.

**Installed by hand (Appendix A)?** Upgrade by hand too: replace the contents of `LoginAuditLib` and of each agent with the new `.lss` files, add elements the new release lists in `CHANGELOG.md`, keep your constants, recompile and sign.

**Coming from 3.x with `loginaudit.nsf`:** Appendix C.4.

### 3.8 Uninstall

1. Disconnect the login form first (section 6.5), so no sign-in goes to a missing agent.
2. Remove the Verse link (section 7).
3. In Designer delete from the host: the 6 agents, `LoginAuditLib`, the 4 views, the 2 forms, and the file resources `LoginActivityViewer.html` and `loginaudit-hook.js`.
4. Event data: the `LoginEvent` and `AuditError` documents stay in the host until you delete them. Deleting them is permanent; export or copy the database first if they must be kept (legal/privacy owner decides).
5. Optionally remove `<SERVICE_ID>` from the host ACL and from the server's restricted-agents list.

## 4. Configure, compile and sign

Do this in Domino Designer, in the host database on `<SERVER>` (not a local copy).

### 4.1 Constants

1. **Code > Script Libraries > `LoginAuditLib`**, (Declarations). Edit (testing values first; production values in section 9):

| Constant | Default | Meaning |
|---|---|---|
| `DEFAULT_NEXT` | `/verse` | where users land when no target is known |
| `RETENTION_DAYS` | `365` | events older than this are purged |
| `TRUSTED_PROXIES` | `""` | comma-separated reverse-proxy IPs; empty in testing (section 9.1) |
| `SECURITY_MAILBOX` | `""` | address mailed on "This wasn't me"; empty = no mail |
| `ALERT_ON_NEW_SIGNIN` | `False` | mail the user on a new IP or device (needs mail routing) |
| `AUTH_METHOD_LABEL` | `Domino password` | text stored with each event, e.g. `Domino password + TOTP` |
| `READER_ADMIN_GROUP` | `LocalDomainAdmins` | may read all events; must equal the installer's `REVIEW_GROUP` |
| `EXTRA_READER` | `""` | one more name or group that may read all events |
| `SESSION_IDLE_MIN` | `30` | a session with no sign-out is closed after this many idle minutes; set it to the server's web *Idle session timeout* (section 6.6) |
| `LOGOUT_URL`, `LOGOUT_NEXT` | `/names.nsf?Logout`, `/` | Domino logout command used by `LogoutLanding`, and where users land after sign-out |
| `MAX_HISTORY_SHOWN`, `DEDUPE_SECONDS`, `HEARTBEAT_*`, `ACTIVE_WINDOW_MIN` | 5, 15, … | normally unchanged |

2. **Code > Agents > `LoginLanding`**, (Declarations): `FORCE_LOGIN = True` enables option A (section 6.1); `DIAG_MODE = False` (set `True` only during the diagnostics test, section 8.1).
3. **Code > Agents > `PurgeLoginAudit`**: keep `PURGE_DRY_RUN = True` until you have read one log (test 17). `FINALIZE_SESSIONS = True` (default) closes idle sessions on each run; it is not affected by the dry run.
4. Save each element.

### 4.2 Recompile and sign

1. Designer > **Tools > Recompile All LotusScript**. Expected: no errors. An error points to a constant you edited (missing quote, comma).
2. Switch to the signing ID: Notes client > **File > Security > Switch ID** > `<SERVICE_ID>`'s ID file.
3. In Designer select the tracking elements (section 3.1: 2 forms, 4 views, `LoginAuditLib`, 6 agents; Ctrl+click in each list) > right-click > **Sign**. In `domcfg.nsf` do **not** sign the whole database with the service ID; sign only these elements.
4. Switch back to your own ID.
5. **Checkpoint:** each agent's properties (*Design* or *Document IDs* tab, *verify the tab name*) show `<SERVICE_ID>` as signer / last modified by. Freshly imported agents are unsigned and report "Document is not signed" until this is done.

Repeat 4.2 after **every** change to any tracking element.

### 4.3 Schedule the purge agent

1. **Code > Agents > `PurgeLoginAudit`** > properties, *Basics*: Trigger **On schedule**, **Daily**, *Edit schedule*: start 02:00, *Run on* `<SERVER>` (one server only if `domcfg.nsf` replicates). Target **None** (*All documents in database* is not needed; the agent selects by `Form`).
2. Save, then sign it again (4.2). Make sure the agent is **enabled** (the agent list shows a tick).
3. It deletes only `LoginEvent` and `AuditError` documents, so it is safe in `domcfg.nsf`. With `PURGE_DRY_RUN = True` it only reports counts in the agent log (Designer: right-click the agent > **Log**).

### 4.4 Allow the signer on the server

1. Domino Administrator > **Configuration > Server > All Server Documents** > open `<SERVER>` > **Security** tab > *Programmability Restrictions*.
2. Add `<SERVICE_ID>` (or a group it is in) to *Sign or run restricted LotusScript/Java agents* (*Run restricted …* on older versions; *verify the label*). The agents use only standard Notes classes; unrestricted rights are not needed.
3. Save and close, then on the server console `tell http restart`. If the agents still report that the signer is not allowed, wait for the Server document change to reach the server (replication of `names.nsf`) and restart HTTP again.

### 4.5 Database properties

Leave the `domcfg.nsf` properties as they are. (Dedicated database: Appendix C.)

> **Agent triggers.** The installer imports the web agents with *Action menu selection* and target None (the pattern used in `DominoPasswordReset-March2026`); this also answers `?OpenAgent`. If testing shows HTTP 500 on `?OpenAgent`, change the trigger to *On schedule > Never* and re-sign. Any event trigger other than *Action menu selection* makes `?OpenAgent` return HTTP 500.
>
> **Why "run as web user" is off.** The agents run as the signer, so they can write although users only have Reader access. The user is identified from `Remote_User`, not from the run-as setting. Do **not** change the code to use `EffectiveUserName`.

## 5. File resources (viewer, hook)

| File | Name in the database | MIME type | URL after import |
|---|---|---|---|
| `nsf/WebContent/LoginActivityViewer.html` | `LoginActivityViewer.html` | `text/html` | `https://<SERVER>/<HOST>/LoginActivityViewer.html` |
| `domcfg/loginaudit-hook.js` | `loginaudit-hook.js` | `application/javascript` | `https://<SERVER>/domcfg.nsf/loginaudit-hook.js` |

Steps, for each file:

1. Designer > host database > **Resources > Files** > **Import** (or *New File Resource* and then import; *verify the button name*), select the file from `<REPO_FOLDER>`.
2. Open the new file resource's properties: name exactly as in the table (flat, no sub-folder), MIME type as in the table. Leave *Needs refresh* unticked.
3. Save. To update later: select the resource > **Refresh** (or delete and import again).
4. **Checkpoint**, in a private browser window (signed out):
   - `https://<SERVER>/domcfg.nsf/loginaudit-hook.js` shows JavaScript whose header contains `loginaudit-hook.js  v<VERSION>` (the release number in `VERSION`).
   - `https://<SERVER>/<HOST>/LoginActivityViewer.html` loads (it will say you are not signed in; that is correct).

The viewer derives the agent URLs from its own location, so it works in any host database without edits; page and agents share one origin, so no CORS setup is needed; it uses only `textContent` and makes no external requests. Put the hook in `domcfg.nsf` (Anonymous can read it before sign-in) even when the agents live in a dedicated database.

## 6. Connect a login form (any form)

Domino session authentication posts the login form to `/names.nsf?Login` with the fields `Username`, `Password` and `RedirectTo`; after a successful sign-in Domino redirects to `RedirectTo`. Tracking only needs `RedirectTo` to point at `LoginLanding`, with the original target in `&next=`. The agent checks `next` again on the server (same-site paths only) and falls back to `DEFAULT_NEXT`.

### 6.0 Which login form is in use?

1. Notes client > open `domcfg.nsf` > view **Sign In Form Mappings**. A mapping names the *Login form database* and *Login form name* in use for a site. No mapping: Domino uses its built-in login form *(verify for your version)*.
2. Note the form for the next steps. If you want to use your own or a copied form, add a mapping (**Add Mapping** in that view, or **Create > Sign In Form Mapping**): *Login form database* `domcfg.nsf`, *Login form name* your form, *Site* as required. Save.
3. `domcfg.nsf` ACL: `Anonymous` **Reader**. Then on the server console `tell http restart`.
4. **Checkpoint:** private window, open any protected URL (for example `https://<SERVER>/verse`): your login form appears.

Choose the options from section 1 (A + B recommended). Built-in Domino form (no form you can edit): option A only.

### 6.1 Option A: entry URL (no change to the login form)

1. Check `FORCE_LOGIN = True` in `LoginLanding` (section 4.1).
2. Build the entry URL. `next` is the page users should reach after sign-in, URL-encoded if it contains `?` or `&`:

```
https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&next=/verse
```

3. Publish it wherever users start: intranet/portal links, bookmarks pushed by policy, the Internet Site / Web Server *Home URL* *(verify the setting name in your Directory)*, or the post-login URL of an IdP or reverse proxy.
4. How it behaves: not yet signed in, the agent redirects to the same URL with `&Login`; Domino answers with the **configured login form, whatever it is**, and returns to the agent after sign-in *(verify `&Login` on `?OpenAgent` URLs on your Domino version)*. Already signed in: the login is recorded and the user goes straight on. A loop is impossible: a request that already carries `&Login` and is still anonymous is sent to `next`.
5. **Checkpoint:** test 20 (section 8).

Limitation: users who start from another URL (for example `/mail/jdoe.nsf`) are not recorded; add option B or C.

### 6.2 Option B: hook script (one line, any HTML login form)

1. Import `loginaudit-hook.js` into `domcfg.nsf` (section 5).
2. Open the login form from 6.0 in Designer. If it is the template's `$$LoginUserForm`, do not edit it in place: copy it (**Edit > Copy**, **Edit > Paste**), rename the copy (for example `LoginFormTracked`), point the Sign In Form Mapping at the copy (6.0 step 2). A design refresh would overwrite an edited template form.
3. At the very end of the form, type this line, select it and choose **Text > Pass-Thru HTML** (it turns green). For a form that is already pure Pass-Thru HTML, paste it just before `</body>`:

```html
<script src="/domcfg.nsf/loginaudit-hook.js" defer></script>
```

4. (Agents in a dedicated database only: add `data-landing` and `data-logout`, Appendix C.)

5. Save, sign the form with your admin ID, `tell http restart`.
6. **Checkpoint:** private window, open a protected URL, press F12 > *Console* and run `LoginAuditHook.enabled` (expected `true`) and `document.querySelector('[name=RedirectTo]').value` (expected `/domcfg.nsf/LoginLanding?OpenAgent&next=%2F...`). Then tests 21–22.

What it does: on every form that posts to `?Login` (or contains a password field) it sets `RedirectTo` to the landing URL, adding the field if the form has none. The original target is, in order: the form's own `RedirectTo` value, `?RedirectTo=` in the address bar, or the address itself (Domino serves the login form at the protected URL, e.g. `/mail/jdoe.nsf`). External targets are dropped. It runs at page load and again on submit, is plain ES5 (about 3 KB) and sends nothing anywhere.

Optional attributes on the tag:

| Attribute | Default | Meaning |
|---|---|---|
| `data-landing` | `/domcfg.nsf/LoginLanding?OpenAgent` | sign-in agent URL |
| `data-logout` | `/domcfg.nsf/LogoutLanding?OpenAgent` | sign-out agent URL (section 6.6) |
| `data-default-next` | `""` | target when the form has none (`""` = the agent's `DEFAULT_NEXT`) |
| `data-field` | `RedirectTo` | name of the redirect field |
| `data-enable` | `true` | `false` switches all tracking off without removing the tag |
| `data-track-logout` | `true` | `false` leaves `?Logout` links untouched |
| `data-verify` | `true` | ask each agent `&probe` first and change nothing while it does not answer; keep `true` |

Alternatively define `window.LoginAuditHookConfig = { landingUrl, logoutUrl, defaultNext, fieldName, enable, trackLogout, verify }` before the tag. In the browser console `LoginAuditHook.status()` shows `{landing: true|false, logout: true|false}` after the check. If you cannot add a file resource, paste the whole file inline in a `<script>` block instead.

### 6.3 Option C: `RedirectTo` formula (Notes-designed forms, no JavaScript)

1. Copy and map the form as in 6.2 step 2.
2. Open the copy, find the field `RedirectTo` (usually hidden; **View > Show > Hidden Text** in Designer *verify*), open its formula (*Value* or *Default value*, depending on the field type).
3. Copy the existing formula aside. Replace it with the wrapper below, pasting the old formula where it says `<the field's existing formula>`:

```
_orig := <the field's existing formula>;
_landing := "/domcfg.nsf/LoginLanding?OpenAgent";
_path := @If(@Contains(_orig; "://"); "/" + @Right(@Right(_orig; "://"); "/"); _orig);
@If(@Contains(@LowerCase(_orig); "loginlanding"); _orig;
    _path = "" | _path = "/"; _landing;
    _landing + "&next=" + @URLEncode("UTF-8"; _path))
```

4. Save (a formula error is shown at once), sign, `tell http restart`.
5. **Checkpoint:** private window, open a protected URL, view the page source: `RedirectTo` contains `/domcfg.nsf/LoginLanding?OpenAgent&next=`. Then test 1.

*(verify)* the field's existing formula and type in your template version before editing. If the formula is wrong, sign-in still works: the agent sends users to `DEFAULT_NEXT`.

### 6.4 Option D: the branded page (optional)

`domcfg/DominoEmbeddedForm.html` is a self-contained branded login page with the same logic built in (no hook needed). Since 4.1.0 its default layout is **showcase**: a picture (or, without one, a mesh gradient) on the left; on the right a top bar with language and theme, the company logo, a configurable title, a security notice, user name and password, the local CAPTCHA, *Shared or public computer*, *Remember my user name*, *Access mode*, the sign-in button and a disclaimer. **Optional, off by default:** system status, corporate SSO buttons, footer links and the On/Off chips. Spacing tightens automatically on laptop and desktop screens so the whole page fits without scrolling from about 730 px of browser height (checked at 1383×734, 1366×657, 1280×720, 1440×789, 1920×969 inner size); phones scroll. It works **air-gapped**: no web fonts (system font stack), no CDN, no external images or scripts, no Google reCAPTCHA (the CAPTCHA is generated in the page).

1. Edit the `DominoLoginConfig` block near the top of `domcfg/DominoEmbeddedForm.html`:

| Setting | What to set |
|---|---|
| `branding.companyName`, `branding.logoUrl` | Your company name and logo; the logo is the only brand mark on the page (in the form panel and the picture card). Import the logo into `domcfg.nsf` as a file resource (PNG/JPG/GIF, flat name, e.g. `logo.png`) and set `"/domcfg.nsf/logo.png"`. Without a logo the company name is shown as text |
| `branding.appName` | The application name used wherever a text contains `{app}`: the title `Log in to {app}`, the page title, the picture card. Example: `"Mail"`, `"HCL Verse"`, `"Employee Portal"` |
| `branding.welcomeTitle`, `welcomeSubtitle`, `pageTitle` | Texts; `{app}` and `{company}` are replaced. The same keys in `i18n.languages.<code>.strings` override them per language |
| `layout.style` | `"showcase"` (default), `"centered"` or `"split"` |
| `showcase.heroImageUrl` | Left picture, e.g. `"/domcfg.nsf/login-hero.jpg"` (file resource) or a `data:` URI. Empty, missing or not loading: the gradient is shown, never a broken image |
| `showcase.gradient` | 5 colours of the fallback gradient; `heroOverlay` darkens the picture (0–0.8); `panelWidth` (default `50%`) |
| `showcase.card` | Card on the picture: `show`, `showLogo`, `title` (default `{app}`), `text` |
| `systemStatus` | Optional, `enable: false` by default. `label`, static `text`; or `checkUrl` = a same-site path that answers HTTP 200 when the service is up (`okText` / `downText`) |
| `features.securityNoticeTitle` / `securityNoticeText` | Notice above the form. The title is shown only on HTTPS; on HTTP the box turns amber with `insecureTitle` |
| `form.showSharedComputer`, `form.showRememberMe` | Ticked *Shared or public computer* removes the saved user name and access mode from the browser and disables *Remember me*. *Remember me* stores **only the user name** in the browser (never the password or a session) |
| `accessModes.options` | `{ id, label, url, default }`; `url` is a same-site path such as `/verse` or `/iwaredir.nsf` (iNotes redirector, *verify it exists on your server*). A protected URL the user opened wins until the user picks a mode |
| `sso` | Optional, `enable: false` and no providers by default. To use: `enable: true` and `providers: [{ label, url, icon, color }]` with the real sign-in URL of your Domino OIDC/SAML or IdP (section 9.2); providers without a `url` are never shown. `icon` = `diamond`, `ring`, `key` or `shield` (neutral shapes, no vendor logos). A commented example is in the config |
| `footerLinks` | Optional, empty by default. `{ text, url }`: same-site paths, `https:` or `mailto:` (anything else becomes `#`) |
| `features.showStatusChips` | `false` by default; `true` shows "Sign-in tracking / MFA / CAPTCHA: On/Off" chips under the form. The one-line tracking notice is shown whenever tracking is active |
| `disclaimer` | `enable`, `title`, `text`. **Have the wording approved by your legal / compliance owner** |
| `form.forgotPasswordUrl` | Your password-reset page |

   **Set before go-live:** `forgotPasswordUrl` ships as a `#` placeholder. If you switch on `sso` or `footerLinks`, give every entry a real URL.

   New controls (shared computer, remember me, access mode) have no `name` and are **not posted** to Domino; the form still posts only `Username`, `Password`, `RedirectTo` and the existing CAPTCHA/MFA fields. The tracking part:

```javascript
features: { enableLoginAudit: true, /* ... */ },
loginAudit: {
    enable: true,
    landingUrl: "/domcfg.nsf/LoginLanding?OpenAgent",   // agent in domcfg.nsf (dedicated database: Appendix C)
    defaultNext: "/verse",         // where users land if no target is known
    verifyAgent: true              // ask the agent "&probe" first; while it is missing or failing, sign in untracked
},
debug: { showStatusPanel: false }  // true only while configuring
```

2. Build the deployable copy:

```bash
python3 tools/build_login_page.py
```

   Expected output: `domcfg/DominoEmbeddedForm.html -> domcfg/DominoEmbeddedForm.min.html: … bytes (-34%), node --check OK`.
3. Designer > `domcfg.nsf` > **Design > Forms > New Form**, name for example `LoginFormBranded` (a new name, so a design refresh of `domcfg.nsf` never overwrites it), paste all of `domcfg/DominoEmbeddedForm.min.html`, **Edit > Select All**, **Text > Pass-Thru HTML** (text turns green), save.
4. Sign In Form Mapping (6.0 step 2) and `tell http restart`.
5. **Checkpoint:** private window, open a protected URL: the branded page appears. Below the button it says that sign-ins are recorded (only shown when the agent answered the probe; if it is missing, check the probe URLs in section 1). Sign in; you land on the target and one event is recorded (test 1).

Re-run steps 2–4 after every edit.

**Picture.** Use a JPG of about 1600×1200 px and under 300 KB, imported into `domcfg.nsf` as a file resource (flat name). The page only switches to the picture after it has loaded, so a missing file never shows a broken image.

**Performance.** The page makes no external requests (system font stack), the card blur is used only with `effects.glassMorphism: true`, there is no debug logging, and the `.min.html` build is about 35% smaller than the source (indentation and comments removed, lines never joined).

**Information row.** Below the form the page shows, when tracking is active, a one-line notice that sign-ins are recorded; with `features.showStatusChips: true` also chips for sign-in tracking, MFA and CAPTCHA (On/Off). Text keys: `auditChipTracking`, `auditChipMFA`, `auditChipCaptcha`, `auditChipOn`, `auditChipOff`, `auditInfoText` in each language's `strings` (English is the fallback).

### 6.5 Rollback

| Option | Undo | Then |
|---|---|---|
| A | Point the entry links back to the application (`/verse`) | — |
| B | `data-enable="false"` on the tag, or delete the line | save, `tell http restart` |
| C | Paste the saved original formula back | save, sign, `tell http restart` |
| D | `features.enableLoginAudit = false`, rebuild, re-paste; or point the mapping back to the previous form | `tell http restart` |

Sign-in keeps working in every case; data stays in the host database.

### 6.6 Track sign-out and time spent

Each sign-in event is a session. **Time spent = sign-out time - sign-in time.** A session ends in one of three ways:

| End | When | Signed out / Time spent |
|---|---|---|
| `LOGOUT` | The user signs out through `LogoutLanding` (below) | exact sign-out time; time spent **exact** |
| `NEW_SIGNIN` | The same user signs in again on the same browser (same device key) before the session ended | last activity (heartbeat) if any, otherwise "Not recorded" |
| `EXPIRED` | No sign-out and idle longer than `SESSION_IDLE_MIN` (closed by `PurgeLoginAudit`, shown as expired by the viewer even before that) | last activity (heartbeat) if any, otherwise "Not measured" |

Domino does not tell an application when a web session times out or when a user signs out with Domino's own `?Logout` URL. Only a sign-out that passes through the agent can be recorded exactly.

**Steps**

1. Set `SESSION_IDLE_MIN` in `LoginAuditLib` to the server's web session idle timeout. Find it in the Server document or Internet Site document (*Domino Web Engine* tab, *Idle session timeout*; *verify the location for your configuration*). Recompile and sign (section 4.2).
2. Send sign-out links to the agent instead of to `?Logout`. `LogoutLanding` records the sign-out, then redirects to Domino's logout with the target you choose:

   ```
   https://<SERVER>/domcfg.nsf/LogoutLanding?OpenAgent&next=/
   ```

   `next` must be a same-site path; anything else falls back to `LOGOUT_NEXT`.

   | Entry point | What to do |
   |---|---|
   | Login Activity viewer | Nothing: its **Sign out** button already uses `LogoutLanding` |
   | Portal, intranet or application pages with your own sign-out link | Point the link at the URL above |
   | Pages that include `loginaudit-hook.js` | Nothing: a click on a same-site `?Logout` link is sent through `LogoutLanding` automatically, keeping the link's `RedirectTo`. Switch off with `data-track-logout="false"` |
   | HCL Verse's own sign-out | Verse builds its own logout request; this design does not change it. Those sessions end as `EXPIRED` or `NEW_SIGNIN` (*verify whether your Verse version lets you configure the logout URL*) |

3. (Dedicated database only: other URLs, Appendix C.)
4. **Checkpoint.** Sign in, open the viewer, press **Sign out**: you reach the login page; sign in again and the previous row shows a sign-out time and an exact time spent (test 25).

**Reviewers.** The `(Sessions)` view lists all events with sign-in, sign-out, time spent (minutes) and how the session ended (`OPEN` while it is still running).

**Note.** A sign-out link can be opened by another site (cross-site request). The only effect is that the user is signed out; no data can be read or changed.

## 7. Verse extension

Adds **Login Activity** to the Verse navbar *More* menu. It opens a window with the user's last 5 sign-ins (sign-in, sign-out, time spent), a **This wasn't me** button and a **Sign out** button.

The definition in `verse/applications.json` follows the HCL Verse Extension Documentation ([Extension Points > Add New Links](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/extension-points/) and [Domino Server Deployment](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/domino-server-deployment/)):

| Item | Value | Rule from HCL's documentation |
|---|---|---|
| Application | `name`, `title`, `description`, `extensions`, `services: ["Verse"]` | `name` must be unique; Verse extensions include `"Verse"` in `services` |
| `type` | `com.ibm.action.link` | navbar link extension point |
| `id` | `domino-login-activity` | required; used as the CSS class `navext-<id>` |
| `path` | `com.ibm.navbar.order.96500` | order values 96000-96999 place the link in the *More* menu |
| `title` | `Login Activity` | required; the link text |
| `payload.link` | `https://<SERVER>/<HOST>/LoginActivityViewer.html` | required; absolute URL. HTTPS is this project's rule (Verse runs on HTTPS), not a documented Verse rule |
| `payload.window_features` | `width=1040,height=720,resizable=yes,scrollbars=yes` | optional; HCL links it to the browser's `window.open` features. HCL's own example uses `target=_blank` |

Use the same server name as Verse in the link. The viewer and its agents need the user's Domino session cookie, so with another host name the user would be asked to sign in again (unless multi-server SSO covers both names).

```
Verse navbar > More > "Login Activity"
        +--> https://<SERVER>/domcfg.nsf/LoginActivityViewer.html   (file resource, section 5)
                +- GET  /domcfg.nsf/GetLoginHistory?OpenAgent
                +- POST /domcfg.nsf/Heartbeat?OpenAgent     (every 60 s while open)
                +- POST /domcfg.nsf/NotMe?OpenAgent
                +- Sign out --> /domcfg.nsf/LogoutLanding?OpenAgent&next=/   (opened from Verse: the Verse
                                window is signed out and the Login Activity window closes)
```

### 7.1 Prepare `applications.json`

1. **No existing `applications.json`:** copy `verse/applications.json`, replace `YOUR_DOMINO_SERVER` with `<SERVER>` (and `domcfg.nsf` with your host database if it is a dedicated one).
2. **You already have one** (check the `VOP_Extensibility_*` lines in the server's `notes.ini`): it is a JSON **array**. Add the object from `verse/merge-snippet.json` (after the same replacements) as one more element, with a comma between elements.
3. Validate before copying it to the server. In the repository (checks the HCL rules above and that `merge-snippet.json` matches):

```bash
python3 tools/validate_verse.py
```

   After replacing the placeholder in a copy (folder with both files), also check the host name:

```bash
python3 tools/validate_verse.py --server <SERVER> <FOLDER>
```

   For an existing file with other applications, at least check the JSON syntax:

```bash
python3 -m json.tool applications.json
```

### 7.2 Register it with Verse

Local file provider: copy the file to the server (for example the Domino data directory), then on the server console:

```
set config VOP_Extensibility_Data_Provider_Name=localFileProvider
set config VOP_Extensibility_Applications_Json_FilePath=<PATH_ON_SERVER>/applications.json
tell http restart
```

or HTTP provider (the file is served by a web server or Domino):

```
set config VOP_Extensibility_Data_Provider_Name=httpDataProvider
set config VOP_Extensibility_Applications_Json_URL=https://<SERVER>/verse/applications.json
tell http restart
```

`set config` writes the same lines to `notes.ini`; you can also edit `notes.ini` directly with the server stopped. `localFileProvider` is the default provider. HCL documents that the provider checks `applications.json` for updates periodically, so later edits to the file need no restart (the interval is not documented). Changing the `notes.ini` lines themselves: restart HTTP as shown.

### 7.3 Test

1. Sign in to Verse as a test user, hard-refresh the browser (Ctrl+F5 / Cmd+Shift+R).
2. **More > Login Activity** opens a window (allow pop-ups for `<SERVER>`).
3. Expected: your sign-ins newest first, the current one tagged *This device*, *Signed out* "Still signed in". After 3+ minutes **Refresh** shows *Time spent* "≈ N min / So far" for it.
4. Press **Sign out** in the Login Activity window. Expected: the Verse window goes to the login page and the Login Activity window closes. Sign in again and open Login Activity: the previous row shows the sign-out time and an exact time spent.
5. Then run section 8.

**Time spent.** Exact when the user signs out with the Login Activity **Sign out** button (or another tracked sign-out, section 6.6). Signing out with Verse's own menu is not seen by this design; those sessions end by idle timeout or the next sign-in. While the window is open its heartbeat records the last activity. Verse 3.2.7 documents no always-on background extension point; do not use `modifyOnSend` (it blocks sending if it does not answer within 30 seconds).

**Security.** Only the signed-in user's events are shown (exact canonical-name match). "This wasn't me" and heartbeat calls need a custom request header, and the event must belong to the caller. Stored: login time, IP, User-Agent (browser/OS), access source; no passwords, tokens or cookies. See HCL's [Verse security practices](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/best-security-practices/).

---

## 8. Test plan (testing environment: native Domino auth, no proxy)

Run in order. Use two test users (A, B) and two browsers.

**8.0 Quick flow check.** Open `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` while signed in: you are redirected to `/verse` and a `LoginEvent` appears in `(LoginsByUser)`.

**8.1 Diagnostics first.** Temporarily set `DIAG_MODE = True` in `LoginLanding`, re-save/sign, open the landing URL signed in. Confirm: `Remote_User (raw)` is the user (not blank/Anonymous), `Caller (canonical)` is `CN=.../O=...`, `Remote_Addr` is your client IP, `X-Forwarded-For` is empty. `EffectiveUserName` should show the **signer** — that confirms run-as-signer. Set `DIAG_MODE = False` again, re-sign.

| # | Test | Expected |
|---|---|---|
| 1 | Sign in via the login page as A | Lands on `/verse`; 1 new event for A with your IP, correct browser/OS, `FirstLogin=1`, `NewIP=0`, `NewDevice=0`, server time |
| 2 | Reload landing URL within 15 s | No second event (dedupe) |
| 3 | Sign in as A from a second browser on the same machine | New event, `NewDevice=1`, `NewIP=0` |
| 4 | Sign in as A with a wrong password | **No** event |
| 5 | Open Login Activity in Verse as A | Table shows A's events, newest first; "This device" tag on the current one; no events from B |
| 6 | Same as B | Only B's events |
| 7 | `GetLoginHistory?OpenAgent` while signed out (private window) | `{"ok":false,"reason":"auth","events":[]}` |
| 8 | `LoginLanding?OpenAgent&next=https://evil.example` (signed in) | Redirects to `/verse`, not to the external site. Also try `next=//evil.example` and `next=/%5Cevil` |
| 9 | Heartbeat without header: browser address bar `…/Heartbeat?OpenAgent` | `{"ok":false,"reason":"bad_request"}` |
| 10 | Keep the viewer open 3+ min, Refresh | Current row: *Signed out* "Still signed in / Active now", *Time spent* "≈ N min / So far" |
| 11 | In DevTools run `fetch('/domcfg.nsf/Heartbeat?OpenAgent&end=1',{method:'POST',headers:{'X-Requested-With':'LoginAudit'},credentials:'same-origin'}).then(r=>r.text()).then(console.log)` | `state":"ended"`; after Refresh the row shows a sign-out time and an exact time spent |
| 12 | Press **This wasn't me** on an A event | Event flagged; appears in `(NotMeReports)` with `ReviewStatus=OPEN`; mail sent if `SECURITY_MAILBOX` set |
| 13 | As B, `POST NotMe` with A's event UNID | `{"ok":false,"reason":"not_found"}`; A's event unchanged |
| 14 | `POST NotMe` without the `X-Requested-With` header | `bad_request` |
| 15 | Log in as A where the Person's name differs in case/format | Event stored under the canonical name; history still found |
| 16 | Open the DB views in a browser as B (`/domcfg.nsf/(LoginsByUser)?OpenView`) | B sees **no** documents of A (Readers) |
| 17 | Purge agent with `PURGE_DRY_RUN = True` | Agent log reports counts, deletes nothing. Then set old `LoginTime` on a test doc, set `False`, run: only that doc deleted; an `OPEN` report is kept |
| 18 | Break the view name (rename `(LoginsByUser)`), sign in | User still lands on `/verse`; an `AuditError` doc is written |
| 19 | Many rapid landing requests (e.g. 20 reloads) | No more than one event per 15 s per IP+device |
| 20 | Option A: private window, open `/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` | Domino's configured login form appears; after sign-in you land on `/verse`; one event recorded |
| 21 | Option B: add the hook to a plain test form, open a protected URL (e.g. `/mail/<file>.nsf`) signed out, view source / DevTools | `RedirectTo` = `/domcfg.nsf/LoginLanding?OpenAgent&next=%2Fmail%2F...`; after sign-in you land on the mailbox; one event recorded |
| 22 | Option B with `data-enable="false"` | `RedirectTo` unchanged; no event |
| 23 | Anonymous, private window: `/domcfg.nsf/(LoginsByUser)?OpenView` and `/domcfg.nsf/GetLoginHistory?OpenAgent` | No documents listed; `{"ok":false,"reason":"auth",...}` |
| 24 | Installer `CHECK` on `domcfg.nsf` after install | Title, `-Default-` and `Anonymous` unchanged; tracking elements found |
| 25 | Sign in as A, open the viewer, wait 2 min, press **Sign out**, sign in again | Previous row: sign-out time = when you pressed it, *Time spent* about 2 min, "Exact"; event has `EndReason=LOGOUT`, `DurationSec`, `LogoutTimeUTC` |
| 26 | Signed out, open `/domcfg.nsf/LogoutLanding?OpenAgent&next=https://evil.example` | Redirects to Domino logout with `RedirectTo=/`; no event changed |
| 27 | Sign in as A, close the browser tab (no sign-out), sign in again in the same browser | Previous row: "Ended by a new sign-in"; `EndReason=NEW_SIGNIN` |
| 28 | Sign in as A, do not sign out, wait longer than `SESSION_IDLE_MIN`, run `PurgeLoginAudit` | Agent log: "Sessions: closed N expired session(s)"; row shows "Session expired (no sign-out)"; `EndReason=EXPIRED` |
| 29 | Option B page with a link to `/names.nsf?Logout&RedirectTo=/verse`: click it | The browser goes to `LogoutLanding?OpenAgent&next=%2Fverse`, then you are signed out; sign-out recorded |
| 30 | Signed out and signed in: `/domcfg.nsf/LoginLanding?OpenAgent&probe=1` and `/domcfg.nsf/LogoutLanding?OpenAgent&probe=1` | `{"ok":true,"agent":"..."}`; no event created or ended |
| 31 | Test server only: rename `LoginLanding` (e.g. `LoginLanding_off`), new private window, sign in through the branded page and through a hooked form | You land on the target normally (no 404); no tracking notice under the button; `LoginAuditHook.status().landing` is `false`. Rename back afterwards |

Record the actual results; anything that differs from "Expected" is a defect to fix before production.

Verify on the **server console** after test 1: no agent errors are printed for `LoginLanding`, and the Domino log (`log.nsf` > *Miscellaneous Events*) has no "not allowed to run" messages for `<SERVICE_ID>`.

---

## 9. Production notes

### 9.1 Reverse proxy / WAF — real client IP

- By default Domino exposes the proxy's address in `Remote_Addr`. The code reads `X-Forwarded-For` **only** when `Remote_Addr` is in `TRUSTED_PROXIES`, then takes the right-most address that is not a trusted proxy.
- In `LoginAuditLib`: `Const TRUSTED_PROXIES = "<PROXY_IP_1>,<PROXY_IP_2>"`. Leave empty in testing.
- The proxy must **append** to (or overwrite) `X-Forwarded-For`, and Domino's HTTP port must accept traffic **only from the proxy** (firewall), otherwise anyone could spoof the header.
- Confirm with `DIAG_MODE = True` through the proxy: `Remote_Addr` = proxy IP, `X-Forwarded-For` present, `Client IP (computed)` = the real user.
- The older `$WS*` "connector header" approach: community reports say Domino 12.0.1 changed its behaviour. Do not rely on it; check HCL's current documentation for your version *(verify)*. Domino's IP allow/deny lists have been reported not to see the real client IP behind a proxy *(verify)*.
- Domino's own `HTTP_LOG_ACCESS_XFORWARDED_FOR` setting only affects Domino's access log, not CGI variables.

### 9.2 MFA (TOTP) and OIDC

- **TOTP:** configure Domino MFA on the server (see HCL docs); in the login form set `features.enableMFA = true`, `mfa.enable = true`. Domino enforces MFA; the login form is only the UI. In `LoginAuditLib` set `AUTH_METHOD_LABEL = "Domino password + TOTP"` (a label — the server's policy is authoritative).
- **OIDC / SAML:** these flows normally do **not** go through the custom form, so the landing agent is not called automatically. To record those logins use option A (section 6.1): the post-login start URL must be `/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` (for example the entry link users open, or an IdP/proxy post-login redirect). The agent identifies the user by `Remote_User` as long as the Domino session exists *(verify with your OIDC setup)*. Set `AUTH_METHOD_LABEL` accordingly.

### 9.3 Go-live checklist

- [ ] Tracking design installed in `domcfg.nsf` (DXL installer, section 3, or by hand, Appendix A; dedicated database: Appendix C), recompiled and signed; installer agent deleted from the scratch database; `domcfg.nsf` backed up before the install
- [ ] Login form connected (section 6: A and B or C, or D); `loginaudit-hook.js` and `LoginActivityViewer.html` imported
- [ ] Option D only: `forgotPasswordUrl`, `sso.providers` URLs (or `sso.enable: false`) and `footerLinks` set (they ship as `#`); disclaimer wording approved by legal / compliance; logo and picture imported as file resources
- [ ] Design refresh of `domcfg.nsf` tested on a copy (section 1, *Why domcfg.nsf*); purge agent scheduled on one server only
- [ ] section 8 test plan passed in a staging copy
- [ ] `TRUSTED_PROXIES` set and verified with `DIAG_MODE`; `DIAG_MODE = False`; status panel off
- [ ] `ALERT_ON_NEW_SIGNIN` decision made (mail to the user on new IP/device; needs mail routing) — default `False`
- [ ] `SECURITY_MAILBOX` set to the review mailbox; `LocalDomainAdmins` members know they review `(NotMeReports)`
- [ ] `RETENTION_DAYS` decided (180 = 6 months, 365 = 1 year); **legal/privacy review** of storing IP + User-Agent (personal data in many jurisdictions), user notice, access/erasure process
- [ ] `PurgeLoginAudit` scheduled (Daily 02:00, on the server)
- [ ] `PURGE_DRY_RUN` run once, log reviewed, then set `False` and re-sign
- [ ] Signer ID is a dedicated service ID with the minimum rights above
- [ ] Verse extension deployed and tested (section 7)
- [ ] Rollback understood (section 6.5); data stays in the host database

### 9.4 Known behaviour to explain to users and stakeholders

- Only **successful** web logins are listed; failed attempts are not shown.
- Time spent is exact only for sessions ended with a tracked sign-out (section 6.6). Other sessions end after `SESSION_IDLE_MIN` idle minutes or at the next sign-in; their time spent runs to the last activity seen while the Login Activity page was open, otherwise "Not measured". Signing out with Verse's own button is not tracked.
- Options to measure time spent better, to evaluate later: derive last-activity from the Domino web access log database, or a Verse widget/extension page that stays loaded — Verse 3.2.7 documents no always-on background extension point, and the hidden `modifyOnSend` iframe is not suitable (it blocks sending if it does not answer in 30 s).

---

## 10. Troubleshooting

| Symptom | Likely cause | Verify / fix |
|---|---|---|
| `Error 404 ... Couldn't find design note - LoginLanding` after sign-in | The tracking agents are not in `domcfg.nsf` (installer not run, or run against another database), and the login form sends users to them without a check (option A, C, or a page/hook older than 4.2.2) | Run the installer against `domcfg.nsf` (section 3) and sign (4.2); check the probe URLs (section 1, *What goes where*). Until then switch tracking off: option D `loginAudit.enable = false`, option B `data-enable="false"` |
| Branded page: no "sign-ins are recorded" line, nothing recorded | The page's agent check failed (agent missing, unsigned, or other database path) | Open `/domcfg.nsf/LoginLanding?OpenAgent&probe=1`; fix as in section 1. The result is kept per browser tab: test in a new private window |
| Landing returns the login form HTML | Agent URL not reachable for signed-in user | DB ACL `-Default-` must be Reader or higher |
| Redirect works, no event written | Remote_User blank, or signer lacks access | Run `DIAG_MODE`; check `(AuditErrors)`; signer needs Editor access and membership of `LocalDomainAdmins` (or `EXTRA_READER`) |
| `AuditError`: "View (LoginsByUser) not found" | View name wrong or not created | Appendix A.4 exact name with parentheses |
| History empty but events exist | Events saved under a different canonical name, or Readers excludes user | Compare `UserCanonical` with the DIAG canonical name |
| Newest event not first | View column 2 not sorted descending | Appendix A.4 |
| Heartbeat always `no_session` | IP/device differs from login (e.g. VPN switch, different browser), or gap > 60 min | Expected; time spent then stays "Not measured" |
| Sign out works but no sign-out time is recorded | The sign-out did not go through `LogoutLanding`, or IP/device changed since sign-in, or the session had already ended | Check the link points to `LogoutLanding` (section 6.6); `(AuditErrors)` for agent errors |
| Sign-out link loops back to the login page without signing out | `LOGOUT_URL` changed or `next` points at a login URL | Keep `LOGOUT_URL = "/names.nsf?Logout"`; `next` must be a normal page |
| Every session shows "Session expired" too early | `SESSION_IDLE_MIN` shorter than the server's idle timeout | Set them equal (section 6.6) |
| Everyone shows the proxy IP | `TRUSTED_PROXIES` empty or wrong | section 9.1 |
| Viewer shows "not signed in" | Viewer opened without a session | Sign in to Verse first |
| Installer: "this installer is vX but the project files are vY" | Installer and repository are different versions | Copy `installer/Agent0_Installer_DXL.lss` from the same commit |
| Installer: "contains non-ASCII characters" | A `.lss` file has a non-ASCII character | Keep `.lss` ASCII (`python3 tools/lint_lss.py .`) |
| Installer: `warning ... id 7118/12051` in `installer_*.log` | Compile error in the library; the agents cascade | Fix the first error (the library), re-run with `INSTALL_MODE = "UPDATE"` |
| Installer: `fatalerror ... Unexpected <element>` | DXL breaks the DTD | `python3 tools/validate_dxl.py nsf` names the file and element |
| Installer: error `582 You are not authorized` on forms/views, or "access level Editor ... needs Designer or Manager" | The ID running the installer is below Designer in the database ACL (installers before 3.1.2 could lower it to Editor when `SIGNER_ID` was that same ID) | Make your ID **Manager** in the database ACL (Domino Administrator as a server administrator with full access, or any Manager), or (dedicated database only) delete it and run `NEW`. Use installer 3.1.2+, set `SIGNER_ID` to the service ID, run with `UPDATE` (add `APPLY_ACL = True` to re-apply the ACL). Also check your ID may create/replace databases on the server |
| Installer: ACL setup failed | Message shows why | Delete the database and re-run `NEW`, or `UPDATE` with `APPLY_ACL = True` |
| After an `UPDATE`, constants are back to defaults | `LoginAuditLib` was replaced | Re-apply `TRUSTED_PROXIES`, `SECURITY_MAILBOX`, `RETENTION_DAYS`; recompile; re-sign |
| "Document is not signed" when running an agent | Imported agents are unsigned | Section 4: recompile and sign |
| `?OpenAgent` returns HTTP 500 | Agent unsigned, or its trigger is an event other than *Action menu selection* | Section 4.2 (re-sign); if it persists, trigger *On schedule > Never* (section 4 note) |
| No "Login Activity" in Verse More menu | `applications.json` not loaded, or invalid | Section 7: `python3 tools/validate_verse.py`; check the `notes.ini` provider lines and path, restart HTTP, hard-refresh Verse |
| "Login Activity" appears on the navbar instead of in *More* | `path` order outside 96000-96999 | Keep `com.ibm.navbar.order.96500` |
| Login Activity window asks to sign in although Verse is open | Link uses another host name than Verse (no shared session cookie) | Use the Verse host name in `payload.link` (section 7) |
| Viewer **Sign out** leaves Verse signed in on screen | Window was not opened from Verse (no opener), or the browser blocked access to it | Expected fallback: the Login Activity window itself signs out; the Domino session is ended either way, Verse asks to sign in on its next request |
| Viewer window blank / 404 | File resource missing or wrong database | URL must be `/<HOST>/LoginActivityViewer.html` (section 5) |
| Option A: login form loops or the agent never records | `&Login` not honoured on `?OpenAgent` in your version, or Anonymous cannot run the agent | Run `DIAG_MODE` (shows the self login URL); use option B/C; for a dedicated database keep `Anonymous = No Access` so Domino prompts by itself |
| Option B: `RedirectTo` not rewritten | Script not loaded (404 / not Pass-Thru), or the form does not post to `?Login` and has no password field | Open `/domcfg.nsf/loginaudit-hook.js` signed out; in DevTools `LoginAuditHook.enabled`; `LoginAuditHook.apply(document.forms[0])` |
| Users always land on `/verse` instead of the page they asked for | The form gives no target and the address is a `?Login` URL | Expected fallback (`DEFAULT_NEXT`); with option B the protected URL is used automatically |
| Installer: "domcfg.nsf is never created by this installer" | `INSTALL_MODE = "NEW"` with `TARGET_FILE = "domcfg.nsf"` | Use `UPDATE`; create `domcfg.nsf` from DOMCFG5.NTF first if it does not exist |
| Installer: "WARNING: -Default- must be at least Reader" / "Anonymous must be at least Reader" | Host ACL too strict | Raise the entry in the host ACL (the installer never changes these two in `domcfg.nsf`) |
| Viewer: "history is temporarily unavailable" | Agent error | Check the `(AuditErrors)` view |
| Viewer: pop-up blocked | Browser setting | Allow pop-ups for the Domino server |

---

## Appendix A. Manual installation into `domcfg.nsf` (without the installer)

Use this **instead of** section 3 when you cannot or do not want to run the installer. The result is the same design in `domcfg.nsf`. Do not do both: the installer replaces same-named elements. Work on a non-production server first and back up `domcfg.nsf` (copy or new replica on your workstation).

You need: Domino Designer (same major version as the server, or newer), Manager access to `domcfg.nsf` (or Designer access plus someone who can change the ACL), the repository on your workstation (`<REPO_FOLDER>`), and `<SERVICE_ID>` to sign at the end. Time: about 45 minutes.

| Step | Creates | Count |
|---|---|---|
| A.1 | ACL entries | 2 |
| A.2 | Script library `LoginAuditLib` | 1 |
| A.3 | Agents | 6 |
| A.4 | Views | 4 |
| A.5 | Forms (optional) | 0 or 2 |
| A.6 | Sign, schedule, file resources, check | — |

### A.1 ACL of `domcfg.nsf`

1. Notes client (or Domino Administrator) > open `domcfg.nsf` on `<SERVER>` > **File > Application > Access Control**.
2. **Add** `<SERVICE_ID>`: User type *Person*, Access **Editor**, tick **Create documents** and **Delete documents**.
3. **Add** `LocalDomainAdmins` (must equal `READER_ADMIN_GROUP` in the library) if not present: Access **Editor** (or keep a higher level it already has).
4. Check, do **not** lower: `-Default-` at least **Reader**, `Anonymous` at least **Reader** (the login form and the hook must load before sign-in). Event documents are protected by their own `Readers` field.
5. OK. (On a server with *Enforce a consistent Access Control List* the change replicates to all replicas.)

### A.2 Script library `LoginAuditLib`

1. Domino Designer > **File > Open > Lotus Notes Application** (or the Applications navigator > *Add/Open*) > server `<SERVER>`, file `domcfg.nsf`.
2. **Code > Script Libraries** (older Designer: *Shared Code > Script Libraries*) > **New LotusScript Library**.
3. Open `<REPO_FOLDER>/nsf/ScriptLibraries/LoginAuditLib.lss` in a text editor, select all, copy.
4. In the Designer script editor click into the empty library and paste. Designer 9 and later show a library as one continuous text and place `Option ...` lines in *(Options)*, `Const` / `Dim` / `Type` lines in *(Declarations)* and each `Sub` / `Function` in its own entry *(verify on your Designer version)*. If your Designer keeps everything in one place instead, paste the parts as described in section 3.3 step 3 (table). Alternatively use **File > Import** in the script editor with the `.lss` file *(verify the menu on your version)*.
5. Edit the constants at the top (section 4.1: `DEFAULT_NEXT`, `RETENTION_DAYS`, `TRUSTED_PROXIES`, `SECURITY_MAILBOX`, `SESSION_IDLE_MIN`, …).
6. **File > Save**, name the library exactly **`LoginAuditLib`** (the agents load it with `Use "LoginAuditLib"`). Designer compiles on save; the *Problems* panel must stay empty.

### A.3 Agents (6)

Create each agent the same way. Name them exactly as in the table; the login page, the hook, the viewer and Verse call them by these names.

| Agent name (exact) | Source file | Called by |
|---|---|---|
| `LoginLanding` | `nsf/Agents/LoginLanding.lss` | browser after sign-in |
| `LogoutLanding` | `nsf/Agents/LogoutLanding.lss` | sign-out links, viewer **Sign out** |
| `GetLoginHistory` | `nsf/Agents/GetLoginHistory.lss` | Login Activity viewer |
| `Heartbeat` | `nsf/Agents/Heartbeat.lss` | Login Activity viewer |
| `NotMe` | `nsf/Agents/NotMe.lss` | viewer button *This wasn't me* |
| `PurgeLoginAudit` | `nsf/Agents/PurgeLoginAudit.lss` | schedule (A.6) |

For each one:

1. **Code > Agents** (older: *Shared Code > Agents*) > **New Agent**: Name as in the table, Type **LotusScript**. OK.
2. Agent properties (Designer: the *Properties* view, or double-click the agent's name bar):
   - *Basics*: Trigger **On event**, **Action menu selection**; Target **None**. (For `PurgeLoginAudit` you set the schedule in A.6.)
   - *Security*: **Run as web user unticked**; *Run on behalf of* empty; *Set runtime security level* **1. Do not allow restricted operations** (the agents use only standard Notes classes; raise only if testing shows a restricted-operation error) *(verify the labels on your version)*.
   - Leave *Hide from …* and *Allow user activation* as they are.
3. Paste the whole `.lss` file into the script editor as in A.2 step 4. The file's first code lines must land in *(Options)* (`Option Public`, `Option Declare`, `Use "LoginAuditLib"`) and `Sub Initialize` in **Initialize**.
4. `LoginLanding` only: in *(Declarations)* check `FORCE_LOGIN = True` (option A) and `DIAG_MODE = False`. `PurgeLoginAudit` only: keep `PURGE_DRY_RUN = True` for now.
5. **File > Save**. The *Problems* panel must stay empty. A `Use "LoginAuditLib"` error means the library is missing or named differently (A.2 step 6).

> Agent trigger: *Action menu selection* + target None answers `?OpenAgent` from a browser. If testing gives HTTP 500 on `?OpenAgent`, set the trigger to **On schedule > Never**, save and sign again. Other event triggers make `?OpenAgent` fail.

### A.4 Views (4)

Hidden views: the names include the parentheses. For each view: **Design > Views** > **New View**: *View name* as below, *Copy style from* **-Blank-**, *Selection conditions*: **By formula**, paste the formula, **Save and Customize**. Then set the columns: double-click the column header (or **Create > Append New Column**), *Display*: **Formula** and paste the formula; set the sort on the *Sorting* tab of the column properties. Delete the default `#` column. Save.

**`(LoginsByUser)`** (required by every agent; columns 1 and 2 must be exactly like this):

Selection: `SELECT Form = "LoginEvent"`

| Col | Title | Formula | Sort |
|---|---|---|---|
| 1 | User | `UserCanonical` | **Ascending** |
| 2 | Login | `LoginTime` | **Descending** |
| 3 | IP | `IP` | none |

**`(Sessions)`** (reviewers: sign-in, sign-out, time spent):

Selection: `SELECT Form = "LoginEvent"`

| Col | Title | Formula | Sort |
|---|---|---|---|
| 1 | Signed in | `LoginTime` | **Descending** |
| 2 | User | `UserCommon` | none |
| 3 | Signed out | `EndTime` | none |
| 4 | Minutes | `@If(@IsAvailable(DurationSec); @Round(DurationSec / 60); "")` | none |
| 5 | Ended | `@If(EndReason = ""; "OPEN"; EndReason)` | none |
| 6 | IP | `IP` | none |
| 7 | Browser | `Browser + " / " + OS` | none |

**`(NotMeReports)`** (reviewers):

Selection: `SELECT Form = "LoginEvent" & NotMeFlag = "1"`

| Col | Title | Formula | Sort |
|---|---|---|---|
| 1 | Status | `ReviewStatus` | none |
| 2 | User | `UserCanonical` | none |
| 3 | Login | `LoginTime` | **Descending** |
| 4 | IP | `IP` | none |

**`(AuditErrors)`** (agent errors):

Selection: `SELECT Form = "AuditError"`

| Col | Title | Formula | Sort |
|---|---|---|---|
| 1 | When | `ErrWhen` | **Descending** |
| 2 | Agent | `Agent` | none |
| 3 | Error | `ErrNum` | none |
| 4 | Message | `ErrMsg` | none |

Optional for all four: view properties > *Security* (key tab): restrict readers of the view to `LocalDomainAdmins` and `<SERVICE_ID>`. Documents are protected by their `Readers` field either way.

### A.5 Forms (optional)

The agents write all items themselves; the forms only let reviewers open a document in the Notes client (for example to set `ReviewStatus` to `CLOSED`). Skip this step if you do not need that.

**Design > Forms > New Form**, name **`LoginEvent`**; add one field per item (**Create > Field**), all *Editable*:

| Field type | Fields |
|---|---|
| Text | `UserCanonical`, `UserCommon`, `LoginTimeUTC`, `IP`, `RemoteAddr`, `ForwardedFor`, `UserAgent`, `Browser`, `OS`, `DeviceType`, `DeviceKey`, `AccessSource`, `AuthMethod`, `FirstLogin`, `NewIP`, `NewDevice`, `EndReason`, `LogoutTimeUTC`, `NotMeFlag`, `ReviewStatus` |
| Date/Time | `LoginTime`, `LastSeen`, `EndTime`, `NotMeTime` |
| Number | `Heartbeats`, `DurationSec` |
| **Readers** | `Readers` |
| Text, *Computed when composed*, formula `"LoginEvent"` | `Form` |

Save. Form **`AuditError`**: Date/Time `ErrWhen`; Text `Agent`, `ErrMsg`; Number `ErrNum`, `ErrLine`; Readers `Readers`; Text computed when composed `Form` = `"AuditError"`. Save.

### A.6 Finish and check

1. **Sign:** select the library, the 6 agents, the 4 views (and the forms) in Designer (Ctrl+click) > right-click > **Sign** with `<SERVICE_ID>` (section 4.2). Do **not** sign the whole `domcfg.nsf`.
2. **Schedule the purge agent** (section 4.3), allow the signer on the server (section 4.4), `tell http restart`.
3. **File resources** `LoginActivityViewer.html` and `loginaudit-hook.js` (section 5).
4. **Check** in a browser (signed out, private window):
   - `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&probe=1` → `{"ok":true,"agent":"LoginLanding"}`
   - `https://<SERVER>/domcfg.nsf/LogoutLanding?OpenAgent&probe=1` → `{"ok":true,"agent":"LogoutLanding"}`
   - `https://<SERVER>/domcfg.nsf/GetLoginHistory?OpenAgent` → `{"ok":false,"reason":"auth",...}`
   - 404 "Couldn't find design note" = name wrong or saved in another database; 500 = not signed or signer not allowed (section 4).
5. Continue with section 6 (connect the login form).

## Appendix B. DXL reference

`nsf/MANIFEST.txt` is the single list of what is imported (`F` form, `V` view, `L` library, `A` agent; paths relative to `nsf/`; library order matters). To change the design, edit these files and run the installer in `UPDATE` mode.

| File | Defines |
|---|---|
| `nsf/Forms/LoginEvent.form` | 28 fields: `UserCanonical`, `UserCommon`, `LoginTime` (date/time, server), `LoginTimeUTC`, `IP`, `RemoteAddr`, `ForwardedFor`, `UserAgent`, `Browser`, `OS`, `DeviceType`, `DeviceKey`, `AccessSource`, `AuthMethod`, `FirstLogin`, `NewIP`, `NewDevice`, `Heartbeats` (number), `LastSeen`, `EndTime`, `EndReason` (`LOGOUT`, `NEW_SIGNIN`, `EXPIRED`), `LogoutTimeUTC`, `DurationSec` (number, seconds), `NotMeFlag`, `NotMeTime`, `ReviewStatus`, `Form`, `Readers` (readers) |
| `nsf/Forms/AuditError.form` | `ErrWhen`, `Agent`, `ErrNum`, `ErrLine`, `ErrMsg`, `Form`, `Readers` |
| `nsf/Views/LoginsByUser.view` | `(LoginsByUser)`: `UserCanonical` ascending, `LoginTime` descending, `IP` |
| `nsf/Views/NotMeReports.view` | `(NotMeReports)` |
| `nsf/Views/AuditErrors.view` | `(AuditErrors)`, newest first |
| `nsf/Views/Sessions.view` | `(Sessions)`: sign-in, sign-out, minutes, end reason |
| `nsf/ScriptLibraries/*.lss`, `nsf/Agents/*.lss` | the installer splits each file into options, declarations and one code element per `Sub`/`Function`; `Sub`/`Function`/`End` lines must start in column 1 and files must be ASCII |

Rules checked by `tools/validate_dxl.py`: `<run>` holds plain text only; no whitespace between tags inside `par`, `field`, `code`, `column`; field types `text`, `number`, `datetime`, `names`, `keyword`, `richtext`, `readers`; a view is its `selection` code followed by columns. The importer uses *replace else create* for design and **ignores documents and ACL**.

Run before every release: `python3 tools/lint_lss.py .`, `python3 tools/validate_dxl.py nsf` and `python3 tools/validate_verse.py`. Release: `bash tools/bump-version.sh X.Y.Z`, add the entry to `CHANGELOG.md`, `bash tools/github-sync.sh -m "release: vX.Y.Z"`.

## Appendix C. Optional: dedicated database `loginaudit.nsf` instead of `domcfg.nsf`

Use a dedicated database only if login events must not replicate with `domcfg.nsf` or your change process does not allow new design elements in `domcfg.nsf`. Everything in this guide applies, with these differences.

### C.1 Create and install

- **Installer:** `TARGET_FILE = "loginaudit.nsf"` (or `"apps\loginaudit.nsf"`), `TARGET_TITLE = "Login Audit"`, first run `INSTALL_MODE = "NEW"` (creates the database), later `UPDATE`. `APPLY_ACL = True` re-applies the ACL in `UPDATE` mode.
- **By hand:** Domino Administrator > **File > Application > New**, server `<SERVER>`, title `Login Audit`, file `loginaudit.nsf`, template **-Blank-**. Then Appendix A from A.2 on, with `loginaudit.nsf` in place of `domcfg.nsf`.
- **ACL** (the installer sets it for `NEW`; by hand set it yourself): `-Default-` **Reader**, `Anonymous` **No Access** (Domino then prompts for sign-in by itself), `LocalDomainServers` **Manager**, `LocalDomainAdmins` **Editor**, `<SERVICE_ID>` **Editor** with *Create documents* and *Delete documents*, your admin ID **Manager**. No roles.
- **Database properties:** **File > Application > Properties** > *Advanced*: tick *Don't maintain unread marks*.

### C.2 Where files go

| Item | Dedicated database |
|---|---|
| Library, agents, views, forms | `loginaudit.nsf` |
| `LoginActivityViewer.html` | `loginaudit.nsf` (next to the agents) |
| `loginaudit-hook.js`, branded page, logo, picture | **still `domcfg.nsf`** (Anonymous must read them before sign-in) |

### C.3 URLs to change

| Where | Value |
|---|---|
| Option A entry URL | `/loginaudit.nsf/LoginLanding?OpenAgent&next=/verse` |
| Hook tag (option B) | `<script src="/domcfg.nsf/loginaudit-hook.js" data-landing="/loginaudit.nsf/LoginLanding?OpenAgent" data-logout="/loginaudit.nsf/LogoutLanding?OpenAgent" defer></script>` |
| Option C formula | `/loginaudit.nsf/LoginLanding?OpenAgent` in place of `/domcfg.nsf/...` |
| Branded page (option D) | `loginAudit.landingUrl: "/loginaudit.nsf/LoginLanding?OpenAgent"` |
| Sign-out links (6.6) | `/loginaudit.nsf/LogoutLanding?OpenAgent&next=/` |
| Verse `payload.link` | `https://<SERVER>/loginaudit.nsf/LoginActivityViewer.html` |
| Probe check | `/loginaudit.nsf/LoginLanding?OpenAgent&probe=1`, `/loginaudit.nsf/LogoutLanding?OpenAgent&probe=1` |

### C.4 Coming from 3.x (`loginaudit.nsf`)

- **Keep `loginaudit.nsf`:** installer `TARGET_FILE = "loginaudit.nsf"`, `UPDATE`; keep the URLs in C.3; import `loginaudit-hook.js` into `domcfg.nsf`.
- **Move to `domcfg.nsf`:** install into `domcfg.nsf` (section 3 or Appendix A), switch all URLs to `/domcfg.nsf/...`, set `loginaudit.nsf` to read-only for its history (events are not migrated) and stop its purge agent once its retention has passed.

