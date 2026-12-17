# Use Node.js LTS image
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source code
COPY server.js tracing.js ./

# Run as the unprivileged "node" user (uid 1000)
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://localhost:3000/health || exit 1

# node directly (not npm) so the process receives SIGTERM from Docker/Kubernetes
CMD ["node", "-r", "./tracing.js", "server.js"]
