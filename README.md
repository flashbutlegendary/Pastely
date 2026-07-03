# Pastely — Paste once. Open anywhere.

Pastely is a production-quality, privacy-first web application designed to transfer text, code snippets, links, notes, and clipboard content between devices instantly.

---

## Technical Highlights

- **Zero-Knowledge Encryption**: AES-GCM 256-bit symmetric encryption runs entirely in the browser using the Web Crypto API. The encryption key is stored inside the URL fragment identifier (`#k=...`), which means it remains local and is **never transmitted to the server**.
- **Edge Native Stack**: Built for Cloudflare Workers (edge compute routing) and Cloudflare D1 (SQLite database at the edge) for maximum performance and global latency optimization.
- **Debounced Code Checking**: Custom codes (4–8 characters using a safe confusable-free alphabet) are checked for availability on-the-fly.
- **Browser History**: Stores the last 10 created codes locally in the browser (`localStorage`) for quick retrieval without any remote tracking.
- **Manual Deletions**: Creators get a unique `deleteToken` to manually delete pastes.
- **Hourly Cron Cleanup**: A Cloudflare Workers scheduled trigger runs every hour to wipe expired records completely from the database.

