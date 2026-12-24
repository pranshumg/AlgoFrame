// Windows cuts off links longer than about 2,000 characters when an app opens the browser, and a
// link holding a whole solution is often longer. So the browser gets a short link to a page served
// from this computer only, which sends it straight on to the full one.
const http = require("http");
const { randomBytes } = require("crypto");

/** Serves one redirect page on a random port and a secret path, then shuts down. */
function serveOnce(target, { waitMs = 60000, lingerMs = 5000 } = {}) {
  return new Promise((resolve, reject) => {
    const path = `/${randomBytes(16).toString("hex")}`;
    const server = http.createServer((req, res) => {
      if (req.method !== "GET" || req.url !== path) {
        res.writeHead(404, { Connection: "close" }).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        Connection: "close",
      });
      res.end(
        `<!doctype html><meta charset="utf-8"><title>Opening AlgoFrame…</title>` +
          `<style>html{background:#0b0a0f}</style>` +
          `<script>location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")})</script>`,
      );
      // Stay up a moment longer, in case the browser asks twice.
      setTimeout(() => server.close(), lingerMs).unref();
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      setTimeout(() => server.close(), waitMs).unref();
      server.unref();
      resolve(`http://127.0.0.1:${server.address().port}${path}`);
    });
  });
}

module.exports = { serveOnce };
