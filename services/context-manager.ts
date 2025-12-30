import type {
  ChatMessage,
  ContextConfig,
  ConversationContext,
  ConversationExchange,
  ConversationReport,
  ServiceLog,
  ServiceResponse,
} from '../types';

export class ContextManager {
  private messages: ChatMessage[] = [];
  private contextMessages: ChatMessage[] = []; // Mensajes de contexto generados por IAs previas
  private tokenCount: number = 0;
  private startedAt: Date = new Date();
  private lastMessageAt: Date = new Date();
  private serviceLog: ServiceLog[] = [];
  private exchanges: ConversationExchange[] = [];
  private config: ContextConfig;
  private currentQuestionId: string | null = null;

  constructor(config: ContextConfig) {
    this.config = config;
  }

  /**
   * Registrar una pregunta del usuario (inicia un nuevo exchange)
   */
  startExchange(question: ChatMessage): string {
    this.currentQuestionId = this.generateId();
    this.lastMessageAt = new Date();
    return this.currentQuestionId;
  }

  /**
   * Agregar respuesta de un servicio a la pregunta actual
   */
  addServiceResponse(
    serviceName: string,
    content: string,
    tokensUsed: number = 0,
  ): void {
    if (!this.currentQuestionId) {
      console.warn('No hay pregunta activa para registrar respuesta');
      return;
    }

    // Si no pasaron tokens, estimarlos
    const finalTokens = tokensUsed || Math.ceil(content.length / 4);

    // Agregar tokens consumidos al contador total
    this.tokenCount += finalTokens;

    // Buscar si ya existe el exchange para esta pregunta
    let exchange = this.exchanges.find((e) => e.id === this.currentQuestionId);

    if (!exchange && this.currentQuestionId) {
      // Crear nuevo exchange si no existe
      const lastUserMessage = this.messages
        .filter((m) => m.role === 'user')
        .pop();
      if (!lastUserMessage) {
        console.warn('No hay mensaje de usuario para crear exchange');
        return;
      }

      exchange = {
        id: this.currentQuestionId,
        question: lastUserMessage,
        responses: [],
        timestamp: new Date(),
      };
      this.exchanges.push(exchange);
    }

    // Agregar respuesta al exchange
    const response: ServiceResponse = {
      serviceName,
      content,
      timestamp: new Date(),
      tokensUsed: finalTokens,
    };
    exchange?.responses.push(response);

    // Generar mensaje de contexto interno para la siguiente IA
    const lastUserMessage = this.messages
      .filter((m) => m.role === 'user')
      .pop();

    if (lastUserMessage) {
      const contextMessage: ChatMessage = {
        role: 'system',
        content: `Anterior: Usuario preguntó "${lastUserMessage.content}" y ${serviceName} respondió "${content}"`,
      };
      this.contextMessages.push(contextMessage);
    }
  }

  /**
   * Obtener reporte detallado de conversaciones
   */
  getConversationReport(): ConversationReport {
    // Calcular estadísticas por servicio
    const serviceStats = new Map<
      string,
      { responseCount: number; totalTokens: number }
    >();

    for (const exchange of this.exchanges) {
      for (const response of exchange.responses) {
        const current = serviceStats.get(response.serviceName) || {
          responseCount: 0,
          totalTokens: 0,
        };
        current.responseCount += 1;
        current.totalTokens += response.tokensUsed;
        serviceStats.set(response.serviceName, current);
      }
    }

    return {
      exchanges: this.exchanges,
      totalMessages: this.messages.length,
      totalExchanges: this.exchanges.length,
      serviceUsageStats: Array.from(serviceStats.entries()).map(
        ([serviceName, stats]) => ({
          serviceName,
          ...stats,
        }),
      ),
    };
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
   * Obtener el contexto para pasar a los servicios IA
   * Retorna: [mensajes de contexto previos] + [último mensaje del usuario]
   * De esta forma la IA entiende el contexto pero solo responde al último mensaje
   */
  getContext(): ChatMessage[] {
    const lastUserMessage = this.messages
      .filter((m) => m.role === 'user')
      .pop();
    const context: ChatMessage[] = [];

    // Agregar todos los mensajes de contexto generados por IAs previas
    context.push(...this.contextMessages);

    // Agregar el último mensaje del usuario
    if (lastUserMessage) {
      context.push(lastUserMessage);
    }

    return context;
  }

  /**
   * Obtener información completa de la conversación
   */
  getHistory(): ConversationContext {
    // Calcular estadísticas por servicio
    const serviceStats = new Map<
      string,
      { responseCount: number; totalTokens: number }
    >();

    for (const exchange of this.exchanges) {
      for (const response of exchange.responses) {
        const current = serviceStats.get(response.serviceName) || {
          responseCount: 0,
          totalTokens: 0,
        };
        current.responseCount += 1;
        current.totalTokens += response.tokensUsed;
        serviceStats.set(response.serviceName, current);
      }
    }

    return {
      messages: [...this.messages],
      contextMessages: [...this.contextMessages],
      tokenCount: this.tokenCount,
      startedAt: this.startedAt,
      lastMessageAt: this.lastMessageAt,
      serviceLog: [...this.serviceLog],
      exchanges: [...this.exchanges],
      serviceUsageStats: Array.from(serviceStats.entries()).map(
        ([serviceName, stats]) => ({
          serviceName,
          ...stats,
        }),
      ),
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
    this.contextMessages = [];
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

  /**
   * Privado: Generar ID único para exchanges
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
