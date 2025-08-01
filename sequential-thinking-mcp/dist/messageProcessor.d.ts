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
export declare class EnhancedMessageProcessor {
    private contextCache;
    private formatDetectors;
    private validators;
    private contextManager;
    private maxContextTokens;
    constructor(contextManager: ContextManager);
    processComplexInteraction(rawMessage: any): Promise<ProcessedInteraction>;
    private detectFormat;
    private parseMessage;
    private extractMetadata;
    private validateMessage;
    private extractAndManageContext;
    private determineComplexity;
    private updateContext;
    private analyzeAndRoute;
    private decomposeTask;
    private inferCapabilities;
    private selectAgentsForCapabilities;
    private estimateTokens;
    private generateMessageId;
    private initializeFormatDetectors;
    private initializeValidators;
}
export interface ContextManager {
    summarizeAndTruncate(context: ThinkingContext): Promise<ThinkingContext>;
}
//# sourceMappingURL=messageProcessor.d.ts.map