# Card Router + Cap Planner

A mobile-first, installable PWA built with vanilla HTML, CSS, and JavaScript. Spending data is stored in the browser on the current device; use **Alerts → Export JSON** to move it between devices.

## Run locally

Serve this directory over HTTP (service workers require HTTPS, except on localhost):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. For deployment, publish the directory to any static host with HTTPS.

## Install

- **Android:** Open the hosted app in Chrome and choose **Install app** or **Add to Home screen**.
- **iPhone/iPad:** Open the hosted app in Safari, tap **Share**, then **Add to Home Screen**.

The service worker caches the app shell for offline use after the first successful visit.
