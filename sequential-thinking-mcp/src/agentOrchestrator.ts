import { ThinkingContext, ProcessedInteraction, RoutingDecision, TaskDecomposition, SubTask } from './messageProcessor.js';
import { DynamicAgentCreator, AgentCreationRequest, CreatedAgentInfo, AgentCreationTask } from './dynamicAgentCreator.js';
import { InterAgentCommunicationHub } from './interAgentCommunicationHub.js';
import { AgentKnowledgeGraph } from './agentKnowledgeGraph.js';
import { CollaborativeStrategy, KnowledgeDrivenStrategy } from './collaborativeStrategies.js';

export interface Agent {
  id: string;
  name: string;
  capabilities: string[];
  status: 'active' | 'busy' | 'maintenance' | 'offline';
  endpoint: string;
  protocol: string;
  maxConcurrentTasks: number;
  currentTasks: number;
  averageResponseTime: number;
  successRate: number;
  lastSeen: Date;
}

export interface AgentRegistry {
  register(agent: Agent): Promise<void>;
  discover(capabilities: string[]): Promise<Agent[]>;
  getAgent(id: string): Promise<Agent | null>;
  updateStatus(id: string, status: Agent['status']): Promise<void>;
  getAllAgents(): Promise<Agent[]>;
  removeAgent(id: string): Promise<boolean>;
}

export interface TaskExecution {
  id: string;
  subtaskId: string;
  agentId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startTime?: Date;
  endTime?: Date;
  result?: any;
  error?: string;
}

export interface CoordinationResult {
  executionId: string;
  results: TaskExecution[];
  overallStatus: 'running' | 'completed' | 'failed' | 'partial';
  aggregatedResult: any;
  metrics: CoordinationMetrics;
  agentCreationInfo?: {
    createdAgents: {
      id: string;
      name: string;
      capabilities: string[];
      reason: string;
    }[];
    creationTime: number;
  };
}

export interface CoordinationMetrics {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  averageExecutionTime: number;
  parallelEfficiency: number;
  agentUtilization: { [agentId: string]: number };
}

export interface OrchestrationStrategy {
  name: string;
  execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult>;
  canHandle(decomposition: TaskDecomposition): boolean;
  estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate>;
}

export interface PerformanceEstimate {
  estimatedDuration: number;
  reliability: number;
  resourceRequirements: number;
  parallelizability: number;
}

export class AgentOrchestrator {
  private registry: AgentRegistry;
  private strategies: Map<string, OrchestrationStrategy> = new Map();
  private activeExecutions: Map<string, CoordinationResult> = new Map();
  private communicationHub: CommunicationHub;
  private dynamicAgentCreator: DynamicAgentCreator;
  private interAgentCommHub: InterAgentCommunicationHub;
  private knowledgeGraph: AgentKnowledgeGraph;

  constructor(registry: AgentRegistry, communicationHub: CommunicationHub, dynamicAgentCreator?: DynamicAgentCreator) {
    this.registry = registry;
    this.communicationHub = communicationHub;
    this.dynamicAgentCreator = dynamicAgentCreator || new DynamicAgentCreator(registry);
    
    // Initialize inter-agent communication and knowledge graph
    this.interAgentCommHub = communicationHub instanceof InterAgentCommunicationHub ? 
      communicationHub : new InterAgentCommunicationHub();
    this.knowledgeGraph = new AgentKnowledgeGraph();
    
    this.initializeStrategies();
    this.setupInterAgentCommunication();
  }

  async coordinateThinking(interaction: ProcessedInteraction): Promise<CoordinationResult> {
    const { routingDecision, context } = interaction;

    // Check if we need to create specialized agents
    const agentCreationResult = await this.checkAndCreateNeededAgents(interaction);
    
    // Update routing decision if new agents were created
    if (agentCreationResult.createdAgents.length > 0) {
      routingDecision.targetAgents.push(...agentCreationResult.createdAgents.map(a => a.id));
    }

    // Select appropriate orchestration strategy
    const strategy = await this.selectStrategy(routingDecision);

    // Prepare task executions
    const taskExecutions = await this.prepareTaskExecutions(routingDecision, context);

    // Discover and assign agents
    const assignedExecutions = await this.assignAgents(taskExecutions, routingDecision.targetAgents);

    // Execute coordination strategy
    const result = await strategy.execute(assignedExecutions, await this.getAssignedAgents(assignedExecutions));

    // Add agent creation info to result
    if (agentCreationResult.createdAgents.length > 0) {
      result.agentCreationInfo = {
        createdAgents: agentCreationResult.createdAgents.map(a => ({
          id: a.id,
          name: a.name,
          capabilities: a.capabilities,
          reason: agentCreationResult.creationReason
        })),
        creationTime: agentCreationResult.creationTime
      };
    }

    // Store execution for monitoring
    this.activeExecutions.set(result.executionId, result);

    return result;
  }

