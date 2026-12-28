import unittest

from stats_bindings import bindings


class StatsBindingsTests(unittest.TestCase):
    def setUp(self):
        self.config = {"name": "app-updates"}
        self.domain = {"service": "app-updates", "hostname": "update.alinko.cc", "zone_id": "a" * 32}
        self.env = {"CLOUDFLARE_API_TOKEN": "deploy-only", "STATS_PASSWORD": "test-only"}

    def test_only_passes_dashboard_credentials(self):
        result = bindings(self.config, [self.domain], self.env)
        self.assertEqual(result, {"STATS_ZONE_ID": "a" * 32, "STATS_PASSWORD": "test-only"})
        self.env["STATS_ANALYTICS_TOKEN"] = "read-only"
        self.assertEqual(bindings(self.config, [self.domain], self.env)["STATS_ANALYTICS_TOKEN"], "read-only")
        self.env["STATS_ANALYTICS_TOKEN"] = self.env["CLOUDFLARE_API_TOKEN"]
        with self.assertRaises(ValueError):
            bindings(self.config, [self.domain], self.env)

    def test_requires_the_matching_zone_and_service(self):
        for domains in ([], [self.domain, self.domain], [dict(self.domain, service="other")],
                        [dict(self.domain, hostname="other")], [dict(self.domain, zone_id="")]):
            with self.assertRaises(ValueError):
                bindings(self.config, domains, self.env)
