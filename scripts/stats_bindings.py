"""Write the dashboard bindings to the runner's private temporary file only."""
import json
import os
import re
import sys
import tomllib
import urllib.request
from pathlib import Path


def bindings(config, domains, env):
    matches = [domain for domain in domains
               if domain["hostname"] == "update.alinko.cc" and domain["service"] == config["name"]]
    if len(matches) != 1 or not re.fullmatch(r"[a-f0-9]{32}", matches[0]["zone_id"]):
        raise ValueError("Expected the existing update.alinko.cc Worker domain")
    digest = env.get("STATS_SERVICE_SHA256", "")
    if not re.fullmatch(r"[a-f0-9]{64}", digest):
        raise ValueError("Configure STATS_SERVICE_SHA256 with a lowercase SHA-256 digest")
    # Keep the existing read-only analytics token in Cloudflare, outside CI.
    return {"STATS_ZONE_ID": matches[0]["zone_id"], "STATS_SERVICE_SHA256": digest}


if __name__ == "__main__":
    if sys.stdout.isatty():
        raise SystemExit("Refusing to print secrets to the terminal")
    config = tomllib.loads(Path("wrangler.toml").read_text(encoding="utf-8"))
    host = "https://api.cloudflare.com/client/v4/accounts/"
    url = host + config["account_id"] + "/workers/domains?hostname=update.alinko.cc"
    request = urllib.request.Request(url, headers={
        "Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"],
    })
    with urllib.request.urlopen(request, timeout=20) as response:
        domains = json.load(response)["result"]
    json.dump(bindings(config, domains, os.environ), sys.stdout)
