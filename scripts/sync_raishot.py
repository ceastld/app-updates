"""Generate the update manifest from a complete public RaiShot release."""
import argparse
import json
import os
import re
import time
from urllib.error import HTTPError

from sync_eaclip import ROOT, encode, get_json, sync, verify, version_tuple

REPO = "ceastld/raishot"
MANIFEST = ROOT / "public/raishot/version.json"
API = "https://update.alinko.cc/raishot/version.json"
LATEST = f"https://api.github.com/repos/{REPO}/releases/latest"


def version_from_tag(tag):
    if not isinstance(tag, str) or not tag.startswith("v"):
        raise ValueError("Expected a RaiShot release tag")
    version = tag[1:]
    version_tuple(version)
    return version


def validate_notification(event):
    payload = event.get("client_payload", {})
    if payload.get("product") != "raishot" or payload.get("repository") != REPO:
        raise ValueError("Invalid RaiShot release notification")
    tag = payload.get("tag")
    version_from_tag(tag)
    return tag


def build_manifest(release):
    if release.get("draft") is not False or release.get("prerelease") is not False:
        raise ValueError("Only a published stable release can advance the API")
    tag = release["tag_name"]
    version = version_from_tag(tag)
    base = f"https://github.com/{REPO}/releases"
    if release["html_url"] != f"{base}/tag/{tag}" or not release.get("published_at"):
        raise ValueError("Release identity is invalid")
    zip_name = f"RaiShot.{version}.0.zip"
    setup_name = f"RaiShot-{version}-setup-x64.exe"
    assets = {}
    for package in (zip_name, setup_name):
        for name, limit in ((package, 512 * 1024 * 1024), (f"{package}.sha256", 4096)):
            matching = [asset for asset in release["assets"] if asset.get("name") == name]
            if len(matching) != 1:
                raise ValueError(f"Missing unique release asset: {name}")
            asset = matching[0]
            if (asset.get("state") != "uploaded" or not 0 < asset.get("size", 0) <= limit
                    or asset.get("browser_download_url") != f"{base}/download/{tag}/{name}"):
                raise ValueError(f"Invalid release asset: {name}")
            assets[name] = asset
        if not re.fullmatch(r"sha256:[0-9a-fA-F]{64}", assets[package].get("digest") or ""):
            raise ValueError(f"Missing trusted SHA-256 for {package}")
    archive = assets[zip_name]
    notes = release.get("body") or f"RaiShot {version}"
    manifest = {
        "product": "raishot", "release": version, "version": f"{version}.0",
        "publishedAt": release["published_at"],
        "downloadUrl": archive["browser_download_url"],
        "sha256Url": assets[f"{zip_name}.sha256"]["browser_download_url"],
        "sha256": archive["digest"].removeprefix("sha256:").lower(), "size": archive["size"],
        "notes": notes.encode("utf-8")[:48 * 1024].decode("utf-8", errors="ignore"),
    }
    if len(encode(manifest).encode("utf-8")) > 64 * 1024:
        raise ValueError("Manifest exceeds the client size limit")
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-api", action="store_true")
    parser.add_argument("--attempts", type=int, default=1)
    args = parser.parse_args()
    if args.verify_api:
        expected = json.loads(MANIFEST.read_text(encoding="utf-8"))
        attempts = max(1, args.attempts)
        for attempt in range(attempts):
            try:
                actual, headers = get_json(API)
                verify(expected, actual, headers)
                print(f"Verified deployed API: RaiShot {expected['version']}")
                return
            except (OSError, ValueError):
                if attempt + 1 >= attempts:
                    raise
                time.sleep(10)
    else:
        try:
            release, _ = get_json(LATEST, authenticated=True)
        except HTTPError as error:
            if error.code not in (403, 404) or not os.environ.get("GH_TOKEN"):
                raise
            release, _ = get_json(LATEST)
        manifest = build_manifest(release)
        changed = sync(manifest, MANIFEST)
        print(f"{'Updated' if changed else 'Unchanged'} RaiShot: {manifest['version']}")


if __name__ == "__main__":
    main()
