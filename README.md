# Task Manager API – DevOps Project

Small REST API (Node.js / Express, `server.js` < 150 lines) with the full DevOps toolchain:
Docker, GitHub Actions CI/CD, Kubernetes, Prometheus + Grafana, JSON logs, OpenTelemetry tracing,
SAST (Semgrep) and DAST (OWASP ZAP).

## API
| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/metrics` | Prometheus metrics |
| GET | `/api/tasks` | List tasks |
| GET | `/api/tasks/:id` | Get one task |
| POST | `/api/tasks` | Create `{"title": "..."}` |
| PUT | `/api/tasks/:id` | Update `{"title": "...", "completed": true}` |
| DELETE | `/api/tasks/:id` | Delete a task |

The full contract is in [`openapi.yaml`](openapi.yaml).

## Run locally
```bash
npm ci
npm test
npm start            # http://localhost:3000  (tracing enabled)
```

## Docker
```bash
docker build -t devops-project .
docker run --rm -p 3000:3000 devops-project
```

## Docker Compose (API + Prometheus + Grafana)
```bash
docker compose up --build
./scripts/load.sh            # generates demo traffic (200s, 404s, 400s) for 2 minutes
```
| Service | URL |
|---|---|
| API | http://localhost:3000 |
| Prometheus | http://localhost:9090 (Alerts tab: `TaskManagerDown`, `HighErrorRate`, `HighLatencyP95`) |
| Grafana | http://localhost:3001 (login `admin` / `admin`) – the **Task Manager API** dashboard opens by default |

Datasource and dashboard are provisioned from `monitoring/grafana/`, nothing to configure by hand.

### Dashboard
- **Overview**: service status, traffic, 5xx rate, 4xx rate, p95 latency, total requests.
- **Traffic**: requests/s by route and by status code.
- **Latency**: p50/p95/p99, p95 per route, latency heatmap.
- **Errors**: 4xx/5xx per route and a requests-by-route/status table.
- **Node.js runtime**: CPU, memory, heap, event loop lag, active handles.
- A `Route` variable filters every panel. `/health` (probes) is excluded from traffic panels.

## Kubernetes (minikube or kind)
```bash
# set your Docker Hub user in k8s/deployment.yaml (DOCKERHUB_USER), then:
minikube start
kubectl apply -f k8s/
kubectl rollout status deployment/task-manager
minikube service task-manager --url
```
With kind and a local image:
```bash
kind create cluster
docker build -t task-manager:local . && kind load docker-image task-manager:local
sed -i 's|image: .*|image: task-manager:local|' k8s/deployment.yaml
kubectl apply -f k8s/ && kubectl port-forward svc/task-manager 3000:80
```

## Observability
- **Metrics**: `http_requests_total` and `http_request_duration_seconds` (labels `method`, `route`, `status_code`) + Node.js default metrics at `/metrics`.
- **Logs**: one JSON line per request (`timestamp, level, method, route, statusCode, durationSeconds, traceId`); server errors log the stack trace. `kubectl logs -l app=task-manager`.
- **Tracing**: OpenTelemetry (`tracing.js`) instruments HTTP and Express; each finished span is printed as a JSON line (`"type":"span"`). The `traceId` is the same in spans, request logs and the `X-Trace-Id` response header, so one request can be followed end to end.

## CI/CD (`.github/workflows/ci.yml`)
`test` (Jest + `npm audit`) → `sast` (Semgrep) → `deploy-and-dast` (build image, Trivy scan, deploy on a kind cluster, OWASP ZAP API scan driven by `openapi.yaml`) → `publish` (push to Docker Hub, `main` only).

Secrets to create (Settings → Secrets and variables → Actions): `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`.
Evidence (Semgrep report, ZAP HTML report, `/metrics` snapshot, pod logs) is uploaded as workflow artifacts.