  private async selectStrategy(routingDecision: RoutingDecision): Promise<OrchestrationStrategy> {
    const { coordinationType, decomposition } = routingDecision;
    const agents = await this.registry.discover([]);

    // Enhanced strategy selection with collaborative strategies  
    const strategySelectionCriteria = this.analyzeTaskForStrategySelection(routingDecision, agents, { taskComplexity: coordinationType });

    // Priority order: collaborative > knowledge-driven > traditional strategies
    if (strategySelectionCriteria.collaborationBenefit > 0.7) {
      console.error('🤝 Selecting collaborative strategy due to high collaboration benefit');
      return this.strategies.get('collaborative') || this.strategies.get('sequential')!;
    }

    if (strategySelectionCriteria.knowledgeIntensity > 0.6) {
      console.error('🧠 Selecting knowledge-driven strategy due to knowledge intensity');
      return this.strategies.get('knowledge-driven') || this.strategies.get('sequential')!;
    }

    // Traditional strategy selection logic
    const candidateStrategies: Array<{ 
      strategy: OrchestrationStrategy; 
      estimate: any;
      name: string;
    }> = [];

    for (const [name, strategy] of this.strategies) {
      // Skip collaborative strategies if not selected above
      if (name === 'collaborative' || name === 'knowledge-driven') {
        continue;
      }

      try {
        // Use new estimate method for collaborative strategies, fallback for traditional
        const tasks: TaskExecution[] = []; // Placeholder
        const context = { taskComplexity: coordinationType } as any;
        
        const estimate = (strategy as any).estimate ? 
          await (strategy as any).estimate(agents, tasks, { taskComplexity: coordinationType }) :
          await this.fallbackEstimate(strategy, decomposition, agents);
          
        candidateStrategies.push({ strategy, estimate, name });
      } catch (error) {
        console.error(`Failed to estimate strategy ${name}:`, error);
      }
    }

    if (candidateStrategies.length === 0) {
      console.error('⚠️  No suitable strategy found, falling back to sequential');
      return this.strategies.get('sequential') || new SequentialStrategy();
    }

    // Select best strategy based on estimated performance
    const bestStrategy = candidateStrategies.reduce((best, current) => {
      const bestScore = best.estimate.reliability * best.estimate.parallelizability / best.estimate.estimatedDuration;
      const currentScore = current.estimate.reliability * current.estimate.parallelizability / current.estimate.estimatedDuration;
      return currentScore > bestScore ? current : best;
    });

    console.error(`📊 Selected strategy: ${bestStrategy.name}`);
    return bestStrategy.strategy;
  }

  private analyzeTaskForStrategySelection(routingDecision: RoutingDecision, agents: Agent[], context?: any): {
    collaborationBenefit: number;
    knowledgeIntensity: number;
    complexity: number;
  } {
    let collaborationBenefit = 0;
    let knowledgeIntensity = 0;
    let complexity = 0;

    // Analyze collaboration benefit
    if (routingDecision.targetAgents.length > 2) {
      collaborationBenefit += 0.3; // Multiple agents benefit from collaboration
    }

    if (routingDecision.coordinationType === 'hybrid' || (context && (context as any).taskComplexity === 'multi-phase')) {
      collaborationBenefit += 0.4; // Complex tasks benefit from collaboration
      complexity += 0.5;
    }

    if (routingDecision.decomposition && routingDecision.decomposition.subtasks.length > 3) {
      collaborationBenefit += 0.3; // Many subtasks benefit from coordination
      complexity += 0.3;
    }

    // Analyze knowledge intensity based on agent capabilities
    const knowledgeCapabilities = ['research', 'analysis', 'data-processing', 'information-gathering'];
    const knowledgeAgents = agents.filter(agent => 
      agent.capabilities.some(cap => knowledgeCapabilities.includes(cap))
    );

    if (knowledgeAgents.length > 0) {
      knowledgeIntensity += Math.min(knowledgeAgents.length * 0.2, 0.8);
    }

    // Check if task involves learning or knowledge building
    const taskDescription = ((routingDecision as any).originalMessage || (context && (context as any).originalMessage) || '').toLowerCase();
    if (taskDescription.includes('learn') || taskDescription.includes('research') || 
        taskDescription.includes('analyze') || taskDescription.includes('understand')) {
      knowledgeIntensity += 0.4;
    }

    return {
      collaborationBenefit: Math.min(collaborationBenefit, 1.0),
      knowledgeIntensity: Math.min(knowledgeIntensity, 1.0),
      complexity: Math.min(complexity, 1.0)
    };
  }

