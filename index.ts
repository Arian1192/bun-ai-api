import { cerebrasService } from './services/cerebras';
import { geminiService } from './services/gemini';
import { groqService } from './services/groq';
import type { AIService, ChatMessage } from './types';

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
  port: process.env.PORT ?? 3001,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method === 'POST' && pathname === '/chat') {
      const { messages } = (await request.json()) as {
        messages: ChatMessage[];
      };
      const service = getNextService();
      console.log(`Using AI Service: ${service?.name}`);
      const stream = await service?.chat(messages);
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }
    return new Response('Not Found', { status: 404 });
  },
});

console.log(`Servidor corriendo en http://0.0.0.0:${server.port}`);
