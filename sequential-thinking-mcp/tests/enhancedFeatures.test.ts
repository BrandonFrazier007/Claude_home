import { EnhancedMessageProcessor } from '../src/messageProcessor';
import { ContextManager } from '../src/contextManager';
import { SimpleAgentRegistry } from '../src/simpleAgentRegistry';
import { SimpleCommunicationHub } from '../src/simpleCommunicationHub';
import { AgentOrchestrator } from '../src/agentOrchestrator';

describe('Enhanced Sequential Thinking Features', () => {
  let contextManager: ContextManager;
  let messageProcessor: EnhancedMessageProcessor;
  let agentRegistry: SimpleAgentRegistry;
  let communicationHub: SimpleCommunicationHub;
  let agentOrchestrator: AgentOrchestrator;

  beforeEach(() => {
    contextManager = new ContextManager();
    messageProcessor = new EnhancedMessageProcessor(contextManager);
    agentRegistry = new SimpleAgentRegistry();
    communicationHub = new SimpleCommunicationHub();
    agentOrchestrator = new AgentOrchestrator(agentRegistry, communicationHub);
  });

  describe('Enhanced Message Processing', () => {
    it('should process simple messages correctly', async () => {
      const simpleMessage = {
        thought: "I need to analyze this problem step by step.",
        thoughtNumber: 1,
        totalThoughts: 3,
        nextThoughtNeeded: true
      };

      const result = await messageProcessor.processComplexInteraction(simpleMessage);

      expect(result.message).toBeDefined();
      expect(result.context).toBeDefined();
      expect(result.routingDecision).toBeDefined();
      expect(result.validation.isValid).toBe(true);
      expect(result.context.taskComplexity).toBe('simple');
    });

    it('should detect complex tasks requiring orchestration', async () => {
      const complexMessage = {
        thought: "I need to research the market, analyze the data, plan the strategy, and implement the solution. This requires multiple specialized approaches and parallel processing.",
        thoughtNumber: 1,
        totalThoughts: 15,
        nextThoughtNeeded: true,
        capabilities: ['research', 'analysis', 'planning', 'implementation'],
        parallelizable: true
      };

      const result = await messageProcessor.processComplexInteraction(complexMessage);

      expect(result.context.taskComplexity).toBe('multi-phase');
      expect(result.routingDecision.targetAgents.length).toBeGreaterThan(1);
      expect(result.routingDecision.coordinationType).toMatch(/parallel|hybrid/);
      expect(result.routingDecision.decomposition).toBeDefined();
    });

    it('should handle message format detection', async () => {
      const jsonRpcMessage = {
        jsonrpc: "2.0",
        method: "sequential_thinking",
        params: {
          thought: "Testing JSON-RPC format",
          thoughtNumber: 1,
          totalThoughts: 1,
          nextThoughtNeeded: false
        },
        id: 1
      };

      const result = await messageProcessor.processComplexInteraction(jsonRpcMessage);
      expect(result.message.format.type).toBe('json-rpc');
    });
  });

  describe('Agent Registry', () => {
    it('should discover agents by capabilities', async () => {
      const agents = await agentRegistry.discover(['analysis', 'research']);
      
      expect(agents.length).toBeGreaterThan(0);
      const hasAnalysisAgent = agents.some(agent => 
        agent.capabilities.includes('analysis')
      );
      const hasResearchAgent = agents.some(agent => 
        agent.capabilities.includes('research')
      );
      
      expect(hasAnalysisAgent).toBe(true);
      expect(hasResearchAgent).toBe(true);
    });

    it('should return all active agents when no capabilities specified', async () => {
      const allAgents = await agentRegistry.discover([]);
      expect(allAgents.length).toBe(5); // Default agents
      expect(allAgents.every(agent => agent.status === 'active')).toBe(true);
    });

    it('should register new agents', async () => {
      const newAgent = {
        id: 'test-agent',
        name: 'Test Agent',
        capabilities: ['testing', 'validation'],
        status: 'active' as const,
        endpoint: 'internal://test',
        protocol: 'internal',
        maxConcurrentTasks: 2,
        currentTasks: 0,
        averageResponseTime: 300,
        successRate: 0.95,
        lastSeen: new Date()
      };

      await agentRegistry.register(newAgent);
      const retrieved = await agentRegistry.getAgent('test-agent');
      
      expect(retrieved).toBeDefined();
      expect(retrieved!.name).toBe('Test Agent');
      expect(retrieved!.capabilities).toContain('testing');
    });
  });

  describe('Communication Hub', () => {
    it('should handle message sending and responses', async () => {
      const message = {
        type: 'task_request',
        taskId: 'test-task-1',
        content: 'Test message content'
      };

      const response = await communicationHub.sendMessage('sequential-thinking-primary', message);
      
      expect(response).toBeDefined();
      expect(response.taskId).toBe('test-task-1');
      expect(response.status).toBe('completed');
    });

    it('should track active tasks', async () => {
      const message = {
        type: 'task_request',
        taskId: 'test-task-2',
        content: 'Another test message'
      };

      const responsePromise = communicationHub.sendMessage('analysis-specialist', message);
      
      // Check that task is active during processing
      const activeTasksBefore = communicationHub.getAllActiveTasks();
      expect(activeTasksBefore['analysis-specialist']).toContain('test-task-2');

      await responsePromise;

      // Task should be removed after completion
      const activeTasksAfter = communicationHub.getAllActiveTasks();
      expect(activeTasksAfter['analysis-specialist'] || []).not.toContain('test-task-2');
    });

    it('should handle task cancellation', async () => {
      await expect(
        communicationHub.cancelTask('sequential-thinking-primary', 'non-existent-task')
      ).resolves.not.toThrow();
    });
  });

  describe('Agent Orchestration', () => {
    it('should coordinate simple thinking tasks', async () => {
      const simpleInteraction = {
        message: {
          id: 'test-msg-1',
          format: { type: 'custom' as const },
          content: {
            thought: "Simple analysis task",
            thoughtNumber: 1,
            totalThoughts: 1,
            nextThoughtNeeded: false
          },
          metadata: {
            timestamp: new Date(),
            priority: 'normal' as const
          }
        },
        routingDecision: {
          targetAgents: ['sequential-thinking-primary'],
          coordinationType: 'sequential' as const
        },
        context: {
          sessionId: 'test-session-1',
          currentThought: 1,
          estimatedTotal: 1,
          taskComplexity: 'simple' as const,
          recentThoughts: [],
          dependencies: [],
          requiredCapabilities: [],
          contextTokens: 50
        },
        validation: {
          isValid: true,
          errors: [],
          warnings: [],
          securityFlags: []
        }
      };

      const result = await agentOrchestrator.coordinateThinking(simpleInteraction);
      
      expect(result.executionId).toBeDefined();
      expect(result.overallStatus).toMatch(/completed|running/);
      expect(result.results.length).toBeGreaterThan(0);
    });

    it('should handle complex multi-agent coordination', async () => {
      const complexInteraction = {
        message: {
          id: 'test-msg-2',
          format: { type: 'custom' as const },
          content: {
            thought: "Complex multi-step analysis requiring research and planning",
            thoughtNumber: 1,
            totalThoughts: 5,
            nextThoughtNeeded: true
          },
          metadata: {
            timestamp: new Date(),
            priority: 'high' as const
          }
        },
        routingDecision: {
          targetAgents: ['research-agent', 'analysis-specialist', 'planning-coordinator'],
          coordinationType: 'hybrid' as const,
          decomposition: {
            subtasks: [
              {
                id: 'research-subtask',
                description: 'Research market conditions',
                requiredCapabilities: ['research'],
                estimatedEffort: 3,
                priority: 10
              },
              {
                id: 'analysis-subtask',
                description: 'Analyze findings',
                requiredCapabilities: ['analysis'],
                estimatedEffort: 2,
                priority: 8
              }
            ],
            dependencies: [
              {
                from: 'research-subtask',
                to: 'analysis-subtask',
                type: 'prerequisite' as const
              }
            ],
            estimatedComplexity: 5
          }
        },
        context: {
          sessionId: 'test-session-2',
          currentThought: 1,
          estimatedTotal: 5,
          taskComplexity: 'multi-phase' as const,
          recentThoughts: [],
          dependencies: [],
          requiredCapabilities: ['research', 'analysis', 'planning'],
          contextTokens: 200
        },
        validation: {
          isValid: true,
          errors: [],
          warnings: [],
          securityFlags: []
        }
      };

      const result = await agentOrchestrator.coordinateThinking(complexInteraction);
      
      expect(result.executionId).toBeDefined();
      expect(result.results.length).toBeGreaterThanOrEqual(2);
      expect(result.metrics.totalTasks).toBeGreaterThan(1);
    });
  });

  describe('Context Management', () => {
    it('should summarize and truncate large contexts', async () => {
      const largeContext = {
        sessionId: 'test-session-large',
        currentThought: 10,
        estimatedTotal: 15,
        taskComplexity: 'complex' as const,
        recentThoughts: [
          "First thought about the problem",
          "Second thought analyzing the data",
          "Third thought considering alternatives",
          "Fourth thought evaluating options",
          "Fifth thought making decisions",
          "Sixth thought implementing solutions"
        ],
        dependencies: ['dep1', 'dep2', 'dep3', 'dep4', 'dep5'],
        requiredCapabilities: ['analysis', 'research', 'planning'],
        contextTokens: 9000 // Over the default limit
      };

      const compressed = await contextManager.summarizeAndTruncate(largeContext);
      
      expect(compressed.contextTokens).toBeLessThan(largeContext.contextTokens);
      expect(compressed.historicalSummary).toBeDefined();
      expect(compressed.recentThoughts.length).toBeLessThanOrEqual(3);
    });

    it('should preserve important context elements', async () => {
      const context = {
        sessionId: 'test-session-preserve',
        currentThought: 5,
        estimatedTotal: 8,
        taskComplexity: 'complex' as const,
        recentThoughts: [
          "Therefore, I conclude that the analysis shows...",
          "Regular thought without indicators",
          "Important insight: this is crucial for understanding"
        ],
        dependencies: ['critical-dep'],
        requiredCapabilities: ['analysis'],
        contextTokens: 8500
      };

      const compressed = await contextManager.summarizeAndTruncate(context);
      
      expect(compressed.sessionId).toBe(context.sessionId);
      expect(compressed.currentThought).toBe(context.currentThought);
      expect(compressed.requiredCapabilities).toEqual(['analysis']);
    });
  });

  describe('Integration Tests', () => {
    it('should handle end-to-end complex thinking workflow', async () => {
      const complexThought = {
        thought: "I need to analyze market trends, research competitor strategies, plan our approach, and implement a comprehensive solution. This requires parallel processing of multiple data sources and coordinated analysis.",
        thoughtNumber: 1,
        totalThoughts: 12,
        nextThoughtNeeded: true,
        capabilities: ['research', 'analysis', 'planning', 'implementation'],
        complexity: 'multi-phase',
        parallelizable: true
      };

      // Process the message
      const processedInteraction = await messageProcessor.processComplexInteraction(complexThought);
      
      // Verify complex processing
      expect(processedInteraction.context.taskComplexity).toBe('multi-phase');
      expect(processedInteraction.routingDecision.targetAgents.length).toBeGreaterThan(1);
      
      // Coordinate agents
      const orchestrationResult = await agentOrchestrator.coordinateThinking(processedInteraction);
      
      // Verify orchestration
      expect(orchestrationResult.overallStatus).toMatch(/completed|running|partial/);
      expect(orchestrationResult.metrics.totalTasks).toBeGreaterThan(0);
      
      // Check metrics
      const metrics = await agentOrchestrator.getMetrics();
      expect(metrics.activeExecutions).toBeGreaterThanOrEqual(0);
    });
  });
});