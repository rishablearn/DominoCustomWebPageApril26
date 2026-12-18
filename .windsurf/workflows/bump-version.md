---
description: bump project version across all files
---

## Bump Version

Run this workflow whenever the project version needs to increase (bug fix, feature, or release).

### Step 1 — Decide the new version

Follow [Semantic Versioning](https://semver.org):

| Change type | Example |
|-------------|---------|
| Bug fix / patch | `2.5.0` → `2.5.1` |
| New feature (backwards-compatible) | `2.5.x` → `2.6.0` |
| Breaking change | `2.x.x` → `3.0.0` |

The current version is always in the `VERSION` file at the project root.

### Step 2 — Run the bump script

```bash
chmod +x tools/bump-version.sh
./tools/bump-version.sh NEW_VERSION
```

Example:
```bash
./tools/bump-version.sh 3.2.0
```

The script updates **all** of the following in one shot:

| File | What changes |
|------|-------------|
| `VERSION` | New version number |
| `domcfg/DominoEmbeddedForm.html` | `CONFIG.version`, `CONFIG.versionDate`, footer `<span id="versionNumber">` |
| `nsf/ScriptLibraries/*.lss`, `nsf/Agents/*.lss` | `Version  :` header line |
| `installer/Agent0_Installer_DXL.lss` | `INSTALLER_VERSION` |
| `nsf/WebContent/LoginActivityViewer.html` | Header comment version |
| `domcfg/loginaudit-hook.js` | Header and `LoginAuditHook.version` |
| `domcfg/DominoEmbeddedForm.min.html` | Rebuilt from the source page |
| `README.md`, `Deployment.md` | **Version:** and **Last Updated:** lines |
| `Deployment.html` | Rebuilt from `Deployment.md` |

### Step 3 — Add a changelog entry

In `CHANGELOG.md`, add a `## [X.Y.Z] - YYYY-MM-DD` section under `[Unreleased]`, then run `python3 tools/lint_lss.py .`, `python3 tools/validate_dxl.py nsf` and `python3 tools/validate_verse.py`.

### Step 4 — Re-deploy what changed

1. Design (forms, views, library, agents): re-run the installer in `UPDATE` mode against `loginaudit.nsf`, re-apply the library constants, recompile and sign (`Deployment.md` R5 and Step 8).
2. File resources: re-import `LoginActivityViewer.html` and `loginaudit-hook.js` into `loginaudit.nsf` if they changed (Deployment.md Step 11, Part 2 A.1).
3. Branded page (option D) only: open the login form in Designer, replace its content with `domcfg/DominoEmbeddedForm.min.html`, mark it **Text → Pass-Thru HTML**, save (Deployment.md Step 12c).
4. Verse: only if `verse/applications.json` changed, merge it into the server's file (Deployment.md Step 13).
5. `tell http restart`.

### Step 5 — Commit

```bash
tools/github-sync.sh -m "release: vX.Y.Z"
```
