const express = require("express");
const client = require("@prometheus-io/client");
const { trace } = require("@opentelemetry/api");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// ---------- Metrics (Prometheus) ----------
client.collectDefaultMetrics();

const labelNames = ["method", "route", "status_code"];
const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames
});
const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});

app.get("/metrics", async (req, res) => {
  try {
    res.set("Content-Type", client.register.contentType);
    res.end(await client.register.metrics());
  } catch (error) {
    res.status(500).end(error.message);
  }
});

// ---------- Structured JSON logs ----------
const log = (level, message, fields = {}) =>
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...fields }));

// Request monitoring: metrics + one JSON log line per request (with trace id)
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  const traceId = trace.getActiveSpan()?.spanContext().traceId;
  if (traceId) res.set("X-Trace-Id", traceId);

  res.on("finish", () => {
    const duration = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route?.path ? req.baseUrl + req.route.path : "unmatched";
    const labels = { method: req.method, route, status_code: String(res.statusCode) };

    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, duration);

    if (route !== "/health") { // keep probe noise out of the logs
      log("info", "request", {
        method: req.method, route, statusCode: res.statusCode,
        durationSeconds: Number(duration.toFixed(4)), traceId
      });
    }
  });

  next();
});

// ---------- Routes ----------
let tasks = [
  { id: 1, title: "Learn DevOps", completed: false },
  { id: 2, title: "Build REST API", completed: false }
];
const findTask = (req) => tasks.find((t) => t.id === Number(req.params.id));
const notFound = (res) => res.status(404).json({ error: "Task not found" });

app.get("/health", (req, res) => res.status(200).json({ status: "OK" }));

app.get("/api/tasks", (req, res) => res.json(tasks));

app.get("/api/tasks/:id", (req, res) => {
  const task = findTask(req);
  return task ? res.json(task) : notFound(res);
});

app.post("/api/tasks", (req, res) => {
  const { title } = req.body ?? {};
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Title is required" });
  }
  const task = {
    id: tasks.length ? Math.max(...tasks.map((t) => t.id)) + 1 : 1,
    title: title.trim(),
    completed: false
  };
  tasks.push(task);
  res.status(201).json(task);
});

app.put("/api/tasks/:id", (req, res) => {
  const task = findTask(req);
  if (!task) return notFound(res);

  const { title, completed } = req.body ?? {};
  if (typeof title === "string" && title.trim()) task.title = title.trim();
  if (typeof completed === "boolean") task.completed = completed;
  res.json(task);
});

app.delete("/api/tasks/:id", (req, res) => {
  const index = tasks.findIndex((t) => t.id === Number(req.params.id));
  if (index === -1) return notFound(res);

  tasks.splice(index, 1);
  res.json({ message: "Task deleted successfully" });
});

// ---------- Error handling ----------
app.use((req, res) => res.status(404).json({ error: "Not found" }));

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) log("error", err.message, { stack: err.stack, route: req.path });
  res.status(status).json({ error: status >= 500 ? "Internal server error" : err.message });
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => log("info", `Task API running on http://localhost:${PORT}`));
}

module.exports = app;
