#!/usr/bin/env node
/**
 * scripts/google-auth.mjs
 * 
 * One-time script to get a Google OAuth2 refresh token.
 * Run this once: node scripts/google-auth.mjs
 * 
 * It will:
 * 1. Open a browser for you to log in with your Google account
 * 2. Print a refresh token
 * 3. You paste that token into .env.local as GOOGLE_REFRESH_TOKEN=...
 */

import { google } from "googleapis";
import http from "http";
import { URL } from "url";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "413451618188-ln93tf1b10mi2p06nv4e2edj3q5p3o5k.apps.googleusercontent.com";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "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";
const REDIRECT_PORT = 3333;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;

const SCOPES = [
  "https://www.googleapis.com/auth/drive.file", // Only files created by this app
];

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",   // This gives us a refresh_token
  prompt: "consent",        // Force consent to always get refresh_token
  scope: SCOPES,
});

console.log("\n🔐 Google Drive Authorization for OpenAisle\n");
console.log("Opening your browser...\n");

// Start a tiny local server to catch the OAuth callback
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${REDIRECT_PORT}`);

  if (url.pathname === "/callback") {
    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");

    if (error) {
      res.writeHead(400, { "Content-Type": "text/html" });
      res.end(`<h1>❌ Authorization failed</h1><p>${error}</p>`);
      console.error("\n❌ Authorization failed:", error);
      process.exit(1);
    }

    if (!code) {
      res.writeHead(400, { "Content-Type": "text/html" });
      res.end("<h1>❌ No authorization code received</h1>");
      process.exit(1);
    }

    try {
      const { tokens } = await oauth2Client.getToken(code);

      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`
        <html>
          <body style="font-family: system-ui; max-width: 600px; margin: 40px auto; padding: 20px;">
            <h1>✅ Authorization successful!</h1>
            <p>You can close this tab and go back to the terminal.</p>
          </body>
        </html>
      `);

      console.log("\n✅ Authorization successful!\n");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("\nAdd this to your .env.local file:\n");
      console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

      if (!tokens.refresh_token) {
        console.warn("⚠️  No refresh_token received. This can happen if you've already authorized.");
        console.warn("   Go to https://myaccount.google.com/permissions, remove 'OpenAisle Drive Uploader',");
        console.warn("   then run this script again.\n");
      }

      // Give time for HTTP response to flush
      setTimeout(() => {
        server.close();
        process.exit(0);
      }, 1000);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/html" });
      res.end(`<h1>❌ Token exchange failed</h1><pre>${err.message}</pre>`);
      console.error("\n❌ Token exchange failed:", err.message);
      process.exit(1);
    }
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(REDIRECT_PORT, () => {
  console.log(`Listening on http://localhost:${REDIRECT_PORT}/callback\n`);
  console.log(`If the browser doesn't open automatically, go to:\n\n${authUrl}\n`);

  // Try to open browser
  import("child_process").then(({ exec }) => {
    const platform = process.platform;
    const cmd = platform === "darwin" ? "open" 
      : platform === "win32" ? "start" 
      : "xdg-open";
    try { exec(`${cmd} "${authUrl}"`); } catch { /* ignore */ }
  });
});
