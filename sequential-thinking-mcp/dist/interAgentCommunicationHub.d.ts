import { CommunicationHub } from './agentOrchestrator.js';
export interface MessageEnvelope {
    id: string;
    from: string;
    to: string;
    timestamp: Date;
    messageType: string;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    payload: any;
    conversationId?: string;
    replyTo?: string;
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
    targetCapabilities?: string[];
    excludeAgents?: string[];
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
    context: any;
}
export declare class InterAgentCommunicationHub implements CommunicationHub {
    private messageQueue;
    private responseHandlers;
    private activeTasks;
    private messageHistory;
    private maxHistorySize;
    private agentSubscriptions;
    private eventSubscriptions;
    private conversations;
    private agentDirectory;
    private knowledgeGraphAvailable;
    private sharedKnowledge;
    constructor();
    sendMessage(agentId: string, message: any): Promise<any>;
    cancelTask(agentId: string, taskId: string): Promise<void>;
    openStream(agentId: string, streamType: string): Promise<any>;
    /**
     * Enable direct agent-to-agent messaging
     */
    sendAgentMessage(fromAgentId: string, toAgentId: string, message: any): Promise<any>;
    /**
     * Broadcast message to multiple agents
     */
    broadcastMessage(fromAgentId: string, broadcast: Omit<BroadcastMessage, 'id' | 'timestamp'>): Promise<string[]>;
    /**
     * Subscribe agent to specific message types from other agents
     */
    subscribeToMessages(agentId: string, messageTypes: string[], callback: (message: MessageEnvelope) => Promise<MessageResponse | void>): void;
    /**
     * Subscribe agent to events from other agents
     */
    subscribeToEvents(agentId: string, eventTypes: string[]): void;
    /**
     * Publish event that other agents can receive
     */
    publishEvent(agentId: string, eventType: string, data: any, tags?: string[]): Promise<void>;
    /**
     * Start a conversation between multiple agents
     */
    startConversation(initiatorId: string, participantIds: string[], topic: string, initialContext?: any): string;
    /**
     * Register agent in the directory for discovery
     */
    registerAgent(agentId: string, capabilities: string[], endpoint: string): void;
    /**
     * Discover agents by capabilities for communication
     */
    discoverAgentsForCommunication(capabilities: string[]): string[];
    /**
     * Store knowledge that can be shared between agents
     */
    storeSharedKnowledge(agentId: string, key: string, data: any): Promise<void>;
    /**
     * Retrieve shared knowledge stored by any agent
     */
    getSharedKnowledge(agentId: string, key: string): Promise<any>;
    /**
     * Query shared knowledge by pattern or criteria
     */
    querySharedKnowledge(agentId: string, query: {
        keyPattern?: string;
        storedBy?: string;
        dataType?: string;
        tags?: string[];
    }): Promise<Array<{
        key: string;
        data: any;
        metadata: any;
    }>>;
    getConversation(conversationId: string): ConversationContext | null;
    getActiveConversations(agentId?: string): ConversationContext[];
    getAgentDirectory(): Map<string, any>;
    getSubscriptions(agentId: string): {
        messageSubscriptions: string[];
        eventSubscriptions: string[];
    };
    getActiveTaskCount(agentId: string): number;
    getAllActiveTasks(): {
        [agentId: string]: string[];
    };
    getMessageHistory(agentId?: string, limit?: number): MessageEnvelope[];
    getQueueStatus(): {
        [agentId: string]: number;
    };
    clearQueue(agentId: string): number;
    getConnectionStatus(agentId: string): {
        isConnected: boolean;
        lastMessageTime?: Date;
        queuedMessages: number;
        activeTasks: number;
        capabilities?: string[];
    };
    private routeMessage;
    private notifySubscribers;
    private selectBroadcastTargets;
    private updateConversationContext;
    private checkKnowledgeGraphAvailability;
    private startMessageProcessing;
    private processMessages;
    private processMessage;
    private simulateAgentResponse;
    private handleOriginalMessageTypes;
    private getAgentResponseTime;
    private getMessageTypeDelay;
    private getAgentFailureRate;
    private addToHistory;
    private generateMessageId;
}
//# sourceMappingURL=interAgentCommunicationHub.d.ts.map