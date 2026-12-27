#!/usr/bin/env python3
"""
Backend module dependency guard.

Enforces three invariants on src/main/java/com/serhat/secondhand:
  1. No new mutual (circular) dependency pairs between top-level modules.
  2. No new cross-module Repository imports.
  3. Dashboard outbound ports (dashboard/application/port/) must return typed
     records/DTOs, never raw Object[] or JPA entity classes.

Existing legacy pairs are tracked in KNOWN_MUTUAL_PAIRS and KNOWN_CROSS_REPO_PAIRS
as a ratchet baseline: removing a pair prints a hint to tighten the baseline, and
introducing any new pair fails with exit code 1.
"""

from collections import defaultdict
from pathlib import Path
import re
import sys

REPO_ROOT = Path(__file__).resolve().parent.parent
BASE_DIR = REPO_ROOT / "src" / "main" / "java" / "com" / "serhat" / "secondhand"
IMPORT_RE = re.compile(r"^\s*import\s+com\.serhat\.secondhand\.([a-zA-Z0-9_]+)\.([^;]+);", re.MULTILINE)

KNOWN_MUTUAL_PAIRS = {
    ("admin", "support"),
    ("auth", "core"),
    ("auth", "user"),
    ("campaign", "listing"),
    ("campaign", "pricing"),
    ("cart", "listing"),
    ("chat", "core"),
    ("chat", "user"),
    ("checkout", "order"),
    ("checkout", "payment"),
    ("core", "email"),
    ("core", "escrow"),
    ("core", "order"),
    ("core", "payment"),
    ("core", "user"),
    ("email", "order"),
    ("email", "payment"),
    ("email", "user"),
    ("escrow", "payment"),
    ("ewallet", "user"),
    ("favorite", "listing"),
    ("follow", "user"),
    ("inventory", "listing"),
    ("listing", "order"),
    ("listing", "payment"),
    ("listing", "review"),
    ("notification", "payment"),
    ("notification", "user"),
    ("order", "shipping"),
    ("order", "user"),
    ("payment", "showcase"),
}

KNOWN_CROSS_REPO_PAIRS = {
    ("admin", "complaint"),
    ("admin", "core"),
    ("admin", "listing"),
    ("admin", "order"),
    ("admin", "support"),
    ("admin", "user"),
    ("agreements", "email"),
    ("agreements", "user"),
    ("ai", "review"),
    ("ai", "user"),
    ("auth", "user"),
    ("campaign", "listing"),
    ("cart", "listing"),
    ("chat", "listing"),
    ("chat", "offer"),
    ("checkout", "cart"),
    ("checkout", "listing"),
    ("checkout", "order"),
    ("complaint", "chat"),
    ("core", "escrow"),
    ("core", "order"),
    ("core", "payment"),
    ("core", "user"),
    ("coupon", "order"),
    ("coupon", "user"),
    ("dashboard", "favorite"),
    ("dashboard", "listing"),
    ("dashboard", "offer"),
    ("dashboard", "order"),
    ("dashboard", "review"),
    ("email", "core"),
    ("email", "user"),
    ("escrow", "core"),
    ("escrow", "payment"),
    ("escrow", "user"),
    ("ewallet", "payment"),
    ("favorite", "listing"),
    ("favoritelist", "listing"),
    ("follow", "listing"),
    ("follow", "user"),
    ("forum", "user"),
    ("inventory", "core"),
    ("inventory", "listing"),
    ("listing", "favorite"),
    ("listing", "order"),
    ("listing", "payment"),
    ("notification", "user"),
    ("order", "core"),
    ("order", "listing"),
    ("order", "user"),
    ("payment", "core"),
    ("payment", "escrow"),
    ("pricing", "email"),
    ("pricing", "user"),
    ("review", "order"),
    ("support", "order"),
    ("support", "payment"),
    ("support", "user"),
    ("user", "follow"),
    ("user", "order"),
}


def scan_dependencies():
    imports = defaultdict(set)
    repo_pairs = set()
    port_violations = []

    for java_file in sorted(BASE_DIR.rglob("*.java")):
        rel = java_file.relative_to(BASE_DIR)
        parts = rel.parts
        if len(parts) < 2:
            continue
        mod = parts[0]
        content = java_file.read_text(encoding="utf-8")

        for target_mod, target_cls in IMPORT_RE.findall(content):
            if target_mod == mod:
                continue
            imports[mod].add(target_mod)
            if "Repository" in target_cls or ".repository." in target_cls:
                repo_pairs.add((mod, target_mod))

        if parts[:3] == ("dashboard", "application", "port"):
            if "Object[]" in content:
                port_violations.append(f"{rel}: raw Object[] found in dashboard port")
            for target_mod, target_cls in IMPORT_RE.findall(content):
                if ".entity." in f".{target_cls}" and ".enums." not in f".{target_cls}":
                    port_violations.append(f"{rel}: JPA entity import ({target_mod}.{target_cls}) in dashboard port")

    mutual_pairs = {
        (a, b) for a in imports for b in imports[a] if a in imports[b] and a < b
    }
    return mutual_pairs, repo_pairs, port_violations


def main() -> int:
    mutual_pairs, repo_pairs, port_violations = scan_dependencies()
    failed = False

    new_mutual = sorted(mutual_pairs - KNOWN_MUTUAL_PAIRS)
    resolved_mutual = sorted(KNOWN_MUTUAL_PAIRS - mutual_pairs)
    if new_mutual:
        failed = True
        print("ERROR: New mutual module dependency pairs detected:")
        for a, b in new_mutual:
            print(f"  - {a} <-> {b}")
    if resolved_mutual:
        print("NOTE: Resolved mutual pairs can be removed from KNOWN_MUTUAL_PAIRS:")
        for a, b in resolved_mutual:
            print(f"  - {a} <-> {b}")

    new_repo = sorted(repo_pairs - KNOWN_CROSS_REPO_PAIRS)
    resolved_repo = sorted(KNOWN_CROSS_REPO_PAIRS - repo_pairs)
    if new_repo:
        failed = True
        print("ERROR: New cross-module repository imports detected:")
        for a, b in new_repo:
            print(f"  - {a} -> {b} repository")
    if resolved_repo:
        print("NOTE: Resolved cross-module repository pairs can be removed from KNOWN_CROSS_REPO_PAIRS:")
        for a, b in resolved_repo:
            print(f"  - {a} -> {b}")

    if port_violations:
        failed = True
        print("ERROR: Dashboard port contract violations:")
        for v in port_violations:
            print(f"  - {v}")

    print(
        f"Module dependency summary: {len(mutual_pairs)} mutual pairs, "
        f"{len(repo_pairs)} cross-module repo pairs, {len(port_violations)} dashboard port violations."
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
