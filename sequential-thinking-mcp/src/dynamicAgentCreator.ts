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
  configurationFiles?: { [filename: string]: string };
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

export class DynamicAgentCreator {
  private agentRegistry: AgentRegistry;
  private activeCreationTasks: Map<string, AgentCreationTask> = new Map();
  private templateCache: Map<string, AgentTemplate> = new Map();
  private createdAgents: Map<string, CreatedAgentInfo> = new Map();
  private persistenceManager: AgentPersistenceManager;

  constructor(agentRegistry: AgentRegistry, persistenceManager?: AgentPersistenceManager) {
    this.agentRegistry = agentRegistry;
    this.persistenceManager = persistenceManager || new AgentPersistenceManager();
    this.initializeTemplateCache();
  }

  async createSpecializedAgent(request: AgentCreationRequest): Promise<AgentCreationResult> {
    try {
      // 1. Validate and analyze the request
      const validationResult = await this.validateCreationRequest(request);
      if (!validationResult.isValid) {
        return {
          success: false,
          error: `Validation failed: ${validationResult.errors.join(', ')}`,
          warnings: validationResult.warnings
        };
      }

      // 2. Check if similar agent already exists
      const existingAgent = await this.findSimilarAgent(request);
      if (existingAgent) {
        return {
          success: true,
          agentId: existingAgent.id,
          agent: existingAgent,
          warnings: [`Using existing similar agent: ${existingAgent.id}`]
        };
      }

      // 3. Generate agent requirements
      const requirements = await this.generateAgentRequirements(request);

      // 4. Create agent using template generator
      const creationTask = await this.startAgentCreation(request, requirements);
      
      // 5. Wait for creation completion
      const creationResult = await this.waitForCreationCompletion(creationTask.id);

      if (creationResult.success && creationResult.agent) {
        // 6. Register the new agent
        await this.agentRegistry.register(creationResult.agent);

        // 7. Store creation info for management
        const agentInfo: CreatedAgentInfo = {
          agent: creationResult.agent,
          creationRequest: request,
          createdAt: new Date(),
          generatedCode: creationResult.generatedCode,
          configurationFiles: creationResult.configurationFiles
        };
        
        this.createdAgents.set(creationResult.agentId!, agentInfo);

        // 8. Persist agent to storage
        try {
          await this.persistenceManager.saveAgent(agentInfo);
          console.error(`Successfully created and persisted specialized agent: ${creationResult.agentId}`);
        } catch (persistError) {
          console.error(`⚠️  Agent created but persistence failed for ${creationResult.agentId}:`, persistError);
        }
      }

      return creationResult;

    } catch (error) {
      return {
        success: false,
        error: `Agent creation failed: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  async createAgentForTask(taskDescription: string, requiredCapabilities: string[]): Promise<AgentCreationResult> {
    // Simplified interface for task-driven agent creation
    const agentName = this.generateAgentName(taskDescription, requiredCapabilities);
    
    const request: AgentCreationRequest = {
      name: agentName,
      description: `Specialized agent for: ${taskDescription}`,
      requiredCapabilities,
      specialization: this.inferSpecialization(taskDescription, requiredCapabilities),
      taskContext: { originalTask: taskDescription }
    };

    return await this.createSpecializedAgent(request);
  }

  async checkAgentCreationCapability(taskDescription: string, availableAgents: Agent[]): Promise<{
    shouldCreateAgent: boolean;
    reason: string;
    estimatedBenefit: number;
    suggestedCapabilities: string[];
  }> {
    // Analyze if creating a new agent would be beneficial
    const requiredCapabilities = this.extractCapabilitiesFromTask(taskDescription);
    const capabilityGaps = await this.analyzeCapabilityGaps(requiredCapabilities, availableAgents);
    
    const shouldCreate = capabilityGaps.missingCapabilities.length > 0 || 
                        capabilityGaps.performanceGaps.length > 0;

    let reason = '';
    let estimatedBenefit = 0;

    if (capabilityGaps.missingCapabilities.length > 0) {
      reason = `Missing capabilities: ${capabilityGaps.missingCapabilities.join(', ')}`;
      estimatedBenefit += capabilityGaps.missingCapabilities.length * 0.3;
    }

    if (capabilityGaps.performanceGaps.length > 0) {
      reason += (reason ? '; ' : '') + `Performance gaps in: ${capabilityGaps.performanceGaps.join(', ')}`;
      estimatedBenefit += capabilityGaps.performanceGaps.length * 0.2;
    }

    if (!shouldCreate) {
      reason = 'Existing agents can handle this task effectively';
      estimatedBenefit = 0;
    }

    return {
      shouldCreateAgent: shouldCreate,
      reason,
      estimatedBenefit: Math.min(estimatedBenefit, 1.0), // Cap at 100%
      suggestedCapabilities: [...capabilityGaps.missingCapabilities, ...capabilityGaps.performanceGaps]
    };
  }

  private async validateCreationRequest(request: AgentCreationRequest): Promise<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate required fields
    if (!request.name || request.name.trim().length === 0) {
      errors.push('Agent name is required');
    }

    if (!request.requiredCapabilities || request.requiredCapabilities.length === 0) {
      errors.push('At least one capability is required');
    }

    if (!request.specialization || request.specialization.trim().length === 0) {
      errors.push('Agent specialization is required');
    }

    // Validate agent ID if provided
    if (request.agentId) {
      const existingAgent = await this.agentRegistry.getAgent(request.agentId);
      if (existingAgent) {
        errors.push(`Agent ID ${request.agentId} already exists`);
      }
    }

    // Validate capabilities
    const validCapabilities = this.getValidCapabilities();
    const invalidCapabilities = request.requiredCapabilities.filter(cap => 
      !validCapabilities.includes(cap)
    );
    
    if (invalidCapabilities.length > 0) {
      warnings.push(`Unknown capabilities: ${invalidCapabilities.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private async findSimilarAgent(request: AgentCreationRequest): Promise<Agent | null> {
    const availableAgents = await this.agentRegistry.getAllAgents();
    
    for (const agent of availableAgents) {
      const similarityScore = this.calculateAgentSimilarity(agent, request);
      if (similarityScore > 0.8) { // 80% similarity threshold
        return agent;
      }
    }

    return null;
  }

  private calculateAgentSimilarity(agent: Agent, request: AgentCreationRequest): number {
    let score = 0;
    let totalFactors = 0;

    // Capability overlap
    const capabilityOverlap = request.requiredCapabilities.filter(cap => 
      agent.capabilities.includes(cap)
    ).length;
    const capabilityScore = capabilityOverlap / request.requiredCapabilities.length;
    score += capabilityScore * 0.6; // 60% weight
    totalFactors += 0.6;

    // Name similarity (simple keyword matching)
    const nameWords = request.name.toLowerCase().split(/\s+/);
    const agentNameWords = agent.name.toLowerCase().split(/\s+/);
    const nameOverlap = nameWords.filter(word => 
      agentNameWords.some(agentWord => agentWord.includes(word) || word.includes(agentWord))
    ).length;
    const nameScore = nameOverlap / nameWords.length;
    score += nameScore * 0.4; // 40% weight
    totalFactors += 0.4;

    return score / totalFactors;
  }

  private async generateAgentRequirements(request: AgentCreationRequest): Promise<AgentRequirements> {
    return {
      functionality: [
        `Specialized ${request.specialization} capabilities`,
        ...request.requiredCapabilities.map(cap => `${cap} processing`),
        'MCP protocol compliance',
        'Error handling and recovery'
      ],
      integrations: [
        'MCP message handling',
        'Agent registry integration',
        'Communication hub connectivity',
        ...(request.dependencies || [])
      ],
      performance: {
        responseTime: request.performanceRequirements?.maxResponseTime || 1000,
        throughput: 10, // requests per second
        reliability: request.performanceRequirements?.minSuccessRate || 0.90
      },
      constraints: [
        'Must follow security best practices',
        'Maintain backward compatibility',
        'Support graceful degradation'
      ]
    };
  }

  private async startAgentCreation(request: AgentCreationRequest, requirements: AgentRequirements): Promise<AgentCreationTask> {
    const taskId = this.generateTaskId();
    
    const task: AgentCreationTask = {
      id: taskId,
      request,
      requirements,
      status: 'in_progress',
      startedAt: new Date(),
      progress: 0
    };

    this.activeCreationTasks.set(taskId, task);

    // Start the actual creation process (async)
    this.performAgentCreation(task).catch(error => {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
    });

    return task;
  }

  private async performAgentCreation(task: AgentCreationTask): Promise<void> {
    try {
      // Simulate agent creation process with template generator
      task.progress = 10;
      
      // 1. Generate agent architecture
      const architecture = await this.generateAgentArchitecture(task.request, task.requirements);
      task.progress = 30;

      // 2. Generate code using template generator (simulated)
      const codeGeneration = await this.generateAgentCode(architecture);
      task.progress = 60;

      // 3. Create agent instance
      const agent = await this.instantiateAgent(task.request, codeGeneration);
      task.progress = 80;

      // 4. Validate agent functionality
      await this.validateGeneratedAgent(agent);
      task.progress = 100;

      task.status = 'completed';
      task.result = {
        success: true,
        agentId: agent.id,
        agent,
        generatedCode: codeGeneration.code,
        configurationFiles: codeGeneration.config,
        deploymentInstructions: codeGeneration.deployment
      };

    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
      task.result = {
        success: false,
        error: task.error
      };
    }
  }

  private async generateAgentArchitecture(request: AgentCreationRequest, requirements: AgentRequirements): Promise<AgentArchitecture> {
    // This would integrate with the agent-template-generator
    return {
      agentType: request.specialization,
      capabilities: request.requiredCapabilities,
      interfaces: {
        mcp: true,
        rest: false,
        websocket: false
      },
      components: [
        'message-handler',
        'capability-processor',
        'error-handler',
        'configuration-manager'
      ],
      patterns: ['factory', 'observer'],
      integrations: requirements.integrations
    };
  }

  private async generateAgentCode(architecture: AgentArchitecture): Promise<CodeGenerationResult> {
    // Simulate code generation (would call agent-template-generator)
    const agentCode = `
// Generated specialized agent
export class ${architecture.agentType}Agent implements Agent {
  constructor(config: AgentConfig) {
    // Generated implementation
  }
  
  async processMessage(message: any): Promise<any> {
    // Generated message handling
  }
  
  getCapabilities(): string[] {
    return ${JSON.stringify(architecture.capabilities)};
  }
}`;

    const configCode = `
{
  "agentType": "${architecture.agentType}",
  "capabilities": ${JSON.stringify(architecture.capabilities)},
  "maxConcurrentTasks": 3,
  "responseTimeout": 5000
}`;

    return {
      code: agentCode,
      config: {
        'agent.ts': agentCode,
        'config.json': configCode
      },
      deployment: 'Deploy using standard MCP server deployment process'
    };
  }

  private async instantiateAgent(request: AgentCreationRequest, codeGen: CodeGenerationResult): Promise<Agent> {
    const agentId = request.agentId || this.generateAgentId(request.name);
    
    return {
      id: agentId,
      name: request.name,
      capabilities: request.requiredCapabilities,
      status: 'active',
      endpoint: `internal://${agentId}`,
      protocol: 'internal',
      maxConcurrentTasks: request.performanceRequirements?.maxConcurrentTasks || 3,
      currentTasks: 0,
      averageResponseTime: request.performanceRequirements?.maxResponseTime || 800,
      successRate: request.performanceRequirements?.minSuccessRate || 0.90,
      lastSeen: new Date()
    };
  }

  private async validateGeneratedAgent(agent: Agent): Promise<void> {
    // Validate that the generated agent meets requirements
    if (!agent.id || !agent.name || !agent.capabilities || agent.capabilities.length === 0) {
      throw new Error('Generated agent is missing required properties');
    }

    // Additional validation logic would go here
  }

  private async waitForCreationCompletion(taskId: string): Promise<AgentCreationResult> {
    const task = this.activeCreationTasks.get(taskId);
    if (!task) {
      return { success: false, error: 'Creation task not found' };
    }

    // Poll for completion (in production, this would use events/promises)
    while (task.status === 'in_progress') {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    this.activeCreationTasks.delete(taskId);
    return task.result || { success: false, error: 'No result available' };
  }

  private extractCapabilitiesFromTask(taskDescription: string): string[] {
    const capabilities: string[] = [];
    const lowerTask = taskDescription.toLowerCase();

    // Simple keyword-based capability extraction
    const capabilityMap = {
      'research': ['research', 'search', 'investigate', 'gather', 'find'],
      'analysis': ['analyze', 'analysis', 'examine', 'evaluate', 'assess'],
      'planning': ['plan', 'strategy', 'organize', 'coordinate', 'schedule'],
      'implementation': ['implement', 'build', 'create', 'develop', 'code'],
      'data-processing': ['process', 'transform', 'parse', 'convert', 'format'],
      'communication': ['communicate', 'message', 'notify', 'send', 'receive'],
      'monitoring': ['monitor', 'track', 'watch', 'observe', 'measure']
    };

    for (const [capability, keywords] of Object.entries(capabilityMap)) {
      if (keywords.some(keyword => lowerTask.includes(keyword))) {
        capabilities.push(capability);
      }
    }

    return capabilities.length > 0 ? capabilities : ['general-processing'];
  }

  private async analyzeCapabilityGaps(requiredCapabilities: string[], availableAgents: Agent[]): Promise<{
    missingCapabilities: string[];
    performanceGaps: string[];
  }> {
    const missingCapabilities: string[] = [];
    const performanceGaps: string[] = [];

    for (const capability of requiredCapabilities) {
      const capableAgents = availableAgents.filter(agent => 
        agent.capabilities.includes(capability) && agent.status === 'active'
      );

      if (capableAgents.length === 0) {
        missingCapabilities.push(capability);
      } else {
        // Check performance gaps
        const avgResponseTime = capableAgents.reduce((sum, agent) => sum + agent.averageResponseTime, 0) / capableAgents.length;
        const avgSuccessRate = capableAgents.reduce((sum, agent) => sum + agent.successRate, 0) / capableAgents.length;

        if (avgResponseTime > 2000 || avgSuccessRate < 0.85) {
          performanceGaps.push(capability);
        }
      }
    }

    return { missingCapabilities, performanceGaps };
  }

  private generateAgentName(taskDescription: string, capabilities: string[]): string {
    const taskWords = taskDescription.split(/\s+/).slice(0, 2);
    const capabilityName = capabilities[0] || 'specialized';
    return `${taskWords.join('-')}-${capabilityName}-agent`.toLowerCase();
  }

  private inferSpecialization(taskDescription: string, capabilities: string[]): string {
    // Simple specialization inference
    if (capabilities.includes('research') && capabilities.includes('analysis')) {
      return 'research-analyst';
    }
    if (capabilities.includes('data-processing') && capabilities.includes('analysis')) {
      return 'data-analyst';
    }
    if (capabilities.includes('planning') && capabilities.includes('coordination')) {
      return 'coordinator';
    }
    
    return capabilities[0] || 'general-purpose';
  }

  private getValidCapabilities(): string[] {
    return [
      'research', 'analysis', 'planning', 'implementation', 
      'data-processing', 'communication', 'monitoring',
      'coordination', 'validation', 'optimization',
      'security', 'testing', 'documentation'
    ];
  }

  private generateTaskId(): string {
    return `create-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateAgentId(name: string): string {
    const sanitized = name.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `${sanitized}-${Date.now()}`;
  }

  private initializeTemplateCache(): void {
    // Initialize with common templates
    this.templateCache.set('data-processor', {
      templateType: 'data-processor',
      configuration: {
        inputFormats: ['json', 'csv', 'xml'],
        outputFormats: ['json', 'processed-data'],
        processingPatterns: ['transform', 'validate', 'enrich']
      }
    });

    this.templateCache.set('api-client', {
      templateType: 'api-client',
      configuration: {
        protocols: ['http', 'websocket'],
        authentication: ['bearer', 'api-key'],
        retryPatterns: ['exponential-backoff']
      }
    });
  }

  // Public management methods

  public getCreatedAgents(): CreatedAgentInfo[] {
    return Array.from(this.createdAgents.values());
  }

  public async removeCreatedAgent(agentId: string): Promise<boolean> {
    const agentInfo = this.createdAgents.get(agentId);
    if (!agentInfo) {
      return false;
    }

    // Remove from registry
    await this.agentRegistry.removeAgent(agentId);
    
    // Remove from created agents tracking
    this.createdAgents.delete(agentId);
    
    // Remove from persistence
    try {
      await this.persistenceManager.removeAgent(agentId);
      console.error(`Removed and depersisted created agent: ${agentId}`);
    } catch (persistError) {
      console.error(`⚠️  Agent removed from registry but persistence cleanup failed for ${agentId}:`, persistError);
    }
    
    return true;
  }

  public getCreationStatus(taskId: string): AgentCreationTask | null {
    return this.activeCreationTasks.get(taskId) || null;
  }

  /**
   * Initialize persistence and restore any saved agents
   */
  public async initializePersistence(): Promise<void> {
    try {
      await this.persistenceManager.initialize();
      await this.restorePersistedAgents();
    } catch (error) {
      console.error('❌ Failed to initialize agent persistence:', error);
      throw error;
    }
  }

  /**
   * Restore agents from persistent storage
   */
  public async restorePersistedAgents(): Promise<number> {
    try {
      const persistedAgents = await this.persistenceManager.loadCreatedAgents();
      let restoredCount = 0;

      for (const agentInfo of persistedAgents) {
        try {
          // Re-register the agent in the registry
          await this.agentRegistry.register(agentInfo.agent);
          
          // Add to in-memory tracking
          this.createdAgents.set(agentInfo.agent.id, agentInfo);
          
          restoredCount++;
          console.error(`✅ Restored agent: ${agentInfo.agent.id} (${agentInfo.agent.name})`);
        } catch (restoreError) {
          console.error(`⚠️  Failed to restore agent ${agentInfo.agent.id}:`, restoreError);
        }
      }

      if (restoredCount > 0) {
        console.error(`🔄 Successfully restored ${restoredCount} agents from persistent storage`);
      }

      return restoredCount;
    } catch (error) {
      console.error('❌ Failed to restore persisted agents:', error);
      return 0;
    }
  }

  /**
   * Get persistence statistics
   */
  public async getPersistenceStatistics(): Promise<{
    totalAgents: number;
    dataDirectory: string;
    lastModified?: Date;
    configFileSize?: number;
    generatedCodeFiles: number;
  }> {
    return await this.persistenceManager.getStatistics();
  }

  /**
   * Force save all current agents to persistence
   */
  public async saveAllAgents(): Promise<void> {
    const allAgents = Array.from(this.createdAgents.values());
    await this.persistenceManager.saveCreatedAgents(allAgents);
  }
}

// Supporting interfaces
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
  configurationFiles?: { [filename: string]: string };
}

interface AgentArchitecture {
  agentType: string;
  capabilities: string[];
  interfaces: {
    mcp: boolean;
    rest: boolean;
    websocket: boolean;
  };
  components: string[];
  patterns: string[];
  integrations: string[];
}

interface CodeGenerationResult {
  code: string;
  config: { [filename: string]: string };
  deployment: string;
}