  private async fallbackEstimate(strategy: any, decomposition: any, agents: Agent[]): Promise<any> {
    // Fallback estimation for traditional strategies
    return {
      estimatedDuration: 1000,
      reliability: 0.7,
      parallelizability: 0.5,
      resourceRequirements: agents.length
    };
  }

  private async prepareTaskExecutions(routingDecision: RoutingDecision, context: ThinkingContext): Promise<TaskExecution[]> {
    const executions: TaskExecution[] = [];

    if (routingDecision.decomposition) {
      // Create task executions from decomposition
      routingDecision.decomposition.subtasks.forEach(subtask => {
        executions.push({
          id: this.generateExecutionId(),
          subtaskId: subtask.id,
          agentId: '', // Will be assigned later
          status: 'pending'
        });
      });
    } else {
      // Create single task execution
      executions.push({
        id: this.generateExecutionId(),
        subtaskId: 'primary-task',
        agentId: '', // Will be assigned later
        status: 'pending'
      });
    }

    return executions;
  }

  private async assignAgents(executions: TaskExecution[], targetAgents: string[]): Promise<TaskExecution[]> {
    const availableAgents = await this.getAvailableAgents(targetAgents);
    
    // Simple round-robin assignment for now
    // In a more sophisticated implementation, this would consider:
    // - Agent capabilities vs task requirements
    // - Current load balancing
    // - Historical performance
    // - Task dependencies

    let agentIndex = 0;
    const assignedExecutions = executions.map(execution => {
      if (availableAgents.length > 0) {
        execution.agentId = availableAgents[agentIndex % availableAgents.length].id;
        agentIndex++;
      } else {
        // Fallback to primary thinking agent
        execution.agentId = 'sequential-thinking-primary';
      }
      return execution;
    });

    return assignedExecutions;
  }

  private async getAvailableAgents(targetAgentIds: string[]): Promise<Agent[]> {
    const agents: Agent[] = [];

    for (const agentId of targetAgentIds) {
      const agent = await this.registry.getAgent(agentId);
      if (agent && agent.status === 'active' && agent.currentTasks < agent.maxConcurrentTasks) {
        agents.push(agent);
      }
    }

    return agents;
  }

  private async getAssignedAgents(executions: TaskExecution[]): Promise<Agent[]> {
    const agentIds = [...new Set(executions.map(e => e.agentId))];
    const agents: Agent[] = [];

    for (const agentId of agentIds) {
      const agent = await this.registry.getAgent(agentId);
      if (agent) {
        agents.push(agent);
      }
    }

    return agents;
  }

  private initializeStrategies(): void {
    this.strategies.set('sequential', new SequentialStrategy());
    this.strategies.set('parallel', new ParallelStrategy());
    this.strategies.set('hybrid', new HybridStrategy());
    this.strategies.set('pipeline', new PipelineStrategy());
    
    // Add collaborative strategies
    this.strategies.set('collaborative', new CollaborativeStrategy(this.interAgentCommHub, this.knowledgeGraph));
    this.strategies.set('knowledge-driven', new KnowledgeDrivenStrategy(this.interAgentCommHub, this.knowledgeGraph));
    
    console.error('✅ Initialized orchestration strategies including collaborative and knowledge-driven strategies');
  }

  private setupInterAgentCommunication(): void {
    // Setup default agent registrations and subscriptions
    this.setupDefaultAgents();
    this.setupDefaultSubscriptions();
    
    console.error('✅ Inter-agent communication system initialized');
  }

  private setupDefaultAgents(): void {
    // Register default agents in the communication hub
    const defaultAgents = [
      { id: 'sequential-thinking-primary', capabilities: ['sequential-thinking', 'analysis', 'coordination'] },
      { id: 'analysis-specialist', capabilities: ['analysis', 'data-processing', 'validation'] },
      { id: 'research-agent', capabilities: ['research', 'information-gathering', 'web-search'] },
      { id: 'planning-coordinator', capabilities: ['planning', 'coordination', 'task-management'] },
      { id: 'implementation-agent', capabilities: ['implementation', 'code-generation', 'execution'] }
    ];

    for (const agent of defaultAgents) {
      this.interAgentCommHub.registerAgent(agent.id, agent.capabilities, `internal://${agent.id}`);
    }
  }

