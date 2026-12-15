const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const SITE_PASSWORD = process.env.SITE_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!SITE_PASSWORD || !SESSION_SECRET) {
  console.error("Missing required environment variables: SITE_PASSWORD and SESSION_SECRET");
  process.exit(1);
}

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const VIDEO_DIR = path.join(DATA_DIR, "videos");
const DB_FILE = path.join(DATA_DIR, "videos.json");
fs.mkdirSync(VIDEO_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, "[]", "utf8");

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      mediaSrc: ["'self'", "blob:"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(session({
  name: "thanhtrung.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

function readVideos() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return []; }
}
function writeVideos(items) {
  fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2), "utf8");
}
function requireLogin(req, res, next) {
  if (req.session && req.session.loggedIn) return next();
  return res.status(401).json({ error: "Bạn cần đăng nhập." });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, VIDEO_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 12);
    const safeExt = /^\.[a-zA-Z0-9]+$/.test(ext) ? ext : "";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("video/")) return cb(null, true);
    cb(new Error("Chỉ chấp nhận tệp video."));
  }
});

app.post("/api/login", (req, res) => {
  const password = String(req.body.password || "");
  if (password !== SITE_PASSWORD) return res.status(401).json({ error: "Mật khẩu không đúng." });
  req.session.loggedIn = true;
  res.json({ ok: true });
});
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/me", (req, res) => res.json({ loggedIn: !!(req.session && req.session.loggedIn) }));
app.get("/api/videos", requireLogin, (_req, res) => res.json(readVideos()));

app.post("/api/upload", requireLogin, upload.single("video"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Chưa chọn video." });
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: path.basename(req.file.originalname, path.extname(req.file.originalname)),
    filename: req.file.filename,
    size: req.file.size,
    createdAt: new Date().toISOString()
  };
  const items = readVideos();
  items.unshift(item);
  writeVideos(items);
  res.json(item);
});

app.get("/api/videos/:id/stream", requireLogin, (req, res) => {
  const item = readVideos().find(v => v.id === req.params.id);
  if (!item) return res.status(404).send("Không tìm thấy video.");
  const filePath = path.join(VIDEO_DIR, path.basename(item.filename));
  if (!fs.existsSync(filePath)) return res.status(404).send("Tệp video không còn trên máy chủ.");
  const stat = fs.statSync(filePath);
  const range = req.headers.range;
  if (range) {
    const [startText, endText] = range.replace(/bytes=/, "").split("-");
    const start = Number(startText);
    const end = endText ? Number(endText) : stat.size - 1;
    if (!Number.isInteger(start) || start < 0 || start >= stat.size || end < start || end >= stat.size) {
      return res.status(416).set("Content-Range", `bytes */${stat.size}`).end();
    }
    res.status(206).set({
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      "Content-Type": "video/mp4"
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }
  res.set({
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Content-Type": "application/octet-stream"
  });
  fs.createReadStream(filePath).pipe(res);
});

app.delete("/api/videos/:id", requireLogin, (req, res) => {
  const items = readVideos();
  const item = items.find(v => v.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Không tìm thấy video." });
  writeVideos(items.filter(v => v.id !== req.params.id));
  const filePath = path.join(VIDEO_DIR, path.basename(item.filename));
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use((err, _req, res, _next) => {
  console.error(err);
  const message = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
    ? "Video vượt quá giới hạn 2 GB."
    : (err.message || "Có lỗi máy chủ.");
  res.status(400).json({ error: message });
});

app.listen(PORT, "0.0.0.0", () => console.log(`THÀNH TRUNG+ running on port ${PORT}`));
