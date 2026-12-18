# HCL Domino Login Tracking + Login Activity (HCL Verse)

**Version:** 4.2.2  
**Last Updated:** 2026-12-18  
**Targets:** HCL Domino 12.0.1+ / 14.x, HCL Verse on-premises 3.2.x (developed against 3.2.7)

A **server-side login audit that works with any Domino login form**, installed into **`domcfg.nsf`** (no extra database, no custom page required; a dedicated `loginaudit.nsf` is optional, Deployment.md Appendix C). Users see their last 5 successful logins (IP, sign-in and sign-out time, time spent, access source, new-IP / new-device flags) in an HCL Verse "Login Activity" window and can report a sign-in as "This wasn't me".

Connect a login form in one of four ways: **A** an entry URL through the `LoginLanding` agent (no form change), **B** one `<script>` line (`domcfg/loginaudit-hook.js`) in any login form, **C** a `RedirectTo` field formula, **D** the optional branded page (`domcfg/DominoEmbeddedForm.min.html`): picture-or-gradient showcase layout, company logo only, configurable app name, access mode and disclaimer (SSO buttons, system status and footer links optional), fits laptop screens without scrolling, works air-gapped (no web fonts, CDN or external images). The page and the hook check that the tracking agent exists before using it, so sign-in never ends on an error page.

Sign-out is recorded when users sign out through the `LogoutLanding` agent (viewer button, your own links, or `?Logout` links on pages with the hook); time spent is then exact. Other sessions end after an idle timeout or at the next sign-in. Screenshots: [docs/screenshots](docs/screenshots).

> Status: written and statically checked, **not yet run on a Domino server**. Follow the test plan in the Deployment guide before production.

## Documentation

**[Deployment.md](Deployment.md)** (also as **[Deployment.html](Deployment.html)**) is the only guide: overview, installer, configuration, login page, Verse, test plan, production notes, troubleshooting. History: [CHANGELOG.md](CHANGELOG.md).

## Layout

```
nsf/          the tracking design that goes into the host database (domcfg.nsf by default)
              MANIFEST.txt, Forms/, Views/ (DXL), ScriptLibraries/, Agents/ (.lss), WebContent/ (viewer page)
installer/    Agent0_Installer_DXL.lss  - run once in a Notes client; imports nsf/ into the host database
domcfg/       loginaudit-hook.js        - generic hook for ANY login form (file resource in domcfg.nsf)
              DominoEmbeddedForm.html   - optional branded login page (source); .min.html = build to paste
verse/        applications.json, merge-snippet.json - Verse "Login Activity" menu entry
tools/        bump-version.sh, lint_lss.py, validate_dxl.py, validate_verse.py, build_docs.py, build_login_page.py, github-sync.sh
archive/      EVALUATION.md - review that led to this design
```

## Quick start

Where each file goes: Deployment.md section 1, *What goes where*. Everything goes into `domcfg.nsf` except the installer (local scratch database) and `applications.json` (server disk).

1. Install the design into `domcfg.nsf`: run the installer (`CHECK`, then `UPDATE`) - Deployment.md section 3 - **or create it by hand** step by step - Appendix A. Check `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&probe=1` answers `{"ok":true,...}` before you change a login form.
2. Set the constants, recompile and sign the tracking elements, schedule the purge agent - section 4.
3. Import `LoginActivityViewer.html` and `loginaudit-hook.js` as file resources - section 5.
4. Connect your login form (option A, B, C or D) and route sign-out links through `LogoutLanding` - section 6.
5. Register the Verse extension - section 7.
6. Run the test plan - section 8; production notes - section 9.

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
