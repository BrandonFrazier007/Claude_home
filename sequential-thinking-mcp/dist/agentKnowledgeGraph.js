/**
 * Agent Knowledge Graph Integration
 * Allows agents to share knowledge through a persistent graph structure
 */
export class AgentKnowledgeGraph {
    entities = new Map();
    relations = new Map();
    sharedContexts = new Map();
    agentContributions = new Map(); // agentId -> contributions
    // MCP Knowledge Graph integration (when available)
    mcpKnowledgeGraphAvailable = false;
    mcpTools = null;
    constructor(mcpTools) {
        this.mcpTools = mcpTools;
        this.mcpKnowledgeGraphAvailable = !!mcpTools;
        if (this.mcpKnowledgeGraphAvailable) {
            console.error('🧠 Agent Knowledge Graph initialized with MCP integration');
        }
        else {
            console.error('🧠 Agent Knowledge Graph initialized with in-memory storage');
        }
    }
    /**
     * Agent contributes a new entity to the knowledge graph
     */
    async contributeEntity(agentId, entity) {
        const entityId = this.generateEntityId(entity.name, entity.entityType);
        const knowledgeEntity = {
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
            }
            catch (error) {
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
    async contributeRelation(agentId, relation) {
        const relationId = this.generateRelationId(relation.fromEntity, relation.toEntity, relation.relationType);
        const knowledgeRelation = {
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
            }
            catch (error) {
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
    async addObservations(agentId, entityId, observations, confidence = 0.8) {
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
            }
            catch (error) {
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
    async verifyKnowledge(agentId, targetId, verified, evidence) {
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
        }
        else if (relation) {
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
    async queryKnowledge(agentId, query) {
        let entities = [];
        let relations = [];
        if (this.mcpKnowledgeGraphAvailable && query.entityNames) {
            try {
                const mcpResult = await this.mcpTools.open_nodes({
                    names: query.entityNames
                });
                // Process MCP results...
            }
            catch (error) {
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
    createSharedContext(initiatorId, participants, topic) {
        const contextId = `ctx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const sharedContext = {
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
    async contributeToContext(agentId, contextId, contribution) {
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
    getAgentContributionStats(agentId) {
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
    getKnowledgeGraphOverview() {
        const entityTypes = {};
        const relationTypes = {};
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
    recordContribution(agentId, contribution) {
        if (!this.agentContributions.has(agentId)) {
            this.agentContributions.set(agentId, []);
        }
        this.agentContributions.get(agentId).push(contribution);
    }
    matchesQuery(entity, query) {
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
    matchesRelationQuery(relation, query) {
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
    findRelatedContexts(entities, relations) {
        const contexts = [];
        const entityIds = entities.map(e => e.id);
        for (const context of this.sharedContexts.values()) {
            const hasRelatedEntities = context.relatedEntities.some(id => entityIds.includes(id));
            if (hasRelatedEntities) {
                contexts.push(context);
            }
        }
        return contexts;
    }
    getMostUsedTags(contributions) {
        const tagCounts = {};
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
    generateEntityId(name, entityType) {
        const sanitized = `${entityType}-${name}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        return `${sanitized}-${Date.now()}`;
    }
    generateRelationId(from, to, relationType) {
        return `rel-${from}-${relationType}-${to}-${Date.now()}`;
    }
}
//# sourceMappingURL=agentKnowledgeGraph.js.map