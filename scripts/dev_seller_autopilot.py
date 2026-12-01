#!/usr/bin/env python3
"""Local dev only: act as the seller for the Claude test account and ship its pending cargo orders.

Signs in through the real API (no direct DB writes), lists the seller's CARGO orders in
CONFIRMED or PROCESSING and calls PUT /orders/{id}/ship with the first carrier from
/enums/all. Escrow, delivery and auto-completion then follow the normal scheduler path.
Meetup orders need the buyer's code and are only reported.

Usage:
  python3 scripts/dev_seller_autopilot.py              # one pass
  python3 scripts/dev_seller_autopilot.py --watch 300  # repeat every 300 seconds
Account defaults come from scripts/dev_claude_test_user.sql; override with
--email/--password or DEV_SELLER_EMAIL/DEV_SELLER_PASSWORD.
"""
import argparse
import http.cookiejar
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

LOCAL_HOSTS = {"localhost", "127.0.0.1", "[::1]"}
SHIPPABLE = ["CONFIRMED", "PROCESSING"]


class Client:
    def __init__(self, base):
        self.base = base.rstrip("/")
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def _xsrf(self):
        for c in self.jar:
            if c.name == "XSRF-TOKEN":
                return c.value
        return None

    def call(self, method, path, body=None, query=None):
        url = self.base + path
        if query:
            url += "?" + urllib.parse.urlencode(query, doseq=True)
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        req.add_header("Accept", "application/json")
        token = self._xsrf()
        if token and method != "GET":
            req.add_header("X-XSRF-TOKEN", token)
        try:
            with self.opener.open(req, timeout=30) as resp:
                raw = resp.read()
                return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw)
            except ValueError:
                return e.code, raw.decode(errors="ignore")


def run_pass(base, email, password):
    c = Client(base)
    status, body = c.call("POST", "/api/v1/auth/login", {"email": email, "password": password})
    if status != 200:
        print(f"login failed ({status}): {body}", file=sys.stderr)
        return False
    # any authenticated GET sets the XSRF-TOKEN cookie needed for PUT
    status, enums = c.call("GET", "/api/v1/enums/all")
    carriers = [o.get("value") for o in (enums or {}).get("carriers", []) if o.get("value")]
    if not carriers:
        print(f"no carrier available from /enums/all ({status})", file=sys.stderr)
        return False
    carrier = carriers[0]

    shipped, failed, meetups = 0, 0, 0
    page = 0
    while True:
        status, data = c.call("GET", "/api/v1/orders/seller",
                              query={"statuses": SHIPPABLE, "page": page, "size": 50})
        if status != 200:
            print(f"seller orders failed ({status}): {data}", file=sys.stderr)
            return False
        orders = data.get("content", [])
        before = shipped
        for o in orders:
            if o.get("deliveryMethod") != "CARGO":
                meetups += 1
                continue
            s, r = c.call("PUT", f"/api/v1/orders/{o['id']}/ship", {"providerName": carrier})
            if s == 200:
                shipped += 1
            else:
                failed += 1
                print(f"  order {o.get('orderNumber', o['id'])}: {s} {r}", file=sys.stderr)
        if not orders:
            break
        # shipped orders leave the filter; re-read the same page unless nothing on it moved
        if shipped == before:
            if data.get("last", True):
                break
            page += 1
    stamp = time.strftime("%H:%M:%S")
    print(f"[{stamp}] {email}: shipped {shipped} via {carrier}, failed {failed}, meetup waiting {meetups}")
    return failed == 0


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--base", default="http://localhost:8080")
    p.add_argument("--email", default=os.environ.get("DEV_SELLER_EMAIL", "claude.dev@example.test"))
    p.add_argument("--password", default=os.environ.get("DEV_SELLER_PASSWORD", "Claude-dev-1"))
    p.add_argument("--watch", type=int, default=0, metavar="SECONDS", help="repeat every SECONDS (0 = once)")
    a = p.parse_args()

    host = urllib.parse.urlparse(a.base).hostname or ""
    if host not in LOCAL_HOSTS and not host.endswith((".localhost", ".test")):
        sys.exit(f"refusing non-local base URL: {a.base}")

    if a.watch <= 0:
        sys.exit(0 if run_pass(a.base, a.email, a.password) else 1)
    while True:
        try:
            run_pass(a.base, a.email, a.password)
        except (urllib.error.URLError, OSError) as e:
            print(f"backend not reachable: {e}", file=sys.stderr)
        time.sleep(a.watch)


if __name__ == "__main__":
    main()
