export class SimpleAgentRegistry {
    agents = new Map();
    capabilityIndex = new Map();
    constructor() {
        // Register default agents
        this.initializeDefaultAgents();
    }
    async register(agent) {
        // Validate agent
        if (!agent.id || !agent.name) {
            throw new Error('Agent must have id and name');
        }
        // Store agent
        this.agents.set(agent.id, { ...agent });
        // Index capabilities
        agent.capabilities.forEach(capability => {
            if (!this.capabilityIndex.has(capability)) {
                this.capabilityIndex.set(capability, new Set());
            }
            this.capabilityIndex.get(capability).add(agent.id);
        });
        // Update last seen
        agent.lastSeen = new Date();
        console.error(`Agent registered: ${agent.id} (${agent.name})`);
    }
    async discover(capabilities) {
        if (capabilities.length === 0) {
            // Return all active agents if no specific capabilities requested
            return Array.from(this.agents.values()).filter(agent => agent.status === 'active');
        }
        const candidateAgentIds = new Set();
        // Find agents that have the required capabilities
        capabilities.forEach(capability => {
            const agentIds = this.capabilityIndex.get(capability);
            if (agentIds) {
                agentIds.forEach(id => candidateAgentIds.add(id));
            }
        });
        // Get agent objects and filter by status
        const candidates = Array.from(candidateAgentIds)
            .map(id => this.agents.get(id))
            .filter(agent => agent && agent.status === 'active');
        // Score agents by capability match
        const scoredAgents = candidates.map(agent => ({
            agent,
            score: this.calculateCapabilityScore(agent, capabilities)
        }));
        // Sort by score (highest first)
        scoredAgents.sort((a, b) => b.score - a.score);
        return scoredAgents.map(item => item.agent);
    }
    async getAgent(id) {
        return this.agents.get(id) || null;
    }
    async updateStatus(id, status) {
        const agent = this.agents.get(id);
        if (agent) {
            agent.status = status;
            agent.lastSeen = new Date();
        }
    }
    async getAllAgents() {
        return Array.from(this.agents.values());
    }
    // Additional utility methods
    async updateAgentMetrics(id, metrics) {
        const agent = this.agents.get(id);
        if (agent) {
            if (metrics.averageResponseTime !== undefined) {
                agent.averageResponseTime = metrics.averageResponseTime;
            }
            if (metrics.successRate !== undefined) {
                agent.successRate = metrics.successRate;
            }
            if (metrics.currentTasks !== undefined) {
                agent.currentTasks = metrics.currentTasks;
            }
            agent.lastSeen = new Date();
        }
    }
    async removeAgent(id) {
        const agent = this.agents.get(id);
        if (!agent) {
            return false;
        }
        // Remove from capability index
        agent.capabilities.forEach(capability => {
            const agentIds = this.capabilityIndex.get(capability);
            if (agentIds) {
                agentIds.delete(id);
                if (agentIds.size === 0) {
                    this.capabilityIndex.delete(capability);
                }
            }
        });
        // Remove agent
        this.agents.delete(id);
        console.error(`Agent removed: ${id}`);
        return true;
    }
    async getAgentsByCapability(capability) {
        const agentIds = this.capabilityIndex.get(capability);
        if (!agentIds) {
            return [];
        }
        return Array.from(agentIds)
            .map(id => this.agents.get(id))
            .filter(agent => agent && agent.status === 'active');
    }
    async getCapabilityStats() {
        const stats = {};
        for (const [capability, agentIds] of this.capabilityIndex) {
            const agents = Array.from(agentIds)
                .map(id => this.agents.get(id))
                .filter(agent => agent);
            const activeAgents = agents.filter(agent => agent.status === 'active');
            const averageResponseTime = activeAgents.length > 0
                ? activeAgents.reduce((sum, agent) => sum + agent.averageResponseTime, 0) / activeAgents.length
                : 0;
            stats[capability] = {
                totalAgents: agents.length,
                activeAgents: activeAgents.length,
                averageResponseTime
            };
        }
        return stats;
    }
    calculateCapabilityScore(agent, requiredCapabilities) {
        let score = 0;
        // Base score for having any matching capabilities
        const matchingCapabilities = agent.capabilities.filter(cap => requiredCapabilities.includes(cap));
        score += matchingCapabilities.length * 10;
        // Bonus for having all required capabilities
        if (matchingCapabilities.length === requiredCapabilities.length) {
            score += 20;
        }
        // Performance-based scoring
        score += agent.successRate * 10; // 0-10 points based on success rate
        score += Math.max(0, 10 - (agent.averageResponseTime / 100)); // Faster response = higher score
        // Availability scoring
        const utilizationRatio = agent.currentTasks / agent.maxConcurrentTasks;
        score += (1 - utilizationRatio) * 5; // Less utilized agents get higher score
        return score;
    }
    initializeDefaultAgents() {
        // Register primary sequential thinking agent
        const primaryAgent = {
            id: 'sequential-thinking-primary',
            name: 'Primary Sequential Thinking Agent',
            capabilities: ['general-reasoning', 'sequential-thinking', 'analysis'],
            status: 'active',
            endpoint: 'internal://primary',
            protocol: 'internal',
            maxConcurrentTasks: 5,
            currentTasks: 0,
            averageResponseTime: 500,
            successRate: 0.95,
            lastSeen: new Date()
        };
        // Register specialized agents
        const analysisAgent = {
            id: 'analysis-specialist',
            name: 'Analysis Specialist Agent',
            capabilities: ['analysis', 'data-analysis', 'pattern-recognition'],
            status: 'active',
            endpoint: 'internal://analysis',
            protocol: 'internal',
            maxConcurrentTasks: 3,
            currentTasks: 0,
            averageResponseTime: 800,
            successRate: 0.92,
            lastSeen: new Date()
        };
        const researchAgent = {
            id: 'research-agent',
            name: 'Research Agent',
            capabilities: ['research', 'information-gathering', 'web-search'],
            status: 'active',
            endpoint: 'internal://research',
            protocol: 'internal',
            maxConcurrentTasks: 4,
            currentTasks: 0,
            averageResponseTime: 1200,
            successRate: 0.88,
            lastSeen: new Date()
        };
        const planningAgent = {
            id: 'planning-coordinator',
            name: 'Planning Coordinator Agent',
            capabilities: ['planning', 'strategy', 'coordination'],
            status: 'active',
            endpoint: 'internal://planning',
            protocol: 'internal',
            maxConcurrentTasks: 2,
            currentTasks: 0,
            averageResponseTime: 600,
            successRate: 0.94,
            lastSeen: new Date()
        };
        const implementationAgent = {
            id: 'implementation-agent',
            name: 'Implementation Agent',
            capabilities: ['implementation', 'coding', 'execution'],
            status: 'active',
            endpoint: 'internal://implementation',
            protocol: 'internal',
            maxConcurrentTasks: 3,
            currentTasks: 0,
            averageResponseTime: 1000,
            successRate: 0.90,
            lastSeen: new Date()
        };
        // Register all default agents
        [primaryAgent, analysisAgent, researchAgent, planningAgent, implementationAgent]
            .forEach(agent => {
            this.agents.set(agent.id, agent);
            agent.capabilities.forEach(capability => {
                if (!this.capabilityIndex.has(capability)) {
                    this.capabilityIndex.set(capability, new Set());
                }
                this.capabilityIndex.get(capability).add(agent.id);
            });
        });
        console.error('Default agents initialized');
    }
}
//# sourceMappingURL=simpleAgentRegistry.js.map