  private setupDefaultSubscriptions(): void {
    // Setup inter-agent event subscriptions
    this.interAgentCommHub.subscribeToEvents('analysis-specialist', ['knowledge_stored', 'task_completed']);
    this.interAgentCommHub.subscribeToEvents('research-agent', ['information_request', 'knowledge_query']);
    this.interAgentCommHub.subscribeToEvents('planning-coordinator', ['task_started', 'collaboration_request']);
    
    // Setup message subscriptions for collaboration
    this.interAgentCommHub.subscribeToMessages('sequential-thinking-primary', ['agent_message', 'collaboration_request'], 
      async (message) => {
        console.error(`🔄 Primary agent received collaboration message: ${message.messageType}`);
        // Handle collaboration messages
      });
  }

  private async checkAndCreateNeededAgents(interaction: ProcessedInteraction): Promise<{
    createdAgents: Agent[];
    creationReason: string;
    creationTime: number;
  }> {
    const startTime = Date.now();
    const createdAgents: Agent[] = [];
    let creationReason = '';

    // Extract task description from the interaction
    const taskDescription = interaction.message.content.thought || '';
    const requiredCapabilities = interaction.context.requiredCapabilities || [];

    // Get currently available agents
    const availableAgents = await this.registry.discover(requiredCapabilities);

    // Check if we should create a specialized agent
    const creationAnalysis = await this.dynamicAgentCreator.checkAgentCreationCapability(
      taskDescription, 
      availableAgents
    );

    if (creationAnalysis.shouldCreateAgent && creationAnalysis.estimatedBenefit > 0.4) {
      try {
        console.error(`Creating specialized agent: ${creationAnalysis.reason}`);
        
        const creationResult = await this.dynamicAgentCreator.createAgentForTask(
          taskDescription,
          creationAnalysis.suggestedCapabilities
        );

        if (creationResult.success && creationResult.agent) {
          createdAgents.push(creationResult.agent);
          creationReason = creationAnalysis.reason;
          console.error(`Successfully created agent: ${creationResult.agent.id} for specialized task`);
        }
      } catch (error) {
        console.error(`Failed to create specialized agent: ${error}`);
        // Continue with existing agents if creation fails
      }
    }

    return {
      createdAgents,
      creationReason,
      creationTime: Date.now() - startTime
    };
  }

