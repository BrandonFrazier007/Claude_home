export class ContextManager {
    maxContextTokens;
    compressionThreshold;
    summaryCache = new Map();
    constructor(maxTokens = 8000, compressionThreshold = 0.7) {
        this.maxContextTokens = maxTokens;
        this.compressionThreshold = compressionThreshold;
    }
    async summarizeAndTruncate(context) {
        const compressionResult = await this.compressContext(context);
        if (compressionResult.compressionRatio < this.compressionThreshold) {
            // If compression wasn't effective enough, do more aggressive truncation
            return await this.aggressiveTruncation(compressionResult.compressedContext);
        }
        return compressionResult.compressedContext;
    }
    async compressContext(context) {
        const originalTokens = context.contextTokens;
        // 1. Summarize historical thoughts
        const historicalSummary = await this.summarizeThoughts(context.recentThoughts);
        // 2. Keep only most recent and important thoughts
        const importantThoughts = await this.selectImportantThoughts(context.recentThoughts);
        // 3. Compress dependencies and capabilities
        const compressedDependencies = this.compressDependencies(context.dependencies);
        const compressedCapabilities = this.compressCapabilities(context.requiredCapabilities);
        const compressedContext = {
            ...context,
            historicalSummary,
            recentThoughts: importantThoughts,
            dependencies: compressedDependencies,
            requiredCapabilities: compressedCapabilities,
            contextTokens: this.estimateTokens({
                ...context,
                historicalSummary,
                recentThoughts: importantThoughts,
                dependencies: compressedDependencies,
                requiredCapabilities: compressedCapabilities
            })
        };
        const compressionRatio = compressedContext.contextTokens / originalTokens;
        return {
            compressedContext,
            compressionRatio,
            preservedElements: [
                'current session info',
                'recent thoughts',
                'key dependencies'
            ],
            summarizedElements: [
                'historical thoughts',
                'redundant dependencies',
                'derived capabilities'
            ]
        };
    }
    async summarizeThoughts(thoughts) {
        if (thoughts.length === 0) {
            return '';
        }
        // Create a structured summary of the thinking process
        const keyThemes = this.extractKeyThemes(thoughts);
        const progressMarkers = this.identifyProgressMarkers(thoughts);
        const insights = this.extractInsights(thoughts);
        const summary = {
            keyThemes: keyThemes.slice(0, 3), // Keep top 3 themes
            progressMarkers: progressMarkers.slice(0, 2), // Keep top 2 progress points
            insights: insights.slice(0, 3) // Keep top 3 insights
        };
        return this.formatSummary(summary);
    }
    extractKeyThemes(thoughts) {
        const themes = new Map();
        thoughts.forEach(thought => {
            // Simple keyword extraction for themes
            const words = thought.toLowerCase()
                .split(/\W+/)
                .filter(word => word.length > 3)
                .filter(word => !this.isStopWord(word));
            words.forEach(word => {
                themes.set(word, (themes.get(word) || 0) + 1);
            });
        });
        // Return top themes sorted by frequency
        return Array.from(themes.entries())
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([theme]) => theme);
    }
    identifyProgressMarkers(thoughts) {
        const progressIndicators = [
            'therefore', 'however', 'consequently', 'furthermore',
            'in conclusion', 'next step', 'moving forward', 'building on'
        ];
        const markers = [];
        thoughts.forEach((thought, index) => {
            const lowerThought = thought.toLowerCase();
            progressIndicators.forEach(indicator => {
                if (lowerThought.includes(indicator)) {
                    const snippet = this.extractSnippet(thought, indicator, 50);
                    markers.push(`Step ${index + 1}: ${snippet}`);
                }
            });
        });
        return markers;
    }
    extractInsights(thoughts) {
        const insightIndicators = [
            'realize', 'understand', 'insight', 'key point',
            'important', 'crucial', 'significant', 'breakthrough'
        ];
        const insights = [];
        thoughts.forEach((thought, index) => {
            const lowerThought = thought.toLowerCase();
            insightIndicators.forEach(indicator => {
                if (lowerThought.includes(indicator)) {
                    const snippet = this.extractSnippet(thought, indicator, 60);
                    insights.push(snippet);
                }
            });
        });
        return insights;
    }
    extractSnippet(text, keyword, maxLength) {
        const lowerText = text.toLowerCase();
        const keywordIndex = lowerText.indexOf(keyword.toLowerCase());
        if (keywordIndex === -1) {
            return text.substring(0, maxLength) + (text.length > maxLength ? '...' : '');
        }
        const start = Math.max(0, keywordIndex - 20);
        const end = Math.min(text.length, keywordIndex + maxLength);
        let snippet = text.substring(start, end);
        if (start > 0)
            snippet = '...' + snippet;
        if (end < text.length)
            snippet = snippet + '...';
        return snippet;
    }
    formatSummary(summary) {
        const parts = [];
        if (summary.keyThemes.length > 0) {
            parts.push(`Key themes: ${summary.keyThemes.join(', ')}`);
        }
        if (summary.progressMarkers.length > 0) {
            parts.push(`Progress: ${summary.progressMarkers.join('; ')}`);
        }
        if (summary.insights.length > 0) {
            parts.push(`Insights: ${summary.insights.join('; ')}`);
        }
        return parts.join(' | ');
    }
    async selectImportantThoughts(thoughts) {
        if (thoughts.length <= 3) {
            return thoughts; // Keep all if few thoughts
        }
        // Score thoughts by importance
        const scoredThoughts = thoughts.map((thought, index) => ({
            thought,
            index,
            score: this.scoreThoughtImportance(thought, index, thoughts.length)
        }));
        // Sort by score and keep top thoughts
        return scoredThoughts
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .sort((a, b) => a.index - b.index) // Restore original order
            .map(item => item.thought);
    }
    scoreThoughtImportance(thought, index, totalThoughts) {
        let score = 0;
        // Recent thoughts are more important
        const recencyBonus = (totalThoughts - index) / totalThoughts;
        score += recencyBonus * 10;
        // Longer thoughts might be more detailed/important
        const lengthBonus = Math.min(thought.length / 200, 1);
        score += lengthBonus * 5;
        // Thoughts with conclusion indicators are important
        const conclusionWords = ['therefore', 'conclude', 'result', 'final', 'summary'];
        const hasConclusion = conclusionWords.some(word => thought.toLowerCase().includes(word));
        if (hasConclusion)
            score += 15;
        // Thoughts with questions might indicate ongoing reasoning
        if (thought.includes('?'))
            score += 8;
        // Thoughts with numbers/data might be important
        if (/\d/.test(thought))
            score += 3;
        return score;
    }
    compressDependencies(dependencies) {
        // Remove duplicate dependencies
        const uniqueDeps = [...new Set(dependencies)];
        // Keep only the most recent and important dependencies
        return uniqueDeps.slice(-5); // Keep last 5 dependencies
    }
    compressCapabilities(capabilities) {
        // Remove duplicate capabilities and normalize
        const uniqueCaps = [...new Set(capabilities)];
        // Group similar capabilities
        const normalized = this.normalizeCapabilities(uniqueCaps);
        return normalized;
    }
    normalizeCapabilities(capabilities) {
        const capabilityGroups = new Map([
            ['analysis', ['analyze', 'analysis', 'analytical', 'examine']],
            ['research', ['research', 'search', 'investigate', 'explore']],
            ['planning', ['plan', 'planning', 'strategy', 'organize']],
            ['implementation', ['implement', 'code', 'build', 'create', 'develop']],
            ['reasoning', ['reason', 'think', 'logic', 'deduce', 'infer']]
        ]);
        const normalizedCaps = new Set();
        capabilities.forEach(cap => {
            const lowerCap = cap.toLowerCase();
            let grouped = false;
            for (const [group, keywords] of capabilityGroups) {
                if (keywords.some(keyword => lowerCap.includes(keyword))) {
                    normalizedCaps.add(group);
                    grouped = true;
                    break;
                }
            }
            if (!grouped) {
                normalizedCaps.add(cap); // Keep original if no group match
            }
        });
        return Array.from(normalizedCaps);
    }
    async aggressiveTruncation(context) {
        // More aggressive compression when normal compression isn't enough
        const truncatedContext = {
            ...context,
            historicalSummary: this.truncateText(context.historicalSummary || '', 200),
            recentThoughts: context.recentThoughts.slice(-2), // Keep only 2 most recent
            dependencies: context.dependencies.slice(-3), // Keep only 3 most recent
            requiredCapabilities: context.requiredCapabilities.slice(0, 3) // Keep only 3 most important
        };
        truncatedContext.contextTokens = this.estimateTokens(truncatedContext);
        return truncatedContext;
    }
    truncateText(text, maxLength) {
        if (text.length <= maxLength) {
            return text;
        }
        // Try to truncate at sentence boundary
        const truncated = text.substring(0, maxLength);
        const lastSentence = truncated.lastIndexOf('.');
        if (lastSentence > maxLength * 0.7) {
            return text.substring(0, lastSentence + 1);
        }
        return truncated + '...';
    }
    isStopWord(word) {
        const stopWords = new Set([
            'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
            'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
            'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
            'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they'
        ]);
        return stopWords.has(word.toLowerCase());
    }
    estimateTokens(context) {
        let tokens = 0;
        // Estimate tokens for recent thoughts (rough approximation: 1 token per 4 characters)
        context.recentThoughts.forEach(thought => {
            tokens += Math.ceil(thought.length / 4);
        });
        // Add tokens for historical summary
        tokens += Math.ceil((context.historicalSummary?.length || 0) / 4);
        // Add tokens for dependencies and capabilities
        tokens += context.dependencies.length * 5;
        tokens += context.requiredCapabilities.length * 3;
        // Add base context overhead
        tokens += 50;
        return tokens;
    }
    // Public utility methods
    getCompressionStats(originalContext, compressedContext) {
        const originalTokens = originalContext.contextTokens;
        const compressedTokens = compressedContext.contextTokens;
        const compressionRatio = compressedTokens / originalTokens;
        const spaceSaved = originalTokens - compressedTokens;
        return {
            originalTokens,
            compressedTokens,
            compressionRatio,
            spaceSaved
        };
    }
    async previewCompression(context) {
        const summary = await this.generateContextSummary(context);
        const compressionResult = await this.compressContext(context);
        return {
            summary,
            estimatedTokenSavings: context.contextTokens - compressionResult.compressedContext.contextTokens,
            preservedElements: compressionResult.preservedElements
        };
    }
    async generateContextSummary(context) {
        const cached = this.summaryCache.get(context.sessionId);
        if (cached) {
            return cached;
        }
        const keyInsights = this.extractInsights(context.recentThoughts);
        const completedPhases = this.identifyProgressMarkers(context.recentThoughts);
        const keyThemes = this.extractKeyThemes(context.recentThoughts);
        // For open questions, look for question marks and uncertainty indicators
        const openQuestions = context.recentThoughts
            .filter(thought => thought.includes('?') || thought.toLowerCase().includes('unclear'))
            .map(thought => this.extractSnippet(thought, '?', 60))
            .slice(0, 3);
        const summary = {
            keyInsights: keyInsights.slice(0, 3),
            completedPhases: completedPhases.slice(0, 3),
            importantDecisions: keyThemes.slice(0, 3), // Using themes as proxy for decisions
            openQuestions
        };
        this.summaryCache.set(context.sessionId, summary);
        return summary;
    }
    clearCache() {
        this.summaryCache.clear();
    }
    updateMaxTokens(maxTokens) {
        this.maxContextTokens = maxTokens;
    }
}
//# sourceMappingURL=contextManager.js.map