#!/usr/bin/env python3
"""Check verse/applications.json and verse/merge-snippet.json against the HCL Verse
extension rules for the Login Activity link (com.ibm.action.link).

Rules come from the HCL Verse Extension Documentation:
  - application object: name (unique), title, description, extensions[], services[] with "Verse"
    (docs/domino-server-deployment)
  - com.ibm.action.link required: id, type, path, title, link; link is absolute and sits in
    "payload" in HCL's examples; path is com.ibm.navbar.order.<n>; 96000-96999 = More menu
    (docs/extension-points, "Add New Links")
Project rules: link must be https, end in /LoginActivityViewer.html, and merge-snippet.json
must equal the single element of applications.json.

Usage: python3 tools/validate_verse.py [--server HOST] [verse_dir]
  --server HOST  also require that the link host equals HOST (after you replaced the placeholder)
Exit code 0 = OK, 1 = problems found.
"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

PLACEHOLDER = "YOUR_DOMINO_SERVER"


def check_app(app, where, errors, server):
    for key in ("name", "title", "description"):
        if not isinstance(app.get(key), str) or not app[key].strip():
            errors.append(f"{where}: application '{key}' missing or empty")
    if "Verse" not in (app.get("services") or []):
        errors.append(f"{where}: services must contain \"Verse\"")
    exts = app.get("extensions")
    if not isinstance(exts, list) or not exts:
        errors.append(f"{where}: extensions must be a non-empty array")
        return
    ids = set()
    for i, ext in enumerate(exts):
        w = f"{where}: extensions[{i}]"
        if ext.get("type") != "com.ibm.action.link":
            continue
        for key in ("id", "type", "path", "title"):
            if not isinstance(ext.get(key), str) or not ext[key].strip():
                errors.append(f"{w}: required '{key}' missing")
        if ext.get("id") in ids:
            errors.append(f"{w}: duplicate id {ext.get('id')}")
        ids.add(ext.get("id"))
        m = re.fullmatch(r"com\.ibm\.navbar\.order\.(\d+)", ext.get("path", ""))
        if not m:
            errors.append(f"{w}: path must be com.ibm.navbar.order.<number>")
        elif not 96000 <= int(m.group(1)) <= 96999:
            errors.append(f"{w}: order {m.group(1)} is outside 96000-96999 (the More menu)")
        payload = ext.get("payload") or {}
        link = payload.get("link") or ext.get("link")
        if "link" in ext and "link" not in payload:
            errors.append(f"{w}: put 'link' inside 'payload' (as in HCL's examples)")
        if not link:
            errors.append(f"{w}: payload.link missing")
            continue
        u = urlparse(link)
        if u.scheme != "https" or not u.netloc:
            errors.append(f"{w}: link must be an absolute https URL: {link}")
        if not u.path.endswith("/LoginActivityViewer.html"):
            errors.append(f"{w}: link should point to <host db>/LoginActivityViewer.html: {link}")
        if server is not None:
            if u.hostname != server.lower():
                errors.append(f"{w}: link host {u.hostname} is not {server}")
        wf = payload.get("window_features", "")
        if wf and not isinstance(wf, str):
            errors.append(f"{w}: window_features must be a string")


def main(argv):
    server = None
    args = list(argv)
    if "--server" in args:
        i = args.index("--server")
        server = args[i + 1]
        del args[i:i + 2]
    root = Path(args[0]) if args else Path(__file__).resolve().parent.parent / "verse"
    errors = []
    try:
        apps = json.loads((root / "applications.json").read_text(encoding="utf-8"))
        snippet = json.loads((root / "merge-snippet.json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(f"ERROR: {e}")
        return 1
    if not isinstance(apps, list):
        errors.append("applications.json: must be a JSON array")
        apps = [apps]
    names = [a.get("name") for a in apps]
    if len(names) != len(set(names)):
        errors.append("applications.json: application names must be unique")
    for i, app in enumerate(apps):
        check_app(app, f"applications.json[{i}]", errors, server)
    if not isinstance(snippet, dict):
        errors.append("merge-snippet.json: must be one JSON object (an application)")
    else:
        check_app(snippet, "merge-snippet.json", errors, server)
        if len(apps) == 1 and apps[0] != snippet:
            errors.append("merge-snippet.json differs from applications.json[0]")
    if server is None and PLACEHOLDER not in json.dumps(apps):
        print(f"note: placeholder {PLACEHOLDER} not found; pass --server <host> to check the host")
    for e in errors:
        print("ERROR:", e)
    if errors:
        return 1
    print(f"Verse extension JSON OK: {len(apps)} application(s)" + (f", host {server}" if server else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
