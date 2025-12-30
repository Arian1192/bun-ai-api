# Plan de Persistencia de Contexto - Espacio Privado

## Objetivo
Mantener el historial de conversación en una sola sesión privada entre rotaciones de servicios IA (Groq, Cerebras, Gemini) para que cada mensaje tenga contexto completo.

**Nota:** Es un espacio privado sin autenticación ni multi-usuario, por lo que hay una única conversación global.

---

## Arquitectura General (Simplificada)

```
┌─────────────────────────────────────────┐
│         Cliente / Frontend              │
└──────────────────┬──────────────────────┘
                   │
         POST /chat (solo messages)
                   │
┌──────────────────▼──────────────────────┐
│      index.ts - Bun HTTP Server         │
│  ├─ POST /chat (agregar mensaje)        │
│  ├─ GET /history (ver conversación)     │
│  └─ DELETE /history (limpiar todo)      │
└──────────────────┬──────────────────────┘
                   │
      ┌────────────▼────────────┐
      │   ContextManager        │
      │ (historial en memoria)  │
      │  - messageHistory[]     │
      │  - tokenCount           │
      └────────────┬────────────┘
                   │
      ┌────────────▼────────────┐
      │   AI Services           │
      │   ├─ Groq               │
      │   ├─ Cerebras           │
      │   └─ Gemini             │
      └────────────────────────┘
```

---

## Tipos de Datos (Simplificados)

### ConversationContext
```typescript
interface ConversationContext {
  messages: ChatMessage[];              // Historial completo
  tokenCount: number;                   // Tokens usados total
  startedAt: Date;
  lastMessageAt: Date;
  serviceLog: ServiceLog[];             // Quién procesó cada mensaje
}
```

### ContextConfig
```typescript
interface ContextConfig {
  maxTokens: number;                    // Límite de tokens
  maxMessages: number;                  // Máximo de mensajes guardados
}
```

### ServiceLog
```typescript
interface ServiceLog {
  serviceName: string;
  timestamp: Date;
  tokensUsed: number;
}
```

---

## Módulos a Crear

### 1. services/context-manager.ts
**Clase simple que mantiene el historial de conversación**

Constructor:
```typescript
constructor(config: ContextConfig)
```

Métodos públicos:
- `addMessage(message: ChatMessage, tokensUsed: number): void` - Agregar mensaje
- `getContext(): ChatMessage[]` - Obtener historial completo
- `getHistory(): ConversationContext` - Obtener contexto + metadata
- `clearHistory(): void` - Limpiar conversación
- `getTokenCount(): number` - Tokens usados

Métodos privados:
- `pruneIfNeeded(): void` - Si supera max, eliminar mensajes viejos
- `getTotalTokens(): number` - Contar tokens de todos los mensajes

---

## Cambios en index.ts

### Nuevos Endpoints

**GET /history**
```
Request:  GET /history
Response: {
  messages: [...],
  tokenCount: 2500,
  startedAt: "...",
  lastMessageAt: "...",
  serviceLog: [...]
}
```
Obtiene toda la conversación actual

**DELETE /history**
```
Request:  DELETE /history
Response: { success: true }
```
Limpia la conversación (reinicia)

### POST /chat Modificado

**Request:**
```json
{
  "messages": [
    {"role": "user", "content": "Hola"}
  ]
}
```

**Process:**
1. Agregar el nuevo mensaje al historial
2. Pasar el **historial completo** al servicio IA (contexto)
3. El servicio rota automáticamente (Groq → Cerebras → Gemini → Groq...)
4. Log qué servicio procesó el mensaje
5. Contar tokens usados
6. Retornar respuesta en stream

**Response Headers:**
- `X-Service-Used: groq` - Qué servicio procesó
- `X-Tokens-Used: 123` - Tokens consumidos en este mensaje

### Simpler sin SessionID
Sin SessionID porque:
- Una única conversación privada
- Al reiniciar servidor, historial se limpia (ok para espacio privado)
- Si luego quieres persistencia a BD, agregas sin cambiar la API

---

## Variables de Entorno (Simplificadas)

```bash
# .env
MAX_TOKENS=8000                         # Máximo tokens en conversación
MAX_HISTORY_MESSAGES=50                 # Máximo mensajes guardados

# Existentes (no cambiar)
GROQ_API_KEY=...
CEREBRAS_API_KEY=...
GOOGLE_GENAI_API_KEY=...
PORT=3001
```

---

## Flujo Ejemplo

### Conversación Multi-turno con Rotación

```
1. Cliente: POST /chat
   {
     "messages": [{"role": "user", "content": "¿Cuál es 2+2?"}]
   }
   ↓
   Servidor: agrega a historial, usa Groq
   ↓
   Respuesta: "4" + X-Service-Used: groq

2. Cliente: POST /chat
   {
     "messages": [
       {"role": "user", "content": "¿Cuál es el resultado x2?"}
       // Nota: Cliente NO necesita pasar historial
       // El servidor ya lo tiene
     ]
   }
   ↓
   Servidor: 
   - Agrega nuevo mensaje
   - Historial actual: [user: "¿2+2?", asst: "4", user: "¿x2?"]
   - Usa Cerebras (próximo en rotación)
   - Cerebras VE: "¿2+2?" → "4" → "¿x2?" (contexto preservado)
   ↓
   Respuesta: "8" + X-Service-Used: cerebras

3. Cliente: GET /history
   ↓
   Respuesta: {
     messages: [
       {"role": "user", "content": "¿Cuál es 2+2?"},
       {"role": "assistant", "content": "4"},
       {"role": "user", "content": "¿Cuál es el resultado x2?"},
       {"role": "assistant", "content": "8"}
     ],
     tokenCount: 450,
     serviceLog: [
       {serviceName: "groq", timestamp: "...", tokensUsed: 200},
       {serviceName: "cerebras", timestamp: "...", tokensUsed: 250}
     ]
   }

4. Cliente: DELETE /history (reiniciar conversación)
   ↓
   Servidor: limpia todo
   ↓
   Respuesta: {success: true}
```

---

## Ventajas del Sistema (Simplificado)

✅ **Contexto preservado**: Cada servicio ve el historial completo
✅ **Sin SessionID**: Más simple, una conversación privada
✅ **Backward compatible**: Si no envías messages, usa historial anterior
✅ **Configurable**: Límites de tokens vía variables de entorno
✅ **Observable**: Logs de qué servicio procesó cada mensaje
✅ **Eficiente**: Todo en memoria, rápido
✅ **Extensible**: Luego agregas BD sin cambiar API

---

## Implementación

### Paso 1: Crear ContextManager
- Clase simple con Map de messages
- Métodos: addMessage, getContext, clearHistory
- Respeta límites de tokens y mensajes

### Paso 2: Modificar index.ts
- Agregar GET /history
- Agregar DELETE /history
- Modificar POST /chat para usar ContextManager

### Paso 3: Configuración
- Leer MAX_TOKENS y MAX_HISTORY_MESSAGES de .env
- Actualizar .env.example
- Documentar en SETUP-ENV-VARS.md

### Paso 4: Documentación
- Crear CONTEXT-API.md con ejemplos
- Explicar flujo de contexto
- Buenas prácticas
