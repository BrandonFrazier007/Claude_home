import { DynamicAgentCreator } from '../src/dynamicAgentCreator';
import { SimpleAgentRegistry } from '../src/simpleAgentRegistry';
import { AgentOrchestrator } from '../src/agentOrchestrator';
import { SimpleCommunicationHub } from '../src/simpleCommunicationHub';
import { EnhancedMessageProcessor } from '../src/messageProcessor';
import { ContextManager } from '../src/contextManager';

describe('Dynamic Agent Creation', () => {
  let agentRegistry: SimpleAgentRegistry;
  let communicationHub: SimpleCommunicationHub;
  let agentOrchestrator: AgentOrchestrator;
  let dynamicAgentCreator: DynamicAgentCreator;
  let messageProcessor: EnhancedMessageProcessor;

  beforeEach(() => {
    agentRegistry = new SimpleAgentRegistry();
    communicationHub = new SimpleCommunicationHub();
    agentOrchestrator = new AgentOrchestrator(agentRegistry, communicationHub);
    dynamicAgentCreator = new DynamicAgentCreator(agentRegistry);
    
    const contextManager = new ContextManager();
    messageProcessor = new EnhancedMessageProcessor(contextManager);
  });

  describe('Agent Need Analysis', () => {
    it('should identify when a specialized agent is needed', async () => {
      const taskDescription = "I need to process financial derivatives data with real-time risk calculations and generate regulatory compliance reports";
      const availableAgents = await agentRegistry.getAllAgents();

      const analysis = await dynamicAgentCreator.checkAgentCreationCapability(taskDescription, availableAgents);

      expect(analysis.shouldCreateAgent).toBe(true);
      expect(analysis.estimatedBenefit).toBeGreaterThan(0.4);
      expect(analysis.suggestedCapabilities).toContain('data-processing');
      expect(analysis.reason).toContain('Missing capabilities');
    });

    it('should not recommend creating agent when existing agents are sufficient', async () => {
      const taskDescription = "I need to analyze some basic data and create a simple report";
      const availableAgents = await agentRegistry.getAllAgents();

      const analysis = await dynamicAgentCreator.checkAgentCreationCapability(taskDescription, availableAgents);

      expect(analysis.shouldCreateAgent).toBe(false);
      expect(analysis.reason).toContain('Existing agents can handle this task');
    });
  });

  describe('Agent Creation Process', () => {
    it('should create a specialized agent for a specific task', async () => {
      const taskDescription = "Process blockchain transaction data and detect fraud patterns";
      const requiredCapabilities = ['blockchain-analysis', 'fraud-detection', 'pattern-recognition'];

      const result = await dynamicAgentCreator.createAgentForTask(taskDescription, requiredCapabilities);

      expect(result.success).toBe(true);
      expect(result.agentId).toBeDefined();
      expect(result.agent).toBeDefined();
      
      if (result.agent) {
        expect(result.agent.capabilities).toEqual(expect.arrayContaining(requiredCapabilities));
        expect(result.agent.status).toBe('active');
        expect(result.agent.name).toContain('blockchain');
      }
    });

    it('should create agent with custom specifications', async () => {
      const request = {
        name: 'Custom Data Processor',
        description: 'Processes custom data formats for specialized analysis',
        requiredCapabilities: ['data-processing', 'custom-formats', 'analysis'],
        specialization: 'data-analyst',
        performanceRequirements: {
          maxResponseTime: 500,
          minSuccessRate: 0.95,
          maxConcurrentTasks: 5
        }
      };

      const result = await dynamicAgentCreator.createSpecializedAgent(request);

      expect(result.success).toBe(true);
      expect(result.agent?.name).toBe('Custom Data Processor');
      expect(result.agent?.capabilities).toEqual(expect.arrayContaining(['data-processing', 'custom-formats', 'analysis']));
      expect(result.agent?.averageResponseTime).toBeLessThanOrEqual(500);
      expect(result.agent?.successRate).toBeGreaterThanOrEqual(0.95);
    });

    it('should validate creation requests properly', async () => {
      const invalidRequest = {
        name: '',
        description: 'Invalid request',
        requiredCapabilities: [],
        specialization: ''
      };

      const result = await dynamicAgentCreator.createSpecializedAgent(invalidRequest);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Validation failed');
    });

    it('should detect similar existing agents', async () => {
      // First create an agent
      const request1 = {
        name: 'Data Analysis Agent',
        description: 'Analyzes data patterns',
        requiredCapabilities: ['analysis', 'data-processing'],
        specialization: 'data-analyst'
      };

      const result1 = await dynamicAgentCreator.createSpecializedAgent(request1);
      expect(result1.success).toBe(true);

      // Try to create a very similar agent
      const request2 = {
        name: 'Data Pattern Analyzer',
        description: 'Analyzes patterns in data',
        requiredCapabilities: ['analysis', 'data-processing'],
        specialization: 'data-analyst'
      };

      const result2 = await dynamicAgentCreator.createSpecializedAgent(request2);
      expect(result2.success).toBe(true);
      expect(result2.warnings).toBeDefined();
      // Should either reuse existing agent or warn about similarity
    });
  });

  describe('Agent Lifecycle Management', () => {
    it('should track created agents', async () => {
      const request = {
        name: 'Test Agent',
        description: 'Test agent for lifecycle management',
        requiredCapabilities: ['testing'],
        specialization: 'test-agent'
      };

      const result = await dynamicAgentCreator.createSpecializedAgent(request);
      expect(result.success).toBe(true);

      const createdAgents = dynamicAgentCreator.getCreatedAgents();
      expect(createdAgents.length).toBe(1);
      expect(createdAgents[0].agent.name).toBe('Test Agent');
      expect(createdAgents[0].creationRequest).toEqual(request);
    });

    it('should remove created agents', async () => {
      const request = {
        name: 'Removable Agent',
        description: 'Agent to be removed',
        requiredCapabilities: ['testing'],
        specialization: 'removable-agent'
      };

      const result = await dynamicAgentCreator.createSpecializedAgent(request);
      expect(result.success).toBe(true);
      
      const agentId = result.agentId!;
      const removed = await dynamicAgentCreator.removeCreatedAgent(agentId);
      expect(removed).toBe(true);

      const createdAgents = dynamicAgentCreator.getCreatedAgents();
      expect(createdAgents.find(info => info.agent.id === agentId)).toBeUndefined();
    });
  });

  describe('Integration with Orchestrator', () => {
    it('should automatically create specialized agents during orchestration', async () => {
      const complexThought = {
        thought: "I need to analyze cryptocurrency market patterns and detect trading anomalies using advanced mathematical models",
        thoughtNumber: 1,
        totalThoughts: 5,
        nextThoughtNeeded: true
      };

      // Process the message
      const processedInteraction = await messageProcessor.processComplexInteraction(complexThought);

      // This should trigger automatic agent creation due to missing capabilities
      const orchestrationResult = await agentOrchestrator.coordinateThinking(processedInteraction);

      expect(orchestrationResult.executionId).toBeDefined();
      
      // Check if agents were created
      if (orchestrationResult.agentCreationInfo) {
        expect(orchestrationResult.agentCreationInfo.createdAgents.length).toBeGreaterThan(0);
        expect(orchestrationResult.agentCreationInfo.createdAgents[0].reason).toBeDefined();
      }
    });

    it('should use orchestrator agent creation methods', async () => {
      const request = {
        name: 'Orchestrator Created Agent',
        description: 'Agent created through orchestrator',
        requiredCapabilities: ['orchestration-test'],
        specialization: 'test-agent'
      };

      const result = await agentOrchestrator.createSpecializedAgent(request);
      expect(result.success).toBe(true);

      const createdAgents = await agentOrchestrator.getCreatedAgents();
      expect(createdAgents.length).toBeGreaterThan(0);

      const analysis = await agentOrchestrator.analyzeAgentNeed("Test task for new capabilities");
      expect(analysis).toBeDefined();
      expect(analysis.shouldCreateAgent).toBeDefined();
    });
  });

  describe('Capability Inference', () => {
    it('should infer capabilities from task descriptions', async () => {
      const testCases = [
        {
          task: "Research market trends and analyze competitor strategies",
          expectedCapabilities: ['research', 'analysis']
        },
        {
          task: "Plan the project timeline and coordinate team resources",
          expectedCapabilities: ['planning']
        },
        {
          task: "Implement the API endpoints and build the user interface",
          expectedCapabilities: ['implementation']
        },
        {
          task: "Process the CSV data and transform it to JSON format",
          expectedCapabilities: ['data-processing']
        }
      ];

      for (const testCase of testCases) {
        const result = await dynamicAgentCreator.createAgentForTask(testCase.task, []);
        expect(result.success).toBe(true);
        
        if (result.agent) {
          const hasExpectedCapability = testCase.expectedCapabilities.some(cap =>
            result.agent!.capabilities.some(agentCap => agentCap.includes(cap))
          );
          expect(hasExpectedCapability).toBe(true);
        }
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle creation failures gracefully', async () => {
      // Test with an agent ID that already exists
      const existingAgent = await agentRegistry.getAllAgents();
      const existingId = existingAgent[0]?.id;

      if (existingId) {
        const request = {
          agentId: existingId,
          name: 'Duplicate Agent',
          description: 'Should fail due to duplicate ID',
          requiredCapabilities: ['testing'],
          specialization: 'duplicate-agent'
        };

        const result = await dynamicAgentCreator.createSpecializedAgent(request);
        expect(result.success).toBe(false);
        expect(result.error).toContain('already exists');
      }
    });

    it('should continue orchestration even if agent creation fails', async () => {
      // Mock a scenario where agent creation might fail
      const complexThought = {
        thought: "Process this task with existing capabilities",
        thoughtNumber: 1,
        totalThoughts: 2,
        nextThoughtNeeded: true
      };

      const processedInteraction = await messageProcessor.processComplexInteraction(complexThought);
      const orchestrationResult = await agentOrchestrator.coordinateThinking(processedInteraction);

      // Should complete successfully even if no new agents were created
      expect(orchestrationResult.overallStatus).toMatch(/completed|running|partial/);
      expect(orchestrationResult.results.length).toBeGreaterThan(0);
    });
  });

  describe('Performance and Optimization', () => {
    it('should not create redundant agents for similar tasks', async () => {
      const similarTasks = [
        "Analyze sales data and generate reports",
        "Analyze revenue data and create summaries", 
        "Analyze performance data and build dashboards"
      ];

      const initialAgentCount = (await agentOrchestrator.getCreatedAgents()).length;

      for (const task of similarTasks) {
        await dynamicAgentCreator.createAgentForTask(task, ['analysis', 'data-processing']);
      }

      const finalAgentCount = (await agentOrchestrator.getCreatedAgents()).length;
      const createdCount = finalAgentCount - initialAgentCount;

      // Should create fewer agents than tasks due to similarity detection
      expect(createdCount).toBeLessThan(similarTasks.length);
    });

    it('should respect performance requirements when creating agents', async () => {
      const request = {
        name: 'High Performance Agent',
        description: 'Agent with specific performance requirements',
        requiredCapabilities: ['high-performance-processing'],
        specialization: 'performance-agent',
        performanceRequirements: {
          maxResponseTime: 200,
          minSuccessRate: 0.98,
          maxConcurrentTasks: 10
        }
      };

      const result = await dynamicAgentCreator.createSpecializedAgent(request);
      expect(result.success).toBe(true);
      
      if (result.agent) {
        expect(result.agent.averageResponseTime).toBeLessThanOrEqual(200);
        expect(result.agent.successRate).toBeGreaterThanOrEqual(0.98);
        expect(result.agent.maxConcurrentTasks).toBe(10);
      }
    });
  });
});