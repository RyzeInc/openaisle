// Minimal ngrok forward script for exposing local port 3000
import ngrok from "@ngrok/ngrok";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

// Load .env.local manually (no dotenv dependency)
const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");
try {
  const envContent = readFileSync(envPath, "utf-8");
  envContent.split("\n").forEach((line) => {
    const [key, ...valueParts] = line.split("=");
    if (key && !key.startsWith("#") && valueParts.length > 0) {
      const value = valueParts.join("=").trim();
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = value;
      }
    }
  });
} catch (e) {
  console.warn("Could not load .env.local:", e.message);
}

(async () => {
  try {
    // Use authtoken from NGROK_AUTHTOKEN env var
    const listener = await ngrok.forward({ addr: 3000, authtoken_from_env: true });
    console.log("ngrok public URL:", listener.url());
    console.log("Press Ctrl+C to exit and close the tunnel.");

    // Keep process alive
    process.stdin.resume();
  } catch (err) {
    console.error("ngrok error:", err);
    process.exit(1);
  }
})();
