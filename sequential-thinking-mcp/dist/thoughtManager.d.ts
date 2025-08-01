export interface ThoughtInput {
    thought: string;
    nextThoughtNeeded: boolean;
    thoughtNumber: number;
    totalThoughts: number;
    isRevision?: boolean;
    revisesThought?: number;
    branchFromThought?: number;
    branchId?: string;
}
export interface Thought {
    id: string;
    sessionId: string;
    thoughtNumber: number;
    content: string;
    timestamp: Date;
    isRevision: boolean;
    revisesThought?: number;
    branchFromThought?: number;
    branchId?: string;
    nextThoughtNeeded: boolean;
}
export interface Session {
    id: string;
    startTime: Date;
    lastUpdateTime: Date;
    thoughts: Thought[];
    branches: Map<string, Thought[]>;
    totalThoughtsEstimate: number;
    isComplete: boolean;
}
export interface ThoughtProcessResult {
    sessionId: string;
    thoughtId: string;
    thoughtNumber: number;
    totalThoughtsEstimate: number;
    progress: number;
    isComplete: boolean;
    currentBranch?: string;
    thoughtHistory: {
        main: number;
        branches: {
            [key: string]: number;
        };
        revisions: number;
    };
    message: string;
}
export declare class ThoughtManager {
    private sessions;
    private currentSessionId;
    constructor();
    processThought(input: ThoughtInput): Promise<ThoughtProcessResult>;
    private getCurrentOrCreateSession;
    private markThoughtAsRevised;
    private calculateProgress;
    private getTotalThoughtCount;
    private getThoughtHistory;
    private generateMessage;
    private generateId;
    getSession(sessionId: string): Session | undefined;
    getAllSessions(): Session[];
    clearSessions(): void;
    exportSession(sessionId: string): string | null;
    importSession(jsonData: string): string;
}
//# sourceMappingURL=thoughtManager.d.ts.map