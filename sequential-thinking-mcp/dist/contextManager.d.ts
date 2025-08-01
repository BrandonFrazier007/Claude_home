import { ThinkingContext } from './messageProcessor.js';
export interface ContextSummary {
    keyInsights: string[];
    completedPhases: string[];
    importantDecisions: string[];
    openQuestions: string[];
}
export interface ContextCompressionResult {
    compressedContext: ThinkingContext;
    compressionRatio: number;
    preservedElements: string[];
    summarizedElements: string[];
}
export declare class ContextManager {
    private maxContextTokens;
    private compressionThreshold;
    private summaryCache;
    constructor(maxTokens?: number, compressionThreshold?: number);
    summarizeAndTruncate(context: ThinkingContext): Promise<ThinkingContext>;
    private compressContext;
    private summarizeThoughts;
    private extractKeyThemes;
    private identifyProgressMarkers;
    private extractInsights;
    private extractSnippet;
    private formatSummary;
    private selectImportantThoughts;
    private scoreThoughtImportance;
    private compressDependencies;
    private compressCapabilities;
    private normalizeCapabilities;
    private aggressiveTruncation;
    private truncateText;
    private isStopWord;
    private estimateTokens;
    getCompressionStats(originalContext: ThinkingContext, compressedContext: ThinkingContext): {
        originalTokens: number;
        compressedTokens: number;
        compressionRatio: number;
        spaceSaved: number;
    };
    previewCompression(context: ThinkingContext): Promise<{
        summary: ContextSummary;
        estimatedTokenSavings: number;
        preservedElements: string[];
    }>;
    private generateContextSummary;
    clearCache(): void;
    updateMaxTokens(maxTokens: number): void;
}
//# sourceMappingURL=contextManager.d.ts.map