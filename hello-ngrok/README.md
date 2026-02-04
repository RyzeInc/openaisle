# hello-ngrok

Simple helper to expose your local Next.js dev server (port 3000) via ngrok.

Usage:

1. Install deps (if not already):

   npm install

2. Set your ngrok authtoken (copy it from https://dashboard.ngrok.com/get-started/your-authtoken):

   export NGROK_AUTHTOKEN="<your-token>"

3. Start your Next dev server in one terminal:

   npm run dev

4. In another terminal, start the ngrok tunnel:

   npm run ngrok

5. The script prints the public ngrok URL (e.g. https://abcd-1234.ngrok.app) — open it on your phone.

Notes:
- Use `basic_auth` or other options in `ngrok-forward.js` if you want to protect the tunnel.
- Free accounts give temporary random subdomains; a paid account allows reserved subdomains and longer sessions.
