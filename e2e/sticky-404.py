"""One of the app's files is answered "not found" once, as seen right after a deployment (QA batch 8B). Later visits must work.
A small local server stands between Chrome and the site, because answers made up by Playwright never reach the browser's cache.
  python e2e/sticky-404.py http://localhost:4173"""
import http.client, sys, threading
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
SITE = urlsplit(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173")
FILE, PAGE, YEAR = "/assets/PharmacistCard-", "/m/ja-1751", "public, max-age=31536000, immutable"
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

def server(header):
    """the first request for FILE gets a 404: with `header`, or (None) with whatever the site itself sends for a missing file"""
    seen = []
    class H(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        def log_message(self, *a): pass
        def do_GET(self):
            path, miss = self.path, self.path.startswith(FILE) and not seen
            if self.path.startswith(FILE): seen.append(self.headers.get("Sec-Fetch-Dest"))
            c = (http.client.HTTPSConnection if SITE.scheme == "https" else http.client.HTTPConnection)(SITE.netloc, timeout=30)
            c.request("GET", "/assets/NoSuchFile-00000000.js" if miss else path, headers={**{k: v for k, v in self.headers.items() if k.lower() not in ("host", "connection", "origin", "referer")}, "Host": SITE.netloc})
            r = c.getresponse(); body = r.read(); c.close()
            self.send_response(r.status)
            for k, v in r.getheaders():
                if k.lower() in ("connection", "transfer-encoding", "content-length", "keep-alive", "strict-transport-security") or (miss and header and k.lower() == "cache-control"): continue
                self.send_header(k, v)
            if miss and header: self.send_header("Cache-Control", header)
            if r.status != 304: self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if r.status != 304: self.wfile.write(body)
    s = ThreadingHTTPServer(("127.0.0.1", 0), H); s.daemon_threads = True; s.handle_error = lambda *a: None  # Chrome drops requests when a page reloads
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://localhost:{s.server_port}", seen

def visits(header, sw):
    base, seen = server(header); shown = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome"); c = b.new_context(service_workers=sw)
        for _ in range(3):  # three visits, each in a new tab
            g = c.new_page(); g.goto(base + PAGE, wait_until="networkidle")
            try: g.wait_for_selector("h1", timeout=6000); shown.append(True)
            except Exception: shown.append(False)
            g.wait_for_timeout(1500); g.close()
        b.close()
    return shown, len(seen)

def header_only():
    shown, n = visits(None, "block")
    check("A wrong 'not found' isn't kept: the page opens at once or on the next visit (no service worker)", shown[1:] == [True, True], (shown, f"file asked for {n} times"))
def with_worker():
    shown, n = visits(None, "allow")
    check("The same with the service worker", shown[1:] == [True, True], (shown, f"file asked for {n} times"))
def already_stuck():
    shown, n = visits(YEAR, "allow")
    check("A browser that already keeps the wrong answer for a year is repaired by the service worker", shown[1:] == [True, True], (shown, f"file asked for {n} times"))

def guarded(run):
    try: run()
    except Exception as e: check(run.__name__, False, str(e)[:200])
with ThreadPoolExecutor(3) as pool: list(pool.map(guarded, [header_only, with_worker, already_stuck]))
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) and rows else 1)
