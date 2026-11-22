#!/usr/bin/env python3
"""Build the deployable (smaller) login page from the readable source.

Usage: python3 tools/build_login_page.py [SOURCE.html ...]
       default source: domcfg/DominoEmbeddedForm.html -> domcfg/DominoEmbeddedForm.min.html

The source stays the only file you edit; paste the .min.html into domcfg.nsf.
Only SAFE reductions are made, line by line, so behaviour cannot change:
  * HTML comments outside <script>/<style> are removed (incl. the long header)
  * CSS  /* ... */ comments are removed
  * JS   full-line // comments and comment blocks that start a line are removed
  * leading indentation and blank lines are removed
Lines are never joined, so JavaScript automatic semicolon insertion is unaffected.
The build refuses to run if a JavaScript template literal spans lines (indentation
inside it would be significant), and checks afterwards that every element id and
every <script> block survived.  Run `node --check` on the result if Node is available.
"""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEFAULT = os.path.join(ROOT, "domcfg", "DominoEmbeddedForm.html")


def minify(src):
    out = []
    mode = "html"            # html | script | style
    in_block = False         # inside /* */ (css or js) or <!-- --> (html)
    for raw in src.split("\n"):
        line = raw.strip()
        low = line.lower()

        if in_block:
            end = "-->" if mode == "html" else "*/"
            if end in line:
                in_block = False
                line = line.split(end, 1)[1].strip()
            else:
                continue

        if mode == "html":
            # drop comments that start the line; inline comments stay (rare, harmless)
            while line.startswith("<!--"):
                if "-->" in line:
                    line = line.split("-->", 1)[1].strip()
                else:
                    in_block = True
                    line = ""
            if re.match(r"<script\b", low) and "</script>" not in low:
                mode = "script"
            elif re.match(r"<style\b", low) and "</style>" not in low:
                mode = "style"
        elif mode == "style":
            line = re.sub(r"/\*.*?\*/", "", line).strip()
            if "/*" in line:
                line, in_block = line.split("/*", 1)[0].strip(), True
            if low.startswith("</style>"):
                mode = "html"
        else:  # script
            if line.startswith("//"):
                continue
            if line.startswith("/*"):
                if "*/" in line:
                    line = line.split("*/", 1)[1].strip()
                else:
                    in_block = True
                    continue
            if low.startswith("</script>"):
                mode = "html"
        if line:
            out.append(line)
    return "\n".join(out) + "\n"


def check(src, result, name):
    problems = []
    for code in re.findall(r"<script>(.*?)</script>", src, re.S):
        if any(seg.count("\n") for seg in code.split("`")[1::2]):
            problems.append("a template literal spans lines; the build would change it")
    ids_src = sorted(re.findall(r'\bid="([^"]+)"', src))
    ids_out = sorted(re.findall(r'\bid="([^"]+)"', result))
    if ids_src != ids_out:
        problems.append("element ids differ after the build: %s" % sorted(set(ids_src) ^ set(ids_out)))
    if src.count("<script") != result.count("<script"):
        problems.append("number of <script> blocks differs")
    if problems:
        sys.exit("%s: build refused:\n  - %s" % (name, "\n  - ".join(problems)))
    try:
        js = "\n;\n".join(re.findall(r"<script>(.*?)</script>", result, re.S))
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(js)
        r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
        os.unlink(f.name)
        if r.returncode != 0:
            sys.exit("%s: JavaScript syntax check failed:\n%s" % (name, r.stderr))
        return "node --check OK"
    except FileNotFoundError:
        return "node not found, JavaScript syntax not checked"


def main():
    sources = sys.argv[1:] or [DEFAULT]
    for path in sources:
        src = open(path, encoding="utf-8").read()
        result = minify(src)
        note = check(src, result, path)
        dst = re.sub(r"\.html$", ".min.html", path)
        with open(dst, "w", encoding="utf-8") as f:
            f.write(result)
        a, b = len(src.encode("utf-8")), len(result.encode("utf-8"))
        print("%s -> %s: %d -> %d bytes (-%d%%), %s" % (
            os.path.relpath(path, ROOT), os.path.relpath(dst, ROOT), a, b, round(100 - 100.0 * b / a), note))


if __name__ == "__main__":
    main()
