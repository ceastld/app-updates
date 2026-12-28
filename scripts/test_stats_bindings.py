import unittest

from stats_bindings import bindings


class StatsBindingsTests(unittest.TestCase):
    def setUp(self):
        self.config = {"name": "app-updates"}
        self.domain = {"service": "app-updates", "hostname": "update.alinko.cc", "zone_id": "a" * 32}
        self.env = {"CLOUDFLARE_API_TOKEN": "deploy-only", "STATS_SERVICE_SHA256": "ab" * 32}

    def test_only_passes_zone_and_digest(self):
        self.env.update(STATS_PASSWORD="legacy", STATS_ANALYTICS_TOKEN="cloudflare-only")
        result = bindings(self.config, [self.domain], self.env)
        self.assertEqual(result, {"STATS_ZONE_ID": "a" * 32, "STATS_SERVICE_SHA256": "ab" * 32})

    def test_invalid_or_missing_digest_fails_before_deploy(self):
        with self.assertRaises(ValueError):
            bindings(self.config, [self.domain], {})
        for digest in ("", "a" * 63, "A" * 64, "x" * 64, "a" * 64 + "\n"):
            with self.assertRaises(ValueError):
                bindings(self.config, [self.domain], {"STATS_SERVICE_SHA256": digest})

    def test_requires_the_matching_zone_and_service(self):
        for domains in ([], [self.domain, self.domain], [dict(self.domain, service="other")],
                        [dict(self.domain, hostname="other")], [dict(self.domain, zone_id="")]):
            with self.assertRaises(ValueError):
                bindings(self.config, domains, self.env)
