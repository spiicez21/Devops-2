# React Monitor App

Lightweight alternative monitoring UI — dark terminal aesthetic, live polling, no Grafana required.

---

## Access

**URL:** `http://localhost:5174`

Built with React 18 + Vite, served inside Docker via nginx. No login required.

---

## What It Shows

| Card | Metric | Query |
|------|--------|-------|
| CPU | Average usage % across all cores | `100-(avg(rate(node_cpu_seconds_total{mode="idle"}[1m]))*100)` |
| Memory | Used / total RAM % | `(1-(node_memory_MemAvailable_bytes/node_memory_MemTotal_bytes))*100` |
| Net RX | Inbound bytes/sec | `rate(node_network_receive_bytes_total{device!="lo"}[1m])` |
| Net TX | Outbound bytes/sec | `rate(node_network_transmit_bytes_total{device!="lo"}[1m])` |

Each card has:
- Large metric value
- Color-coded bar indicator
- Scale labels (0 → 50 → 100)
- Last sync time + countdown to next refresh

---

## Color Thresholds

| Color | Meaning | CPU/RAM threshold | Network |
|-------|---------|-------------------|---------|
| Green | Normal | < 50% | always |
| Amber | Elevated | 50–79% | — |
| Red | Critical | ≥ 80% | — |
| Blue | Informational | network only | all values |

Network bars are scaled relative to 10 MB/s max.

---

## How Prometheus Queries Work

The React app queries Prometheus through the nginx proxy:

```
Browser → nginx (/prometheus/*) → prometheus:9090
```

`nginx.conf`:
```nginx
location /prometheus/ {
    proxy_pass http://prometheus:9090/;
}
```

This avoids CORS issues since the browser only talks to nginx on the same origin.

---

## File Structure

```
react-app/
├── Dockerfile         # node:20-alpine build → nginx:alpine serve
├── nginx.conf         # proxies /prometheus/ + SPA fallback
├── package.json       # react + react-dom + vite
├── vite.config.js     # dev proxy for local development
├── index.html         # loads IBM Plex Mono from Google Fonts
└── src/
    ├── main.jsx       # ReactDOM.createRoot entry point
    ├── App.jsx        # fetch logic + polling + MetricCard components
    └── App.css        # dark theme variables + layout
```

---

## Running Locally (Dev Mode)

For hot-reload development outside Docker:

```powershell
cd "d:/Devops#2/grafana-monitoring/react-app"
npm install
npm run dev
```

Vite proxy config (`vite.config.js`) forwards `/prometheus/` to `http://localhost:9091` so queries work against the running Prometheus container.

---

## Rebuilding the Docker Image

After code changes:
```powershell
cd "d:/Devops#2/grafana-monitoring"
docker compose up -d --build react-app
```

---

## Polling Interval

The app polls every **15 seconds** to match Prometheus scrape interval. Changing it:

In `src/App.jsx`, line with `setInterval(fetchAll, 15000)` — update `15000` to desired ms.

Then rebuild:
```powershell
docker compose up -d --build react-app
```