  private generateExecutionId(): string {
    return `exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods for monitoring and management
  
  public async getExecutionStatus(executionId: string): Promise<CoordinationResult | null> {
    return this.activeExecutions.get(executionId) || null;
  }

  public async cancelExecution(executionId: string): Promise<boolean> {
    const execution = this.activeExecutions.get(executionId);
    if (!execution) return false;

    // Cancel all running tasks
    for (const task of execution.results) {
      if (task.status === 'running') {
        task.status = 'cancelled';
        // Send cancellation message to agent
        await this.communicationHub.cancelTask(task.agentId, task.id);
      }
    }

    execution.overallStatus = 'failed';
    return true;
  }

  public async getMetrics(): Promise<{
    activeExecutions: number;
    completedExecutions: number;
    averageExecutionTime: number;
    agentUtilization: { [agentId: string]: number };
  }> {
    const allExecutions = Array.from(this.activeExecutions.values());
    const completedExecutions = allExecutions.filter(e => e.overallStatus === 'completed');
    
    const averageExecutionTime = completedExecutions.length > 0
      ? completedExecutions.reduce((sum, e) => sum + (e.metrics?.averageExecutionTime || 0), 0) / completedExecutions.length
      : 0;

    const agentUtilization: { [agentId: string]: number } = {};
    const allAgents = await this.registry.getAllAgents();
    
    allAgents.forEach(agent => {
      agentUtilization[agent.id] = agent.currentTasks / agent.maxConcurrentTasks;
    });

    return {
      activeExecutions: allExecutions.filter(e => e.overallStatus === 'running').length,
      completedExecutions: completedExecutions.length,
      averageExecutionTime,
      agentUtilization
    };
  }

  // Dynamic Agent Creation Methods

  public async createSpecializedAgent(request: AgentCreationRequest) {
    return await this.dynamicAgentCreator.createSpecializedAgent(request);
  }

  public async getCreatedAgents(): Promise<CreatedAgentInfo[]> {
    return this.dynamicAgentCreator.getCreatedAgents();
  }

  public async removeCreatedAgent(agentId: string) {
    return await this.dynamicAgentCreator.removeCreatedAgent(agentId);
  }

  public getAgentCreationStatus(taskId: string): AgentCreationTask | null {
    return this.dynamicAgentCreator.getCreationStatus(taskId);
  }

  // Inter-agent communication methods

  /**
   * Enable agent-to-agent messaging
   */
  public async sendAgentMessage(fromAgentId: string, toAgentId: string, message: any): Promise<any> {
    return this.interAgentCommHub.sendAgentMessage(fromAgentId, toAgentId, message);
  }

  /**
   * Broadcast message to agents with specific capabilities
   */
  public async broadcastToAgents(fromAgentId: string, capabilities: string[], message: any): Promise<string[]> {
    return this.interAgentCommHub.broadcastMessage(fromAgentId, {
      from: fromAgentId,
      messageType: 'broadcast',
      priority: 'normal',
      payload: message,
      targetCapabilities: capabilities
    });
  }

  /**
   * Start a conversation between agents
   */
  public startAgentConversation(initiatorId: string, participantIds: string[], topic: string, context?: any): string {
    return this.interAgentCommHub.startConversation(initiatorId, participantIds, topic, context);
  }

  /**
   * Subscribe agent to inter-agent events
   */
  public subscribeAgentToEvents(agentId: string, eventTypes: string[]): void {
    this.interAgentCommHub.subscribeToEvents(agentId, eventTypes);
  }

  /**
   * Publish event from an agent
   */
  public async publishAgentEvent(agentId: string, eventType: string, data: any, tags?: string[]): Promise<void> {
    return this.interAgentCommHub.publishEvent(agentId, eventType, data, tags);
  }

  /**
   * Get agent communication statistics
   */
  public getAgentCommunicationStats(agentId?: string): any {
    if (agentId) {
      return {
        connectionStatus: this.interAgentCommHub.getConnectionStatus(agentId),
        subscriptions: this.interAgentCommHub.getSubscriptions(agentId),
        messageHistory: this.interAgentCommHub.getMessageHistory(agentId, 50)
      };
    }

    return {
      agentDirectory: this.interAgentCommHub.getAgentDirectory(),
      activeConversations: this.interAgentCommHub.getActiveConversations(),
      queueStatus: this.interAgentCommHub.getQueueStatus(),
      activeTasks: this.interAgentCommHub.getAllActiveTasks()
    };
  }

  // Knowledge graph methods

  /**
   * Agent contributes knowledge to the shared graph
   */
  public async contributeKnowledge(agentId: string, knowledge: {
    name: string;
    entityType: string;
    observations: string[];
    confidence: number;
    tags?: string[];
  }): Promise<string> {
    return this.knowledgeGraph.contributeEntity(agentId, knowledge);
  }

  /**
   * Agent queries the knowledge graph
   */
  public async queryKnowledge(agentId: string, query: any): Promise<any> {
    return this.knowledgeGraph.queryKnowledge(agentId, query);
  }

  /**
   * Get knowledge graph overview
   */
  public getKnowledgeGraphOverview(): any {
    return this.knowledgeGraph.getKnowledgeGraphOverview();
  }

  /**
   * Get agent's knowledge contribution statistics
   */
  public getAgentKnowledgeStats(agentId: string): any {
    return this.knowledgeGraph.getAgentContributionStats(agentId);
  }

  /**
   * Store shared knowledge accessible by all agents
   */
  public async storeSharedKnowledge(agentId: string, key: string, data: any): Promise<void> {
    return this.interAgentCommHub.storeSharedKnowledge(agentId, key, data);
  }

  /**
   * Retrieve shared knowledge
   */
  public async getSharedKnowledge(agentId: string, key: string): Promise<any> {
    return this.interAgentCommHub.getSharedKnowledge(agentId, key);
  }

  /**
   * Create shared context for collaborative knowledge building
   */
  public createKnowledgeContext(initiatorId: string, participants: string[], topic: string): string {
    return this.knowledgeGraph.createSharedContext(initiatorId, participants, topic);
  }

  public async analyzeAgentNeed(taskDescription: string) {
    const availableAgents = await this.registry.getAllAgents();
    return await this.dynamicAgentCreator.checkAgentCreationCapability(taskDescription, availableAgents);
  }
}

// Orchestration Strategy Implementations

class SequentialStrategy implements OrchestrationStrategy {
  name = 'sequential';

  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    const executionId = `coord-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();
    const results: TaskExecution[] = [];

    // Execute tasks one by one
    for (const task of tasks) {
      task.status = 'running';
      task.startTime = new Date();

      try {
        // Simulate task execution (in real implementation, this would call the agent)
        await this.executeTask(task, agents);
        task.status = 'completed';
        task.endTime = new Date();
      } catch (error) {
        task.status = 'failed';
        task.error = error instanceof Error ? error.message : String(error);
        task.endTime = new Date();
      }

      results.push(task);
    }

    const overallStatus = results.every(r => r.status === 'completed') ? 'completed' : 
                         results.some(r => r.status === 'completed') ? 'partial' : 'failed';

    const metrics = this.calculateMetrics(results, Date.now() - startTime);

    return {
      executionId,
      results,
      overallStatus,
      aggregatedResult: this.aggregateResults(results),
      metrics
    };
  }

