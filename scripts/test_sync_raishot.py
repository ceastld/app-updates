"""RaiShot manifest and incoming notification checks."""
import unittest

from sync_raishot import build_manifest
from sync_updates import validate_notification


def release():
    base = "https://github.com/ceastld/raishot/releases"
    names = ["RaiShot.0.4.19.0.zip", "RaiShot-0.4.19-setup-x64.exe"]
    assets = []
    for name in names:
        for asset, size in ((name, 29000000), (name + ".sha256", 96)):
            assets.append({
                "name": asset,
                "state": "uploaded",
                "size": size,
                "digest": "sha256:" + "a" * 64,
                "browser_download_url": f"{base}/download/v0.4.19/{asset}",
            })
    return {
        "tag_name": "v0.4.19",
        "draft": False,
        "prerelease": False,
        "html_url": f"{base}/tag/v0.4.19",
        "published_at": "2026-12-10T01:00:00Z",
        "assets": assets,
        "body": "发布说明",
    }


class RaiShotManifestTests(unittest.TestCase):
    def test_builds_the_compatible_manifest_from_a_complete_release(self):
        manifest = build_manifest(release())
        self.assertEqual(manifest["product"], "raishot")
        self.assertEqual(manifest["release"], "0.4.19")
        self.assertEqual(manifest["version"], "0.4.19.0")
        self.assertEqual(manifest["sha256Url"], manifest["downloadUrl"] + ".sha256")
        self.assertEqual(manifest["sha256"], "a" * 64)
        self.assertEqual(manifest["notes"], "发布说明")

    def test_rejects_prereleases_or_unverified_release_assets(self):
        for invalid in (
            lambda value: value.update(prerelease=True),
            lambda value: value["assets"].pop(),
            lambda value: value["assets"][0].update(digest=None),
            lambda value: value["assets"][0].update(browser_download_url="https://example.org/package.zip"),
        ):
            with self.subTest(invalid=invalid):
                value = release()
                invalid(value)
                with self.assertRaises(ValueError):
                    build_manifest(value)

    def test_validates_dispatch_identity_and_tag(self):
        payload = {"product": "raishot", "repository": "ceastld/raishot", "tag": "v0.4.19"}
        self.assertEqual(validate_notification({"client_payload": payload}), "v0.4.19")
        for changes in ({"repository": "ceastld/eaclip"}, {"tag": "v0.4.19-beta"}):
            with self.assertRaises(ValueError):
                validate_notification({"client_payload": {**payload, **changes}})


if __name__ == "__main__":
    unittest.main()
