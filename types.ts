export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AIService {
  name: string;
  chat: (messages: ChatMessage[]) => Promise<AsyncIterable<string>>;
}
export interface ServiceLog {
  serviceName: string;
  timestamp: Date;
  tokensUsed: number;
}

export interface ConversationContext {
  messages: ChatMessage[];
  tokenCount: number;
  startedAt: Date;
  lastMessageAt: Date;
  serviceLog: ServiceLog[];
}

export interface ContextConfig {
  maxTokens: number;
  maxMessages: number;
}