  canHandle(decomposition: TaskDecomposition): boolean {
    // Sequential strategy can handle any decomposition
    return true;
  }

  async estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate> {
    const totalEffort = decomposition.subtasks.reduce((sum, task) => sum + task.estimatedEffort, 0);
    
    return {
      estimatedDuration: totalEffort * 1000, // Assume 1 second per effort unit
      reliability: 0.9, // High reliability for sequential execution
      resourceRequirements: 1, // Low resource requirements
      parallelizability: 0.1 // Low parallelizability
    };
  }

  private async executeTask(task: TaskExecution, agents: Agent[]): Promise<void> {
    // Simulate task execution with delay
    const delay = Math.random() * 1000 + 500; // 500-1500ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Simulate occasional failures
    if (Math.random() < 0.1) {
      throw new Error('Simulated task failure');
    }

    task.result = `Completed task ${task.subtaskId}`;
  }

  private calculateMetrics(results: TaskExecution[], totalTime: number): CoordinationMetrics {
    const completedTasks = results.filter(r => r.status === 'completed').length;
    const failedTasks = results.filter(r => r.status === 'failed').length;
    
    const executionTimes = results
      .filter(r => r.startTime && r.endTime)
      .map(r => r.endTime!.getTime() - r.startTime!.getTime());
    
    const averageExecutionTime = executionTimes.length > 0
      ? executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length
      : 0;

    return {
      totalTasks: results.length,
      completedTasks,
      failedTasks,
      averageExecutionTime,
      parallelEfficiency: 0, // No parallelism in sequential execution
      agentUtilization: {} // Would be calculated based on actual agent usage
    };
  }

  private aggregateResults(results: TaskExecution[]): any {
    const completedResults = results
      .filter(r => r.status === 'completed' && r.result)
      .map(r => r.result);

    return {
      completedCount: completedResults.length,
      results: completedResults,
      summary: `Completed ${completedResults.length} of ${results.length} tasks sequentially`
    };
  }
}

class ParallelStrategy implements OrchestrationStrategy {
  name = 'parallel';

  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    const executionId = `coord-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    // Execute all tasks in parallel
    const taskPromises = tasks.map(async (task) => {
      task.status = 'running';
      task.startTime = new Date();

      try {
        await this.executeTask(task, agents);
        task.status = 'completed';
        task.endTime = new Date();
      } catch (error) {
        task.status = 'failed';
        task.error = error instanceof Error ? error.message : String(error);
        task.endTime = new Date();
      }

      return task;
    });

    const results = await Promise.all(taskPromises);
    
    const overallStatus = results.every(r => r.status === 'completed') ? 'completed' : 
                         results.some(r => r.status === 'completed') ? 'partial' : 'failed';

    const metrics = this.calculateMetrics(results, Date.now() - startTime);

    return {
      executionId,
      results,
      overallStatus,
      aggregatedResult: this.aggregateResults(results),
      metrics
    };
  }

  canHandle(decomposition: TaskDecomposition): boolean {
    // Check if tasks can be parallelized (no strong dependencies)
    const hasStrongDependencies = decomposition.dependencies.some(dep => dep.type === 'prerequisite');
    return !hasStrongDependencies;
  }

  async estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate> {
    const maxEffort = Math.max(...decomposition.subtasks.map(task => task.estimatedEffort));
    const availableAgents = agents.filter(a => a.status === 'active').length;
    const parallelizability = Math.min(decomposition.subtasks.length / availableAgents, 1);
    
    return {
      estimatedDuration: maxEffort * 1000, // Duration of longest task
      reliability: 0.8, // Slightly lower reliability due to parallel coordination
      resourceRequirements: decomposition.subtasks.length, // Higher resource requirements
      parallelizability
    };
  }

  private async executeTask(task: TaskExecution, agents: Agent[]): Promise<void> {
    // Simulate parallel task execution
    const delay = Math.random() * 800 + 200; // 200-1000ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Simulate occasional failures
    if (Math.random() < 0.15) { // Slightly higher failure rate for parallel tasks
      throw new Error('Simulated parallel task failure');
    }

    task.result = `Completed parallel task ${task.subtaskId}`;
  }

  private calculateMetrics(results: TaskExecution[], totalTime: number): CoordinationMetrics {
    const completedTasks = results.filter(r => r.status === 'completed').length;
    const failedTasks = results.filter(r => r.status === 'failed').length;
    
    const executionTimes = results
      .filter(r => r.startTime && r.endTime)
      .map(r => r.endTime!.getTime() - r.startTime!.getTime());
    
    const averageExecutionTime = executionTimes.length > 0
      ? executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length
      : 0;

    // Calculate parallel efficiency
    const totalSequentialTime = executionTimes.reduce((sum, time) => sum + time, 0);
    const parallelEfficiency = totalSequentialTime > 0 ? totalSequentialTime / (totalTime * results.length) : 0;

    return {
      totalTasks: results.length,
      completedTasks,
      failedTasks,
      averageExecutionTime,
      parallelEfficiency,
      agentUtilization: {} // Would be calculated based on actual agent usage
    };
  }

  private aggregateResults(results: TaskExecution[]): any {
    const completedResults = results
      .filter(r => r.status === 'completed' && r.result)
      .map(r => r.result);

    return {
      completedCount: completedResults.length,
      results: completedResults,
      summary: `Completed ${completedResults.length} of ${results.length} tasks in parallel`
    };
  }
}

class HybridStrategy implements OrchestrationStrategy {
  name = 'hybrid';

  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    // Implement hybrid execution combining sequential and parallel approaches
    // This would analyze dependencies and execute independent tasks in parallel
    // while respecting sequential dependencies
    
    const executionId = `coord-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    // For now, implement a simple hybrid approach
    const results = await this.executeHybrid(tasks, agents);
    
