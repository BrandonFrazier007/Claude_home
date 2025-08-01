import { CommunicationHub } from './agentOrchestrator.js';

export interface MessageEnvelope {
  id: string;
  from: string;
  to: string;
  timestamp: Date;
  messageType: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  payload: any;
  conversationId?: string; // For tracking multi-message conversations
  replyTo?: string; // For response threading
}

export interface MessageResponse {
  id: string;
  originalMessageId: string;
  from: string;
  to: string;
  timestamp: Date;
  success: boolean;
  result?: any;
  error?: string;
}

export interface AgentMessageSubscription {
  agentId: string;
  messageTypes: string[];
  callback: (message: MessageEnvelope) => Promise<MessageResponse | void>;
}

export interface BroadcastMessage {
  id: string;
  from: string;
  timestamp: Date;
  messageType: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  payload: any;
  targetCapabilities?: string[]; // Broadcast to agents with specific capabilities
  excludeAgents?: string[]; // Exclude specific agents from broadcast
}

export interface AgentEvent {
  id: string;
  eventType: string;
  agentId: string;
  timestamp: Date;
  data: any;
  tags?: string[];
}

export interface ConversationContext {
  conversationId: string;
  participants: string[];
  topic: string;
  startTime: Date;
  lastActivity: Date;
  messageCount: number;
  context: any; // Shared context data
}

export class InterAgentCommunicationHub implements CommunicationHub {
  private messageQueue: Map<string, MessageEnvelope[]> = new Map();
  private responseHandlers: Map<string, (response: MessageResponse) => void> = new Map();
  private activeTasks: Map<string, Set<string>> = new Map(); // agentId -> Set of taskIds
  private messageHistory: MessageEnvelope[] = [];
  private maxHistorySize = 2000;

  // Inter-agent communication features
  private agentSubscriptions: Map<string, AgentMessageSubscription[]> = new Map();
  private eventSubscriptions: Map<string, Set<string>> = new Map(); // eventType -> Set of agentIds
  private conversations: Map<string, ConversationContext> = new Map();
  private agentDirectory: Map<string, {
    capabilities: string[];
    endpoint: string;
    status: string;
    lastSeen: Date;
  }> = new Map();

  // Knowledge graph integration
  private knowledgeGraphAvailable = false;
  private sharedKnowledge: Map<string, any> = new Map(); // Simple in-memory fallback

  constructor() {
    this.startMessageProcessing();
    this.checkKnowledgeGraphAvailability();
  }

  // Original CommunicationHub interface methods
  async sendMessage(agentId: string, message: any): Promise<any> {
    const envelope: MessageEnvelope = {
      id: this.generateMessageId(),
      from: 'orchestrator',
      to: agentId,
      timestamp: new Date(),
      messageType: message.type || 'task_request',
      priority: message.priority || 'normal',
      payload: message,
      conversationId: message.conversationId
    };

    return this.routeMessage(envelope);
  }

  async cancelTask(agentId: string, taskId: string): Promise<void> {
    const cancelMessage = {
      type: 'task_cancel',
      taskId: taskId,
      timestamp: new Date()
    };

    try {
      await this.sendMessage(agentId, cancelMessage);
      
      const agentTasks = this.activeTasks.get(agentId);
      if (agentTasks) {
        agentTasks.delete(taskId);
        if (agentTasks.size === 0) {
          this.activeTasks.delete(agentId);
        }
      }
    } catch (error) {
      console.error(`Failed to cancel task ${taskId} for agent ${agentId}:`, error);
      throw error;
    }
  }

  async openStream(agentId: string, streamType: string): Promise<any> {
    const streamMessage = {
      type: 'stream_open',
      streamType: streamType,
      timestamp: new Date()
    };

    const response = await this.sendMessage(agentId, streamMessage);
    
    return {
      streamId: response.streamId,
      send: async (data: any) => {
        return await this.sendMessage(agentId, {
          type: 'stream_data',
          streamId: response.streamId,
          data: data
        });
      },
      close: async () => {
        return await this.sendMessage(agentId, {
          type: 'stream_close',
          streamId: response.streamId
        });
      }
    };
  }

