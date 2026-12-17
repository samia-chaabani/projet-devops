# Final Report – Task Manager API

**Author:** <name> | **Repo:** <GitHub URL> | **Image:** <Docker Hub URL>

## 1. Architecture
Stateless REST API (Node.js 22, Express 5) with in-memory storage. Developer → GitHub (issue → branch → PR → review) → GitHub Actions
→ Docker Hub → Kubernetes (2 replicas behind a NodePort service). Prometheus scrapes `/metrics` every 5 s, Grafana visualises it.

## 2. Tools
Node.js/Express, Jest + Supertest, Docker/Compose, GitHub Actions, Kubernetes (minikube/kind), Prometheus, Grafana,
OpenTelemetry, Semgrep, Trivy, OWASP ZAP.

## 3. CI/CD
Each PR runs tests and a dependency audit, SAST, builds the image, scans it, deploys it to an ephemeral kind cluster and runs a ZAP API scan.
A merge to `main` publishes `latest` and a commit-SHA tag to Docker Hub.

## 4. Observability
- **Metrics**: request counter and latency histogram by method/route/status; Node.js runtime metrics; 3 Prometheus alerts (down, 5xx > 5 %, p95 > 500 ms).
- **Dashboard**: provisioned Grafana dashboard (golden signals, traffic, latency percentiles + heatmap, errors, runtime) with a route filter.
- **Logs**: structured JSON per request with `traceId`.
- **Tracing**: OpenTelemetry HTTP/Express spans as JSON lines; `X-Trace-Id` header correlates client, logs and spans.
- Evidence: <screenshots of /metrics, Grafana, `kubectl logs`, span lines>.

## 5. Security
- SAST: Semgrep (`p/javascript`, `p/nodejs`) – result: <summary>.
- DAST: OWASP ZAP API scan on the deployed service from `openapi.yaml` – result: <summary of alerts>.
- Hardening: non-root container, read-only root filesystem, dropped capabilities, resource limits, input validation, `npm audit` (0 production vulnerabilities), Trivy image scan.

## 6. Kubernetes
`k8s/deployment.yaml`: 2 replicas, readiness/liveness probes on `/health`, requests/limits, security context.
`k8s/service.yaml`: NodePort 30080 → 3000. Verified on kind in CI and on minikube locally.

## 7. Lessons learned
- Pin OpenTelemetry package versions together: peer-dependency ranges of its packages can conflict.
- Use the route template (`/api/tasks/:id`), not the raw URL, as a metric label to avoid cardinality explosions.
- Exclude health probes from traffic panels and logs, otherwise they dominate the data.
- Provisioning Grafana as code makes the dashboard reproducible and reviewable in a PR.
- Next steps: persistent database, Ingress + TLS, OTLP exporter (Jaeger/Tempo), cloud deployment (bonus).
