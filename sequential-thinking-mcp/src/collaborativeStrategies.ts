import { OrchestrationStrategy, Agent, TaskExecution, CoordinationResult } from './agentOrchestrator.js';
import { ProcessedInteraction, RoutingDecision, ThinkingContext } from './messageProcessor.js';
import { InterAgentCommunicationHub } from './interAgentCommunicationHub.js';
import { AgentKnowledgeGraph } from './agentKnowledgeGraph.js';

export interface CollaborativeTaskContext {
  taskId: string;
  participants: string[];
  sharedKnowledge: string[]; // Knowledge graph entity IDs
  communicationChannels: string[]; // Conversation IDs
  collaborationMode: 'sequential' | 'parallel' | 'peer-to-peer' | 'hierarchical';
  coordinatorAgent?: string;
}

/**
 * Collaborative Strategy - Agents work together through direct communication
 */
export class CollaborativeStrategy implements OrchestrationStrategy {
  name = 'collaborative';
  
  constructor(
    private communicationHub: InterAgentCommunicationHub,
    private knowledgeGraph: AgentKnowledgeGraph
  ) {}

  // Traditional OrchestrationStrategy interface methods
  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    // Use the new collaborative execution method
    return this.collaborativeExecute(agents, tasks, { taskComplexity: 'complex' } as ThinkingContext);
  }

  canHandle(decomposition: any): boolean {
    return true; // Can handle any decomposition
  }

  async estimatePerformance(decomposition: any, agents: Agent[]): Promise<any> {
    return {
      estimatedDuration: agents.length * 2000,
      reliability: 0.90,
      parallelizability: 0.7,
      resourceRequirements: agents.length * 1.3
    };
  }

  // New collaborative execution method
  async collaborativeExecute(
    agents: Agent[], 
    tasks: TaskExecution[], 
    context: ThinkingContext
  ): Promise<CoordinationResult> {
    console.error(`🤝 Starting collaborative strategy with ${agents.length} agents`);

    const executionId = this.generateExecutionId();
    const collaborativeContext = await this.setupCollaborativeContext(agents, tasks, context);
    
    // Start collaboration
    const results = await this.orchestrateCollaboration(collaborativeContext, agents, tasks);
    
    // Aggregate results and shared knowledge
    const aggregatedResult = await this.aggregateCollaborativeResults(collaborativeContext, results);
    
    return {
      executionId,
      results,
      overallStatus: this.determineOverallStatus(results),
      aggregatedResult,
      metrics: this.calculateMetrics(results),
      agentCreationInfo: { createdAgents: [], creationTime: 0 }
    };
  }

  async estimate(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<{
    estimatedDuration: number;
    reliability: number;
    parallelizability: number;
    resourceRequirements: number;
  }> {
    const baseEstimate = {
      estimatedDuration: tasks.length * 2000, // Collaborative tasks take longer but are more thorough
      reliability: 0.90, // High reliability through collaboration
      parallelizability: 0.7, // Moderate parallelizability due to communication overhead
      resourceRequirements: agents.length * 1.3 // Higher resource usage due to communication
    };

    return baseEstimate;
  }

  private async setupCollaborativeContext(
    agents: Agent[], 
    tasks: TaskExecution[], 
    context: ThinkingContext
  ): Promise<CollaborativeTaskContext> {
    const taskId = `collab-${Date.now()}`;
    const participants = agents.map(a => a.id);
    
    // Determine collaboration mode based on task complexity and agent capabilities
    const collaborationMode = this.determineCollaborationMode(agents, tasks, context);
    
    // Create shared knowledge context
    const knowledgeContextId = this.knowledgeGraph.createSharedContext(
      participants[0], // Initiator
      participants.slice(1),
      `Collaborative Task: ${(context as any).originalMessage || 'Unknown Task'}`
    );

    // Start inter-agent conversation
    const conversationId = this.communicationHub.startConversation(
      participants[0],
      participants.slice(1),
      `Task Collaboration: ${taskId}`,
      { 
        taskId,
        collaborationMode,
        knowledgeContextId,
        tasks: tasks.map(t => ({ id: t.subtaskId, status: t.status }))
      }
    );

    return {
      taskId,
      participants,
      sharedKnowledge: [knowledgeContextId],
      communicationChannels: [conversationId],
      collaborationMode,
      coordinatorAgent: collaborationMode === 'hierarchical' ? participants[0] : undefined
    };
  }

  private determineCollaborationMode(
    agents: Agent[], 
    tasks: TaskExecution[], 
    context: ThinkingContext
  ): 'sequential' | 'parallel' | 'peer-to-peer' | 'hierarchical' {
    if (tasks.length === 1) {
      return 'peer-to-peer'; // Single task, all agents collaborate directly
    }

    if (context.taskComplexity === 'multi-phase') {
      return 'hierarchical'; // Complex task needs coordination
    }

    if (tasks.length <= agents.length) {
      return 'parallel'; // Enough agents for parallel execution
    }

    return 'sequential'; // Default to sequential collaboration
  }

  private async orchestrateCollaboration(
    collaborativeContext: CollaborativeTaskContext,
    agents: Agent[],
    tasks: TaskExecution[]
  ): Promise<TaskExecution[]> {
    const results: TaskExecution[] = [];

    switch (collaborativeContext.collaborationMode) {
      case 'peer-to-peer':
        return await this.executePeerToPeerCollaboration(collaborativeContext, agents, tasks);
      
      case 'hierarchical':
        return await this.executeHierarchicalCollaboration(collaborativeContext, agents, tasks);
      
      case 'parallel':
        return await this.executeParallelCollaboration(collaborativeContext, agents, tasks);
      
      case 'sequential':
        return await this.executeSequentialCollaboration(collaborativeContext, agents, tasks);
      
      default:
        throw new Error(`Unknown collaboration mode: ${collaborativeContext.collaborationMode}`);
    }
  }

  private async executePeerToPeerCollaboration(
    context: CollaborativeTaskContext,
    agents: Agent[],
    tasks: TaskExecution[]
  ): Promise<TaskExecution[]> {
    console.error(`👥 Executing peer-to-peer collaboration with ${agents.length} agents`);

    // All agents work on the same task together
    const task = tasks[0];
    const results: TaskExecution[] = [];

    // Phase 1: Information gathering and sharing
    await this.coordinateInformationGathering(context, agents, task);

    // Phase 2: Collaborative problem-solving
    const solutions = await this.coordinateCollaborativeSolving(context, agents, task);

    // Phase 3: Consensus building
    const finalSolution = await this.buildConsensus(context, agents, solutions);

    // Update task with collaborative result
    task.status = 'completed';
    task.result = {
      collaborativeResult: finalSolution,
      participantContributions: solutions,
      consensusReached: true,
      confidence: this.calculateConsensusConfidence(solutions)
    };
    task.endTime = new Date();

    results.push(task);
    return results;
  }

  private async executeHierarchicalCollaboration(
    context: CollaborativeTaskContext,
    agents: Agent[],
    tasks: TaskExecution[]
  ): Promise<TaskExecution[]> {
    console.error(`🏗️  Executing hierarchical collaboration with coordinator: ${context.coordinatorAgent}`);

    const coordinator = agents.find(a => a.id === context.coordinatorAgent)!;
    const workers = agents.filter(a => a.id !== context.coordinatorAgent);
    const results: TaskExecution[] = [];

    // Coordinator plans and delegates tasks
    const taskPlan = await this.createCollaborativePlan(coordinator, tasks, workers);

    // Execute tasks with coordinator oversight
    for (const plannedTask of taskPlan) {
      const assignedWorkers = workers.filter(w => plannedTask.assignedAgents.includes(w.id));
      
      // Coordinator briefs workers
      await this.coordinatorBriefing(coordinator, assignedWorkers, plannedTask);
      
      // Workers collaborate on the task
      const taskResult = await this.executeWorkerCollaboration(assignedWorkers, plannedTask);
      
      // Coordinator reviews and integrates results
      const integratedResult = await this.coordinatorReview(coordinator, taskResult, plannedTask);
      
      // Update task
      const task = tasks.find(t => t.id === plannedTask.taskId)!;
      task.status = 'completed';
      task.result = integratedResult;
      task.endTime = new Date();
      
      results.push(task);
    }

    return results;
  }

  private async executeParallelCollaboration(
    context: CollaborativeTaskContext,
    agents: Agent[],
    tasks: TaskExecution[]
  ): Promise<TaskExecution[]> {
    console.error(`⚡ Executing parallel collaboration with ${agents.length} agents on ${tasks.length} tasks`);

    const results: TaskExecution[] = [];
    const taskPromises: Promise<TaskExecution>[] = [];

    // Assign tasks to agents with collaboration support
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      const primaryAgent = agents[i % agents.length];
      const supportAgents = agents.filter(a => a.id !== primaryAgent.id).slice(0, 2); // 2 support agents max

      const taskPromise = this.executeCollaborativeTask(task, primaryAgent, supportAgents, context);
      taskPromises.push(taskPromise);
    }

    // Wait for all tasks to complete
    const completedTasks = await Promise.allSettled(taskPromises);
    
    for (const taskResult of completedTasks) {
      if (taskResult.status === 'fulfilled') {
        results.push(taskResult.value);
      } else {
        console.error('Task failed in parallel collaboration:', taskResult.reason);
        // Create failed task result
        const failedTask = tasks[results.length];
        failedTask.status = 'failed';
        failedTask.error = taskResult.reason.message;
        failedTask.endTime = new Date();
        results.push(failedTask);
      }
    }

    return results;
  }

  private async executeSequentialCollaboration(
    context: CollaborativeTaskContext,
    agents: Agent[],
    tasks: TaskExecution[]
  ): Promise<TaskExecution[]> {
    console.error(`🔄 Executing sequential collaboration with knowledge building`);

    const results: TaskExecution[] = [];
    let accumulatedKnowledge: any = {};

    for (const task of tasks) {
      // Select best agents for this task based on accumulated knowledge
      const selectedAgents = await this.selectAgentsForTask(agents, task, accumulatedKnowledge);
      
      // Execute task with knowledge sharing
      const taskResult = await this.executeKnowledgeBuildingTask(
        task, 
        selectedAgents, 
        context, 
        accumulatedKnowledge
      );
      
      // Update accumulated knowledge
      accumulatedKnowledge = {
        ...accumulatedKnowledge,
        ...taskResult.result.newKnowledge
      };
      
      results.push(taskResult);
    }

    return results;
  }

  private async coordinateInformationGathering(
    context: CollaborativeTaskContext,
    agents: Agent[],
    task: TaskExecution
  ): Promise<void> {
    console.error(`📊 Coordinating information gathering for task: ${task.subtaskId}`);

    // Each agent contributes their knowledge
    for (const agent of agents) {
      await this.communicationHub.sendAgentMessage('orchestrator', agent.id, {
        type: 'information_request',
        taskId: task.id,
        context: context,
        request: 'Please share relevant knowledge and insights for this task'
      });

      // Simulate knowledge contribution to knowledge graph
      await this.knowledgeGraph.contributeEntity(agent.id, {
        name: `Task-${task.subtaskId}-Info`,
        entityType: 'task_information',
        observations: [`Information gathered by ${agent.id} for task ${task.subtaskId}`],
        confidence: 0.8,
        tags: ['collaboration', 'information-gathering']
      });
    }
  }

  private async coordinateCollaborativeSolving(
    context: CollaborativeTaskContext,
    agents: Agent[],
    task: TaskExecution
  ): Promise<any[]> {
    const solutions: any[] = [];

    for (const agent of agents) {
      const solution = await this.communicationHub.sendAgentMessage('orchestrator', agent.id, {
        type: 'collaborative_solve',
        taskId: task.id,
        context: context,
        request: 'Please provide your solution approach based on gathered information'
      });

      solutions.push({
        agentId: agent.id,
        solution: solution,
        confidence: Math.random() * 0.3 + 0.7, // Simulate confidence 0.7-1.0
        timestamp: new Date()
      });
    }

    return solutions;
  }

  private async buildConsensus(
    context: CollaborativeTaskContext,
    agents: Agent[],
    solutions: any[]
  ): Promise<any> {
    console.error(`🤝 Building consensus among ${agents.length} agents`);

    // Broadcast all solutions to all agents for review
    const solutionSummary = {
      totalSolutions: solutions.length,
      solutions: solutions.map(s => ({
        agentId: s.agentId,
        approach: s.solution.approach || 'Unknown',
        confidence: s.confidence
      }))
    };

    const consensusResponses = [];

    for (const agent of agents) {
      const consensusResponse = await this.communicationHub.sendAgentMessage('orchestrator', agent.id, {
        type: 'consensus_building',
        solutionSummary,
        request: 'Please review all solutions and provide your consensus vote'
      });

      consensusResponses.push({
        agentId: agent.id,
        vote: consensusResponse.vote,
        reasoning: consensusResponse.reasoning
      });
    }

    // Determine final consensus
    const consensus = this.calculateConsensus(solutions, consensusResponses);
    
    // Store consensus in knowledge graph
    await this.knowledgeGraph.contributeEntity('orchestrator', {
      name: `Consensus-${context.taskId}`,
      entityType: 'collaborative_consensus',
      observations: [
        `Consensus reached among ${agents.length} agents`,
        `Solution confidence: ${consensus.confidence}`,
        `Agreement level: ${consensus.agreementLevel}`
      ],
      confidence: consensus.confidence,
      tags: ['consensus', 'collaboration', 'decision']
    });

    return consensus;
  }

  // Additional helper methods would continue here...
  // For brevity, I'll implement key remaining methods

  private async executeCollaborativeTask(
    task: TaskExecution,
    primaryAgent: Agent,
    supportAgents: Agent[],
    context: CollaborativeTaskContext
  ): Promise<TaskExecution> {
    task.status = 'running';
    task.startTime = new Date();

    try {
      // Primary agent starts the task
      const primaryResult = await this.communicationHub.sendAgentMessage('orchestrator', primaryAgent.id, {
        type: 'collaborative_task_start',
        taskId: task.id,
        supportAgents: supportAgents.map(a => a.id),
        context: context
      });

      // Support agents contribute
      const supportResults = [];
      for (const supportAgent of supportAgents) {
        const supportResult = await this.communicationHub.sendAgentMessage(primaryAgent.id, supportAgent.id, {
          type: 'collaboration_support',
          taskId: task.id,
          primaryResult: primaryResult,
          request: 'Please provide support and additional insights'
        });
        supportResults.push(supportResult);
      }

      // Integrate results
      task.status = 'completed';
      task.result = {
        primaryResult,
        supportResults,
        collaborativeScore: this.calculateCollaborativeScore(primaryResult, supportResults)
      };
      task.endTime = new Date();

    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
      task.endTime = new Date();
    }

    return task;
  }

  private calculateConsensus(solutions: any[], consensusResponses: any[]): any {
    const totalVotes = consensusResponses.length;
    const positiveVotes = consensusResponses.filter(r => r.vote === 'agree').length;
    const agreementLevel = positiveVotes / totalVotes;
    
    // Find the most supported solution
    const solutionVotes: { [agentId: string]: number } = {};
    consensusResponses.forEach(response => {
      if (response.vote === 'agree' && response.preferredSolution) {
        solutionVotes[response.preferredSolution] = (solutionVotes[response.preferredSolution] || 0) + 1;
      }
    });

    const bestSolution = Object.entries(solutionVotes)
      .sort(([, a], [, b]) => b - a)[0];

    return {
      agreementLevel,
      confidence: agreementLevel * 0.9, // Slightly lower than pure agreement
      finalSolution: bestSolution ? solutions.find(s => s.agentId === bestSolution[0]) : solutions[0],
      consensusResponses
    };
  }

  private calculateConsensusConfidence(solutions: any[]): number {
    const avgConfidence = solutions.reduce((sum, s) => sum + s.confidence, 0) / solutions.length;
    const confidenceVariance = solutions.reduce((sum, s) => sum + Math.pow(s.confidence - avgConfidence, 2), 0) / solutions.length;
    
    // Lower variance means higher consensus
    return avgConfidence * (1 - Math.min(confidenceVariance, 0.2));
  }

  private calculateCollaborativeScore(primaryResult: any, supportResults: any[]): number {
    const baseScore = 0.7;
    const supportBonus = Math.min(supportResults.length * 0.1, 0.3);
    const qualityBonus = supportResults.filter(r => r.quality === 'high').length * 0.05;
    
    return Math.min(baseScore + supportBonus + qualityBonus, 1.0);
  }

  private async aggregateCollaborativeResults(
    context: CollaborativeTaskContext,
    results: TaskExecution[]
  ): Promise<any> {
    const successfulResults = results.filter(r => r.status === 'completed');
    const failedResults = results.filter(r => r.status === 'failed');

    // Aggregate knowledge contributions
    const knowledgeContributions = await this.aggregateKnowledgeContributions(context);

    return {
      summary: `Collaborative execution completed with ${successfulResults.length}/${results.length} successful tasks`,
      results: successfulResults.map(r => r.result),
      failures: failedResults.map(r => ({ id: r.id, error: r.error })),
      collaborationMetrics: {
        participantCount: context.participants.length,
        collaborationMode: context.collaborationMode,
        knowledgeContributions: knowledgeContributions.length,
        communicationChannels: context.communicationChannels.length
      },
      sharedKnowledge: knowledgeContributions
    };
  }

  private async aggregateKnowledgeContributions(context: CollaborativeTaskContext): Promise<any[]> {
    const contributions = [];
    
    for (const participantId of context.participants) {
      const stats = this.knowledgeGraph.getAgentContributionStats(participantId);
      if (stats.totalContributions > 0) {
        contributions.push({
          agentId: participantId,
          contributions: stats.totalContributions,
          averageConfidence: stats.averageConfidence,
          topTags: stats.mostUsedTags
        });
      }
    }

    return contributions;
  }

  private determineOverallStatus(results: TaskExecution[]): 'running' | 'completed' | 'failed' | 'partial' {
    const completed = results.filter(r => r.status === 'completed').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const running = results.filter(r => r.status === 'running').length;

    if (running > 0) return 'running';
    if (failed === 0) return 'completed';
    if (completed === 0) return 'failed';
    return 'partial';
  }

  private calculateMetrics(results: TaskExecution[]): any {
    const totalTasks = results.length;
    const completedTasks = results.filter(r => r.status === 'completed').length;
    const failedTasks = results.filter(r => r.status === 'failed').length;

    const durations = results
      .filter(r => r.startTime && r.endTime)
      .map(r => r.endTime!.getTime() - r.startTime!.getTime());

    const avgDuration = durations.length > 0 ? 
      durations.reduce((sum, d) => sum + d, 0) / durations.length : 0;

    return {
      totalTasks,
      completedTasks,
      failedTasks,
      successRate: totalTasks > 0 ? completedTasks / totalTasks : 0,
      averageDuration: avgDuration,
      collaborativeFeatures: {
        interAgentCommunication: true,
        knowledgeSharing: true,
        consensusBuilding: true
      }
    };
  }

  private generateExecutionId(): string {
    return `collab-exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Placeholder implementations for brevity
  private async createCollaborativePlan(coordinator: Agent, tasks: TaskExecution[], workers: Agent[]): Promise<any[]> {
    return tasks.map(task => ({
      taskId: task.id,
      assignedAgents: workers.slice(0, 2).map(w => w.id), // Assign 2 workers per task
      priority: 'normal',
      dependencies: []
    }));
  }

  private async coordinatorBriefing(coordinator: Agent, workers: Agent[], plannedTask: any): Promise<void> {
    for (const worker of workers) {
      await this.communicationHub.sendAgentMessage(coordinator.id, worker.id, {
        type: 'task_briefing',
        taskId: plannedTask.taskId,
        instructions: `You are assigned to work on task ${plannedTask.taskId} with other team members`,
        collaborators: workers.filter(w => w.id !== worker.id).map(w => w.id)
      });
    }
  }

  private async executeWorkerCollaboration(workers: Agent[], plannedTask: any): Promise<any> {
    // Simulate worker collaboration
    return {
      taskId: plannedTask.taskId,
      result: `Collaborative result from ${workers.length} workers`,
      workerContributions: workers.map(w => ({ agentId: w.id, contribution: `Work from ${w.id}` }))
    };
  }

  private async coordinatorReview(coordinator: Agent, taskResult: any, plannedTask: any): Promise<any> {
    return {
      ...taskResult,
      coordinatorReview: `Reviewed and approved by ${coordinator.id}`,
      finalApproval: true
    };
  }

  private async selectAgentsForTask(agents: Agent[], task: TaskExecution, accumulatedKnowledge: any): Promise<Agent[]> {
    // Select agents based on capabilities and accumulated knowledge
    return agents.slice(0, Math.min(3, agents.length)); // Select up to 3 agents
  }

  private async executeKnowledgeBuildingTask(
    task: TaskExecution, 
    agents: Agent[], 
    context: CollaborativeTaskContext, 
    accumulatedKnowledge: any
  ): Promise<TaskExecution> {
    task.status = 'running';
    task.startTime = new Date();

    // Simulate knowledge building task
    const newKnowledge = {
      [`task-${task.id}-knowledge`]: `Knowledge gained from task ${task.id}`
    };

    task.status = 'completed';
    task.result = {
      taskResult: `Task ${task.id} completed with knowledge building`,
      newKnowledge,
      usedKnowledge: Object.keys(accumulatedKnowledge)
    };
    task.endTime = new Date();

    return task;
  }
}


/**
 * Knowledge-Driven Strategy - Agents collaborate through shared knowledge graph
 */
export class KnowledgeDrivenStrategy implements OrchestrationStrategy {
  name = 'knowledge-driven';

  constructor(
    private communicationHub: InterAgentCommunicationHub,
    private knowledgeGraph: AgentKnowledgeGraph
  ) {}

  // Traditional OrchestrationStrategy interface methods
  async execute(tasks: TaskExecution[], agents: Agent[]): Promise<CoordinationResult> {
    return this.knowledgeExecute(agents, tasks, { taskComplexity: 'complex' } as ThinkingContext);
  }

  canHandle(decomposition: any): boolean {
    return true; // Can handle any decomposition
  }

  async estimatePerformance(decomposition: any, agents: Agent[]): Promise<any> {
    return {
      estimatedDuration: agents.length * 1500,
      reliability: 0.85,
      parallelizability: 0.6,
      resourceRequirements: agents.length * 1.1
    };
  }

  // New knowledge-driven execution method
  async knowledgeExecute(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<CoordinationResult> {
    console.error(`🧠 Starting knowledge-driven strategy with ${agents.length} agents`);

    const executionId = this.generateExecutionId();
    
    // Create shared knowledge context
    const knowledgeContextId = this.knowledgeGraph.createSharedContext(
      agents[0].id,
      agents.slice(1).map(a => a.id),
      `Knowledge-Driven Task: ${(context as any).originalMessage || 'Unknown Task'}`
    );

    const results: TaskExecution[] = [];

    // Execute tasks with knowledge building and sharing
    for (const task of tasks) {
      const taskResult = await this.executeKnowledgeDrivenTask(task, agents, knowledgeContextId);
      results.push(taskResult);
    }

    const aggregatedResult = await this.aggregateKnowledgeResults(knowledgeContextId, results);

    return {
      executionId,
      results,
      overallStatus: results.every(r => r.status === 'completed') ? 'completed' : 'partial',
      aggregatedResult,
      metrics: this.calculateKnowledgeMetrics(results),
      agentCreationInfo: { createdAgents: [], creationTime: 0 }
    };
  }

  async estimate(agents: Agent[], tasks: TaskExecution[], context: ThinkingContext): Promise<{
    estimatedDuration: number;
    reliability: number;
    parallelizability: number;
    resourceRequirements: number;
  }> {
    return {
      estimatedDuration: tasks.length * 1500, // Moderate duration due to knowledge integration
      reliability: 0.85,
      parallelizability: 0.6,
      resourceRequirements: agents.length * 1.1
    };
  }

  private async executeKnowledgeDrivenTask(
    task: TaskExecution,
    agents: Agent[],
    knowledgeContextId: string
  ): Promise<TaskExecution> {
    task.status = 'running';
    task.startTime = new Date();

    try {
      // Phase 1: Query existing knowledge
      const relevantKnowledge = await this.queryRelevantKnowledge(task, agents);

      // Phase 2: Agents contribute new knowledge
      const newContributions = await this.gatherKnowledgeContributions(task, agents, relevantKnowledge);

      // Phase 3: Synthesize knowledge into solution
      const solution = await this.synthesizeKnowledge(task, agents, relevantKnowledge, newContributions);

      // Update shared context
      await this.knowledgeGraph.contributeToContext(agents[0].id, knowledgeContextId, {
        type: 'conclusion',
        content: solution.summary,
        confidence: solution.confidence,
        evidence: solution.evidence
      });

      task.status = 'completed';
      task.result = {
        solution,
        knowledgeUsed: relevantKnowledge.length,
        newKnowledgeCreated: newContributions.length,
        knowledgeQuality: this.assessKnowledgeQuality(relevantKnowledge, newContributions)
      };
      task.endTime = new Date();

    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
      task.endTime = new Date();
    }

    return task;
  }

  private async queryRelevantKnowledge(task: TaskExecution, agents: Agent[]): Promise<any[]> {
    // Query knowledge graph for relevant information
    const query = {
      tags: ['task', 'solution', 'analysis'],
      minConfidence: 0.6
    };

    const knowledgeResults = await this.knowledgeGraph.queryKnowledge(agents[0].id, query);
    return [...knowledgeResults.entities, ...knowledgeResults.relations];
  }

  private async gatherKnowledgeContributions(
    task: TaskExecution,
    agents: Agent[],
    existingKnowledge: any[]
  ): Promise<any[]> {
    const contributions = [];

    for (const agent of agents) {
      // Agent analyzes existing knowledge and contributes new insights
      const entityId = await this.knowledgeGraph.contributeEntity(agent.id, {
        name: `Task-${task.id}-Insight-${agent.id}`,
        entityType: 'task_insight',
        observations: [`Insight from ${agent.id} for task ${task.id}`],
        confidence: 0.75,
        tags: ['task-execution', 'agent-insight']
      });

      contributions.push({
        agentId: agent.id,
        entityId,
        type: 'insight'
      });
    }

    return contributions;
  }

  private async synthesizeKnowledge(
    task: TaskExecution,
    agents: Agent[],
    existingKnowledge: any[],
    newContributions: any[]
  ): Promise<any> {
    return {
      summary: `Synthesized solution for task ${task.id} using ${existingKnowledge.length} existing knowledge items and ${newContributions.length} new contributions`,
      confidence: 0.85,
      evidence: [
        ...existingKnowledge.map(k => k.id),
        ...newContributions.map(c => c.entityId)
      ],
      methodology: 'knowledge-graph-synthesis'
    };
  }

  private assessKnowledgeQuality(existingKnowledge: any[], newContributions: any[]): number {
    const existingQuality = existingKnowledge.length > 0 ? 
      existingKnowledge.reduce((sum, k) => sum + (k.metadata?.confidence || 0.5), 0) / existingKnowledge.length : 0;
    
    const newQuality = newContributions.length > 0 ? 0.75 : 0; // Assume new contributions have decent quality
    
    return (existingQuality + newQuality) / 2;
  }

  private async aggregateKnowledgeResults(contextId: string, results: TaskExecution[]): Promise<any> {
    const overview = this.knowledgeGraph.getKnowledgeGraphOverview();
    
    return {
      summary: `Knowledge-driven execution completed with ${results.length} tasks`,
      knowledgeGraphStats: overview,
      contextId,
      totalKnowledgeUsed: results.reduce((sum, r) => sum + (r.result?.knowledgeUsed || 0), 0),
      totalKnowledgeCreated: results.reduce((sum, r) => sum + (r.result?.newKnowledgeCreated || 0), 0),
      averageKnowledgeQuality: results.reduce((sum, r) => sum + (r.result?.knowledgeQuality || 0), 0) / results.length
    };
  }

  private calculateKnowledgeMetrics(results: TaskExecution[]): any {
    const completed = results.filter(r => r.status === 'completed').length;
    const knowledgeMetrics = {
      knowledgeUtilization: results.reduce((sum, r) => sum + (r.result?.knowledgeUsed || 0), 0),
      knowledgeGeneration: results.reduce((sum, r) => sum + (r.result?.newKnowledgeCreated || 0), 0),
      averageQuality: results.reduce((sum, r) => sum + (r.result?.knowledgeQuality || 0), 0) / results.length
    };

    return {
      totalTasks: results.length,
      completedTasks: completed,
      successRate: results.length > 0 ? completed / results.length : 0,
      knowledgeMetrics
    };
  }

  private generateExecutionId(): string {
    return `knowledge-exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}