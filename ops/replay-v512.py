#!/usr/bin/env python3
"""Offline commercial module replay. Does not build frontend assets or deploy."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = json.loads((ROOT / "ops/replay-v512.json").read_text(encoding="utf-8"))

def sha(source):
    return hashlib.sha256(source.encode("utf-8")).hexdigest()

def read(path):
    return Path(path).read_bytes().decode("utf-8")

def require(ok, message):
    if not ok:
        raise ValueError(message)

def once(source, old, new):
    require(bool(old) and source.count(old) == 1, "missing or ambiguous patch anchor")
    return source.replace(old, new, 1)

def steps():
    for entry in LOCK["steps"]:
        manifest = json.loads(read(ROOT / entry["manifest"]))
        replace = tuple(read(ROOT / p) for p in manifest["replace"]) if "replace" in manifest else None
        yield manifest["edits"], read(ROOT / manifest["append"]), replace, entry["tail"]

def replay(source):
    require(sha(source) == LOCK["derived_base_sha256"], "baseline fingerprint mismatch")
    for edits, module, replacement, tail in steps():
        if replacement:
            source = once(source, *replacement)
        for old, new in edits:
            source = once(source, old, new)
        source += module + tail
    require(sha(source) == LOCK["production_sha256"], "output fingerprint mismatch")
    return source

def recover(source):
    require(sha(source) == LOCK["production_sha256"], "production fingerprint mismatch")
    for edits, module, replacement, tail in reversed(list(steps())):
        require(source.endswith(module + tail), "module suffix mismatch")
        source = source[:-len(module + tail)]
        for old, new in reversed(edits):
            source = once(source, new, old)
        if replacement:
            source = once(source, replacement[1], replacement[0])
    require(sha(source) == LOCK["derived_base_sha256"], "derived baseline fingerprint mismatch")
    return source

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("recover", "replay", "verify"))
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    require((args.action == "verify") == (args.output is None), "recover/replay require a new --output; verify does not write")
    source = read(args.input)
    if args.action == "recover":
        result = recover(source)
    elif args.action == "replay":
        result = replay(source)
    else:
        result = replay(recover(source))
        require(result == source, "round-trip mismatch")
    if args.output is not None:
        with args.output.open("xb") as file:
            file.write(result.encode("utf-8"))
    print(json.dumps({"action": args.action, "sha256": sha(result),
                      "status": "PASS", "independent_build": False,
                      "deployment": False, "assets_verified": False}))

if __name__ == "__main__":
    main()
