import { ProcessedInteraction, TaskDecomposition } from './messageProcessor.js';
import { DynamicAgentCreator, AgentCreationRequest, CreatedAgentInfo, AgentCreationTask } from './dynamicAgentCreator.js';
export interface Agent {
    id: string;
    name: string;
    capabilities: string[];
    status: 'active' | 'busy' | 'maintenance' | 'offline';
    endpoint: string;
    protocol: string;
    maxConcurrentTasks: number;
    currentTasks: number;
    averageResponseTime: number;
    successRate: number;
    lastSeen: Date;
}
export interface AgentRegistry {
    register(agent: Agent): Promise<void>;
    discover(capabilities: string[]): Promise<Agent[]>;
    getAgent(id: string): Promise<Agent | null>;
    updateStatus(id: string, status: Agent['status']): Promise<void>;
    getAllAgents(): Promise<Agent[]>;
    removeAgent(id: string): Promise<boolean>;
}
export interface TaskExecution {
    id: string;
    subtaskId: string;
    agentId: string;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
    startTime?: Date;
    endTime?: Date;
    result?: any;
    error?: string;
}
export interface CoordinationResult {
    executionId: string;
    results: TaskExecution[];
    overallStatus: 'running' | 'completed' | 'failed' | 'partial';
    aggregatedResult: any;
    metrics: CoordinationMetrics;
    agentCreationInfo?: {
        createdAgents: {
            id: string;
            name: string;
            capabilities: string[];
            reason: string;
        }[];
        creationTime: number;
    };
}
export interface CoordinationMetrics {
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
    averageExecutionTime: number;
    parallelEfficiency: number;
    agentUtilization: {
        [agentId: string]: number;
    };
}
export interface OrchestrationStrategy {
    name: string;
    execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult>;
    canHandle(decomposition: TaskDecomposition): boolean;
    estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate>;
}
export interface PerformanceEstimate {
    estimatedDuration: number;
    reliability: number;
    resourceRequirements: number;
    parallelizability: number;
}
export declare class AgentOrchestrator {
    private registry;
    private strategies;
    private activeExecutions;
    private communicationHub;
    private dynamicAgentCreator;
    private interAgentCommHub;
    private knowledgeGraph;
    constructor(registry: AgentRegistry, communicationHub: CommunicationHub, dynamicAgentCreator?: DynamicAgentCreator);
    coordinateThinking(interaction: ProcessedInteraction): Promise<CoordinationResult>;
    private selectStrategy;
    private analyzeTaskForStrategySelection;
    private fallbackEstimate;
    private prepareTaskExecutions;
    private assignAgents;
    private getAvailableAgents;
    private getAssignedAgents;
    private initializeStrategies;
    private setupInterAgentCommunication;
    private setupDefaultAgents;
    private setupDefaultSubscriptions;
    private checkAndCreateNeededAgents;
    private generateExecutionId;
    getExecutionStatus(executionId: string): Promise<CoordinationResult | null>;
    cancelExecution(executionId: string): Promise<boolean>;
    getMetrics(): Promise<{
        activeExecutions: number;
        completedExecutions: number;
        averageExecutionTime: number;
        agentUtilization: {
            [agentId: string]: number;
        };
    }>;
    createSpecializedAgent(request: AgentCreationRequest): Promise<import("./dynamicAgentCreator.js").AgentCreationResult>;
    getCreatedAgents(): Promise<CreatedAgentInfo[]>;
    removeCreatedAgent(agentId: string): Promise<boolean>;
    getAgentCreationStatus(taskId: string): AgentCreationTask | null;
    /**
     * Enable agent-to-agent messaging
     */
    sendAgentMessage(fromAgentId: string, toAgentId: string, message: any): Promise<any>;
    /**
     * Broadcast message to agents with specific capabilities
     */
    broadcastToAgents(fromAgentId: string, capabilities: string[], message: any): Promise<string[]>;
    /**
     * Start a conversation between agents
     */
    startAgentConversation(initiatorId: string, participantIds: string[], topic: string, context?: any): string;
    /**
     * Subscribe agent to inter-agent events
     */
    subscribeAgentToEvents(agentId: string, eventTypes: string[]): void;
    /**
     * Publish event from an agent
     */
    publishAgentEvent(agentId: string, eventType: string, data: any, tags?: string[]): Promise<void>;
    /**
     * Get agent communication statistics
     */
    getAgentCommunicationStats(agentId?: string): any;
    /**
     * Agent contributes knowledge to the shared graph
     */
    contributeKnowledge(agentId: string, knowledge: {
        name: string;
        entityType: string;
        observations: string[];
        confidence: number;
        tags?: string[];
    }): Promise<string>;
    /**
     * Agent queries the knowledge graph
     */
    queryKnowledge(agentId: string, query: any): Promise<any>;
    /**
     * Get knowledge graph overview
     */
    getKnowledgeGraphOverview(): any;
    /**
     * Get agent's knowledge contribution statistics
     */
    getAgentKnowledgeStats(agentId: string): any;
    /**
     * Store shared knowledge accessible by all agents
     */
    storeSharedKnowledge(agentId: string, key: string, data: any): Promise<void>;
    /**
     * Retrieve shared knowledge
     */
    getSharedKnowledge(agentId: string, key: string): Promise<any>;
    /**
     * Create shared context for collaborative knowledge building
     */
    createKnowledgeContext(initiatorId: string, participants: string[], topic: string): string;
    analyzeAgentNeed(taskDescription: string): Promise<{
        shouldCreateAgent: boolean;
        reason: string;
        estimatedBenefit: number;
        suggestedCapabilities: string[];
    }>;
}
export interface CommunicationHub {
    sendMessage(agentId: string, message: any): Promise<any>;
    cancelTask(agentId: string, taskId: string): Promise<void>;
    openStream(agentId: string, streamType: string): Promise<any>;
}
//# sourceMappingURL=agentOrchestrator.d.ts.map