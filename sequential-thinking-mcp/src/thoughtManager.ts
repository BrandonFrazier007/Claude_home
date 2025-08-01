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
    branches: { [key: string]: number };
    revisions: number;
  };
  message: string;
}

export class ThoughtManager {
  private sessions: Map<string, Session> = new Map();
  private currentSessionId: string | null = null;

  constructor() {}

  public async processThought(input: ThoughtInput): Promise<ThoughtProcessResult> {
    // Validate input
    if (!input.thought || typeof input.thought !== "string" || input.thought.trim() === "") {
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

    // Get or create session
    const session = this.getCurrentOrCreateSession(input);
    
    // Update total thoughts estimate
    session.totalThoughtsEstimate = Math.max(session.totalThoughtsEstimate, input.totalThoughts);
    
    // Create thought
    const thought: Thought = {
      id: this.generateId(),
      sessionId: session.id,
      thoughtNumber: input.thoughtNumber,
      content: input.thought,
      timestamp: new Date(),
      isRevision: input.isRevision || false,
      revisesThought: input.revisesThought,
      branchFromThought: input.branchFromThought,
      branchId: input.branchId,
      nextThoughtNeeded: input.nextThoughtNeeded
    };

    // Add thought to appropriate collection
    if (input.branchId) {
      if (!session.branches.has(input.branchId)) {
        session.branches.set(input.branchId, []);
      }
      session.branches.get(input.branchId)!.push(thought);
    } else {
      session.thoughts.push(thought);
    }

    // Mark revised thoughts
    if (input.isRevision && input.revisesThought) {
      this.markThoughtAsRevised(session, input.revisesThought, input.branchId);
    }

    // Update session
    session.lastUpdateTime = new Date();
    session.isComplete = !input.nextThoughtNeeded;

    // Calculate progress
    const progress = this.calculateProgress(session);

    // Generate summary
    const thoughtHistory = this.getThoughtHistory(session);
    
    return {
      sessionId: session.id,
      thoughtId: thought.id,
      thoughtNumber: input.thoughtNumber,
      totalThoughtsEstimate: session.totalThoughtsEstimate,
      progress,
      isComplete: session.isComplete,
      currentBranch: input.branchId,
      thoughtHistory,
      message: this.generateMessage(thought, session, progress)
    };
  }

  private getCurrentOrCreateSession(input: ThoughtInput): Session {
    // If starting a new sequence (thoughtNumber === 1), create new session
    if (input.thoughtNumber === 1) {
      const session: Session = {
        id: this.generateId(),
        startTime: new Date(),
        lastUpdateTime: new Date(),
        thoughts: [],
        branches: new Map(),
        totalThoughtsEstimate: input.totalThoughts,
        isComplete: false
      };
      this.sessions.set(session.id, session);
      this.currentSessionId = session.id;
      return session;
    }

    // Otherwise, use current session
    if (!this.currentSessionId || !this.sessions.has(this.currentSessionId)) {
      throw new Error("No active session found. Start with thoughtNumber = 1");
    }

    return this.sessions.get(this.currentSessionId)!;
  }

  private markThoughtAsRevised(session: Session, thoughtNumber: number, branchId?: string): void {
    // This method is no longer needed - we track revisions differently
  }

  private calculateProgress(session: Session): number {
    const totalThoughts = this.getTotalThoughtCount(session);
    return Math.min(100, Math.round((totalThoughts / session.totalThoughtsEstimate) * 100));
  }

  private getTotalThoughtCount(session: Session): number {
    let count = session.thoughts.length;
    for (const branch of session.branches.values()) {
      count += branch.length;
    }
    return count;
  }

  private getThoughtHistory(session: Session): ThoughtProcessResult["thoughtHistory"] {
    const branches: { [key: string]: number } = {};
    for (const [branchId, thoughts] of session.branches) {
      branches[branchId] = thoughts.length;
    }

    let revisions = 0;
    
    // Count revisions in main thoughts
    for (const thought of session.thoughts) {
      if (thought.isRevision && thought.revisesThought) {
        revisions++;
      }
    }
    
    // Count revisions in branches
    for (const branchThoughts of session.branches.values()) {
      for (const thought of branchThoughts) {
        if (thought.isRevision && thought.revisesThought) {
          revisions++;
        }
      }
    }

    return {
      main: session.thoughts.length,
      branches,
      revisions
    };
  }

  private generateMessage(thought: Thought, session: Session, progress: number): string {
    let message = `Thought ${thought.thoughtNumber} processed`;
    
    if (thought.isRevision) {
      message += ` (revision of thought ${thought.revisesThought})`;
    }
    
    if (thought.branchId) {
      message += ` on branch '${thought.branchId}'`;
      if (thought.branchFromThought) {
        message += ` (branched from thought ${thought.branchFromThought})`;
      }
    }
    
    message += `. Progress: ${progress}%`;
    
    if (session.isComplete) {
      message += ". Thinking process complete.";
    }
    
    return message;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public utility methods

  public getSession(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  public getAllSessions(): Session[] {
    return Array.from(this.sessions.values());
  }

  public clearSessions(): void {
    this.sessions.clear();
    this.currentSessionId = null;
  }

  public exportSession(sessionId: string): string | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    const exportData = {
      session: {
        id: session.id,
        startTime: session.startTime,
        lastUpdateTime: session.lastUpdateTime,
        totalThoughtsEstimate: session.totalThoughtsEstimate,
        isComplete: session.isComplete
      },
      thoughts: session.thoughts,
      branches: Object.fromEntries(session.branches)
    };

    return JSON.stringify(exportData, null, 2);
  }

  public importSession(jsonData: string): string {
    try {
      const data = JSON.parse(jsonData);
      const session: Session = {
        id: data.session.id,
        startTime: new Date(data.session.startTime),
        lastUpdateTime: new Date(data.session.lastUpdateTime),
        thoughts: data.thoughts.map((t: any) => ({
          ...t,
          timestamp: new Date(t.timestamp)
        })),
        branches: new Map(Object.entries(data.branches).map(([k, v]: [string, any]) => [
          k,
          v.map((t: any) => ({
            ...t,
            timestamp: new Date(t.timestamp)
          }))
        ])),
        totalThoughtsEstimate: data.session.totalThoughtsEstimate,
        isComplete: data.session.isComplete
      };

      this.sessions.set(session.id, session);
      return session.id;
    } catch (error) {
      throw new Error(`Failed to import session: ${error}`);
    }
  }
}