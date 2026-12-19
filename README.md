# HCL Domino Login Tracking + Login Activity (HCL Verse)

**Version:** 4.3.0  
**Last Updated:** 2026-12-18  
**Targets:** HCL Domino 12.0.1+ / 14.x, HCL Verse on-premises 3.2.x (developed against 3.2.7)

A **server-side login audit that works with any Domino login form**, kept in **its own database, `loginaudit.nsf`**. The system database `domcfg.nsf` only holds the login form and its Sign In Form Mapping, so a design refresh of `domcfg.nsf` cannot remove the tracking. Users see their last 5 successful logins (IP, sign-in and sign-out time, time spent, access source, new-IP / new-device flags) in an HCL Verse "Login Activity" window and can report a sign-in as "This wasn't me".

Connect a login form in one of four ways: **A** an entry URL through the `LoginLanding` agent (no form change), **B** one `<script>` line (`domcfg/loginaudit-hook.js`) in any login form, **C** a `RedirectTo` field formula, **D** the optional branded page (`domcfg/DominoEmbeddedForm.min.html`): picture-or-gradient showcase layout, company logo only, configurable app name, access mode and disclaimer (SSO buttons, system status and footer links optional), fits laptop screens without scrolling, works air-gapped (no web fonts, CDN or external images). The page and the hook check that the tracking agent exists before using it, so sign-in never ends on an error page.

Sign-out is recorded when users sign out through the `LogoutLanding` agent (viewer button, your own links, or `?Logout` links on pages with the hook); time spent is then exact. Other sessions end after an idle timeout or at the next sign-in. Screenshots: [docs/screenshots](docs/screenshots).

> Status: written and statically checked, **not yet run on a Domino server**. Follow the test plan in the Deployment guide before production.

## Documentation

**[Deployment.md](Deployment.md)** (also as **[Deployment.html](Deployment.html)**) is the only guide: overview, installer, configuration, login page, Verse, test plan, production notes, troubleshooting. History: [CHANGELOG.md](CHANGELOG.md).

## Layout

```
nsf/          the tracking design that goes into loginaudit.nsf
              MANIFEST.txt, Forms/, Views/ (DXL), ScriptLibraries/, Agents/ (.lss), WebContent/ (viewer page)
installer/    Agent0_Installer_DXL.lss  - run once in a Notes client; creates loginaudit.nsf and imports nsf/ into it
domcfg/       loginaudit-hook.js        - generic hook for ANY login form (file resource in loginaudit.nsf)
              DominoEmbeddedForm.html   - branded login page (source), the form that goes into domcfg.nsf; .min.html = build to paste
verse/        applications.json, merge-snippet.json - Verse "Login Activity" menu entry
tools/        bump-version.sh, lint_lss.py, validate_dxl.py, validate_verse.py, build_docs.py, build_login_page.py, github-sync.sh
archive/      EVALUATION.md - review that led to this design
```

## Quick start

Follow **[Deployment.md](Deployment.md)**, *Part 1. Install on a new server*: Steps 0 to 13, one path. The installer agent builds `loginaudit.nsf` by DXL import; no design element is created by hand.

| Steps | What |
|---|---|
| 0 | Checklist and your values (session authentication, `domcfg.nsf`, signing ID, rights) |
| 1-2 | Copy the package to your PC; let the signing ID run agents (server document) |
| 3-5 | Create the installer agent in a local scratch database, run `CHECK`, then `NEW`: creates `loginaudit.nsf` with its access control and imports forms, views, library, agents and the two file resources |
| 6-7 | Your settings in `LoginAuditLib`; schedule the clean-up agent and sign with the signing ID |
| 8-9 | Restart HTTP; check five addresses answer |
| 10 | Branded login form in `domcfg.nsf` and its Sign In Form Mapping (the only change to `domcfg.nsf`) |
| 11 | **More > Login Activity** in HCL Verse |
| 12-13 | Test; go live |

Manual installation without the installer, your own login form instead of the branded page, SSO buttons, proxy, e-mail alerts, everything in `domcfg.nsf` and moving from 4.2.x are in *Part 2. Additional capabilities*. Settings, the full test plan, troubleshooting, upgrade and uninstall are in *Part 3. Reference*.

## Maintaining

```bash
python3 tools/lint_lss.py .            # LotusScript checks
python3 tools/validate_dxl.py nsf      # DXL structure checks
python3 tools/validate_verse.py        # Verse extension JSON checks
bash tools/bump-version.sh X.Y.Z       # version everywhere + rebuilds Deployment.html
python3 tools/build_docs.py            # Deployment.md -> Deployment.html
python3 tools/build_login_page.py      # DominoEmbeddedForm.html -> .min.html
bash tools/github-sync.sh -m "msg"     # commit, rebase, push
```

### Releasing a new version

1. **Choose the number** ([Semantic Versioning](https://semver.org); the current one is in `VERSION`): bug fix `4.3.0` → `4.3.1`, backwards-compatible feature → `4.4.0`, breaking change → `5.0.0`.
2. **Bump it everywhere:** `bash tools/bump-version.sh X.Y.Z`. It updates `VERSION`; the `Version :` header of every `nsf/ScriptLibraries/*.lss` and `nsf/Agents/*.lss`; `INSTALLER_VERSION` in the installer; the version in `LoginActivityViewer.html`, `DominoEmbeddedForm.html` (`version`, `versionDate`, footer) and `loginaudit-hook.js`; the **Version** / **Last Updated** lines of `README.md` and `Deployment.md`; and it rebuilds `DominoEmbeddedForm.min.html` and `Deployment.html`.
3. **Changelog and checks:** add a `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md` (move the *Unreleased* items into it), then run `lint_lss.py`, `validate_dxl.py` and `validate_verse.py` (above).
4. **Re-deploy what changed** (Deployment.md R5): installer agent with `INSTALL_MODE = "UPDATE"` for the library, agents, views, forms and the two file resources; your settings back into `LoginAuditLib`; sign (Step 7); login page pasted again if it changed (Step 10c); Verse `applications.json` only if `verse/` changed (Step 11); `tell http restart`.
5. **Commit and push:** `bash tools/github-sync.sh -m "release: vX.Y.Z"`.
