# Stage 1: Build
FROM --platform=$BUILDPLATFORM oven/bun:latest AS builder

ARG TARGETPLATFORM
ARG BUILDPLATFORM

WORKDIR /app

# Copiar archivos de dependencias
COPY package.json package.json
COPY tsconfig.json tsconfig.json

# Instalar dependencias
RUN bun install

# Copiar código fuente
COPY index.ts index.ts
COPY types.ts types.ts
COPY services/ services/

# Stage 2: Runtime
FROM oven/bun:latest

WORKDIR /app

# Copiar archivos instalados del builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Copiar código fuente
COPY index.ts index.ts
COPY types.ts types.ts
COPY services/ services/

# Exponer puerto
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD bun run -e "fetch('http://localhost:3001').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Comando para ejecutar la aplicación
CMD ["bun", "run", "index.ts"]
