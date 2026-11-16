// Minimal static file server for the bundled site.
// Serves desktop/site on a loopback port and mirrors the trailing-slash
// behaviour of the production host (/tools -> /tools/index.html).
import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".zip": "application/zip",
  ".json": "application/json; charset=utf-8",
};

async function resolveTarget(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  const safe = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  let target = path.join(root, safe);

  if (!target.startsWith(root)) return null;

  let info = await stat(target).catch(() => null);
  if (info?.isDirectory()) {
    target = path.join(target, "index.html");
    info = await stat(target).catch(() => null);
  }
  if (!info) {
    // /tools -> /tools/index.html
    const asDir = path.join(path.join(root, safe), "index.html");
    if (asDir.startsWith(root)) {
      const alt = await stat(asDir).catch(() => null);
      if (alt?.isFile()) return { file: asDir };
    }
    return null;
  }
  if (!info.isFile()) return null;
  return { file: target };
}

export async function startServer(root) {
  const server = http.createServer(async (req, res) => {
    const found = await resolveTarget(root, req.url ?? "/");
    if (!found) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(found.file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    createReadStream(found.file).pipe(res);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = server.address();
  return { server, port, origin: `http://127.0.0.1:${port}` };
}
