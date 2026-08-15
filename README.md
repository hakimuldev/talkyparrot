# Nowline signaling server

A tiny server that pairs up two waiting users and relays their WebRTC
connection-setup messages (offer/answer/ICE candidates). It never touches
video or audio — that goes directly between the two browsers once connected.

## Run it locally

```
npm install
npm start
```

Runs on `http://localhost:3001` by default (or `$PORT` if set).

## Deploy it (free/cheap options)

Any of these work — pick whichever you're most comfortable with:

- **Railway** (railway.app) — connect your GitHub repo, it auto-detects
  Node and deploys. Free tier available.
- **Render** (render.com) — "New Web Service", connect repo, build
  command `npm install`, start command `npm start`. Free tier available.
- **Fly.io** (fly.io) — `fly launch` in this folder, follow the prompts.

After deploying, you'll get a public URL like
`https://your-app-name.up.railway.app`. Copy it.

## Connect the client

Open `random-video-chat-client.html` and near the top of the `<script>`
tag, change:

```js
const SERVER_URL = "https://your-server-url.example.com";
```

to the URL you got from deploying. Re-open the HTML file (or re-host it),
and it will now match real users across any network, not just inside this
chat.

## Google Sign-In (optional)

The client has a real Google Sign-In button, but it needs your own OAuth
Client ID:

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create a project if you don't have one, then **Create Credentials →
   OAuth client ID → Web application**.
3. Under **Authorized JavaScript origins**, add the exact URL(s) where
   you'll host the HTML file (e.g. `https://yourapp.netlify.app`).
4. Copy the generated Client ID and paste it into the client file:
   ```js
   const GOOGLE_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";
   ```

This shows the person's name/photo after signing in, entirely
client-side. It does **not** create a secure server session — if you want
sign-in to gate access or be trusted server-side, you'd need to verify
the ID token on your server (Google's `google-auth-library` package
does this) rather than trusting the browser alone.

## Country matching

The Country button on the client sends the selected country to the
server with each `find-partner` request. The server tries to pair people
with the same country first, and falls back to matching with anyone if
no same-country match is waiting. This is a best-effort preference, not
a hard filter — it keeps wait times reasonable instead of leaving people
stuck waiting forever for a rare country match.

## About TURN

This server only handles matchmaking and signaling — it does not relay
video/audio. The client currently uses a public STUN server, which lets
most peers connect directly. Some networks (strict corporate NAT, some
mobile carriers) will fail to connect without a TURN relay. If you start
seeing failed connections, add a TURN server (self-hosted with `coturn`,
or a managed one like Twilio/Metered.ca) and add it to the `iceServers`
list in the client's `RTCPeerConnection` config.

## About safety

This server has no moderation, reporting enforcement, rate limiting, or
age verification — it's a working demo of the matchmaking mechanics, not
a production-ready public service. Please don't open this to strangers at
scale without adding those protections first.
