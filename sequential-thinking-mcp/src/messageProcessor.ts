export interface MessageFormat {
  type: 'json-rpc' | 'mcp-direct' | 'agent-protocol' | 'custom';
  version?: string;
  encoding?: string;
}

export interface ParsedMessage {
  id: string;
  format: MessageFormat;
  content: any;
  metadata: MessageMetadata;
  context?: ThinkingContext;
}

export interface MessageMetadata {
  timestamp: Date;
  sender?: string;
  sessionId?: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  capabilities?: string[];
  dependencies?: string[];
}

export interface ThinkingContext {
  sessionId: string;
  currentThought: number;
  estimatedTotal: number;
  taskComplexity: 'simple' | 'complex' | 'multi-phase';
  historicalSummary?: string;
  recentThoughts: string[];
  dependencies: string[];
  requiredCapabilities: string[];
  contextTokens: number;
}

export interface ProcessedInteraction {
  message: ParsedMessage;
  routingDecision: RoutingDecision;
  context: ThinkingContext;
  validation: ValidationResult;
}

export interface RoutingDecision {
  targetAgents: string[];
  coordinationType: 'sequential' | 'parallel' | 'hybrid';
  decomposition?: TaskDecomposition;
}

export interface TaskDecomposition {
  subtasks: SubTask[];
  dependencies: TaskDependency[];
  estimatedComplexity: number;
}

export interface SubTask {
  id: string;
  description: string;
  requiredCapabilities: string[];
  estimatedEffort: number;
  priority: number;
}

export interface TaskDependency {
  from: string;
  to: string;
  type: 'prerequisite' | 'data' | 'validation';
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: string[];
  securityFlags: SecurityFlag[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface SecurityFlag {
  type: 'authentication' | 'authorization' | 'rate_limit' | 'content';
  severity: 'low' | 'medium' | 'high';
  message: string;
}

export class EnhancedMessageProcessor {
  private contextCache: Map<string, ThinkingContext> = new Map();
  private formatDetectors: Map<string, FormatDetector> = new Map();
  private validators: MessageValidator[] = [];
  private contextManager: ContextManager;
  private maxContextTokens = 8000;

  constructor(contextManager: ContextManager) {
    this.contextManager = contextManager;
    this.initializeFormatDetectors();
    this.initializeValidators();
  }

  async processComplexInteraction(rawMessage: any): Promise<ProcessedInteraction> {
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

  private async detectFormat(message: any): Promise<MessageFormat> {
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

  private async parseMessage(rawMessage: any, format: MessageFormat): Promise<ParsedMessage> {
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

  private extractMetadata(rawMessage: any, format: MessageFormat): MessageMetadata {
    const timestamp = new Date();
    let priority: MessageMetadata['priority'] = 'normal';
    
    // Extract priority from message
    if (rawMessage.priority) {
      priority = rawMessage.priority;
    } else if (rawMessage.params?.priority) {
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

  private async validateMessage(message: ParsedMessage): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const securityFlags: SecurityFlag[] = [];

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

  private async extractAndManageContext(message: ParsedMessage): Promise<ThinkingContext> {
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

  private determineComplexity(message: ParsedMessage): ThinkingContext['taskComplexity'] {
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

  private async updateContext(context: ThinkingContext, message: ParsedMessage): Promise<ThinkingContext> {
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

  private async analyzeAndRoute(message: ParsedMessage, context: ThinkingContext): Promise<RoutingDecision> {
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

  private async decomposeTask(message: ParsedMessage, context: ThinkingContext): Promise<TaskDecomposition> {
    const subtasks: SubTask[] = [];
    const dependencies: TaskDependency[] = [];

    // Analyze thought content for decomposition opportunities
    const thought = message.content.thought;
    if (thought) {
      // Simple heuristic decomposition based on content analysis
      const sentences = thought.split(/[.!?]+/).filter((s: string) => s.trim().length > 0);
      
      sentences.forEach((sentence: string, index: number) => {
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

  private inferCapabilities(text: string): string[] {
    const capabilities: string[] = [];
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

  private selectAgentsForCapabilities(capabilities: string[]): string[] {
    // This would integrate with an agent registry in a full implementation
    const agents: string[] = ['sequential-thinking-primary'];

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

  private estimateTokens(context: ThinkingContext): number {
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

  private generateMessageId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private initializeFormatDetectors(): void {
    // Initialize format-specific parsers
    this.formatDetectors.set('json-rpc', new JsonRpcDetector());
    this.formatDetectors.set('mcp-direct', new McpDirectDetector());
    this.formatDetectors.set('agent-protocol', new AgentProtocolDetector());
    this.formatDetectors.set('custom', new CustomFormatDetector());
  }

  private initializeValidators(): void {
    this.validators.push(
      new SecurityValidator(),
      new SchemaValidator(),
      new RateLimitValidator(),
      new ContentValidator()
    );
  }
}

// Format detector interfaces and implementations
interface FormatDetector {
  parse(message: any): Promise<any>;
}

class JsonRpcDetector implements FormatDetector {
  async parse(message: any): Promise<any> {
    return {
      method: message.method,
      params: message.params,
      id: message.id
    };
  }
}

class McpDirectDetector implements FormatDetector {
  async parse(message: any): Promise<any> {
    return {
      type: message.type,
      params: message.params || message.arguments
    };
  }
}

class AgentProtocolDetector implements FormatDetector {
  async parse(message: any): Promise<any> {
    return {
      agentId: message.agentId,
      taskId: message.taskId,
      payload: message.payload,
      protocol: message.protocol
    };
  }
}

class CustomFormatDetector implements FormatDetector {
  async parse(message: any): Promise<any> {
    // Attempt to normalize custom formats to standard structure
    return {
      thought: message.thought || message.content || message.text,
      thoughtNumber: message.thoughtNumber || message.step || 1,
      totalThoughts: message.totalThoughts || message.totalSteps || 1,
      nextThoughtNeeded: message.nextThoughtNeeded ?? message.continue ?? true
    };
  }
}

// Validator interfaces and implementations
interface MessageValidator {
  validate(message: ParsedMessage): Promise<ValidationResult>;
}

class SecurityValidator implements MessageValidator {
  async validate(message: ParsedMessage): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const securityFlags: SecurityFlag[] = [];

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

class SchemaValidator implements MessageValidator {
  async validate(message: ParsedMessage): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const securityFlags: SecurityFlag[] = [];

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

class RateLimitValidator implements MessageValidator {
  private requestCounts: Map<string, { count: number; resetTime: number }> = new Map();
  private rateLimit = 100; // requests per minute
  private windowMs = 60000; // 1 minute

  async validate(message: ParsedMessage): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const securityFlags: SecurityFlag[] = [];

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

class ContentValidator implements MessageValidator {
  async validate(message: ParsedMessage): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const securityFlags: SecurityFlag[] = [];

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

// Context manager interface
export interface ContextManager {
  summarizeAndTruncate(context: ThinkingContext): Promise<ThinkingContext>;
}