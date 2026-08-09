# FATHOM

A shared sea. Every visitor is a light. The water is a function of the people:
more of you, more sea. A click is a ripple everyone sees.

The account lives at `/deep`.

## Run

```
npm install
npm start
```

Open http://localhost:3000

## Host (free)

- Render: new *Web Service*, build command `npm install`, start command
  `npm start`, runtime Node 18+. The service sleeps when idle and wakes
  cold on arrival — that is intended.
- Any host that can run a Node process and expose a WebSocket port works
  (Fly, Railway, a VPS). No database. No state except who is here right now.

Environment variable `PORT` is respected (Render/Railway/Fly set it).
