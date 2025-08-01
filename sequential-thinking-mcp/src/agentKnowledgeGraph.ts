/**
 * Agent Knowledge Graph Integration
 * Allows agents to share knowledge through a persistent graph structure
 */

export interface AgentKnowledgeEntity {
  id: string;
  name: string;
  entityType: string;
  createdBy: string; // Agent ID
  createdAt: Date;
  lastModified: Date;
  observations: string[];
  metadata: {
    confidence: number; // 0-1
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
  createdBy: string; // Agent ID
  createdAt: Date;
  confidence: number; // 0-1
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
  participants: string[]; // Agent IDs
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

export class AgentKnowledgeGraph {
  private entities: Map<string, AgentKnowledgeEntity> = new Map();
  private relations: Map<string, AgentKnowledgeRelation> = new Map();
  private sharedContexts: Map<string, SharedContext> = new Map();
  private agentContributions: Map<string, KnowledgeContribution[]> = new Map(); // agentId -> contributions
  
  // MCP Knowledge Graph integration (when available)
  private mcpKnowledgeGraphAvailable = false;
  private mcpTools: any = null;

  constructor(mcpTools?: any) {
    this.mcpTools = mcpTools;
    this.mcpKnowledgeGraphAvailable = !!mcpTools;
    
    if (this.mcpKnowledgeGraphAvailable) {
      console.error('🧠 Agent Knowledge Graph initialized with MCP integration');
    } else {
      console.error('🧠 Agent Knowledge Graph initialized with in-memory storage');
    }
  }

  /**
   * Agent contributes a new entity to the knowledge graph
   */
  async contributeEntity(agentId: string, entity: {
    name: string;
    entityType: string;
    observations: string[];
    confidence: number;
    tags?: string[];
    source?: string;
  }): Promise<string> {
    const entityId = this.generateEntityId(entity.name, entity.entityType);
    
    const knowledgeEntity: AgentKnowledgeEntity = {
      id: entityId,
      name: entity.name,
      entityType: entity.entityType,
      createdBy: agentId,
      createdAt: new Date(),
      lastModified: new Date(),
      observations: entity.observations,
      metadata: {
        confidence: entity.confidence,
        verified: false,
        tags: entity.tags || [],
        source: entity.source || agentId
      }
    };

    if (this.mcpKnowledgeGraphAvailable) {
      try {
        // Use MCP knowledge graph tools
        await this.mcpTools.create_entities({
          entities: [{
            name: entity.name,
            entityType: entity.entityType,
            observations: entity.observations
          }]
        });
      } catch (error) {
        console.error('⚠️  MCP knowledge graph operation failed, using in-memory storage:', error);
      }
    }

    this.entities.set(entityId, knowledgeEntity);
    this.recordContribution(agentId, {
      agentId,
      contributionType: 'entity',
      entityId,
      content: knowledgeEntity,
      confidence: entity.confidence,
      tags: entity.tags
    });

    console.error(`🧠 Agent ${agentId} contributed entity: ${entity.name} (${entity.entityType})`);
    return entityId;
  }

  /**
   * Agent contributes a relationship between entities
   */
  async contributeRelation(agentId: string, relation: {
    fromEntity: string;
    toEntity: string;
    relationType: string;
    confidence: number;
    evidence?: string[];
    tags?: string[];
  }): Promise<string> {
    const relationId = this.generateRelationId(relation.fromEntity, relation.toEntity, relation.relationType);
    
    const knowledgeRelation: AgentKnowledgeRelation = {
      id: relationId,
      fromEntity: relation.fromEntity,
      toEntity: relation.toEntity,
      relationType: relation.relationType,
      createdBy: agentId,
      createdAt: new Date(),
      confidence: relation.confidence,
      metadata: {
        verified: false,
        evidence: relation.evidence || [],
        tags: relation.tags || []
      }
    };

    if (this.mcpKnowledgeGraphAvailable) {
      try {
        await this.mcpTools.create_relations({
          relations: [{
            from: relation.fromEntity,
            to: relation.toEntity,
            relationType: relation.relationType
          }]
        });
      } catch (error) {
        console.error('⚠️  MCP knowledge graph operation failed, using in-memory storage:', error);
      }
    }

    this.relations.set(relationId, knowledgeRelation);
    this.recordContribution(agentId, {
      agentId,
      contributionType: 'relation',
      relationId,
      content: knowledgeRelation,
      confidence: relation.confidence,
      evidence: relation.evidence,
      tags: relation.tags
    });

    console.error(`🧠 Agent ${agentId} contributed relation: ${relation.fromEntity} ${relation.relationType} ${relation.toEntity}`);
    return relationId;
  }

  /**
   * Agent adds observations to an existing entity
   */
  async addObservations(agentId: string, entityId: string, observations: string[], confidence: number = 0.8): Promise<void> {
    const entity = this.entities.get(entityId);
    if (!entity) {
      throw new Error(`Entity ${entityId} not found`);
    }

    entity.observations.push(...observations);
    entity.lastModified = new Date();

    if (this.mcpKnowledgeGraphAvailable) {
      try {
        await this.mcpTools.add_observations({
          observations: [{
            entityName: entity.name,
            contents: observations
          }]
        });
      } catch (error) {
        console.error('⚠️  MCP knowledge graph operation failed:', error);
      }
    }

    this.recordContribution(agentId, {
      agentId,
      contributionType: 'observation',
      entityId,
      content: { observations },
      confidence
    });

    console.error(`🧠 Agent ${agentId} added ${observations.length} observations to ${entity.name}`);
  }

  /**
   * Agent verifies/validates knowledge contributed by other agents
   */
  async verifyKnowledge(agentId: string, targetId: string, verified: boolean, evidence?: string[]): Promise<void> {
    const entity = this.entities.get(targetId);
    const relation = this.relations.get(targetId);

    if (entity) {
      entity.metadata.verified = verified;
      entity.lastModified = new Date();
      
      this.recordContribution(agentId, {
        agentId,
        contributionType: 'verification',
        entityId: targetId,
        content: { verified, evidence },
        confidence: verified ? 0.95 : 0.3,
        evidence
      });

      console.error(`🧠 Agent ${agentId} ${verified ? 'verified' : 'disputed'} entity: ${entity.name}`);
    } else if (relation) {
      relation.metadata.verified = verified;
      if (evidence) {
        relation.metadata.evidence.push(...evidence);
      }

      this.recordContribution(agentId, {
        agentId,
        contributionType: 'verification',
        relationId: targetId,
        content: { verified, evidence },
        confidence: verified ? 0.95 : 0.3,
        evidence
      });

      console.error(`🧠 Agent ${agentId} ${verified ? 'verified' : 'disputed'} relation: ${relation.relationType}`);
    }
  }

  /**
   * Query knowledge graph for information
   */
  async queryKnowledge(agentId: string, query: KnowledgeQuery): Promise<{
    entities: AgentKnowledgeEntity[];
    relations: AgentKnowledgeRelation[];
    relatedContexts: SharedContext[];
  }> {
    let entities: AgentKnowledgeEntity[] = [];
    let relations: AgentKnowledgeRelation[] = [];

    if (this.mcpKnowledgeGraphAvailable && query.entityNames) {
      try {
        const mcpResult = await this.mcpTools.open_nodes({
          names: query.entityNames
        });
        // Process MCP results...
      } catch (error) {
        console.error('⚠️  MCP knowledge graph query failed:', error);
      }
    }

    // Filter entities
    for (const entity of this.entities.values()) {
      if (this.matchesQuery(entity, query)) {
        entities.push(entity);
      }
    }

    // Filter relations
    for (const relation of this.relations.values()) {
      if (this.matchesRelationQuery(relation, query)) {
        relations.push(relation);
      }
    }

    // Find related contexts
    const relatedContexts = this.findRelatedContexts(entities, relations);

    console.error(`🔍 Agent ${agentId} queried knowledge: found ${entities.length} entities, ${relations.length} relations`);

    return { entities, relations, relatedContexts };
  }

  /**
   * Create a shared context for collaborative knowledge building
   */
  createSharedContext(initiatorId: string, participants: string[], topic: string): string {
    const contextId = `ctx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const sharedContext: SharedContext = {
      contextId,
      topic,
      participants: [initiatorId, ...participants],
      startTime: new Date(),
      lastActivity: new Date(),
      relatedEntities: [],
      sharedObservations: [],
      conclusions: []
    };

    this.sharedContexts.set(contextId, sharedContext);
    console.error(`🗣️  Agent ${initiatorId} created shared context: ${topic}`);
    
    return contextId;
  }

  /**
   * Add knowledge to a shared context
   */
  async contributeToContext(agentId: string, contextId: string, contribution: {
    type: 'entity' | 'observation' | 'conclusion';
    content: string;
    relatedEntities?: string[];
    confidence?: number;
    evidence?: string[];
  }): Promise<void> {
    const context = this.sharedContexts.get(contextId);
    if (!context) {
      throw new Error(`Shared context ${contextId} not found`);
    }

    if (!context.participants.includes(agentId)) {
      throw new Error(`Agent ${agentId} is not a participant in context ${contextId}`);
    }

    context.lastActivity = new Date();

    switch (contribution.type) {
      case 'entity':
        if (contribution.relatedEntities) {
          context.relatedEntities.push(...contribution.relatedEntities);
        }
        break;
        
      case 'observation':
        context.sharedObservations.push(contribution.content);
        break;
        
      case 'conclusion':
        context.conclusions.push({
          content: contribution.content,
          agentId,
          confidence: contribution.confidence || 0.7,
          supportingEvidence: contribution.evidence || []
        });
        break;
    }

    console.error(`🧠 Agent ${agentId} contributed ${contribution.type} to context: ${context.topic}`);
  }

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
  } {
    const contributions = this.agentContributions.get(agentId) || [];
    
    const stats = {
      totalContributions: contributions.length,
      entitiesCreated: contributions.filter(c => c.contributionType === 'entity').length,
      relationsCreated: contributions.filter(c => c.contributionType === 'relation').length,
      observationsAdded: contributions.filter(c => c.contributionType === 'observation').length,
      verificationsPerformed: contributions.filter(c => c.contributionType === 'verification').length,
      averageConfidence: contributions.length > 0 ? 
        contributions.reduce((sum, c) => sum + c.confidence, 0) / contributions.length : 0,
      mostUsedTags: this.getMostUsedTags(contributions)
    };

    return stats;
  }

  /**
   * Get knowledge graph overview
   */
  getKnowledgeGraphOverview(): {
    totalEntities: number;
    totalRelations: number;
    totalContributors: number;
    activeContexts: number;
    entityTypes: { [type: string]: number };
    relationTypes: { [type: string]: number };
    topContributors: { agentId: string; contributions: number }[];
  } {
    const entityTypes: { [type: string]: number } = {};
    const relationTypes: { [type: string]: number } = {};

    for (const entity of this.entities.values()) {
      entityTypes[entity.entityType] = (entityTypes[entity.entityType] || 0) + 1;
    }

    for (const relation of this.relations.values()) {
      relationTypes[relation.relationType] = (relationTypes[relation.relationType] || 0) + 1;
    }

    const topContributors = Array.from(this.agentContributions.entries())
      .map(([agentId, contributions]) => ({ agentId, contributions: contributions.length }))
      .sort((a, b) => b.contributions - a.contributions)
      .slice(0, 5);

    return {
      totalEntities: this.entities.size,
      totalRelations: this.relations.size,
      totalContributors: this.agentContributions.size,
      activeContexts: this.sharedContexts.size,
      entityTypes,
      relationTypes,
      topContributors
    };
  }

  // Private helper methods

  private recordContribution(agentId: string, contribution: KnowledgeContribution): void {
    if (!this.agentContributions.has(agentId)) {
      this.agentContributions.set(agentId, []);
    }
    this.agentContributions.get(agentId)!.push(contribution);
  }

  private matchesQuery(entity: AgentKnowledgeEntity, query: KnowledgeQuery): boolean {
    if (query.entityNames && !query.entityNames.includes(entity.name)) {
      return false;
    }

    if (query.entityTypes && !query.entityTypes.includes(entity.entityType)) {
      return false;
    }

    if (query.createdBy && entity.createdBy !== query.createdBy) {
      return false;
    }

    if (query.minConfidence && entity.metadata.confidence < query.minConfidence) {
      return false;
    }

    if (query.tags && !query.tags.some(tag => entity.metadata.tags.includes(tag))) {
      return false;
    }

    if (query.timeRange) {
      if (entity.createdAt < query.timeRange.start || entity.createdAt > query.timeRange.end) {
        return false;
      }
    }

    return true;
  }

  private matchesRelationQuery(relation: AgentKnowledgeRelation, query: KnowledgeQuery): boolean {
    if (query.relationTypes && !query.relationTypes.includes(relation.relationType)) {
      return false;
    }

    if (query.createdBy && relation.createdBy !== query.createdBy) {
      return false;
    }

    if (query.minConfidence && relation.confidence < query.minConfidence) {
      return false;
    }

    if (query.tags && !query.tags.some(tag => relation.metadata.tags.includes(tag))) {
      return false;
    }

    return true;
  }

  private findRelatedContexts(entities: AgentKnowledgeEntity[], relations: AgentKnowledgeRelation[]): SharedContext[] {
    const contexts: SharedContext[] = [];
    const entityIds = entities.map(e => e.id);

    for (const context of this.sharedContexts.values()) {
      const hasRelatedEntities = context.relatedEntities.some(id => entityIds.includes(id));
      if (hasRelatedEntities) {
        contexts.push(context);
      }
    }

    return contexts;
  }

  private getMostUsedTags(contributions: KnowledgeContribution[]): string[] {
    const tagCounts: { [tag: string]: number } = {};

    for (const contribution of contributions) {
      if (contribution.tags) {
        for (const tag of contribution.tags) {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        }
      }
    }

    return Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([tag]) => tag);
  }

  private generateEntityId(name: string, entityType: string): string {
    const sanitized = `${entityType}-${name}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `${sanitized}-${Date.now()}`;
  }

  private generateRelationId(from: string, to: string, relationType: string): string {
    return `rel-${from}-${relationType}-${to}-${Date.now()}`;
  }
}