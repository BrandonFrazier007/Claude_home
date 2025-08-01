export class EnhancedMessageProcessor {
    contextCache = new Map();
    formatDetectors = new Map();
    validators = [];
    contextManager;
    maxContextTokens = 8000;
    constructor(contextManager) {
        this.contextManager = contextManager;
        this.initializeFormatDetectors();
        this.initializeValidators();
    }
    async processComplexInteraction(rawMessage) {
        // 1. Detect and parse message format
        const format = await this.detectFormat(rawMessage);
        const parsed = await this.parseMessage(rawMessage, format);
        // 2. Security validation
        const validation = await this.validateMessage(parsed);
        if (!validation.isValid && validation.securityFlags.some(f => f.severity === 'high')) {
            throw new Error(`Security violation: ${validation.securityFlags[0].message}`);
        }
        // 3. Context extraction and management
        const context = await this.extractAndManageContext(parsed);
        // 4. Task complexity analysis and routing decisions
        const routingDecision = await this.analyzeAndRoute(parsed, context);
        return {
            message: parsed,
            routingDecision,
            context,
            validation
        };
    }
    async detectFormat(message) {
        // Check for JSON-RPC 2.0
        if (message.jsonrpc === "2.0" && message.method) {
            return { type: 'json-rpc', version: '2.0' };
        }
        // Check for direct MCP format
        if (message.type && ['call_tool', 'list_tools'].includes(message.type)) {
            return { type: 'mcp-direct' };
        }
        // Check for agent protocol format
        if (message.agentId && message.protocol) {
            return { type: 'agent-protocol', version: message.protocol.version };
        }
        // Default to custom format
        return { type: 'custom' };
    }
    async parseMessage(rawMessage, format) {
        const detector = this.formatDetectors.get(format.type);
        if (!detector) {
            throw new Error(`Unsupported message format: ${format.type}`);
        }
        const content = await detector.parse(rawMessage);
        const metadata = this.extractMetadata(rawMessage, format);
        return {
            id: this.generateMessageId(),
            format,
            content,
            metadata
        };
    }
    extractMetadata(rawMessage, format) {
        const timestamp = new Date();
        let priority = 'normal';
        // Extract priority from message
        if (rawMessage.priority) {
            priority = rawMessage.priority;
        }
        else if (rawMessage.params?.priority) {
            priority = rawMessage.params.priority;
        }
        return {
            timestamp,
            sender: rawMessage.sender || rawMessage.params?.agentId,
            sessionId: rawMessage.sessionId || rawMessage.params?.sessionId,
            priority,
            capabilities: rawMessage.capabilities || rawMessage.params?.capabilities,
            dependencies: rawMessage.dependencies || rawMessage.params?.dependencies
        };
    }
    async validateMessage(message) {
        const errors = [];
        const warnings = [];
        const securityFlags = [];
        // Run all validators
        for (const validator of this.validators) {
            const result = await validator.validate(message);
            errors.push(...result.errors);
            warnings.push(...result.warnings);
            securityFlags.push(...result.securityFlags);
        }
        return {
            isValid: errors.length === 0,
            errors,
            warnings,
            securityFlags
        };
    }
    async extractAndManageContext(message) {
        const sessionId = message.metadata.sessionId || 'default';
        let context = this.contextCache.get(sessionId);
        if (!context) {
            // Create new context
            context = {
                sessionId,
                currentThought: 1,
                estimatedTotal: message.content.totalThoughts || 1,
                taskComplexity: this.determineComplexity(message),
                recentThoughts: [],
                dependencies: message.metadata.dependencies || [],
                requiredCapabilities: message.metadata.capabilities || [],
                contextTokens: 0
            };
        }
        // Update context with current message
        context = await this.updateContext(context, message);
        // Manage context size
        if (context.contextTokens > this.maxContextTokens) {
            context = await this.contextManager.summarizeAndTruncate(context);
        }
        this.contextCache.set(sessionId, context);
        return context;
    }
    determineComplexity(message) {
        const content = message.content;
        // Check for multi-phase indicators
        if (content.branches || content.parallelizable || (content.totalThoughts && content.totalThoughts > 10)) {
            return 'multi-phase';
        }
        // Check for complex indicators
        if (content.dependencies?.length > 2 || content.capabilities?.length > 3) {
            return 'complex';
        }
        return 'simple';
    }
    async updateContext(context, message) {
        const thought = message.content.thought;
        if (thought) {
            context.recentThoughts.push(thought);
            if (context.recentThoughts.length > 5) {
                context.recentThoughts.shift(); // Keep only last 5
            }
        }
        // Update thought progress
        if (message.content.thoughtNumber) {
            context.currentThought = message.content.thoughtNumber;
        }
        if (message.content.totalThoughts) {
            context.estimatedTotal = Math.max(context.estimatedTotal, message.content.totalThoughts);
        }
        // Estimate token usage
        context.contextTokens = this.estimateTokens(context);
        return context;
    }
    async analyzeAndRoute(message, context) {
        const complexity = context.taskComplexity;
        const capabilities = context.requiredCapabilities;
        // Simple routing for basic tasks
        if (complexity === 'simple') {
            return {
                targetAgents: ['sequential-thinking-primary'],
                coordinationType: 'sequential'
            };
        }
        // Complex routing with decomposition
        if (complexity === 'complex' || complexity === 'multi-phase') {
            const decomposition = await this.decomposeTask(message, context);
            return {
                targetAgents: this.selectAgentsForCapabilities(capabilities),
                coordinationType: decomposition.subtasks.length > 3 ? 'parallel' : 'hybrid',
                decomposition
            };
        }
        // Default routing
        return {
            targetAgents: ['sequential-thinking-primary'],
            coordinationType: 'sequential'
        };
    }
    async decomposeTask(message, context) {
        const subtasks = [];
        const dependencies = [];
        // Analyze thought content for decomposition opportunities
        const thought = message.content.thought;
        if (thought) {
            // Simple heuristic decomposition based on content analysis
            const sentences = thought.split(/[.!?]+/).filter((s) => s.trim().length > 0);
            sentences.forEach((sentence, index) => {
                subtasks.push({
                    id: `subtask-${index}`,
                    description: sentence.trim(),
                    requiredCapabilities: this.inferCapabilities(sentence),
                    estimatedEffort: Math.min(10, Math.max(1, sentence.length / 50)),
                    priority: index === 0 ? 10 : 5 - index
                });
                // Add sequential dependencies
                if (index > 0) {
                    dependencies.push({
                        from: `subtask-${index - 1}`,
                        to: `subtask-${index}`,
                        type: 'prerequisite'
                    });
                }
            });
        }
        return {
            subtasks,
            dependencies,
            estimatedComplexity: subtasks.reduce((sum, task) => sum + task.estimatedEffort, 0)
        };
    }
    inferCapabilities(text) {
        const capabilities = [];
        const lowerText = text.toLowerCase();
        // Simple keyword-based capability inference
        if (lowerText.includes('analyze') || lowerText.includes('analysis')) {
            capabilities.push('analysis');
        }
        if (lowerText.includes('research') || lowerText.includes('search')) {
            capabilities.push('research');
        }
        if (lowerText.includes('plan') || lowerText.includes('strategy')) {
            capabilities.push('planning');
        }
        if (lowerText.includes('implement') || lowerText.includes('code')) {
            capabilities.push('implementation');
        }
        return capabilities.length > 0 ? capabilities : ['general-reasoning'];
    }
    selectAgentsForCapabilities(capabilities) {
        // This would integrate with an agent registry in a full implementation
        const agents = ['sequential-thinking-primary'];
        capabilities.forEach(capability => {
            switch (capability) {
                case 'analysis':
                    agents.push('analysis-specialist');
                    break;
                case 'research':
                    agents.push('research-agent');
                    break;
                case 'planning':
                    agents.push('planning-coordinator');
                    break;
                case 'implementation':
                    agents.push('implementation-agent');
                    break;
            }
        });
        return [...new Set(agents)]; // Remove duplicates
    }
    estimateTokens(context) {
        let tokens = 0;
        // Estimate tokens for recent thoughts (rough approximation: 1 token per 4 characters)
        context.recentThoughts.forEach(thought => {
            tokens += Math.ceil(thought.length / 4);
        });
        // Add tokens for other context data
        tokens += Math.ceil((context.historicalSummary?.length || 0) / 4);
        tokens += context.dependencies.length * 5; // Rough estimate for dependency metadata
        return tokens;
    }
    generateMessageId() {
        return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    initializeFormatDetectors() {
        // Initialize format-specific parsers
        this.formatDetectors.set('json-rpc', new JsonRpcDetector());
        this.formatDetectors.set('mcp-direct', new McpDirectDetector());
        this.formatDetectors.set('agent-protocol', new AgentProtocolDetector());
        this.formatDetectors.set('custom', new CustomFormatDetector());
    }
    initializeValidators() {
        this.validators.push(new SecurityValidator(), new SchemaValidator(), new RateLimitValidator(), new ContentValidator());
    }
}
class JsonRpcDetector {
    async parse(message) {
        return {
            method: message.method,
            params: message.params,
            id: message.id
        };
    }
}
class McpDirectDetector {
    async parse(message) {
        return {
            type: message.type,
            params: message.params || message.arguments
        };
    }
}
class AgentProtocolDetector {
    async parse(message) {
        return {
            agentId: message.agentId,
            taskId: message.taskId,
            payload: message.payload,
            protocol: message.protocol
        };
    }
}
class CustomFormatDetector {
    async parse(message) {
        // Attempt to normalize custom formats to standard structure
        return {
            thought: message.thought || message.content || message.text,
            thoughtNumber: message.thoughtNumber || message.step || 1,
            totalThoughts: message.totalThoughts || message.totalSteps || 1,
            nextThoughtNeeded: message.nextThoughtNeeded ?? message.continue ?? true
        };
    }
}
class SecurityValidator {
    async validate(message) {
        const errors = [];
        const warnings = [];
        const securityFlags = [];
        // Check for potential security issues
        const content = JSON.stringify(message.content).toLowerCase();
        if (content.includes('script') || content.includes('eval')) {
            securityFlags.push({
                type: 'content',
                severity: 'high',
                message: 'Potentially dangerous script content detected'
            });
        }
        // Rate limiting check would go here
        // Authentication check would go here
        return { isValid: true, errors, warnings, securityFlags };
    }
}
class SchemaValidator {
    async validate(message) {
        const errors = [];
        const warnings = [];
        const securityFlags = [];
        // Validate required fields based on format
        if (message.format.type === 'json-rpc') {
            if (!message.content.method) {
                errors.push({
                    field: 'method',
                    message: 'Method is required for JSON-RPC messages',
                    code: 'MISSING_METHOD'
                });
            }
        }
        return { isValid: errors.length === 0, errors, warnings, securityFlags };
    }
}
class RateLimitValidator {
    requestCounts = new Map();
    rateLimit = 100; // requests per minute
    windowMs = 60000; // 1 minute
    async validate(message) {
        const errors = [];
        const warnings = [];
        const securityFlags = [];
        const sender = message.metadata.sender || 'anonymous';
        const now = Date.now();
        let senderData = this.requestCounts.get(sender);
        if (!senderData || now > senderData.resetTime) {
            senderData = { count: 0, resetTime: now + this.windowMs };
        }
        senderData.count++;
        this.requestCounts.set(sender, senderData);
        if (senderData.count > this.rateLimit) {
            securityFlags.push({
                type: 'rate_limit',
                severity: 'medium',
                message: `Rate limit exceeded for sender: ${sender}`
            });
        }
        return { isValid: true, errors, warnings, securityFlags };
    }
}
class ContentValidator {
    async validate(message) {
        const errors = [];
        const warnings = [];
        const securityFlags = [];
        // Validate content structure and content
        const content = message.content;
        if (content.thought && typeof content.thought !== 'string') {
            errors.push({
                field: 'thought',
                message: 'Thought must be a string',
                code: 'INVALID_TYPE'
            });
        }
        if (content.thoughtNumber && (!Number.isInteger(content.thoughtNumber) || content.thoughtNumber < 1)) {
            errors.push({
                field: 'thoughtNumber',
                message: 'Thought number must be a positive integer',
                code: 'INVALID_RANGE'
            });
        }
        return { isValid: errors.length === 0, errors, warnings, securityFlags };
    }
}
//# sourceMappingURL=messageProcessor.js.map