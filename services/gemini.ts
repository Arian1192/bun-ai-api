import { GoogleGenAI } from '@google/genai';
import type { AIService, ChatMessage } from '../types';

const gemini = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY']!,
});

export const geminiService: AIService = {
  name: 'gemini',
  async chat(messages: ChatMessage[]) {
    const chatCompletion = await gemini.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: messages.map((msg) => ({
        role:
          msg.role === 'user'
            ? 'USER'
            : msg.role === 'assistant'
            ? 'ASSISTANT'
            : 'SYSTEM',
        text: msg.content,
      })),
      config: {
        temperature: 0.7,
        maxOutputTokens: 4096,
        topP: 0.95,
      },
    });

    return (async function* () {
      for await (const chunk of chatCompletion) {
        yield chunk.text ?? '';
      }
    })();
  },
};
