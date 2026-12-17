const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const wishes = require("./api/wishes");

if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = fs.readFileSync(
    process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"
  );
}
if (!process.env.WISHES_SHEET_ID || !process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
  throw new Error("Configure the sheet ID and service account in .env.local");
}

const port = Number(process.env.PREVIEW_PORT || 4174);
const host = `127.0.0.1:${port}`;
const files = new Map([
  ["/", "text/html; charset=utf-8"],
  ["/script.js", "application/javascript"],
  ["/styles.css", "text/css"],
  ["/couple.jpg", "image/jpeg"],
  ["/rings.jpg", "image/jpeg"],
]);

http.createServer(async (req, res) => {
  const route = req.url.split("?")[0];
  res.setHeader("Cache-Control", "no-store");
  if (req.headers.host !== host) return res.writeHead(403).end();
  if (route === "/api/wishes") {
    if (req.method === "POST" && req.headers.origin !== `http://${host}`) return res.writeHead(403).end();
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 16384) return res.writeHead(413).end();
    }
    try {
      if (req.method === "POST") req.body = JSON.parse(raw);
    } catch {
      return res.writeHead(400).end();
    }
    res.status = code => { res.statusCode = code; return res; };
    res.json = data => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    return wishes(req, res);
  }
  if (!files.has(route)) return res.writeHead(404).end();
  res.setHeader("Content-Type", files.get(route));
  fs.createReadStream(path.join(__dirname, route === "/" ? "index.html" : route.slice(1)))
    .on("error", () => res.writeHead(404).end())
    .pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://${host}/#wishes`));