  // Enhanced inter-agent communication methods

  /**
   * Enable direct agent-to-agent messaging
   */
  async sendAgentMessage(fromAgentId: string, toAgentId: string, message: any): Promise<any> {
    const envelope: MessageEnvelope = {
      id: this.generateMessageId(),
      from: fromAgentId,
      to: toAgentId,
      timestamp: new Date(),
      messageType: message.type || 'agent_message',
      priority: message.priority || 'normal',
      payload: message,
      conversationId: message.conversationId,
      replyTo: message.replyTo
    };

    // Update conversation context if applicable
    if (envelope.conversationId) {
      this.updateConversationContext(envelope);
    }

    return this.routeMessage(envelope);
  }

  /**
   * Broadcast message to multiple agents
   */
  async broadcastMessage(fromAgentId: string, broadcast: Omit<BroadcastMessage, 'id' | 'timestamp'>): Promise<string[]> {
    const broadcastMessage: BroadcastMessage = {
      id: this.generateMessageId(),
      timestamp: new Date(),
      ...broadcast
    };

    const targetAgents = this.selectBroadcastTargets(broadcastMessage);
    const deliveredTo: string[] = [];

    for (const agentId of targetAgents) {
      if (agentId !== fromAgentId) { // Don't send to self
        try {
          const envelope: MessageEnvelope = {
            id: this.generateMessageId(),
            from: fromAgentId,
            to: agentId,
            timestamp: new Date(),
            messageType: 'broadcast',
            priority: broadcastMessage.priority,
            payload: {
              broadcastId: broadcastMessage.id,
              originalMessage: broadcastMessage
            }
          };

          await this.routeMessage(envelope);
          deliveredTo.push(agentId);
        } catch (error) {
          console.error(`Failed to deliver broadcast to agent ${agentId}:`, error);
        }
      }
    }

    return deliveredTo;
  }

  /**
   * Subscribe agent to specific message types from other agents
   */
  subscribeToMessages(agentId: string, messageTypes: string[], callback: (message: MessageEnvelope) => Promise<MessageResponse | void>): void {
    if (!this.agentSubscriptions.has(agentId)) {
      this.agentSubscriptions.set(agentId, []);
    }

    const subscription: AgentMessageSubscription = {
      agentId,
      messageTypes,
      callback
    };

    this.agentSubscriptions.get(agentId)!.push(subscription);
    console.error(`✅ Agent ${agentId} subscribed to message types: ${messageTypes.join(', ')}`);
  }

  /**
   * Subscribe agent to events from other agents
   */
  subscribeToEvents(agentId: string, eventTypes: string[]): void {
    for (const eventType of eventTypes) {
      if (!this.eventSubscriptions.has(eventType)) {
        this.eventSubscriptions.set(eventType, new Set());
      }
      this.eventSubscriptions.get(eventType)!.add(agentId);
    }
    console.error(`✅ Agent ${agentId} subscribed to events: ${eventTypes.join(', ')}`);
  }

  /**
   * Publish event that other agents can receive
   */
  async publishEvent(agentId: string, eventType: string, data: any, tags?: string[]): Promise<void> {
    const event: AgentEvent = {
      id: this.generateMessageId(),
      eventType,
      agentId,
      timestamp: new Date(),
      data,
      tags
    };

    const subscribers = this.eventSubscriptions.get(eventType);
    if (subscribers) {
      for (const subscriberId of subscribers) {
        if (subscriberId !== agentId) { // Don't send to self
          try {
            const eventMessage: MessageEnvelope = {
              id: this.generateMessageId(),
              from: agentId,
              to: subscriberId,
              timestamp: new Date(),
              messageType: 'event',
              priority: 'normal',
              payload: event
            };

            await this.routeMessage(eventMessage);
          } catch (error) {
            console.error(`Failed to deliver event to agent ${subscriberId}:`, error);
          }
        }
      }
    }
  }

