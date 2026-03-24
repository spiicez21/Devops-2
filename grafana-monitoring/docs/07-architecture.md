# Architecture

How all components connect and why they're designed this way.

---

## Component Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    Host Machine (Windows)                        │
│                                                                  │
│  ┌─────────────┐                                                 │
│  │ color-spicez│  npm serve :4173  (React app — monitored)      │
│  └──────┬──────┘                                                 │
│         │ HTTP GET                                               │
│  ┌──────▼─────────────────────────────────────────────────────┐ │
│  │              Docker Bridge Network: monitoring              │ │
│  │                                                             │ │
│  │  ┌────────────────┐  scrape :9100  ┌──────────────────┐   │ │
│  │  │  mon-prometheus│◄───────────────│ mon-node-exporter│   │ │
│  │  │  prom/prometheus│               │ prom/node-exporter│  │ │
│  │  │  int:9090      │               └──────────────────┘   │ │
│  │  │                │  scrape :9115  ┌──────────────────┐   │ │
│  │  │                │◄───────────────│  mon-blackbox    │   │ │
│  │  │                │  (via relabel) │prom/blackbox-exp.│   │ │
│  │  └────────┬───────┘               └────────┬─────────┘   │ │
│  │           │ datasource                      │ probe HTTP  │ │
│  │           ▼                                 ▼             │ │
│  │  ┌──────────────┐               host.docker.internal:4173 │ │
│  │  │ crow-grafana │  (pre-existing, joined to this network) │ │
│  │  │ :3000 → host:3001                                      │ │
│  │  └──────────────┘                                         │ │
│  │                                                             │ │
│  │  ┌──────────────┐                                          │ │
│  │  │  react-app   │  (nginx, proxies /prometheus/ → prom)   │ │
│  │  │  :80 → host:5174                                        │ │
│  │  └──────────────┘                                          │ │
│  └─────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### System Metrics Flow
```
Host OS kernel
    │
    ▼
node-exporter (reads /proc, /sys)
    │  exposes /metrics at :9100
    ▼
Prometheus scrapes every 15s
    │  stores as time-series
    ▼
Grafana queries via PromQL
    │  renders panels
    ▼
Browser dashboard
```

### color-spicez Probe Flow
```
Prometheus (every 15s)
    │  GET blackbox-exporter:9115/probe?target=http://host.docker.internal:4173
    ▼
Blackbox Exporter
    │  HTTP GET → color-spicez app
    │  measures: status code, duration, content length
    ▼
Returns probe_success, probe_duration_seconds metrics
    │
    ▼
Prometheus stores result
    │
    ▼
Grafana displays uptime panel
```

### React App Query Flow
```
Browser (localhost:5174)
    │  GET /prometheus/api/v1/query?query=...
    ▼
nginx (react-app container)
    │  proxy_pass http://prometheus:9090/api/v1/query?...
    ▼
Prometheus
    │  returns JSON result
    ▼
nginx → Browser
    │
    ▼
React renders metric card
```

---

## Container Roles

| Container | Image | Role | Exposes |
|-----------|-------|------|---------|
| `mon-prometheus` | prom/prometheus | Time-series store, alert evaluator | `/api/v1/query`, `/targets`, `/alerts` |
| `mon-node-exporter` | prom/node-exporter | Reads host metrics from kernel | `/metrics` |
| `mon-blackbox` | prom/blackbox-exporter | Makes HTTP/TCP probes on behalf of Prometheus | `/probe` |
| `react-app` | custom (nginx) | Alternate monitoring UI, proxies Prometheus | `/` |
| `crow-grafana` | grafana/grafana | Dashboard visualization (pre-existing) | `/d/syshealth-01` |

---

## Networking

All containers share the `grafana-monitoring_monitoring` bridge network. This means they can reach each other by **container name** as hostname.

| From | To | Hostname used |
|------|----|---------------|
| Prometheus | node-exporter | `node-exporter` |
| Prometheus | blackbox | `blackbox-exporter` |
| react-app nginx | Prometheus | `prometheus` |
| crow-grafana | Prometheus | `mon-prometheus` |
| Blackbox | color-spicez | `host.docker.internal` (exits Docker) |

`crow-grafana` was originally on a different network and was **manually joined** to `grafana-monitoring_monitoring` via:
```powershell
docker network connect grafana-monitoring_monitoring crow-grafana
```

---

## Port Mapping

Ports were shifted from defaults to avoid conflicts with other running containers.

| Service | Default port | Our host port | Why shifted |
|---------|-------------|---------------|-------------|
| Prometheus | 9090 | 9091 | `crow-prometheus` uses 9090 |
| Node Exporter | 9100 | 9101 | Previous `node-exporter` used 9100 |
| Blackbox | 9115 | 9115 | No conflict |
| Grafana | 3000 | 3001 (crow) | `chat-frontend` uses 3000 |
| React app | 80 | 5174 | 5173 used by other dev server |

Internal Docker ports are unchanged — only the host-side bindings differ.

---

## Why Blackbox Exporter?

A React SPA like color-spicez has no `/metrics` endpoint to scrape. Blackbox Exporter solves this by **probing from the outside** — it acts like a synthetic user hitting the URL and reports:

- Did it get a 2xx response? (`probe_success`)
- How long did it take? (`probe_duration_seconds`)
- What status code? (`probe_http_status_code`)

This is called **black-box monitoring** (testing external behavior) as opposed to **white-box monitoring** (internal metrics from inside the app).