    const overallStatus = results.every(r => r.status === 'completed') ? 'completed' : 
                         results.some(r => r.status === 'completed') ? 'partial' : 'failed';

    const metrics = this.calculateMetrics(results, Date.now() - startTime);

    return {
      executionId,
      results,
      overallStatus,
      aggregatedResult: this.aggregateResults(results),
      metrics
    };
  }

  canHandle(decomposition: TaskDecomposition): boolean {
    // Hybrid strategy can handle any decomposition
    return true;
  }

  async estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate> {
    // Estimate based on mix of parallel and sequential execution
    const totalEffort = decomposition.subtasks.reduce((sum, task) => sum + task.estimatedEffort, 0);
    const parallelizable = decomposition.subtasks.length - decomposition.dependencies.length;
    const sequential = decomposition.dependencies.length;
    
    const estimatedDuration = (sequential * 800) + (parallelizable * 600); // Mixed timing
    
    return {
      estimatedDuration,
      reliability: 0.85, // Good reliability
      resourceRequirements: Math.ceil(decomposition.subtasks.length / 2), // Moderate resource requirements
      parallelizability: parallelizable / decomposition.subtasks.length
    };
  }

  private async executeHybrid(tasks: TaskExecution[], agents: Agent[]): Promise<TaskExecution[]> {
    // Simple hybrid implementation: execute in batches
    const batchSize = Math.max(1, Math.ceil(tasks.length / 2));
    const results: TaskExecution[] = [];

    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);
      const batchPromises = batch.map(async (task) => {
        task.status = 'running';
        task.startTime = new Date();

        try {
          await this.executeTask(task, agents);
          task.status = 'completed';
          task.endTime = new Date();
        } catch (error) {
          task.status = 'failed';
          task.error = error instanceof Error ? error.message : String(error);
          task.endTime = new Date();
        }

        return task;
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results;
  }

  private async executeTask(task: TaskExecution, agents: Agent[]): Promise<void> {
    const delay = Math.random() * 600 + 400; // 400-1000ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    if (Math.random() < 0.12) {
      throw new Error('Simulated hybrid task failure');
    }

    task.result = `Completed hybrid task ${task.subtaskId}`;
  }

  private calculateMetrics(results: TaskExecution[], totalTime: number): CoordinationMetrics {
    const completedTasks = results.filter(r => r.status === 'completed').length;
    const failedTasks = results.filter(r => r.status === 'failed').length;
    
    const executionTimes = results
      .filter(r => r.startTime && r.endTime)
      .map(r => r.endTime!.getTime() - r.startTime!.getTime());
    
    const averageExecutionTime = executionTimes.length > 0
      ? executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length
      : 0;

    return {
      totalTasks: results.length,
      completedTasks,
      failedTasks,
      averageExecutionTime,
      parallelEfficiency: 0.5, // Moderate parallel efficiency
      agentUtilization: {}
    };
  }

  private aggregateResults(results: TaskExecution[]): any {
    const completedResults = results
      .filter(r => r.status === 'completed' && r.result)
      .map(r => r.result);

    return {
      completedCount: completedResults.length,
      results: completedResults,
      summary: `Completed ${completedResults.length} of ${results.length} tasks using hybrid approach`
    };
  }
}

