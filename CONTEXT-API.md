# API de Contexto - Documentación

## Endpoints

### 1. POST /chat - Chat con Contexto Persistente

Envía un mensaje y obtiene una respuesta del servicio IA actual. El contexto se mantiene automáticamente entre requests.

**Request:**

```bash
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "¿Cuál es 2+2?"
      }
    ]
  }'
```

**Response (Stream):**

```
4

Headers:
- X-Service-Used: groq
- X-Context-Messages: 2
- X-Tokens-Used: 150
```

---

### 2. GET /history - Obtener Historial Completo

Retorna toda la conversación actual con metadata.

**Request:**

```bash
curl http://localhost:3001/history
```

**Response:**

```json
{
  "messages": [
    {
      "role": "user",
      "content": "¿Cuál es 2+2?"
    },
    {
      "role": "assistant",
      "content": "4"
    },
    {
      "role": "user",
      "content": "¿Cuál es el resultado x2?"
    },
    {
      "role": "assistant",
      "content": "8"
    }
  ],
  "tokenCount": 450,
  "startedAt": "2025-12-30T10:30:00.000Z",
  "lastMessageAt": "2025-12-30T10:35:45.000Z",
  "serviceLog": [
    {
      "serviceName": "groq",
      "timestamp": "2025-12-30T10:30:15.000Z",
      "tokensUsed": 150
    },
    {
      "serviceName": "cerebras",
      "timestamp": "2025-12-30T10:35:45.000Z",
      "tokensUsed": 300
    }
  ]
}
```

---

### 3. DELETE /history - Limpiar Historial

Reinicia la conversación, eliminando todo el historial.

**Request:**

```bash
curl -X DELETE http://localhost:3001/history
```

**Response:**

```json
{
  "success": true,
  "message": "Historial limpiado"
}
```

---

## Flujo de Ejemplo

### Conversación Multi-turno

**Paso 1: Primer mensaje**

```bash
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "¿Cuál es 2+2?"}]
  }'

# Respuesta: "4"
# Servicio usado: Groq
# Contexto guardado: [user: "¿2+2?", asst: "4"]
```

**Paso 2: Segundo mensaje (con contexto)**

```bash
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "¿Cuál es el resultado x2?"}]
  }'

# Respuesta: "8"
# Servicio usado: Cerebras (rotación automática)
# Contexto enviado al servicio:
#   [user: "¿2+2?", asst: "4", user: "¿x2?"]
# Cerebras entiende que x2 = 4*2 = 8
```

**Paso 3: Ver toda la conversación**

```bash
curl http://localhost:3001/history

# Retorna toda la conversación + metadata
```

**Paso 4: Limpiar y reiniciar**

```bash
curl -X DELETE http://localhost:3001/history

# Historial borrado, lista para nueva conversación
```

---

## Headers de Respuesta

En cada respuesta de `/chat` se incluyen:

- **X-Service-Used**: Nombre del servicio que procesó el mensaje

  ```
  X-Service-Used: groq
  ```

- **X-Context-Messages**: Número de mensajes en el contexto

  ```
  X-Context-Messages: 5
  ```

- **X-Tokens-Used**: Tokens consumidos en total
  ```
  X-Tokens-Used: 450
  ```

---

## Rotación de Servicios

Los servicios rotan automáticamente en este orden:

1. **Groq** - Rápido y eficiente
2. **Cerebras** - Alto rendimiento
3. **Gemini** - Versatilidad
4. (Vuelve a Groq)

Cada request va al siguiente servicio en la rotación, pero **todos ven el mismo contexto completo**.

---

## Configuración

Variables de entorno en `.env`:

```bash
# Máximo de tokens permitidos por conversación
MAX_TOKENS=8000

# Máximo de mensajes en el historial
MAX_HISTORY_MESSAGES=50
```

Si se excede el límite de tokens, el sistema automáticamente poda los mensajes más antiguos manteniendo los más recientes.

---

## Comportamiento Automático

✅ **Contexto se mantiene**: Cada servicio ve todo el historial
✅ **Límites respetados**: Tokens y mensajes máximos
✅ **Poda automática**: Si se excede, elimina mensajes viejos
✅ **Logging**: Ve qué servicio procesó cada mensaje
✅ **Headers informativos**: Sigue el progreso de tokens

---

## Ejemplo Completo con Node.js

```javascript
async function chatWithContext() {
  const baseUrl = 'http://localhost:3001';

  // Mensaje 1
  const res1 = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: '¿Quién inventó el teléfono?' }],
    }),
  });

  const text1 = await res1.text();
  console.log('Respuesta 1:', text1);
  console.log('Servicio:', res1.headers.get('X-Service-Used'));

  // Mensaje 2 - El contexto incluye la respuesta anterior automáticamente
  const res2 = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: '¿En qué año fue exactamente?' }],
    }),
  });

  const text2 = await res2.text();
  console.log('Respuesta 2:', text2);
  console.log('Servicio:', res2.headers.get('X-Service-Used'));

  // Ver historial completo
  const historyRes = await fetch(`${baseUrl}/history`);
  const history = await historyRes.json();
  console.log('Historial completo:', history);
}

chatWithContext();
```

---

## Notas Importantes

⚠️ **El contexto es global**: Una sola conversación privada
⚠️ **Se reinicia al reboot**: El historial se limpia cuando reinicia el servidor
⚠️ **Sin persistencia a BD**: Por ahora está todo en memoria
⚠️ **Espacio privado**: Sin autenticación ni multi-usuario

---

## Próximas Mejoras

- Persistencia a PostgreSQL
- Exportar/importar conversaciones
- Tags de conversaciones
- Búsqueda en historial
