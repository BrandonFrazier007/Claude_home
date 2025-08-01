#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { ThoughtManager } from "./thoughtManager.js";
import { EnhancedMessageProcessor } from "./messageProcessor.js";
import { ContextManager } from "./contextManager.js";
import { AgentOrchestrator } from "./agentOrchestrator.js";
import { SimpleAgentRegistry } from "./simpleAgentRegistry.js";
import { InterAgentCommunicationHub } from "./interAgentCommunicationHub.js";
import { DynamicAgentCreator } from "./dynamicAgentCreator.js";
import { AgentPersistenceManager } from "./agentPersistenceManager.js";
// Initialize enhanced components
const contextManager = new ContextManager();
const messageProcessor = new EnhancedMessageProcessor(contextManager);
const agentRegistry = new SimpleAgentRegistry();
const communicationHub = new InterAgentCommunicationHub();
const persistenceManager = new AgentPersistenceManager();
const dynamicAgentCreator = new DynamicAgentCreator(agentRegistry, persistenceManager);
const agentOrchestrator = new AgentOrchestrator(agentRegistry, communicationHub, dynamicAgentCreator);
const thoughtManager = new ThoughtManager();
const SEQUENTIAL_THINKING_TOOL = {
    name: "sequential_thinking",
    description: "Advanced sequential thinking with agent orchestration and enhanced parsing",
    inputSchema: {
        type: "object",
        properties: {
            thought: {
                type: "string",
                description: "The current thinking step"
            },
            nextThoughtNeeded: {
                type: "boolean",
                description: "Whether another thought step is needed"
            },
            thoughtNumber: {
                type: "integer",
                description: "Current thought number",
                minimum: 1
            },
            totalThoughts: {
                type: "integer",
                description: "Estimated total thoughts needed",
                minimum: 1
            },
            isRevision: {
                type: "boolean",
                description: "Whether this revises previous thinking",
                default: false
            },
            revisesThought: {
                type: "integer",
                description: "Which thought is being reconsidered",
                minimum: 1
            },
            branchFromThought: {
                type: "integer",
                description: "Branching point thought number",
                minimum: 1
            },
            branchId: {
                type: "string",
                description: "Branch identifier"
            },
            capabilities: {
                type: "array",
                items: { type: "string" },
                description: "Required agent capabilities for this thought"
            },
            complexity: {
                type: "string",
                enum: ["simple", "complex", "multi-phase"],
                description: "Complexity level of the thinking task"
            },
            parallelizable: {
                type: "boolean",
                description: "Whether this thought can be processed in parallel",
                default: false
            }
        },
        required: ["thought", "nextThoughtNeeded", "thoughtNumber", "totalThoughts"]
    }
};
const AGENT_DISCOVERY_TOOL = {
    name: "discover_agents",
    description: "Discover available agents by capabilities",
    inputSchema: {
        type: "object",
        properties: {
            capabilities: {
                type: "array",
                items: { type: "string" },
                description: "Required capabilities to search for"
            },
            includeMetrics: {
                type: "boolean",
                description: "Include agent performance metrics",
                default: false
            }
        },
        required: []
    }
};
const ORCHESTRATION_STATUS_TOOL = {
    name: "orchestration_status",
    description: "Get status of agent orchestration and active tasks",
    inputSchema: {
        type: "object",
        properties: {
            executionId: {
                type: "string",
                description: "Specific execution ID to check (optional)"
            }
        },
        required: []
    }
};
const CREATE_SPECIALIZED_AGENT_TOOL = {
    name: "create_specialized_agent",
    description: "Create a new specialized agent for specific tasks",
    inputSchema: {
        type: "object",
        properties: {
            name: {
                type: "string",
                description: "Name for the new agent"
            },
            description: {
                type: "string",
                description: "Description of what the agent should do"
            },
            requiredCapabilities: {
                type: "array",
                items: { type: "string" },
                description: "Capabilities the agent should have"
            },
            specialization: {
                type: "string",
                description: "Type of specialization (e.g., 'data-analyst', 'api-client')"
            },
            performanceRequirements: {
                type: "object",
                properties: {
                    maxResponseTime: { type: "number" },
                    minSuccessRate: { type: "number" },
                    maxConcurrentTasks: { type: "number" }
                }
            }
        },
        required: ["name", "description", "requiredCapabilities", "specialization"]
    }
};
const ANALYZE_AGENT_NEED_TOOL = {
    name: "analyze_agent_need",
    description: "Analyze if a new agent should be created for a specific task",
    inputSchema: {
        type: "object",
        properties: {
            taskDescription: {
                type: "string",
                description: "Description of the task to analyze"
            }
        },
        required: ["taskDescription"]
    }
};
const MANAGE_CREATED_AGENTS_TOOL = {
    name: "manage_created_agents",
    description: "Manage dynamically created agents (list, remove, status)",
    inputSchema: {
        type: "object",
        properties: {
            action: {
                type: "string",
                enum: ["list", "remove", "status"],
                description: "Action to perform"
            },
            agentId: {
                type: "string",
                description: "Agent ID (required for remove and status actions)"
            },
            taskId: {
                type: "string",
                description: "Creation task ID (for status action)"
            }
        },
        required: ["action"]
    }
};
const AGENT_PERSISTENCE_TOOL = {
    name: "agent_persistence",
    description: "Manage agent persistence (save, stats, restore)",
    inputSchema: {
        type: "object",
        properties: {
            action: {
                type: "string",
                enum: ["save", "stats", "restore"],
                description: "Persistence action to perform"
            }
        },
        required: ["action"]
    }
};
const INTER_AGENT_COMMUNICATION_TOOL = {
    name: "inter_agent_communication",
    description: "Enable direct communication between agents",
    inputSchema: {
        type: "object",
        properties: {
            action: {
                type: "string",
                enum: ["send_message", "broadcast", "start_conversation", "get_stats"],
                description: "Communication action to perform"
            },
            fromAgentId: {
                type: "string",
                description: "ID of the sending agent"
            },
            toAgentId: {
                type: "string",
                description: "ID of the receiving agent (for send_message)"
            },
            participantIds: {
                type: "array",
                items: { type: "string" },
                description: "Array of participant agent IDs (for start_conversation, broadcast)"
            },
            message: {
                type: "object",
                description: "Message content and metadata"
            },
            topic: {
                type: "string",
                description: "Conversation topic (for start_conversation)"
            },
            capabilities: {
                type: "array",
                items: { type: "string" },
                description: "Target capabilities for broadcast"
            }
        },
        required: ["action"]
    }
};
const KNOWLEDGE_GRAPH_TOOL = {
    name: "knowledge_graph",
    description: "Manage shared knowledge graph for agent collaboration",
    inputSchema: {
        type: "object",
        properties: {
            action: {
                type: "string",
                enum: ["contribute", "query", "overview", "agent_stats", "store_shared", "get_shared", "create_context"],
                description: "Knowledge graph action to perform"
            },
            agentId: {
                type: "string",
                description: "ID of the agent performing the action"
            },
            knowledge: {
                type: "object",
                properties: {
                    name: { type: "string" },
                    entityType: { type: "string" },
                    observations: { type: "array", items: { type: "string" } },
                    confidence: { type: "number" },
                    tags: { type: "array", items: { type: "string" } }
                },
                description: "Knowledge to contribute"
            },
            query: {
                type: "object",
                description: "Query parameters for knowledge search"
            },
            key: {
                type: "string",
                description: "Key for shared knowledge storage/retrieval"
            },
            data: {
                description: "Data to store as shared knowledge"
            },
            participants: {
                type: "array",
                items: { type: "string" },
                description: "Participant agent IDs for context creation"
            },
            topic: {
                type: "string",
                description: "Topic for knowledge context"
            }
        },
        required: ["action", "agentId"]
    }
};
const AGENT_EVENTS_TOOL = {
    name: "agent_events",
    description: "Manage agent event subscriptions and publishing",
    inputSchema: {
        type: "object",
        properties: {
            action: {
                type: "string",
                enum: ["subscribe", "publish", "get_subscriptions"],
                description: "Event action to perform"
            },
            agentId: {
                type: "string",
                description: "ID of the agent"
            },
            eventTypes: {
                type: "array",
                items: { type: "string" },
                description: "Event types to subscribe to"
            },
            eventType: {
                type: "string",
                description: "Event type to publish"
            },
            eventData: {
                description: "Event data to publish"
            },
            tags: {
                type: "array",
                items: { type: "string" },
                description: "Event tags"
            }
        },
        required: ["action", "agentId"]
    }
};
async function main() {
    // Initialize persistence and restore agents
    console.error("🔧 Initializing agent persistence...");
    try {
        await dynamicAgentCreator.initializePersistence();
        const restoredCount = await dynamicAgentCreator.restorePersistedAgents();
        if (restoredCount > 0) {
            console.error(`🔄 Restored ${restoredCount} persisted agents from previous sessions`);
        }
    }
    catch (error) {
        console.error("⚠️  Agent persistence initialization failed:", error);
        console.error("   Server will continue without persistence features");
    }
    const server = new Server({
        name: "enhanced-sequential-thinking-mcp",
        version: "2.0.0",
    }, {
        capabilities: {
            tools: {},
            resources: {},
            prompts: {}
        },
    });
    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: [
                SEQUENTIAL_THINKING_TOOL,
                AGENT_DISCOVERY_TOOL,
                ORCHESTRATION_STATUS_TOOL,
                CREATE_SPECIALIZED_AGENT_TOOL,
                ANALYZE_AGENT_NEED_TOOL,
                MANAGE_CREATED_AGENTS_TOOL,
                AGENT_PERSISTENCE_TOOL,
                INTER_AGENT_COMMUNICATION_TOOL,
                KNOWLEDGE_GRAPH_TOOL,
                AGENT_EVENTS_TOOL
            ],
        };
    });
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        try {
            switch (request.params.name) {
                case "sequential_thinking":
                    return await handleSequentialThinking(request.params.arguments);
                case "discover_agents":
                    return await handleAgentDiscovery(request.params.arguments);
                case "orchestration_status":
                    return await handleOrchestrationStatus(request.params.arguments);
                case "create_specialized_agent":
                    return await handleCreateSpecializedAgent(request.params.arguments);
                case "analyze_agent_need":
                    return await handleAnalyzeAgentNeed(request.params.arguments);
                case "manage_created_agents":
                    return await handleManageCreatedAgents(request.params.arguments);
                case "agent_persistence":
                    return await handleAgentPersistence(request.params.arguments);
                case "inter_agent_communication":
                    return await handleInterAgentCommunication(request.params.arguments);
                case "knowledge_graph":
                    return await handleKnowledgeGraph(request.params.arguments);
                case "agent_events":
                    return await handleAgentEvents(request.params.arguments);
                default:
                    throw new Error(`Unknown tool: ${request.params.name}`);
            }
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error: ${error instanceof Error ? error.message : String(error)}`,
                    },
                ],
                isError: true,
            };
        }
    });
    async function handleSequentialThinking(args) {
        // Enhanced processing with message processor and orchestration
        const processedInteraction = await messageProcessor.processComplexInteraction(args);
        // Check if orchestration is needed
        if (processedInteraction.context.taskComplexity !== 'simple' ||
            processedInteraction.routingDecision.targetAgents.length > 1) {
            // Use agent orchestration for complex tasks
            const orchestrationResult = await agentOrchestrator.coordinateThinking(processedInteraction);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            type: "orchestrated_result",
                            orchestration: {
                                executionId: orchestrationResult.executionId,
                                overallStatus: orchestrationResult.overallStatus,
                                completedTasks: orchestrationResult.metrics.completedTasks,
                                totalTasks: orchestrationResult.metrics.totalTasks,
                                summary: orchestrationResult.aggregatedResult.summary
                            },
                            context: {
                                complexity: processedInteraction.context.taskComplexity,
                                agentsUsed: processedInteraction.routingDecision.targetAgents,
                                coordinationType: processedInteraction.routingDecision.coordinationType
                            },
                            result: orchestrationResult.aggregatedResult
                        }, null, 2),
                    },
                ],
            };
        }
        else {
            // Use traditional thought manager for simple tasks
            const input = args;
            // Validate input
            if (!input.thought || typeof input.thought !== "string") {
                throw new Error("thought must be a non-empty string");
            }
            if (typeof input.nextThoughtNeeded !== "boolean") {
                throw new Error("nextThoughtNeeded must be a boolean");
            }
            if (!Number.isInteger(input.thoughtNumber) || input.thoughtNumber < 1) {
                throw new Error("thoughtNumber must be a positive integer");
            }
            if (!Number.isInteger(input.totalThoughts) || input.totalThoughts < 1) {
                throw new Error("totalThoughts must be a positive integer");
            }
            const result = await thoughtManager.processThought(input);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            type: "simple_result",
                            result,
                            processing: {
                                complexity: processedInteraction.context.taskComplexity,
                                contextTokens: processedInteraction.context.contextTokens,
                                validation: processedInteraction.validation
                            }
                        }, null, 2),
                    },
                ],
            };
        }
    }
    async function handleAgentDiscovery(args) {
        const capabilities = args.capabilities || [];
        const includeMetrics = args.includeMetrics || false;
        const agents = await agentRegistry.discover(capabilities);
        const response = {
            availableAgents: agents.map(agent => ({
                id: agent.id,
                name: agent.name,
                capabilities: agent.capabilities,
                status: agent.status,
                currentLoad: `${agent.currentTasks}/${agent.maxConcurrentTasks}`,
                ...(includeMetrics && {
                    metrics: {
                        averageResponseTime: agent.averageResponseTime,
                        successRate: agent.successRate
                    }
                })
            })),
            totalFound: agents.length,
            capabilityStats: includeMetrics ? await agentRegistry.getCapabilityStats() : undefined
        };
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(response, null, 2),
                },
            ],
        };
    }
    async function handleOrchestrationStatus(args) {
        const executionId = args.executionId;
        if (executionId) {
            const status = await agentOrchestrator.getExecutionStatus(executionId);
            if (!status) {
                throw new Error(`Execution ${executionId} not found`);
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(status, null, 2),
                    },
                ],
            };
        }
        else {
            const metrics = await agentOrchestrator.getMetrics();
            const communicationStatus = {
                activeConnections: Object.keys(communicationHub.getAllActiveTasks()).length,
                queueStatus: communicationHub.getQueueStatus(),
                activeTasks: communicationHub.getAllActiveTasks()
            };
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            orchestrationMetrics: metrics,
                            communicationStatus,
                            timestamp: new Date().toISOString()
                        }, null, 2),
                    },
                ],
            };
        }
    }
    async function handleCreateSpecializedAgent(args) {
        const request = {
            name: args.name,
            description: args.description,
            requiredCapabilities: args.requiredCapabilities,
            specialization: args.specialization,
            performanceRequirements: args.performanceRequirements
        };
        const result = await agentOrchestrator.createSpecializedAgent(request);
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify({
                        type: "agent_creation_result",
                        success: result.success,
                        agentId: result.agentId,
                        agent: result.agent ? {
                            id: result.agent.id,
                            name: result.agent.name,
                            capabilities: result.agent.capabilities,
                            status: result.agent.status
                        } : undefined,
                        error: result.error,
                        warnings: result.warnings,
                        deploymentInstructions: result.deploymentInstructions
                    }, null, 2),
                },
            ],
        };
    }
    async function handleAnalyzeAgentNeed(args) {
        const analysis = await agentOrchestrator.analyzeAgentNeed(args.taskDescription);
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify({
                        type: "agent_need_analysis",
                        taskDescription: args.taskDescription,
                        shouldCreateAgent: analysis.shouldCreateAgent,
                        reason: analysis.reason,
                        estimatedBenefit: analysis.estimatedBenefit,
                        suggestedCapabilities: analysis.suggestedCapabilities,
                        recommendation: analysis.shouldCreateAgent
                            ? "Creating a specialized agent would be beneficial"
                            : "Existing agents can handle this task effectively"
                    }, null, 2),
                },
            ],
        };
    }
    async function handleManageCreatedAgents(args) {
        const action = args.action;
        let result;
        switch (action) {
            case "list":
                const createdAgents = await agentOrchestrator.getCreatedAgents();
                result = {
                    type: "created_agents_list",
                    agents: createdAgents.map(info => ({
                        id: info.agent.id,
                        name: info.agent.name,
                        capabilities: info.agent.capabilities,
                        status: info.agent.status,
                        createdAt: info.createdAt,
                        specialization: info.creationRequest.specialization
                    })),
                    total: createdAgents.length
                };
                break;
            case "remove":
                if (!args.agentId) {
                    throw new Error("Agent ID is required for remove action");
                }
                const removed = await agentOrchestrator.removeCreatedAgent(args.agentId);
                result = {
                    type: "agent_removal_result",
                    agentId: args.agentId,
                    removed: removed,
                    message: removed ? "Agent successfully removed" : "Agent not found or could not be removed"
                };
                break;
            case "status":
                if (args.taskId) {
                    const creationStatus = agentOrchestrator.getAgentCreationStatus(args.taskId);
                    result = {
                        type: "creation_task_status",
                        taskId: args.taskId,
                        status: creationStatus
                    };
                }
                else if (args.agentId) {
                    const agent = await agentRegistry.getAgent(args.agentId);
                    result = {
                        type: "agent_status",
                        agentId: args.agentId,
                        agent: agent ? {
                            id: agent.id,
                            name: agent.name,
                            status: agent.status,
                            currentTasks: agent.currentTasks,
                            maxConcurrentTasks: agent.maxConcurrentTasks,
                            averageResponseTime: agent.averageResponseTime,
                            successRate: agent.successRate
                        } : null
                    };
                }
                else {
                    throw new Error("Either taskId or agentId is required for status action");
                }
                break;
            default:
                throw new Error(`Unknown action: ${action}`);
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    async function handleAgentPersistence(args) {
        const action = args.action;
        let result;
        switch (action) {
            case "save":
                try {
                    await dynamicAgentCreator.saveAllAgents();
                    result = {
                        type: "persistence_save_result",
                        success: true,
                        message: "All agents saved to persistent storage"
                    };
                }
                catch (error) {
                    result = {
                        type: "persistence_save_result",
                        success: false,
                        error: error instanceof Error ? error.message : String(error)
                    };
                }
                break;
            case "stats":
                try {
                    const stats = await dynamicAgentCreator.getPersistenceStatistics();
                    result = {
                        type: "persistence_statistics",
                        statistics: stats,
                        timestamp: new Date().toISOString()
                    };
                }
                catch (error) {
                    result = {
                        type: "persistence_statistics",
                        error: error instanceof Error ? error.message : String(error)
                    };
                }
                break;
            case "restore":
                try {
                    const restoredCount = await dynamicAgentCreator.restorePersistedAgents();
                    result = {
                        type: "persistence_restore_result",
                        success: true,
                        restoredCount,
                        message: `Restored ${restoredCount} agents from persistent storage`
                    };
                }
                catch (error) {
                    result = {
                        type: "persistence_restore_result",
                        success: false,
                        error: error instanceof Error ? error.message : String(error)
                    };
                }
                break;
            default:
                throw new Error(`Unknown persistence action: ${action}`);
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    async function handleInterAgentCommunication(args) {
        const action = args.action;
        let result;
        try {
            switch (action) {
                case "send_message":
                    if (!args.fromAgentId || !args.toAgentId || !args.message) {
                        throw new Error("send_message requires fromAgentId, toAgentId, and message");
                    }
                    const messageResult = await agentOrchestrator.sendAgentMessage(args.fromAgentId, args.toAgentId, args.message);
                    result = {
                        type: "message_sent",
                        fromAgent: args.fromAgentId,
                        toAgent: args.toAgentId,
                        result: messageResult,
                        timestamp: new Date().toISOString()
                    };
                    break;
                case "broadcast":
                    if (!args.fromAgentId || !args.message) {
                        throw new Error("broadcast requires fromAgentId and message");
                    }
                    const deliveredTo = await agentOrchestrator.broadcastToAgents(args.fromAgentId, args.capabilities || [], args.message);
                    result = {
                        type: "broadcast_sent",
                        fromAgent: args.fromAgentId,
                        deliveredTo,
                        targetCapabilities: args.capabilities,
                        message: args.message
                    };
                    break;
                case "start_conversation":
                    if (!args.fromAgentId || !args.participantIds || !args.topic) {
                        throw new Error("start_conversation requires fromAgentId, participantIds, and topic");
                    }
                    const conversationId = agentOrchestrator.startAgentConversation(args.fromAgentId, args.participantIds, args.topic, args.context);
                    result = {
                        type: "conversation_started",
                        conversationId,
                        initiator: args.fromAgentId,
                        participants: args.participantIds,
                        topic: args.topic
                    };
                    break;
                case "get_stats":
                    const stats = agentOrchestrator.getAgentCommunicationStats(args.agentId);
                    result = {
                        type: "communication_statistics",
                        agentId: args.agentId,
                        stats,
                        timestamp: new Date().toISOString()
                    };
                    break;
                default:
                    throw new Error(`Unknown communication action: ${action}`);
            }
        }
        catch (error) {
            result = {
                type: "communication_error",
                action,
                error: error instanceof Error ? error.message : String(error)
            };
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    async function handleKnowledgeGraph(args) {
        const action = args.action;
        const agentId = args.agentId;
        let result;
        try {
            switch (action) {
                case "contribute":
                    if (!args.knowledge) {
                        throw new Error("contribute action requires knowledge object");
                    }
                    const entityId = await agentOrchestrator.contributeKnowledge(agentId, args.knowledge);
                    result = {
                        type: "knowledge_contributed",
                        agentId,
                        entityId,
                        knowledgeType: args.knowledge.entityType,
                        confidence: args.knowledge.confidence
                    };
                    break;
                case "query":
                    const queryResults = await agentOrchestrator.queryKnowledge(agentId, args.query || {});
                    result = {
                        type: "knowledge_query_results",
                        agentId,
                        query: args.query,
                        results: queryResults,
                        resultCount: {
                            entities: queryResults.entities?.length || 0,
                            relations: queryResults.relations?.length || 0
                        }
                    };
                    break;
                case "overview":
                    const overview = agentOrchestrator.getKnowledgeGraphOverview();
                    result = {
                        type: "knowledge_graph_overview",
                        overview,
                        timestamp: new Date().toISOString()
                    };
                    break;
                case "agent_stats":
                    const agentStats = agentOrchestrator.getAgentKnowledgeStats(agentId);
                    result = {
                        type: "agent_knowledge_statistics",
                        agentId,
                        stats: agentStats
                    };
                    break;
                case "store_shared":
                    if (!args.key || args.data === undefined) {
                        throw new Error("store_shared requires key and data");
                    }
                    await agentOrchestrator.storeSharedKnowledge(agentId, args.key, args.data);
                    result = {
                        type: "shared_knowledge_stored",
                        agentId,
                        key: args.key,
                        dataType: typeof args.data
                    };
                    break;
                case "get_shared":
                    if (!args.key) {
                        throw new Error("get_shared requires key");
                    }
                    const sharedData = await agentOrchestrator.getSharedKnowledge(agentId, args.key);
                    result = {
                        type: "shared_knowledge_retrieved",
                        agentId,
                        key: args.key,
                        data: sharedData,
                        found: sharedData !== null
                    };
                    break;
                case "create_context":
                    if (!args.participants || !args.topic) {
                        throw new Error("create_context requires participants and topic");
                    }
                    const contextId = agentOrchestrator.createKnowledgeContext(agentId, args.participants, args.topic);
                    result = {
                        type: "knowledge_context_created",
                        contextId,
                        initiator: agentId,
                        participants: args.participants,
                        topic: args.topic
                    };
                    break;
                default:
                    throw new Error(`Unknown knowledge graph action: ${action}`);
            }
        }
        catch (error) {
            result = {
                type: "knowledge_graph_error",
                action,
                agentId,
                error: error instanceof Error ? error.message : String(error)
            };
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    async function handleAgentEvents(args) {
        const action = args.action;
        const agentId = args.agentId;
        let result;
        try {
            switch (action) {
                case "subscribe":
                    if (!args.eventTypes) {
                        throw new Error("subscribe action requires eventTypes array");
                    }
                    agentOrchestrator.subscribeAgentToEvents(agentId, args.eventTypes);
                    result = {
                        type: "event_subscription_created",
                        agentId,
                        eventTypes: args.eventTypes,
                        timestamp: new Date().toISOString()
                    };
                    break;
                case "publish":
                    if (!args.eventType || args.eventData === undefined) {
                        throw new Error("publish action requires eventType and eventData");
                    }
                    await agentOrchestrator.publishAgentEvent(agentId, args.eventType, args.eventData, args.tags);
                    result = {
                        type: "event_published",
                        agentId,
                        eventType: args.eventType,
                        tags: args.tags,
                        timestamp: new Date().toISOString()
                    };
                    break;
                case "get_subscriptions":
                    const commStats = agentOrchestrator.getAgentCommunicationStats(agentId);
                    result = {
                        type: "agent_subscriptions",
                        agentId,
                        subscriptions: commStats.subscriptions,
                        timestamp: new Date().toISOString()
                    };
                    break;
                default:
                    throw new Error(`Unknown events action: ${action}`);
            }
        }
        catch (error) {
            result = {
                type: "events_error",
                action,
                agentId,
                error: error instanceof Error ? error.message : String(error)
            };
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Enhanced Sequential Thinking MCP server v2.0 running on stdio");
    console.error("Features: Agent orchestration, enhanced parsing, context management, dynamic agent creation, persistent storage, inter-agent communication, knowledge graph");
}
main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map