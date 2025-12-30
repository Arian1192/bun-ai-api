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
  contextMessages: ChatMessage[];
  tokenCount: number;
  startedAt: Date;
  lastMessageAt: Date;
  serviceLog: ServiceLog[];
  exchanges: ConversationExchange[];
  serviceUsageStats: {
    serviceName: string;
    responseCount: number;
    totalTokens: number;
  }[];
}

export interface ContextConfig {
  maxTokens: number;
  maxMessages: number;
}

export interface ServiceResponse {
  serviceName: string;
  content: string;
  timestamp: Date;
  tokensUsed: number;
}

export interface ConversationExchange {
  id: string;
  question: ChatMessage;
  responses: ServiceResponse[];
  timestamp: Date;
}

export interface ConversationReport {
  exchanges: ConversationExchange[];
  totalMessages: number;
  totalExchanges: number;
  serviceUsageStats: {
    serviceName: string;
    responseCount: number;
    totalTokens: number;
  }[];
}
