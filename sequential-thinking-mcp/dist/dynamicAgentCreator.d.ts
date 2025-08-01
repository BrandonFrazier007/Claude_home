import { Agent } from './agentOrchestrator.js';
import { AgentRegistry } from './agentOrchestrator.js';
import { AgentPersistenceManager } from './agentPersistenceManager.js';
export interface AgentCreationRequest {
    agentId?: string;
    name: string;
    description: string;
    requiredCapabilities: string[];
    specialization: string;
    taskContext?: any;
    performanceRequirements?: {
        maxResponseTime?: number;
        minSuccessRate?: number;
        maxConcurrentTasks?: number;
    };
    dependencies?: string[];
    templates?: AgentTemplate[];
}
export interface AgentTemplate {
    templateType: 'mcp-server' | 'function-handler' | 'data-processor' | 'api-client' | 'custom';
    configuration: any;
    codePatterns?: string[];
    integrationPoints?: string[];
}
export interface AgentCreationResult {
    success: boolean;
    agentId?: string;
    agent?: Agent;
    generatedCode?: string;
    configurationFiles?: {
        [filename: string]: string;
    };
    deploymentInstructions?: string;
    error?: string;
    warnings?: string[];
}
export interface AgentRequirements {
    functionality: string[];
    integrations: string[];
    performance: {
        responseTime: number;
        throughput: number;
        reliability: number;
    };
    constraints: string[];
}
export declare class DynamicAgentCreator {
    private agentRegistry;
    private activeCreationTasks;
    private templateCache;
    private createdAgents;
    private persistenceManager;
    constructor(agentRegistry: AgentRegistry, persistenceManager?: AgentPersistenceManager);
    createSpecializedAgent(request: AgentCreationRequest): Promise<AgentCreationResult>;
    createAgentForTask(taskDescription: string, requiredCapabilities: string[]): Promise<AgentCreationResult>;
    checkAgentCreationCapability(taskDescription: string, availableAgents: Agent[]): Promise<{
        shouldCreateAgent: boolean;
        reason: string;
        estimatedBenefit: number;
        suggestedCapabilities: string[];
    }>;
    private validateCreationRequest;
    private findSimilarAgent;
    private calculateAgentSimilarity;
    private generateAgentRequirements;
    private startAgentCreation;
    private performAgentCreation;
    private generateAgentArchitecture;
    private generateAgentCode;
    private instantiateAgent;
    private validateGeneratedAgent;
    private waitForCreationCompletion;
    private extractCapabilitiesFromTask;
    private analyzeCapabilityGaps;
    private generateAgentName;
    private inferSpecialization;
    private getValidCapabilities;
    private generateTaskId;
    private generateAgentId;
    private initializeTemplateCache;
    getCreatedAgents(): CreatedAgentInfo[];
    removeCreatedAgent(agentId: string): Promise<boolean>;
    getCreationStatus(taskId: string): AgentCreationTask | null;
    /**
     * Initialize persistence and restore any saved agents
     */
    initializePersistence(): Promise<void>;
    /**
     * Restore agents from persistent storage
     */
    restorePersistedAgents(): Promise<number>;
    /**
     * Get persistence statistics
     */
    getPersistenceStatistics(): Promise<{
        totalAgents: number;
        dataDirectory: string;
        lastModified?: Date;
        configFileSize?: number;
        generatedCodeFiles: number;
    }>;
    /**
     * Force save all current agents to persistence
     */
    saveAllAgents(): Promise<void>;
}
export interface AgentCreationTask {
    id: string;
    request: AgentCreationRequest;
    requirements: AgentRequirements;
    status: 'in_progress' | 'completed' | 'failed';
    startedAt: Date;
    progress: number;
    error?: string;
    result?: AgentCreationResult;
}
export interface CreatedAgentInfo {
    agent: Agent;
    creationRequest: AgentCreationRequest;
    createdAt: Date;
    generatedCode?: string;
    configurationFiles?: {
        [filename: string]: string;
    };
}
//# sourceMappingURL=dynamicAgentCreator.d.ts.map