  /**
   * Start a conversation between multiple agents
   */
  startConversation(initiatorId: string, participantIds: string[], topic: string, initialContext?: any): string {
    const conversationId = `conv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const conversation: ConversationContext = {
      conversationId,
      participants: [initiatorId, ...participantIds],
      topic,
      startTime: new Date(),
      lastActivity: new Date(),
      messageCount: 0,
      context: initialContext || {}
    };

    this.conversations.set(conversationId, conversation);

    // Notify all participants about the new conversation
    for (const participantId of participantIds) {
      this.sendAgentMessage(initiatorId, participantId, {
        type: 'conversation_invite',
        conversationId,
        topic,
        participants: conversation.participants,
        context: initialContext
      }).catch(error => {
        console.error(`Failed to invite agent ${participantId} to conversation:`, error);
      });
    }

    console.error(`🗣️  Started conversation ${conversationId} with topic: ${topic}`);
    return conversationId;
  }

  /**
   * Register agent in the directory for discovery
   */
  registerAgent(agentId: string, capabilities: string[], endpoint: string): void {
    this.agentDirectory.set(agentId, {
      capabilities,
      endpoint,
      status: 'active',
      lastSeen: new Date()
    });

    console.error(`📋 Registered agent ${agentId} with capabilities: ${capabilities.join(', ')}`);
  }

  /**
   * Discover agents by capabilities for communication
   */
  discoverAgentsForCommunication(capabilities: string[]): string[] {
    const matchingAgents: string[] = [];

    for (const [agentId, info] of this.agentDirectory) {
      if (info.status === 'active') {
        const hasRequiredCapabilities = capabilities.some(cap => 
          info.capabilities.includes(cap)
        );
        
        if (hasRequiredCapabilities) {
          matchingAgents.push(agentId);
        }
      }
    }

    return matchingAgents;
  }

  /**
   * Store knowledge that can be shared between agents
   */
  async storeSharedKnowledge(agentId: string, key: string, data: any): Promise<void> {
    if (this.knowledgeGraphAvailable) {
      // TODO: Integrate with actual knowledge graph MCP tools
      // For now, use in-memory storage
    }

    const knowledgeEntry = {
      data,
      storedBy: agentId,
      timestamp: new Date(),
      accessCount: 0
    };

    this.sharedKnowledge.set(key, knowledgeEntry);
    console.error(`💡 Agent ${agentId} stored shared knowledge: ${key}`);

    // Notify interested agents about new knowledge
    await this.publishEvent(agentId, 'knowledge_stored', {
      key,
      storedBy: agentId,
      dataType: typeof data
    }, ['knowledge']);
  }

  /**
   * Retrieve shared knowledge stored by any agent
   */
  async getSharedKnowledge(agentId: string, key: string): Promise<any> {
    if (this.knowledgeGraphAvailable) {
      // TODO: Integrate with actual knowledge graph MCP tools
    }

    const entry = this.sharedKnowledge.get(key);
    if (entry) {
      entry.accessCount++;
      console.error(`💡 Agent ${agentId} accessed shared knowledge: ${key}`);
      return entry.data;
    }

    return null;
  }

  /**
   * Query shared knowledge by pattern or criteria
   */
  async querySharedKnowledge(agentId: string, query: {
    keyPattern?: string;
    storedBy?: string;
    dataType?: string;
    tags?: string[];
  }): Promise<Array<{ key: string; data: any; metadata: any }>> {
    const results: Array<{ key: string; data: any; metadata: any }> = [];

    for (const [key, entry] of this.sharedKnowledge) {
      let matches = true;

      if (query.keyPattern && !key.includes(query.keyPattern)) {
        matches = false;
      }

      if (query.storedBy && entry.storedBy !== query.storedBy) {
        matches = false;
      }

      if (query.dataType && typeof entry.data !== query.dataType) {
        matches = false;
      }

      if (matches) {
        results.push({
          key,
          data: entry.data,
          metadata: {
            storedBy: entry.storedBy,
            timestamp: entry.timestamp,
            accessCount: entry.accessCount
          }
        });
      }
    }

    console.error(`🔍 Agent ${agentId} queried shared knowledge, found ${results.length} results`);
    return results;
  }

  // Utility and management methods

  public getConversation(conversationId: string): ConversationContext | null {
    return this.conversations.get(conversationId) || null;
  }

  public getActiveConversations(agentId?: string): ConversationContext[] {
    const conversations = Array.from(this.conversations.values());
    
    if (agentId) {
      return conversations.filter(conv => conv.participants.includes(agentId));
    }

    return conversations;
  }

  public getAgentDirectory(): Map<string, any> {
    return new Map(this.agentDirectory);
  }

  public getSubscriptions(agentId: string): {
    messageSubscriptions: string[];
    eventSubscriptions: string[];
  } {
    const messageSubscriptions = this.agentSubscriptions.get(agentId)?.flatMap(sub => sub.messageTypes) || [];
    const eventSubscriptions: string[] = [];

    for (const [eventType, subscribers] of this.eventSubscriptions) {
      if (subscribers.has(agentId)) {
        eventSubscriptions.push(eventType);
      }
    }

    return { messageSubscriptions, eventSubscriptions };
  }

  // Original utility methods (enhanced)
  public getActiveTaskCount(agentId: string): number {
    const tasks = this.activeTasks.get(agentId);
    return tasks ? tasks.size : 0;
  }

  public getAllActiveTasks(): { [agentId: string]: string[] } {
    const result: { [agentId: string]: string[] } = {};
    
    for (const [agentId, tasks] of this.activeTasks) {
      result[agentId] = Array.from(tasks);
    }
    
    return result;
  }

  public getMessageHistory(agentId?: string, limit: number = 100): MessageEnvelope[] {
    let history = this.messageHistory;
    
    if (agentId) {
      history = history.filter(msg => msg.to === agentId || msg.from === agentId);
    }
    
    return history.slice(-limit);
  }

  public getQueueStatus(): { [agentId: string]: number } {
    const status: { [agentId: string]: number } = {};
    
    for (const [agentId, queue] of this.messageQueue) {
      status[agentId] = queue.length;
    }
    
    return status;
  }

  public clearQueue(agentId: string): number {
    const queue = this.messageQueue.get(agentId);
    const count = queue ? queue.length : 0;
    
    if (queue) {
      queue.length = 0;
    }
    
    return count;
  }

  public getConnectionStatus(agentId: string): {
    isConnected: boolean;
    lastMessageTime?: Date;
    queuedMessages: number;
    activeTasks: number;
    capabilities?: string[];
  } {
    const queue = this.messageQueue.get(agentId);
    const queuedMessages = queue ? queue.length : 0;
    const activeTasks = this.getActiveTaskCount(agentId);
    
    const agentMessages = this.messageHistory.filter(msg => 
      msg.to === agentId || msg.from === agentId
    );
    const lastMessageTime = agentMessages.length > 0 
      ? agentMessages[agentMessages.length - 1].timestamp 
      : undefined;

    const isConnected = lastMessageTime ? 
      (Date.now() - lastMessageTime.getTime()) < 60000 :
      false;

    const agentInfo = this.agentDirectory.get(agentId);

    return {
      isConnected,
      lastMessageTime,
      queuedMessages,
      activeTasks,
      capabilities: agentInfo?.capabilities
    };
  }

  // Private helper methods

  private async routeMessage(envelope: MessageEnvelope): Promise<any> {
    // Add to message history
    this.addToHistory(envelope);

    // Check for subscriptions
    await this.notifySubscribers(envelope);

    // Queue message for processing
    if (!this.messageQueue.has(envelope.to)) {
      this.messageQueue.set(envelope.to, []);
    }
    this.messageQueue.get(envelope.to)!.push(envelope);

    // Track active task
    if (envelope.payload.taskId) {
      if (!this.activeTasks.has(envelope.to)) {
        this.activeTasks.set(envelope.to, new Set());
      }
      this.activeTasks.get(envelope.to)!.add(envelope.payload.taskId);
    }

    // Return a promise that resolves when we get a response
    return new Promise((resolve, reject) => {
      this.responseHandlers.set(envelope.id, (response: MessageResponse) => {
        if (response.success) {
          resolve(response.result);
        } else {
          reject(new Error(response.error || 'Unknown error'));
        }
      });

      // Set timeout for response
      setTimeout(() => {
        if (this.responseHandlers.has(envelope.id)) {
          this.responseHandlers.delete(envelope.id);
          reject(new Error(`Message timeout for agent ${envelope.to}`));
        }
      }, 30000);
    });
  }

  private async notifySubscribers(envelope: MessageEnvelope): Promise<void> {
    // Notify agents subscribed to this message type
    for (const [agentId, subscriptions] of this.agentSubscriptions) {
      if (agentId !== envelope.from && agentId !== envelope.to) { // Don't notify sender or intended recipient
        for (const subscription of subscriptions) {
          if (subscription.messageTypes.includes(envelope.messageType)) {
            try {
              await subscription.callback(envelope);
            } catch (error) {
              console.error(`Error notifying subscriber ${agentId}:`, error);
            }
          }
        }
      }
    }
  }

  private selectBroadcastTargets(broadcast: BroadcastMessage): string[] {
    let targets: string[] = [];

    if (broadcast.targetCapabilities && broadcast.targetCapabilities.length > 0) {
      // Target agents with specific capabilities
      for (const [agentId, info] of this.agentDirectory) {
        if (info.status === 'active') {
          const hasCapability = broadcast.targetCapabilities.some(cap => 
            info.capabilities.includes(cap)
          );
          if (hasCapability) {
            targets.push(agentId);
          }
        }
      }
    } else {
      // Target all active agents
      targets = Array.from(this.agentDirectory.keys()).filter(agentId => 
        this.agentDirectory.get(agentId)?.status === 'active'
      );
    }

    // Exclude specified agents
    if (broadcast.excludeAgents) {
      targets = targets.filter(agentId => !broadcast.excludeAgents!.includes(agentId));
    }

    return targets;
  }

  private updateConversationContext(envelope: MessageEnvelope): void {
    const conversation = this.conversations.get(envelope.conversationId!);
    if (conversation) {
      conversation.lastActivity = new Date();
      conversation.messageCount++;
    }
  }

  private checkKnowledgeGraphAvailability(): void {
    // TODO: Check if knowledge graph MCP tools are available
    // For now, assume not available and use in-memory storage
    this.knowledgeGraphAvailable = false;
  }

  private startMessageProcessing(): void {
    setInterval(() => {
      this.processMessages();
    }, 100);
  }

  private async processMessages(): Promise<void> {
    for (const [agentId, queue] of this.messageQueue) {
      if (queue.length > 0) {
        const message = queue.shift()!;
        await this.processMessage(agentId, message);
      }
    }
  }

  private async processMessage(agentId: string, message: MessageEnvelope): Promise<void> {
    try {
      const response = await this.simulateAgentResponse(agentId, message);
      
      if (this.responseHandlers.has(message.id)) {
        const handler = this.responseHandlers.get(message.id)!;
        this.responseHandlers.delete(message.id);
        handler(response);
      }

      if (message.payload.taskId && response.success) {
        const agentTasks = this.activeTasks.get(agentId);
        if (agentTasks) {
          agentTasks.delete(message.payload.taskId);
          if (agentTasks.size === 0) {
            this.activeTasks.delete(agentId);
          }
        }
      }

    } catch (error) {
      console.error(`Error processing message for agent ${agentId}:`, error);
      
      if (this.responseHandlers.has(message.id)) {
        const handler = this.responseHandlers.get(message.id)!;
        this.responseHandlers.delete(message.id);
        handler({
          id: this.generateMessageId(),
          originalMessageId: message.id,
          from: agentId,
          to: message.from,
          timestamp: new Date(),
          success: false,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }
  }

  private async simulateAgentResponse(agentId: string, message: MessageEnvelope): Promise<MessageResponse> {
    const baseDelay = this.getAgentResponseTime(agentId);
    const messageDelay = this.getMessageTypeDelay(message.messageType);
    const totalDelay = baseDelay + messageDelay + (Math.random() * 200);
    
    await new Promise(resolve => setTimeout(resolve, totalDelay));

    const failureRate = this.getAgentFailureRate(agentId);
    if (Math.random() < failureRate) {
      return {
        id: this.generateMessageId(),
        originalMessageId: message.id,
        from: agentId,
        to: message.from,
        timestamp: new Date(),
        success: false,
        error: `Simulated failure from agent ${agentId}`
      };
    }

    let result: any;
    
    switch (message.messageType) {
      case 'agent_message':
        result = {
          messageId: message.id,
          response: `Agent ${agentId} received message from ${message.from}`,
          content: `Processed: ${JSON.stringify(message.payload)}`,
          processingTime: totalDelay
        };
        break;
        
      case 'broadcast':
        result = {
          broadcastId: message.payload.broadcastId,
          response: `Agent ${agentId} received broadcast from ${message.from}`,
          acknowledged: true
        };
        break;
        
      case 'event':
        result = {
          eventId: message.payload.id,
          response: `Agent ${agentId} received event ${message.payload.eventType}`,
          handled: true
        };
        break;
        
      case 'conversation_invite':
        result = {
          conversationId: message.payload.conversationId,
          response: `Agent ${agentId} joined conversation: ${message.payload.topic}`,
          accepted: true
        };
        break;
        
      default:
        // Handle original message types
        result = await this.handleOriginalMessageTypes(message, agentId, totalDelay);
    }

    return {
      id: this.generateMessageId(),
      originalMessageId: message.id,
      from: agentId,
      to: message.from,
      timestamp: new Date(),
      success: true,
      result
    };
  }

  private async handleOriginalMessageTypes(message: MessageEnvelope, agentId: string, totalDelay: number): Promise<any> {
    switch (message.messageType) {
      case 'task_request':
        return {
          taskId: message.payload.taskId,
          status: 'completed',
          result: `Task ${message.payload.taskId} completed by ${agentId}`,
          processingTime: totalDelay
        };
        
      case 'task_cancel':
        return {
          taskId: message.payload.taskId,
          status: 'cancelled',
          cancelledAt: new Date()
        };
        
      case 'stream_open':
        return {
          streamId: `stream-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          status: 'opened',
          streamType: message.payload.streamType
        };
        
