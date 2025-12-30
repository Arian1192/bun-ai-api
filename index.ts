import { cerebrasService } from './services/cerebras';
import { ContextManager } from './services/context-manager';
import { geminiService } from './services/gemini';
import { groqService } from './services/groq';
import type { AIService, ChatMessage, ContextConfig } from './types';

// Configurar ContextManager
const contextConfig: ContextConfig = {
  maxTokens: parseInt(process.env.MAX_TOKENS ?? '8000', 10),
  maxMessages: parseInt(process.env.MAX_HISTORY_MESSAGES ?? '50', 10),
};
const contextManager = new ContextManager(contextConfig);

const services: AIService[] = [
  groqService,
  cerebrasService,
  geminiService,
  // Gemini Google
  // Mistral AI
  // Whatever AI that fills the contract
];
let currentServiceIndex = 0;

function getNextService() {
  const service = services[currentServiceIndex];
  currentServiceIndex = (currentServiceIndex + 1) % services.length;
  return service;
}

const server = Bun.serve({
  hostname: '0.0.0.0',
  port: process.env.PORT ?? 3001,
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url);

    // GET /report - Obtener reporte de exchanges (preguntas y respuestas por servicio)
    if (request.method === 'GET' && pathname === '/report') {
      const report = contextManager.getConversationReport();
      return new Response(JSON.stringify(report, null, 2), {
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // GET /history - Obtener historial completo con exchanges y estadísticas
    if (request.method === 'GET' && pathname === '/history') {
      const history = contextManager.getHistory();
      return new Response(JSON.stringify(history, null, 2), {
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // DELETE /history - Limpiar historial
    if (request.method === 'DELETE' && pathname === '/history') {
      contextManager.clearHistory();
      return new Response(
        JSON.stringify({ success: true, message: 'Historial limpiado' }),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    // POST /chat - Chat con contexto persistente
    if (request.method === 'POST' && pathname === '/chat') {
      try {
        const { messages: userMessages } = (await request.json()) as {
          messages: ChatMessage[];
        };

        // Iniciar nuevo exchange si hay mensaje de usuario
        const firstUserMessage = userMessages.find((m) => m.role === 'user');
        if (firstUserMessage) {
          contextManager.startExchange(firstUserMessage);
        }

        // Agregar nuevos mensajes al contexto
        for (const message of userMessages) {
          contextManager.addMessage(message);
        }

        // Obtener contexto completo
        const fullContext = contextManager.getContext();

        // Obtener próximo servicio
        const service = getNextService();
        console.log(
          `Using AI Service: ${service?.name}, Context messages: ${fullContext.length}`,
        );

        // Llamar al servicio con el contexto completo
        const stream = await service?.chat(fullContext);
        const serviceName = service?.name ?? 'unknown';

        // Log del servicio usado
        contextManager.logService(serviceName, 0);

        // Crear un stream que acumule la respuesta mientras se envía
        let accumulatedResponse = '';
        const transformedStream = new ReadableStream<string>({
          async start(controller) {
            try {
              for await (const chunk of stream!) {
                accumulatedResponse += chunk;
                controller.enqueue(chunk);
              }
              // Cuando termina el stream, registrar la respuesta completa con tokens
              const estimatedTokens = Math.ceil(accumulatedResponse.length / 4); // Estimación: ~4 caracteres por token
              contextManager.addServiceResponse(
                serviceName,
                accumulatedResponse,
                estimatedTokens,
              );
              controller.close();
            } catch (error) {
              console.error('Error en stream:', error);
              controller.error(error);
            }
          },
        });

        // Crear respuesta con headers adicionales
        const response = new Response(transformedStream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'X-Service-Used': serviceName,
            'X-Context-Messages': fullContext.length.toString(),
            'X-Tokens-Used': contextManager.getTokenCount().toString(),
            'Access-Control-Allow-Origin': '*',
          },
        });

        return response;
      } catch (error) {
        console.error('Error en /chat:', error);
        return new Response(
          JSON.stringify({ error: 'Error procesando el mensaje' }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json',
            },
          },
        );
      }
    }

    // Default: 404
    return new Response('Not Found', { status: 404 });
  },
});

console.log(`Servidor corriendo en http://0.0.0.0:${server.port}`);
console.log(`Configuración de contexto:`);
console.log(`  - MAX_TOKENS: ${contextConfig.maxTokens}`);
console.log(`  - MAX_HISTORY_MESSAGES: ${contextConfig.maxMessages}`);
