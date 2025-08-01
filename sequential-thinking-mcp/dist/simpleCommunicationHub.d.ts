import { CommunicationHub } from './agentOrchestrator.js';
export interface MessageEnvelope {
    id: string;
    from: string;
    to: string;
    timestamp: Date;
    messageType: string;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    payload: any;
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
export declare class SimpleCommunicationHub implements CommunicationHub {
    private messageQueue;
    private responseHandlers;
    private activeTasks;
    private messageHistory;
    private maxHistorySize;
    constructor();
    sendMessage(agentId: string, message: any): Promise<any>;
    cancelTask(agentId: string, taskId: string): Promise<void>;
    openStream(agentId: string, streamType: string): Promise<any>;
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
    };
    private startMessageProcessing;
    private processMessages;
    private processMessage;
    private simulateAgentResponse;
    private getAgentResponseTime;
    private getMessageTypeDelay;
    private getAgentFailureRate;
    private addToHistory;
    private generateMessageId;
}
//# sourceMappingURL=simpleCommunicationHub.d.ts.map