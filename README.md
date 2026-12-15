# THÀNH TRUNG+ — Render deployment

## File structure
- server.js
- package.json
- public/index.html
- data/videos/ (created/used for uploaded videos)

## Render settings
- Runtime: Node
- Build Command: npm install
- Start Command: npm start
- Environment Variables:
  - SITE_PASSWORD = choose your own website password
  - SESSION_SECRET = a long random secret string
  - NODE_ENV = production

Optional persistent storage:
- Attach a Render Persistent Disk mounted at /var/data
- Add DATA_DIR=/var/data

Without a persistent disk, uploaded videos and JSON metadata stored on the service filesystem may be lost after restart or redeploy. The default express-session MemoryStore is suitable only for basic testing; a persistent session store is recommended for production.
