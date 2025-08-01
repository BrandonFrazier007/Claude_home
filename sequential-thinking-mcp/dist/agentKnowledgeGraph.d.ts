/**
 * Agent Knowledge Graph Integration
 * Allows agents to share knowledge through a persistent graph structure
 */
export interface AgentKnowledgeEntity {
    id: string;
    name: string;
    entityType: string;
    createdBy: string;
    createdAt: Date;
    lastModified: Date;
    observations: string[];
    metadata: {
        confidence: number;
        verified: boolean;
        tags: string[];
        source: string;
    };
}
export interface AgentKnowledgeRelation {
    id: string;
    fromEntity: string;
    toEntity: string;
    relationType: string;
    createdBy: string;
    createdAt: Date;
    confidence: number;
    metadata: {
        verified: boolean;
        evidence: string[];
        tags: string[];
    };
}
export interface KnowledgeQuery {
    entityNames?: string[];
    entityTypes?: string[];
    relationTypes?: string[];
    createdBy?: string;
    tags?: string[];
    minConfidence?: number;
    timeRange?: {
        start: Date;
        end: Date;
    };
}
export interface KnowledgeContribution {
    agentId: string;
    contributionType: 'entity' | 'relation' | 'observation' | 'verification';
    entityId?: string;
    relationId?: string;
    content: any;
    confidence: number;
    evidence?: string[];
    tags?: string[];
}
export interface SharedContext {
    contextId: string;
    topic: string;
    participants: string[];
    startTime: Date;
    lastActivity: Date;
    relatedEntities: string[];
    sharedObservations: string[];
    conclusions: {
        content: string;
        agentId: string;
        confidence: number;
        supportingEvidence: string[];
    }[];
}
export declare class AgentKnowledgeGraph {
    private entities;
    private relations;
    private sharedContexts;
    private agentContributions;
    private mcpKnowledgeGraphAvailable;
    private mcpTools;
    constructor(mcpTools?: any);
    /**
     * Agent contributes a new entity to the knowledge graph
     */
    contributeEntity(agentId: string, entity: {
        name: string;
        entityType: string;
        observations: string[];
        confidence: number;
        tags?: string[];
        source?: string;
    }): Promise<string>;
    /**
     * Agent contributes a relationship between entities
     */
    contributeRelation(agentId: string, relation: {
        fromEntity: string;
        toEntity: string;
        relationType: string;
        confidence: number;
        evidence?: string[];
        tags?: string[];
    }): Promise<string>;
    /**
     * Agent adds observations to an existing entity
     */
    addObservations(agentId: string, entityId: string, observations: string[], confidence?: number): Promise<void>;
    /**
     * Agent verifies/validates knowledge contributed by other agents
     */
    verifyKnowledge(agentId: string, targetId: string, verified: boolean, evidence?: string[]): Promise<void>;
    /**
     * Query knowledge graph for information
     */
    queryKnowledge(agentId: string, query: KnowledgeQuery): Promise<{
        entities: AgentKnowledgeEntity[];
        relations: AgentKnowledgeRelation[];
        relatedContexts: SharedContext[];
    }>;
    /**
     * Create a shared context for collaborative knowledge building
     */
    createSharedContext(initiatorId: string, participants: string[], topic: string): string;
    /**
     * Add knowledge to a shared context
     */
    contributeToContext(agentId: string, contextId: string, contribution: {
        type: 'entity' | 'observation' | 'conclusion';
        content: string;
        relatedEntities?: string[];
        confidence?: number;
        evidence?: string[];
    }): Promise<void>;
    /**
     * Get agent's knowledge contribution statistics
     */
    getAgentContributionStats(agentId: string): {
        totalContributions: number;
        entitiesCreated: number;
        relationsCreated: number;
        observationsAdded: number;
        verificationsPerformed: number;
        averageConfidence: number;
        mostUsedTags: string[];
    };
    /**
     * Get knowledge graph overview
     */
    getKnowledgeGraphOverview(): {
        totalEntities: number;
        totalRelations: number;
        totalContributors: number;
        activeContexts: number;
        entityTypes: {
            [type: string]: number;
        };
        relationTypes: {
            [type: string]: number;
        };
        topContributors: {
            agentId: string;
            contributions: number;
        }[];
    };
    private recordContribution;
    private matchesQuery;
    private matchesRelationQuery;
    private findRelatedContexts;
    private getMostUsedTags;
    private generateEntityId;
    private generateRelationId;
}
//# sourceMappingURL=agentKnowledgeGraph.d.ts.map