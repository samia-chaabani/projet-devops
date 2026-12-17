// Basic distributed tracing (OpenTelemetry). Loaded before the app: node -r ./tracing.js server.js
const { NodeTracerProvider } = require("@opentelemetry/sdk-trace-node");
const { SimpleSpanProcessor } = require("@opentelemetry/sdk-trace-base");
const { registerInstrumentations } = require("@opentelemetry/instrumentation");
const { HttpInstrumentation } = require("@opentelemetry/instrumentation-http");
const { ExpressInstrumentation } = require("@opentelemetry/instrumentation-express");
const { resourceFromAttributes } = require("@opentelemetry/resources");

// One JSON line per finished span, on stdout next to the request logs
const jsonExporter = {
  export(spans, done) {
    for (const s of spans) {
      const { traceId, spanId } = s.spanContext();
      console.log(JSON.stringify({
        type: "span", name: s.name, traceId, spanId,
        parentSpanId: s.parentSpanContext?.spanId,
        durationMs: Number((s.duration[0] * 1e3 + s.duration[1] / 1e6).toFixed(3)),
        route: s.attributes["http.route"], statusCode: s.attributes["http.response.status_code"] ?? s.attributes["http.status_code"]
      }));
    }
    done({ code: 0 });
  },
  shutdown: () => Promise.resolve()
};

new NodeTracerProvider({
  resource: resourceFromAttributes({ "service.name": "task-manager" }),
  spanProcessors: [new SimpleSpanProcessor(jsonExporter)]
}).register();

registerInstrumentations({
  instrumentations: [
    new HttpInstrumentation({ ignoreIncomingRequestHook: (req) => ["/health", "/metrics"].includes(req.url) }),
    new ExpressInstrumentation({ ignoreLayersType: ["middleware", "router"] })
  ]
});
