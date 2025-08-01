import { Agent, AgentRegistry } from './agentOrchestrator.js';
export declare class SimpleAgentRegistry implements AgentRegistry {
    private agents;
    private capabilityIndex;
    constructor();
    register(agent: Agent): Promise<void>;
    discover(capabilities: string[]): Promise<Agent[]>;
    getAgent(id: string): Promise<Agent | null>;
    updateStatus(id: string, status: Agent['status']): Promise<void>;
    getAllAgents(): Promise<Agent[]>;
    updateAgentMetrics(id: string, metrics: {
        averageResponseTime?: number;
        successRate?: number;
        currentTasks?: number;
    }): Promise<void>;
    removeAgent(id: string): Promise<boolean>;
    getAgentsByCapability(capability: string): Promise<Agent[]>;
    getCapabilityStats(): Promise<{
        [capability: string]: {
            totalAgents: number;
            activeAgents: number;
            averageResponseTime: number;
        };
    }>;
    private calculateCapabilityScore;
    private initializeDefaultAgents;
}
//# sourceMappingURL=simpleAgentRegistry.d.ts.map