# Activar GitHub Actions CI/CD

## Estado actual

❌ **GitHub Actions preparado pero NO ACTIVADO**

El workflow está listo pero no se ejecutará hasta que completes estos pasos.

## Pasos para activar

### 1. Crear un Personal Access Token en Docker Hub

1. Ve a https://hub.docker.com/settings/security
2. Click en "New Access Token"
3. Dale un nombre: `github-actions-bun-ai-api`
4. Copia el token (no podrás verlo de nuevo)

### 2. Agregar Secrets en GitHub

1. Ve a tu repositorio en GitHub
2. Settings → Secrets and variables → Actions
3. Click en "New repository secret"

Crea estas dos secrets:

**Secret 1:**

- Name: `DOCKER_USERNAME`
- Value: `ariancoro` (tu usuario de Docker Hub)

**Secret 2:**

- Name: `DOCKER_PASSWORD`
- Value: `[el token que copiaste en paso 1]`

### 3. Hacer push a main

```bash
git push origin main
```

## ¿Qué pasa después?

✅ El workflow se ejecutará automáticamente:

- Construye la imagen para amd64 y arm64
- La sube a Docker Hub con tags:
  - `latest` (siempre la última de main)
  - `main` (rama actual)
  - SHA del commit (para rastrabilidad)

## Verificar que funciona

1. Ve a tu repositorio → Actions
2. Busca el workflow "Build and Push Docker Image"
3. Verifica que pasó ✅

## En el VPS

Luego solo necesitas:

```bash
docker pull ariancoro/bun-ai-api:latest
docker stop bun-ai-api  # si está corriendo
docker rm bun-ai-api
docker run -d -p 3001:3001 --restart unless-stopped ariancoro/bun-ai-api:latest
```

---

**Archivo del workflow:** `.github/workflows/docker-build-push.yml`