      case 'stream_close':
        return {
          streamId: message.payload.streamId,
          status: 'closed'
        };
        
      default:
        return {
          message: `Processed ${message.messageType} from ${message.from}`,
          timestamp: new Date()
        };
    }
  }

  private getAgentResponseTime(agentId: string): number {
    const agentResponseTimes: { [key: string]: number } = {
      'sequential-thinking-primary': 300,
      'analysis-specialist': 500,
      'research-agent': 800,
      'planning-coordinator': 400,
      'implementation-agent': 600
    };
    
    return agentResponseTimes[agentId] || 500;
  }

  private getMessageTypeDelay(messageType: string): number {
    const messageDelays: { [key: string]: number } = {
      'task_request': 200,
      'task_cancel': 50,
      'stream_open': 100,
      'stream_close': 50,
      'stream_data': 20,
      'agent_message': 150,
      'broadcast': 100,
      'event': 80,
      'conversation_invite': 120
    };
    
    return messageDelays[messageType] || 100;
  }

  private getAgentFailureRate(agentId: string): number {
    const agentFailureRates: { [key: string]: number } = {
      'sequential-thinking-primary': 0.05,
      'analysis-specialist': 0.08,
      'research-agent': 0.12,
      'planning-coordinator': 0.06,
      'implementation-agent': 0.10
    };
    
    return agentFailureRates[agentId] || 0.08;
  }

  private addToHistory(message: MessageEnvelope): void {
    this.messageHistory.push(message);
    
    if (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory.splice(0, this.messageHistory.length - this.maxHistorySize);
    }
  }

  private generateMessageId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}