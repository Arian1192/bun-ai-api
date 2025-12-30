# Configurar Variables de Entorno en VPS

## Opción 1: Con archivo `.env` (Recomendado)

### 1. En el VPS, crea el archivo `.env`:

```bash
nano /home/usuario/bun-ai-api/.env
```

Copia y modifica:

```env
PORT=3001
GROQ_API_KEY=tu_clave_groq_aqui
CEREBRAS_API_KEY=tu_clave_cerebras_aqui
```

Presiona `Ctrl+O`, `Enter`, `Ctrl+X` para guardar.

### 2. Actualiza `docker-compose.yml` para usar el archivo `.env`:

```yaml
version: '3.8'

services:
  bun-api:
    image: ariancoro/bun-ai-api:latest
    container_name: bun-ai-api
    ports:
      - '3001:3001'
    env_file:
      - .env
    restart: unless-stopped
```

### 3. Ejecuta:

```bash
docker-compose up -d
```

---

## Opción 2: Variables directas en docker-compose.yml

```yaml
version: '3.8'

services:
  bun-api:
    image: ariancoro/bun-ai-api:latest
    container_name: bun-ai-api
    ports:
      - '3001:3001'
    environment:
      - PORT=3001
      - GROQ_API_KEY=tu_clave_groq_aqui
      - CEREBRAS_API_KEY=tu_clave_cerebras_aqui
    restart: unless-stopped
```

---

## Opción 3: Con docker run directo

```bash
docker run -d \
  -p 3001:3001 \
  -e PORT=3001 \
  -e GROQ_API_KEY=tu_clave_groq_aqui \
  -e CEREBRAS_API_KEY=tu_clave_cerebras_aqui \
  --restart unless-stopped \
  --name bun-ai-api \
  ariancoro/bun-ai-api:latest
```

---

## Obtener las claves API

### Groq

1. Ve a https://console.groq.com/keys
2. Crea una nueva API key
3. Cópiala a `GROQ_API_KEY`

### Cerebras

1. Ve a https://console.cerebras.ai/api-keys
2. Crea una nueva API key
3. Cópiala a `CEREBRAS_API_KEY`

---

## Verificar que funciona

```bash
# Ver logs
docker logs bun-ai-api

# Probar la API
curl -X POST http://tu-ip-vps:3001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hola, ¿cómo estás?"}
    ]
  }'
```

---

## Notas de seguridad

⚠️ **NUNCA** commits las claves reales a Git

- El archivo `.env` está en `.gitignore`
- Solo `.env.example` se versionea
- Usa variables de entorno en producción, nunca variables hardcodeadas
