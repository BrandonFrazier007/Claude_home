import { Agent, AgentRegistry } from './agentOrchestrator.js';

export class SimpleAgentRegistry implements AgentRegistry {
  private agents: Map<string, Agent> = new Map();
  private capabilityIndex: Map<string, Set<string>> = new Map();

  constructor() {
    // Register default agents
    this.initializeDefaultAgents();
  }

  async register(agent: Agent): Promise<void> {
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
      this.capabilityIndex.get(capability)!.add(agent.id);
    });

    // Update last seen
    agent.lastSeen = new Date();
    
    console.error(`Agent registered: ${agent.id} (${agent.name})`);
  }

  async discover(capabilities: string[]): Promise<Agent[]> {
    if (capabilities.length === 0) {
      // Return all active agents if no specific capabilities requested
      return Array.from(this.agents.values()).filter(agent => agent.status === 'active');
    }

    const candidateAgentIds = new Set<string>();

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
      .filter(agent => agent && agent.status === 'active') as Agent[];

    // Score agents by capability match
    const scoredAgents = candidates.map(agent => ({
      agent,
      score: this.calculateCapabilityScore(agent, capabilities)
    }));

    // Sort by score (highest first)
    scoredAgents.sort((a, b) => b.score - a.score);

    return scoredAgents.map(item => item.agent);
  }

  async getAgent(id: string): Promise<Agent | null> {
    return this.agents.get(id) || null;
  }

  async updateStatus(id: string, status: Agent['status']): Promise<void> {
    const agent = this.agents.get(id);
    if (agent) {
      agent.status = status;
      agent.lastSeen = new Date();
    }
  }

  async getAllAgents(): Promise<Agent[]> {
    return Array.from(this.agents.values());
  }

  // Additional utility methods

  async updateAgentMetrics(id: string, metrics: {
    averageResponseTime?: number;
    successRate?: number;
    currentTasks?: number;
  }): Promise<void> {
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

  async removeAgent(id: string): Promise<boolean> {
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

  async getAgentsByCapability(capability: string): Promise<Agent[]> {
    const agentIds = this.capabilityIndex.get(capability);
    if (!agentIds) {
      return [];
    }

    return Array.from(agentIds)
      .map(id => this.agents.get(id))
      .filter(agent => agent && agent.status === 'active') as Agent[];
  }

  async getCapabilityStats(): Promise<{
    [capability: string]: {
      totalAgents: number;
      activeAgents: number;
      averageResponseTime: number;
    };
  }> {
    const stats: { [capability: string]: { totalAgents: number; activeAgents: number; averageResponseTime: number } } = {};

    for (const [capability, agentIds] of this.capabilityIndex) {
      const agents = Array.from(agentIds)
        .map(id => this.agents.get(id))
        .filter(agent => agent) as Agent[];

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

  private calculateCapabilityScore(agent: Agent, requiredCapabilities: string[]): number {
    let score = 0;

    // Base score for having any matching capabilities
    const matchingCapabilities = agent.capabilities.filter(cap => 
      requiredCapabilities.includes(cap)
    );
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

  private initializeDefaultAgents(): void {
    // Register primary sequential thinking agent
    const primaryAgent: Agent = {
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
    const analysisAgent: Agent = {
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

    const researchAgent: Agent = {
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

    const planningAgent: Agent = {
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

    const implementationAgent: Agent = {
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
          this.capabilityIndex.get(capability)!.add(agent.id);
        });
      });

    console.error('Default agents initialized');
  }
}