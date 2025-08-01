import { OrchestrationStrategy, Agent, TaskExecution, CoordinationResult } from './agentOrchestrator.js';
import { ThinkingContext } from './messageProcessor.js';
import { InterAgentCommunicationHub } from './interAgentCommunicationHub.js';
import { AgentKnowledgeGraph } from './agentKnowledgeGraph.js';
export interface CollaborativeTaskContext {
    taskId: string;
    participants: string[];
    sharedKnowledge: string[];
    communicationChannels: string[];
    collaborationMode: 'sequential' | 'parallel' | 'peer-to-peer' | 'hierarchical';
    coordinatorAgent?: string;
}
/**
 * Collaborative Strategy - Agents work together through direct communication
 */
export declare class CollaborativeStrategy implements OrchestrationStrategy {
    private communicationHub;
    private knowledgeGraph;
    name: string;
    constructor(communicationHub: InterAgentCommunicationHub, knowledgeGraph: AgentKnowledgeGraph);
    execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult>;
    canHandle(decomposition: any): boolean;
    estimatePerformance(decomposition: any, agents: Agent[]): Promise<any>;
    collaborativeExecute(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<CoordinationResult>;
    estimate(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<{
        estimatedDuration: number;
        reliability: number;
        parallelizability: number;
        resourceRequirements: number;
    }>;
    private setupCollaborativeContext;
    private determineCollaborationMode;
    private orchestrateCollaboration;
    private executePeerToPeerCollaboration;
    private executeHierarchicalCollaboration;
    private executeParallelCollaboration;
    private executeSequentialCollaboration;
    private coordinateInformationGathering;
    private coordinateCollaborativeSolving;
    private buildConsensus;
    private executeCollaborativeTask;
    private calculateConsensus;
    private calculateConsensusConfidence;
    private calculateCollaborativeScore;
    private aggregateCollaborativeResults;
    private aggregateKnowledgeContributions;
    private determineOverallStatus;
    private calculateMetrics;
    private generateExecutionId;
    private createCollaborativePlan;
    private coordinatorBriefing;
    private executeWorkerCollaboration;
    private coordinatorReview;
    private selectAgentsForTask;
    private executeKnowledgeBuildingTask;
}
/**
 * Knowledge-Driven Strategy - Agents collaborate through shared knowledge graph
 */
export declare class KnowledgeDrivenStrategy implements OrchestrationStrategy {
    private communicationHub;
    private knowledgeGraph;
    name: string;
    constructor(communicationHub: InterAgentCommunicationHub, knowledgeGraph: AgentKnowledgeGraph);
    execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult>;
    canHandle(decomposition: any): boolean;
    estimatePerformance(decomposition: any, agents: Agent[]): Promise<any>;
    knowledgeExecute(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<CoordinationResult>;
    estimate(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<{
        estimatedDuration: number;
        reliability: number;
        parallelizability: number;
        resourceRequirements: number;
    }>;
    private executeKnowledgeDrivenTask;
    private queryRelevantKnowledge;
    private gatherKnowledgeContributions;
    private synthesizeKnowledge;
    private assessKnowledgeQuality;
    private aggregateKnowledgeResults;
    private calculateKnowledgeMetrics;
    private generateExecutionId;
}
//# sourceMappingURL=collaborativeStrategies.d.ts.map