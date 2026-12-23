#!/usr/bin/env python3
"""Checks the frontend dictionaries against the code (rules: secondhand-frontend/src/locales/README.md).

Reports keys missing from one language, differing {{placeholders}}, used keys missing from the dictionaries,
inline defaults that differ from the Turkish text, and keys no file mentions. Exit code 1 on any issue.
"""
import json
import re
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "secondhand-frontend" / "src"
PLURAL = re.compile(r"_(zero|one|two|few|many|other)$")
CALL = re.compile(r"""(?<![\w$.])(?:i18n\.)?t\(\s*(['"])([^'"\\\n]+)\1\s*(?:,\s*(?:\{\s*defaultValue:\s*)?(['"`])((?:\\.|(?!\3)[^\\])*)\3)?""")


def flatten(node, prefix=""):
    for key, value in node.items():
        if isinstance(value, dict):
            yield from flatten(value, f"{prefix}{key}.")
        else:
            yield f"{prefix}{key}", value


def load(language):
    return dict(flatten(json.loads((SRC / "locales" / language / "translation.json").read_text(encoding="utf-8"))))


def unescape(text):
    return re.sub(r"\\(.)", lambda m: "\n" if m[1] == "n" else m[1], text)


def main():
    tr, en = load("tr"), load("en")
    bases = {PLURAL.sub("", key) for key in tr}
    issues = []

    for key in sorted({PLURAL.sub("", k) for k in tr} ^ {PLURAL.sub("", k) for k in en}):
        issues.append(f"PARITY   {key}: only in one language")
    for key in sorted(tr.keys() & en.keys()):
        if set(re.findall(r"{{\s*(\w+)", str(tr[key]))) != set(re.findall(r"{{\s*(\w+)", str(en[key]))):
            issues.append(f"PLACEHOLDER {key}: differs between tr and en")

    code = []
    for path in sorted(SRC.rglob("*.js*")):
        if path.suffix not in (".js", ".jsx"):
            continue
        text = path.read_text(encoding="utf-8")
        code.append(text)
        if path.relative_to(SRC).parts[0] == "admin":
            continue
        for match in CALL.finditer(text):
            key, default = match[2], match[4]
            where = f"{path.relative_to(SRC)}:{text.count(chr(10), 0, match.start()) + 1}"
            if key.startswith("admin_"):
                continue
            if key not in tr and key not in bases:
                issues.append(f"MISSING  {where} {key}")
            elif default is not None and "${" not in default and key in tr and unescape(default) != tr[key]:
                issues.append(f"DEFAULT  {where} {key}: '{default}' != '{tr[key]}'")

    source = "\n".join(code)
    words = set(re.findall(r"[\w.]+", source))
    prefixes = tuple(p for p in re.findall(r"[`'\"]([\w.]+[_.])(?:\$\{|['\"]\s*\+)", source))
    for key in sorted(tr):
        base = PLURAL.sub("", key)
        if key not in words and base not in words and not key.startswith(prefixes):
            issues.append(f"UNUSED   {key}")

    print("\n".join(issues))
    print(f"{len(issues)} issue(s), {len(tr)} tr / {len(en)} en keys")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