class PipelineStrategy implements OrchestrationStrategy {
  name = 'pipeline';

  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    // Implement pipeline execution for streaming/continuous processing
    const executionId = `coord-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    // Pipeline execution would be more complex in a real implementation
    const results = await this.executePipeline(tasks, agents);
    
    const overallStatus = results.every(r => r.status === 'completed') ? 'completed' : 
                         results.some(r => r.status === 'completed') ? 'partial' : 'failed';

    const metrics = this.calculateMetrics(results, Date.now() - startTime);

    return {
      executionId,
      results,
      overallStatus,
      aggregatedResult: this.aggregateResults(results),
      metrics
    };
  }

  canHandle(decomposition: TaskDecomposition): boolean {
    // Pipeline strategy works best with linear dependencies
    const hasLinearDependencies = decomposition.dependencies.every(dep => dep.type === 'prerequisite');
    return hasLinearDependencies && decomposition.subtasks.length > 2;
  }

  async estimatePerformance(decomposition: TaskDecomposition, agents: Agent[]): Promise<PerformanceEstimate> {
    const avgEffort = decomposition.subtasks.reduce((sum, task) => sum + task.estimatedEffort, 0) / decomposition.subtasks.length;
    
    return {
      estimatedDuration: avgEffort * decomposition.subtasks.length * 700, // Pipeline timing
      reliability: 0.88,
      resourceRequirements: Math.min(3, decomposition.subtasks.length), // Limited concurrent stages
      parallelizability: 0.3 // Some parallelism in pipeline stages
    };
  }

  private async executePipeline(tasks: TaskExecution[], agents: Agent[]): Promise<TaskExecution[]> {
    // Simple pipeline: start next task when previous is halfway done
    const results: TaskExecution[] = [];
    
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      task.status = 'running';
      task.startTime = new Date();

      // Start task execution
      const taskPromise = this.executeTask(task, agents);
      
      // If not the last task, start the next one after a delay
      if (i < tasks.length - 1) {
        setTimeout(() => {
          // Next task would start here in a real pipeline
        }, 300); // Start next task after 300ms
      }

      try {
        await taskPromise;
        task.status = 'completed';
        task.endTime = new Date();
      } catch (error) {
        task.status = 'failed';
        task.error = error instanceof Error ? error.message : String(error);
        task.endTime = new Date();
      }

      results.push(task);
    }

    return results;
  }

  private async executeTask(task: TaskExecution, agents: Agent[]): Promise<void> {
    const delay = Math.random() * 500 + 600; // 600-1100ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    if (Math.random() < 0.08) {
      throw new Error('Simulated pipeline task failure');
    }

    task.result = `Completed pipeline task ${task.subtaskId}`;
  }

  private calculateMetrics(results: TaskExecution[], totalTime: number): CoordinationMetrics {
    const completedTasks = results.filter(r => r.status === 'completed').length;
    const failedTasks = results.filter(r => r.status === 'failed').length;
    
    const executionTimes = results
      .filter(r => r.startTime && r.endTime)
      .map(r => r.endTime!.getTime() - r.startTime!.getTime());
    
    const averageExecutionTime = executionTimes.length > 0
      ? executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length
      : 0;

    return {
      totalTasks: results.length,
      completedTasks,
      failedTasks,
      averageExecutionTime,
      parallelEfficiency: 0.3, // Pipeline has some parallel characteristics
      agentUtilization: {}
    };
  }

  private aggregateResults(results: TaskExecution[]): any {
    const completedResults = results
      .filter(r => r.status === 'completed' && r.result)
      .map(r => r.result);

    return {
      completedCount: completedResults.length,
      results: completedResults,
      summary: `Completed ${completedResults.length} of ${results.length} tasks in pipeline`
    };
  }
}

// Communication Hub Interface (to be implemented separately)
export interface CommunicationHub {
  sendMessage(agentId: string, message: any): Promise<any>;
  cancelTask(agentId: string, taskId: string): Promise<void>;
  openStream(agentId: string, streamType: string): Promise<any>;
}