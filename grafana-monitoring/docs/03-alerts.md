# Alerting Reference

How alerts are defined, how they fire, and how to add new ones.

---

## How Alerting Works

```
prometheus.yml                alerts.yml
  evaluation_interval: 15s ──► rule groups ──► PENDING ──► FIRING
                                                  │
                                              (wait `for` duration)
```

1. Prometheus evaluates every alert rule every `evaluation_interval` (15s)
2. If the condition is true, the alert enters **PENDING**
3. After the `for` duration passes, it becomes **FIRING**
4. View firing alerts at `http://localhost:9091/alerts`

---

## Current Alert Rules

File: `prometheus/alerts.yml`

---

### HighCPU

```yaml
alert: HighCPU
expr: 100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100) > 85
for: 1m
labels:
  severity: warning
annotations:
  summary: "CPU usage above 85%"
```

| Field | Value |
|-------|-------|
| Triggers when | CPU > 85% sustained for 1 minute |
| Severity | warning |
| Use case | Detect runaway processes, compilation spikes |

---

### HighMemory

```yaml
alert: HighMemory
expr: (1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100 > 90
for: 1m
labels:
  severity: critical
annotations:
  summary: "Memory usage above 90%"
```

| Field | Value |
|-------|-------|
| Triggers when | RAM > 90% sustained for 1 minute |
| Severity | critical |
| Use case | Prevent OOM kills, detect memory leaks |

---

### NodeDown

```yaml
alert: NodeDown
expr: up{job="node-exporter"} == 0
for: 30s
labels:
  severity: critical
annotations:
  summary: "Node exporter is unreachable"
```

| Field | Value |
|-------|-------|
| Triggers when | node-exporter scrape fails for 30s |
| Severity | critical |
| Use case | Detect container or host crash |

---

### ColorSpicezDown

```yaml
alert: ColorSpicezDown
expr: probe_success{app="color-spicez"} == 0
for: 30s
labels:
  severity: warning
annotations:
  summary: "color-spicez app is unreachable"
```

| Field | Value |
|-------|-------|
| Triggers when | HTTP probe fails for 30s |
| Severity | warning |
| Use case | Detect app crash or port change |

---

## Alert States

| State | Meaning |
|-------|---------|
| `inactive` | Condition is false — all clear |
| `pending` | Condition is true but `for` timer not expired |
| `firing` | Condition true + `for` timer expired — alert is active |

---

## Adding a New Alert

### Example: High Disk Usage

Add to `prometheus/alerts.yml` under the existing `rules:` list:

```yaml
- alert: HighDisk
  expr: (1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100 > 80
  for: 2m
  labels:
    severity: warning
  annotations:
    summary: "Disk usage above 80% on /"
```

Then reload Prometheus:
```powershell
curl -X POST http://localhost:9091/-/reload
```

### Example: Slow Response Time

```yaml
- alert: SlowColorSpicez
  expr: probe_duration_seconds{app="color-spicez"} * 1000 > 800
  for: 2m
  labels:
    severity: warning
  annotations:
    summary: "color-spicez response time above 800ms"
```

---

## Severity Levels

| Level | Meaning | Suggested action |
|-------|---------|-----------------|
| `info` | Informational only | Log, no action needed |
| `warning` | Degraded but not broken | Investigate soon |
| `critical` | Service impact | Immediate action required |

---

## Testing an Alert

Manually trigger `HighCPU` in Prometheus expression browser:
```promql
# Simulate — force expression to be true
vector(90) > 85
```

Or use the API to check current alert state:
```powershell
curl http://localhost:9091/api/v1/alerts | ConvertFrom-Json | Select -ExpandProperty data
```
