import { Agent } from './agentOrchestrator.js';
import { CreatedAgentInfo, AgentCreationRequest } from './dynamicAgentCreator.js';
export interface PersistedAgent {
    agent: Agent;
    creationRequest: AgentCreationRequest;
    createdAt: string;
    generatedCode?: string;
    configurationFiles?: {
        [filename: string]: string;
    };
    version: string;
    persistedAt: string;
}
export interface AgentPersistenceConfig {
    dataDirectory: string;
    agentsConfigFile: string;
    generatedCodeDirectory: string;
    backupRetention: number;
    autoSaveInterval?: number;
}
export interface PersistedAgentRegistry {
    version: string;
    persistedAt: string;
    totalAgents: number;
    agents: PersistedAgent[];
    metadata: {
        serverVersion: string;
        createdBy: string;
        lastModified: string;
    };
}
export declare class AgentPersistenceManager {
    private config;
    private autoSaveTimer?;
    private isDirty;
    private readonly PERSISTENCE_VERSION;
    constructor(config?: Partial<AgentPersistenceConfig>);
    /**
     * Initialize persistence storage directories
     */
    initialize(): Promise<void>;
    /**
     * Save created agents to persistent storage
     */
    saveCreatedAgents(createdAgents: CreatedAgentInfo[]): Promise<void>;
    /**
     * Load created agents from persistent storage
     */
    loadCreatedAgents(): Promise<CreatedAgentInfo[]>;
    /**
     * Save a single agent (for immediate persistence)
     */
    saveAgent(agentInfo: CreatedAgentInfo): Promise<void>;
    /**
     * Remove an agent from persistent storage
     */
    removeAgent(agentId: string): Promise<boolean>;
    /**
     * Check if an agent exists in persistent storage
     */
    agentExists(agentId: string): Promise<boolean>;
    /**
     * Get persistence statistics
     */
    getStatistics(): Promise<{
        totalAgents: number;
        dataDirectory: string;
        lastModified?: Date;
        configFileSize?: number;
        generatedCodeFiles: number;
    }>;
    /**
     * Create backup of existing configuration
     */
    private createBackup;
    /**
     * Clean up old backup files
     */
    private cleanupOldBackups;
    /**
     * Clean up files associated with a removed agent
     */
    private cleanupAgentFiles;
    /**
     * Check version compatibility
     */
    private isVersionCompatible;
    /**
     * Start auto-save timer
     */
    private startAutoSave;
    /**
     * Mark data as dirty (needs saving)
     */
    markDirty(): void;
    /**
     * Stop auto-save timer
     */
    destroy(): void;
}
//# sourceMappingURL=agentPersistenceManager.d.ts.map