# Grafana Dashboard — System Health Monitoring

> **Task 49** · Visualize CPU, memory, network, and application uptime using Prometheus + Grafana + Node Exporter + Blackbox Exporter.

---

## Documentation

Detailed docs are in the [`docs/`](docs/) folder:

| File | Contents |
|------|----------|
| [docs/01-setup.md](docs/01-setup.md) | Prerequisites, first-time setup |
| [docs/02-prometheus.md](docs/02-prometheus.md) | Scrape jobs, PromQL queries |
| [docs/03-alerts.md](docs/03-alerts.md) | Alert rules, adding new alerts |
| [docs/04-grafana.md](docs/04-grafana.md) | Dashboard panels, customization |
| [docs/05-react-app.md](docs/05-react-app.md) | React monitor UI, nginx proxy |
| [docs/06-troubleshooting.md](docs/06-troubleshooting.md) | Common issues and fixes |
| [docs/07-architecture.md](docs/07-architecture.md) | Component diagram, data flows |

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Services](#services)
- [Configuration](#configuration)
- [Prometheus](#prometheus)
- [Alerts](#alerts)
- [Grafana Dashboard](#grafana-dashboard)
- [React Monitor App](#react-monitor-app)
- [Monitoring color-spicez](#monitoring-color-spicez)
- [Makefile Commands](#makefile-commands)
- [Troubleshooting](#troubleshooting)

---

## Overview

This project sets up a full observability stack that:

- Collects **system metrics** (CPU, RAM, disk, network) via Node Exporter
- Probes **application availability** (color-spicez) via Blackbox Exporter
- Stores all metrics in **Prometheus** with alerting rules
- Visualizes everything in a **Grafana dashboard** (10 panels, 15s refresh)
- Provides a lightweight **React monitor app** as an alternative UI

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Docker Network                       │
│                   (monitoring bridge)                    │
│                                                         │
│  ┌──────────────┐     scrape     ┌─────────────────┐   │
│  │  Prometheus  │◄───────────────│  Node Exporter  │   │
│  │   :9090      │                │     :9100       │   │
│  │              │◄───────────────│ Blackbox Export │   │
│  └──────┬───────┘   probe/scrape │     :9115       │   │
│         │                        └────────┬────────┘   │
│         │ datasource                      │ probe       │
│         ▼                                 ▼             │
│  ┌──────────────┐              ┌──────────────────┐    │
│  │ crow-grafana │              │   color-spicez   │    │
│  │  :3001       │              │ (host) :4173     │    │
│  └──────────────┘              └──────────────────┘    │
│         │                                               │
│  ┌──────────────┐                                       │
│  │  React App   │  (alternate monitoring UI)            │
│  │  :5174       │                                       │
│  └──────────────┘                                       │
└─────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
grafana-monitoring/
├── .env                        # Port and URL configuration
├── Makefile                    # Shorthand commands
├── docker-compose.yml          # Full stack definition
├── prometheus/
│   ├── prometheus.yml          # Scrape jobs and rule file references
│   └── alerts.yml              # Alert rules (CPU, memory, uptime)
├── grafana/
│   ├── dashboard.json          # 10-panel dashboard definition
│   └── provisioning/
│       ├── datasources/        # Auto-provision datasources (optional)
│       └── dashboards/         # Auto-provision dashboards (optional)
└── react-app/
    ├── Dockerfile              # Multi-stage: node build → nginx serve
    ├── nginx.conf              # Reverse proxies /prometheus/ → prometheus:9090
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx             # Metric cards with live polling
        └── App.css
```

---

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Docker Desktop | 24+ | Container runtime |
| Docker Compose | v2+ | Multi-container orchestration |
| Node.js | 18+ | Building react-app and color-spicez |
| curl | any | Pushing dashboard via API |

---

## Quick Start

**1. Clone / navigate to project:**
```powershell
cd "d:/Devops#2/grafana-monitoring"
```

**2. Start the stack:**
```powershell
docker compose up -d --build
```

**3. Connect crow-grafana to monitoring network** *(first time only)*:
```powershell
docker network connect grafana-monitoring_monitoring crow-grafana
```

**4. Add Prometheus datasource to Grafana** *(first time only)*:
```powershell
curl -s -X POST http://admin:crow123@localhost:3001/api/datasources `
  -H "Content-Type: application/json" `
  -d '{"name":"mon-prometheus","type":"prometheus","url":"http://mon-prometheus:9090","access":"proxy"}'
```

**5. Push the dashboard:**
```powershell
# PowerShell
$dashboard = Get-Content grafana/dashboard.json -Raw
$body = '{"dashboard":' + $dashboard + ',"folderId":0,"overwrite":true}'
Invoke-RestMethod -Uri http://admin:crow123@localhost:3001/api/dashboards/db `
  -Method POST -ContentType "application/json" -Body $body
```

**6. Start color-spicez** (to make the probe go green):
```powershell
cd "d:/Devops#2/color-spicez"
npm run build
npx serve dist -l 4173
```

**7. Open Grafana:**
```
http://localhost:3001/d/syshealth-01
```

---

## Services

| Container | Image | Host Port | Internal Port | Purpose |
|-----------|-------|-----------|---------------|---------|
| `mon-prometheus` | prom/prometheus | 9091 | 9090 | Metrics store |
| `mon-node-exporter` | prom/node-exporter | 9101 | 9100 | Host system metrics |
| `mon-blackbox` | prom/blackbox-exporter | 9115 | 9115 | HTTP probe (color-spicez) |
| `react-app` | custom nginx | 5174 | 80 | Alternate monitoring UI |
| `crow-grafana` | grafana/grafana | 3001 | 3000 | Dashboard (pre-existing) |

> Ports shifted from defaults to avoid conflicts with other running containers.

---

## Configuration

All ports and URLs are set in `.env`:

```env
PROMETHEUS_PORT=9091
NODE_EXPORTER_PORT=9101
BLACKBOX_PORT=9115
REACT_APP_PORT=5174
COLOR_SPICEZ_URL=http://host.docker.internal:4173
```

To change a port, edit `.env` then restart:
```powershell
docker compose down
docker compose up -d
```

---

## Prometheus

**URL:** `http://localhost:9091`

### Scrape Jobs

| Job | Target | What it collects |
|-----|--------|-----------------|
| `prometheus` | `localhost:9090` | Prometheus self-metrics |
| `node-exporter` | `node-exporter:9100` | CPU, RAM, disk, network |
| `color-spicez` | via blackbox `→ host:4173` | HTTP status, response time |

### Useful Queries

```promql
# CPU usage %
100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)

# Memory usage %
(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100

# Network RX bytes/sec
rate(node_network_receive_bytes_total{device!="lo"}[1m])

# color-spicez up/down (1 = up, 0 = down)
probe_success{app="color-spicez"}

# color-spicez response time (ms)
probe_duration_seconds{app="color-spicez"} * 1000
```

---

## Alerts

Defined in `prometheus/alerts.yml`:

| Alert | Condition | Severity | Wait |
|-------|-----------|----------|------|
| `HighCPU` | CPU > 85% | warning | 1m |
| `HighMemory` | RAM > 90% | critical | 1m |
| `NodeDown` | node-exporter unreachable | critical | 30s |
| `ColorSpicezDown` | probe_success == 0 | warning | 30s |

View firing alerts at: `http://localhost:9091/alerts`

---

## Grafana Dashboard

**URL:** `http://localhost:3001/d/syshealth-01`
**Credentials:** `admin` / `crow123`
**Datasource:** `mon-prometheus`
**Refresh:** every 15s | **Range:** last 30 minutes

### Panels

| # | Type | Title | Metric |
|---|------|-------|--------|
| 1 | Stat | color-spicez Status | `probe_success` |
| 2 | Stat | Response Time | `probe_duration_seconds` |
| 3 | Stat | CPU Usage | `node_cpu_seconds_total` |
| 4 | Stat | Memory Usage | `node_memory_*` |
| 5 | Stat | Disk Usage | `node_filesystem_*` |
| 6 | Timeseries | CPU Over Time | rolling avg |
| 7 | Timeseries | Memory Over Time | rolling avg |
| 8 | Timeseries | Network I/O | RX + TX per device |
| 9 | Timeseries | color-spicez Probe Duration | response ms |
| 10 | Timeseries | color-spicez Uptime | 0/1 timeline |

### Re-push Dashboard After Edits

```powershell
# PowerShell
$dashboard = Get-Content grafana/dashboard.json -Raw
$body = '{"dashboard":' + $dashboard + ',"folderId":0,"overwrite":true}'
Invoke-RestMethod -Uri http://admin:crow123@localhost:3001/api/dashboards/db `
  -Method POST -ContentType "application/json" -Body $body
```

---

## React Monitor App

**URL:** `http://localhost:5174`

A minimal dark-theme dashboard built with React + Vite, served via nginx inside Docker. It queries Prometheus directly (proxied through nginx) and shows 4 live metric cards.

| Card | Query | Color logic |
|------|-------|-------------|
| CPU | avg idle rate | green < 50%, amber < 80%, red ≥ 80% |
| Memory | available/total | same thresholds |
| Net RX | receive bytes/s | blue (scaled to 10 MB/s max) |
| Net TX | transmit bytes/s | blue |

Refreshes every **15 seconds** with a live countdown ticker.

---

## Monitoring color-spicez

The `color-spicez` app (`d:/Devops#2/color-spicez`) is probed via **Blackbox Exporter** using HTTP GET. The probe checks for a `2xx` HTTP response.

**Start color-spicez so the probe goes green:**
```powershell
cd "d:/Devops#2/color-spicez"
npm run build
npx serve dist -l 4173
```

**To change the probed URL**, edit `prometheus/prometheus.yml`:
```yaml
- targets:
    - "http://host.docker.internal:4173"   # ← change port here
```
Then reload Prometheus:
```powershell
curl -X POST http://localhost:9091/-/reload
```

---

## Makefile Commands

```powershell
make up               # Build and start all containers
make down             # Stop all containers
make restart          # down + up
make logs             # Follow all container logs
make ps               # Show container status
make connect-grafana  # Connect crow-grafana to monitoring network
make push-dashboard   # Re-push dashboard.json to Grafana (Linux/WSL)
```

> On Windows PowerShell use the `docker compose` commands directly if `make` is unavailable.

---

## Troubleshooting

**Port already in use:**
```powershell
# Find what's using a port
netstat -ano | findstr :9091
# Change the port in .env and restart
```

**crow-grafana can't reach mon-prometheus:**
```powershell
# Re-connect to network
docker network connect grafana-monitoring_monitoring crow-grafana
# Verify
docker inspect crow-grafana --format "{{range .NetworkSettings.Networks}}{{.NetworkID}} {{end}}"
```

**color-spicez probe is DOWN (0):**
- Make sure `npx serve dist -l 4173` is running in `color-spicez/`
- Check `http://localhost:9115/probe?target=http://host.docker.internal:4173&module=http_2xx`

**No data in Grafana panels:**
- Confirm datasource UID matches `efgze1jiijfnkd` in `dashboard.json`
- Check `http://localhost:9091/targets` — all jobs should show `UP`

**Prometheus config error:**
```powershell
docker logs mon-prometheus 2>&1 | Select-String "error"
```
