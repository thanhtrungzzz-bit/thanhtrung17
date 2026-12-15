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

const uploadDir = path.join(__dirname, "public", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: "ttplus.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + safe);
  }
});
const videoUpload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new Error("Chỉ chấp nhận tệp video."));
  }
});

function requireLogin(req, res, next) {
  if (!req.session.authenticated) return res.status(401).json({ ok: false, message: "Bạn cần đăng nhập." });
  next();
}

app.post("/login", (req, res) => {
  if (String(req.body.key || "") !== SITE_PASSWORD) {
    return res.status(401).json({ ok: false, message: "Mã truy cập chưa đúng. Thử lại nhé." });
  }
  req.session.authenticated = true;
  res.json({ ok: true });
});
app.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get("/session", (req, res) => res.json({ authenticated: !!req.session.authenticated }));

app.get("/api/videos", requireLogin, (_req, res) => {
  const names = fs.readdirSync(uploadDir).filter(n => /\.(mp4|webm|ogg|mov|m4v)$/i.test(n));
  res.json(names.map(name => ({ name, url: "/uploads/" + encodeURIComponent(name) })));
});
app.post("/api/videos", requireLogin, (req, res, next) => {
  videoUpload.single("video")(req, res, err => {
    if (err) return res.status(400).json({ ok: false, message: err.message || "Không tải được video." });
    if (!req.file) return res.status(400).json({ ok: false, message: "Bạn chưa chọn video." });
    res.json({ ok: true, name: req.file.filename, url: "/uploads/" + encodeURIComponent(req.file.filename) });
  });
});
app.delete("/api/videos/:name", requireLogin, (req, res) => {
  const name = path.basename(req.params.name);
  const target = path.join(uploadDir, name);
  if (!fs.existsSync(target)) return res.status(404).json({ ok: false });
  fs.unlinkSync(target);
  res.json({ ok: true });
});

app.use("/uploads", express.static(uploadDir));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ ok: false, message: err.message || "Đã có lỗi xảy ra." });
});
app.listen(PORT, () => console.log(`THÀNH TRUNG+ listening on ${PORT}`));
