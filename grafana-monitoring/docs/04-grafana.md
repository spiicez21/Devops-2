# Grafana Dashboard Reference

How the dashboard is built, what each panel shows, and how to customize it.

---

## Access

| Field | Value |
|-------|-------|
| URL | `http://localhost:3001/d/syshealth-01` |
| Username | `admin` |
| Password | `crow123` |
| Datasource | `mon-prometheus` |
| Auto-refresh | every 15s |
| Default time range | last 30 minutes |

---

## Dashboard Layout

```
┌──────────┬──────────┬──────────┬──────────┬──────────┐
│ Status   │ Response │   CPU    │  Memory  │   Disk   │  ← stat row
│ (UP/DOWN)│   (ms)   │   (%)    │   (%)    │   (%)    │
├──────────┴──────────┴──────────┴──────────┴──────────┤
│                                                        │
│     CPU Over Time          │   Memory Over Time        │  ← timeseries
│                            │                           │
├──────────────────────────────────────────────────────-┤
│                                                        │
│     Network I/O            │  color-spicez Duration    │  ← timeseries
│     (RX + TX)              │  (probe ms)               │
├────────────────────────────────────────────────────────┤
│                                                        │
│            color-spicez Uptime Timeline                │  ← full width
│                                                        │
└────────────────────────────────────────────────────────┘
```

---

## Panel Reference

### Panel 1 — color-spicez Status
- **Type:** Stat
- **Query:** `probe_success{app="color-spicez"}`
- **Display:** Background turns green (UP) or red (DOWN)
- **Value mapping:** `1 → UP`, `0 → DOWN`

---

### Panel 2 — Response Time
- **Type:** Stat
- **Query:** `probe_duration_seconds{app="color-spicez"} * 1000`
- **Unit:** milliseconds
- **Thresholds:** green < 500ms · yellow < 1000ms · red ≥ 1000ms

---

### Panel 3 — CPU Usage
- **Type:** Stat
- **Query:** `100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)`
- **Unit:** percent (0–100)
- **Thresholds:** green < 50% · yellow < 85% · red ≥ 85%

---

### Panel 4 — Memory Usage
- **Type:** Stat
- **Query:** `(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100`
- **Unit:** percent
- **Thresholds:** green < 70% · yellow < 90% · red ≥ 90%

---

### Panel 5 — Disk Usage
- **Type:** Stat
- **Query:** `(1 - (node_filesystem_avail_bytes{fstype!="tmpfs",mountpoint="/"} / node_filesystem_size_bytes{...})) * 100`
- **Unit:** percent
- **Thresholds:** green < 70% · yellow < 90% · red ≥ 90%

---

### Panel 6 — CPU Over Time
- **Type:** Timeseries
- **Query:** same as Panel 3
- **Visual:** line chart, 2px width, 10% fill opacity
- **Shows:** rolling trend, useful for spotting spikes

---

### Panel 7 — Memory Over Time
- **Type:** Timeseries
- **Query:** same as Panel 4
- **Visual:** line chart, 2px width, 10% fill opacity

---

### Panel 8 — Network I/O
- **Type:** Timeseries
- **Queries:**
  - `rate(node_network_receive_bytes_total{device!="lo"}[1m])` → RX per device
  - `rate(node_network_transmit_bytes_total{device!="lo"}[1m])` → TX per device
- **Unit:** bytes/sec (auto-scaled to KB/MB)
- **Shows:** one line per network interface

---

### Panel 9 — color-spicez Probe Duration
- **Type:** Timeseries
- **Query:** `probe_duration_seconds{app="color-spicez"} * 1000`
- **Unit:** milliseconds
- **Threshold line:** red at 1000ms

---

### Panel 10 — color-spicez Uptime Timeline
- **Type:** Timeseries (full width)
- **Query:** `probe_success{app="color-spicez"}`
- **Visual:** filled area, green when 1, drops to 0 when app is down
- **Shows:** historical uptime pattern

---

## Updating the Dashboard

### Option A — Edit in Grafana UI
1. Open dashboard → click **Edit** (top right)
2. Modify panels
3. Click **Save dashboard**
4. Export JSON: Dashboard settings → JSON Model → Copy to `grafana/dashboard.json`

### Option B — Edit JSON directly
1. Edit `grafana/dashboard.json`
2. Re-push via PowerShell:
```powershell
$dashboard = Get-Content grafana/dashboard.json -Raw
$body = '{"dashboard":' + $dashboard + ',"folderId":0,"overwrite":true}'
Invoke-RestMethod -Uri "http://admin:crow123@localhost:3001/api/dashboards/db" `
  -Method POST -ContentType "application/json" -Body $body
```

---

## Adding a New Panel

Append to the `panels` array in `dashboard.json`:

```json
{
  "id": 11,
  "type": "timeseries",
  "title": "Load Average",
  "gridPos": { "x": 0, "y": 26, "w": 24, "h": 6 },
  "datasource": { "type": "prometheus", "uid": "efgze1jiijfnkd" },
  "fieldConfig": {
    "defaults": {
      "unit": "short",
      "custom": { "lineWidth": 2, "fillOpacity": 8 }
    }
  },
  "targets": [
    { "expr": "node_load1",  "legendFormat": "1m"  },
    { "expr": "node_load5",  "legendFormat": "5m"  },
    { "expr": "node_load15", "legendFormat": "15m" }
  ]
}
```

Then re-push the dashboard.

---

## Datasource UID

The datasource UID `efgze1jiijfnkd` is assigned by Grafana when the datasource is created. If you ever recreate the datasource, update the UID in `dashboard.json`:

```powershell
# Get current datasource UID
curl http://admin:crow123@localhost:3001/api/datasources | ConvertFrom-Json
```

Then replace all occurrences of the old UID in `dashboard.json`.
