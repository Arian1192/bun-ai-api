import type {
  ChatMessage,
  ContextConfig,
  ConversationContext,
  ServiceLog,
} from '../types';

export class ContextManager {
  private messages: ChatMessage[] = [];
  private tokenCount: number = 0;
  private startedAt: Date = new Date();
  private lastMessageAt: Date = new Date();
  private serviceLog: ServiceLog[] = [];
  private config: ContextConfig;

  constructor(config: ContextConfig) {
    this.config = config;
  }

  /**
   * Agregar un nuevo mensaje al contexto
   */
  addMessage(message: ChatMessage, tokensUsed: number = 0): void {
    this.messages.push(message);
    this.tokenCount += tokensUsed;
    this.lastMessageAt = new Date();

    // Validar límites
    this.pruneIfNeeded();
  }

  /**
   * Registrar qué servicio procesó un mensaje
   */
  logService(serviceName: string, tokensUsed: number): void {
    this.serviceLog.push({
      serviceName,
      timestamp: new Date(),
      tokensUsed,
    });
  }

  /**
   * Obtener el historial completo de mensajes (para pasar a los servicios IA)
   */
  getContext(): ChatMessage[] {
    return [...this.messages];
  }

  /**
   * Obtener información completa de la conversación
   */
  getHistory(): ConversationContext {
    return {
      messages: [...this.messages],
      tokenCount: this.tokenCount,
      startedAt: this.startedAt,
      lastMessageAt: this.lastMessageAt,
      serviceLog: [...this.serviceLog],
    };
  }

  /**
   * Obtener el número de tokens usados
   */
  getTokenCount(): number {
    return this.tokenCount;
  }

  /**
   * Limpiar el contexto (reiniciar conversación)
   */
  clearHistory(): void {
    this.messages = [];
    this.tokenCount = 0;
    this.startedAt = new Date();
    this.lastMessageAt = new Date();
    this.serviceLog = [];
  }

  /**
   * Verificar si se puede agregar más contexto
   */
  canAddMessage(): boolean {
    return (
      this.messages.length < this.config.maxMessages &&
      this.tokenCount < this.config.maxTokens
    );
  }

  /**
   * Obtener espacio disponible en tokens
   */
  getRemainingTokens(): number {
    return Math.max(0, this.config.maxTokens - this.tokenCount);
  }

  /**
   * Privado: Podar mensajes si se excede el límite
   */
  private pruneIfNeeded(): void {
    // Si se excede el límite de mensajes, eliminar los más antiguos
    if (this.messages.length > this.config.maxMessages) {
      const messagesToRemove = this.messages.length - this.config.maxMessages;
      this.messages.splice(0, messagesToRemove);
    }

    // Si se excede el límite de tokens, eliminar mensajes hasta estar dentro del límite
    if (this.tokenCount > this.config.maxTokens) {
      // Estrategia simple: mantener los últimos mensajes y recalcular
      let tokensUsed = 0;
      const keptMessages: ChatMessage[] = [];

      // Iterar desde el final hacia atrás para mantener los más recientes
      for (let i = this.messages.length - 1; i >= 0; i--) {
        const messageTokens = this.estimateTokens(this.messages[i]!.content);
        if (tokensUsed + messageTokens <= this.config.maxTokens) {
          keptMessages.unshift(this.messages[i]!);
          tokensUsed += messageTokens;
        } else {
          break;
        }
      }

      this.messages = keptMessages;
      this.tokenCount = tokensUsed;
    }
  }

  /**
   * Privado: Estimar tokens de un mensaje (aproximado)
   * En producción, usar un tokenizer real (tiktoken, etc)
   */
  private estimateTokens(text: string): number {
    // Regla simple: ~4 caracteres por token
    return Math.ceil(text.length / 4);
  }
}
