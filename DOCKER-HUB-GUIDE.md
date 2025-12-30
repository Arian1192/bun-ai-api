# Guía de Despliegue a Docker Hub

## Requisitos previos

1. **Cuenta en Docker Hub**: Crea una en https://hub.docker.com (si no tienes)
2. **Docker instalado**: En tu máquina local
3. **Docker CLI autenticado**: Ejecuta `docker login`

## Opción 1: Script automático (Recomendado)

```bash
# 1. Dar permisos de ejecución
chmod +x deploy-dockerhub.sh

# 2. Ejecutar con tu usuario de Docker Hub
./deploy-dockerhub.sh tu-usuario-dockerhub
```

El script automáticamente:

- Construye la imagen
- Etiqueta con versión (fecha) y `latest`
- Te pide iniciar sesión en Docker Hub
- Sube ambas versiones

## Opción 2: Comando manual paso a paso

```bash
# 1. Construir la imagen
docker build -t bun-ai-api:latest .

# 2. Etiquetarla para Docker Hub
docker tag bun-ai-api:latest tu-usuario-dockerhub/bun-ai-api:latest
docker tag bun-ai-api:latest tu-usuario-dockerhub/bun-ai-api:1.0.0

# 3. Autenticarse en Docker Hub
docker login

# 4. Subir la imagen
docker push tu-usuario-dockerhub/bun-ai-api:latest
docker push tu-usuario-dockerhub/bun-ai-api:1.0.0
```

## Descargar y ejecutar desde Docker Hub

Una vez subida, en tu VPS:

```bash
# Descargar la imagen
docker pull tu-usuario-dockerhub/bun-ai-api:latest

# Ejecutar
docker run -d \
  --name bun-ai-api \
  -p 3001:3001 \
  --restart unless-stopped \
  tu-usuario-dockerhub/bun-ai-api:latest
```

## Con docker-compose en el VPS

Crea un archivo `docker-compose.yml` en tu VPS:

```yaml
version: '3.8'

services:
  bun-api:
    image: tu-usuario-dockerhub/bun-ai-api:latest
    container_name: bun-ai-api
    ports:
      - '3001:3001'
    environment:
      - PORT=3001
    restart: unless-stopped
    pull_policy: always # Siempre descarga la última versión
```

Luego ejecuta:

```bash
docker-compose up -d
```

## Notas importantes

- Reemplaza `tu-usuario-dockerhub` con tu usuario real
- El script etiqueta con versión automática (formato: YYYY.MM.DD)
- Usa `docker pull` periódicamente para obtener actualizaciones
- Configura webhooks en Docker Hub para despliegues automáticos (opcional)

## Solución de problemas

**Error "unauthorized"**: Ejecuta `docker login` nuevamente
**Error "denied"**: Verifica que el repositorio sea privado o que tengas permisos
**Imagen no se actualiza**: Usa `docker pull --no-cache` o especifica una versión diferente
