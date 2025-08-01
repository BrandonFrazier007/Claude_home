import { ThoughtManager, ThoughtInput } from '../src/thoughtManager';

describe('ThoughtManager', () => {
  let thoughtManager: ThoughtManager;

  beforeEach(() => {
    thoughtManager = new ThoughtManager();
  });

  describe('Session Management', () => {
    it('should create a new session when thoughtNumber is 1', async () => {
      const input: ThoughtInput = {
        thought: 'Starting to analyze the problem',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 5
      };

      const result = await thoughtManager.processThought(input);

      expect(result.sessionId).toBeDefined();
      expect(result.thoughtNumber).toBe(1);
      expect(result.totalThoughtsEstimate).toBe(5);
      expect(result.progress).toBe(20);
      expect(result.isComplete).toBe(false);
    });

    it('should throw error when thoughtNumber > 1 without active session', async () => {
      const input: ThoughtInput = {
        thought: 'Continuing analysis',
        nextThoughtNeeded: true,
        thoughtNumber: 2,
        totalThoughts: 5
      };

      await expect(thoughtManager.processThought(input)).rejects.toThrow(
        'No active session found. Start with thoughtNumber = 1'
      );
    });

    it('should continue existing session for subsequent thoughts', async () => {
      const input1: ThoughtInput = {
        thought: 'First thought',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 3
      };

      const result1 = await thoughtManager.processThought(input1);
      const sessionId = result1.sessionId;

      const input2: ThoughtInput = {
        thought: 'Second thought',
        nextThoughtNeeded: false,
        thoughtNumber: 2,
        totalThoughts: 3
      };

      const result2 = await thoughtManager.processThought(input2);

      expect(result2.sessionId).toBe(sessionId);
      expect(result2.isComplete).toBe(true);
      expect(result2.progress).toBe(67);
    });
  });

  describe('Revisions', () => {
    it('should handle thought revisions', async () => {
      // Start session
      await thoughtManager.processThought({
        thought: 'Initial thought',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 3
      });

      // Add second thought
      await thoughtManager.processThought({
        thought: 'Second thought',
        nextThoughtNeeded: true,
        thoughtNumber: 2,
        totalThoughts: 3
      });

      // Revise first thought
      const result = await thoughtManager.processThought({
        thought: 'Revised first thought',
        nextThoughtNeeded: false,
        thoughtNumber: 3,
        totalThoughts: 3,
        isRevision: true,
        revisesThought: 1
      });

      expect(result.message).toContain('revision of thought 1');
      expect(result.thoughtHistory.revisions).toBe(1);
      expect(result.isComplete).toBe(true);
    });
  });

  describe('Branching', () => {
    it('should support branching from main path', async () => {
      // Main path
      await thoughtManager.processThought({
        thought: 'Main thought 1',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 4
      });

      await thoughtManager.processThought({
        thought: 'Main thought 2',
        nextThoughtNeeded: true,
        thoughtNumber: 2,
        totalThoughts: 4
      });

      // Branch from thought 2
      const result = await thoughtManager.processThought({
        thought: 'Alternative approach',
        nextThoughtNeeded: true,
        thoughtNumber: 3,
        totalThoughts: 4,
        branchFromThought: 2,
        branchId: 'alt-1'
      });

      expect(result.currentBranch).toBe('alt-1');
      expect(result.message).toContain("on branch 'alt-1'");
      expect(result.message).toContain('branched from thought 2');
      expect(result.thoughtHistory.branches['alt-1']).toBe(1);
    });

    it('should maintain separate branch histories', async () => {
      // Setup main path
      await thoughtManager.processThought({
        thought: 'Main 1',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 6
      });

      // Create two branches
      await thoughtManager.processThought({
        thought: 'Branch A',
        nextThoughtNeeded: true,
        thoughtNumber: 2,
        totalThoughts: 6,
        branchFromThought: 1,
        branchId: 'branch-a'
      });

      await thoughtManager.processThought({
        thought: 'Branch B',
        nextThoughtNeeded: true,
        thoughtNumber: 3,
        totalThoughts: 6,
        branchFromThought: 1,
        branchId: 'branch-b'
      });

      // Continue on branch A
      const result = await thoughtManager.processThought({
        thought: 'Branch A continued',
        nextThoughtNeeded: false,
        thoughtNumber: 4,
        totalThoughts: 6,
        branchId: 'branch-a'
      });

      expect(result.thoughtHistory.main).toBe(1);
      expect(result.thoughtHistory.branches['branch-a']).toBe(2);
      expect(result.thoughtHistory.branches['branch-b']).toBe(1);
    });
  });

  describe('Progress Calculation', () => {
    it('should calculate progress correctly', async () => {
      const inputs: ThoughtInput[] = [
        { thought: 'T1', nextThoughtNeeded: true, thoughtNumber: 1, totalThoughts: 4 },
        { thought: 'T2', nextThoughtNeeded: true, thoughtNumber: 2, totalThoughts: 4 },
        { thought: 'T3', nextThoughtNeeded: true, thoughtNumber: 3, totalThoughts: 4 },
        { thought: 'T4', nextThoughtNeeded: false, thoughtNumber: 4, totalThoughts: 4 }
      ];

      const expectedProgress = [25, 50, 75, 100];

      for (let i = 0; i < inputs.length; i++) {
        const result = await thoughtManager.processThought(inputs[i]);
        expect(result.progress).toBe(expectedProgress[i]);
      }
    });

    it('should adjust total thoughts estimate dynamically', async () => {
      await thoughtManager.processThought({
        thought: 'T1',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 3
      });

      const result = await thoughtManager.processThought({
        thought: 'T2',
        nextThoughtNeeded: true,
        thoughtNumber: 2,
        totalThoughts: 5 // Increased estimate
      });

      expect(result.totalThoughtsEstimate).toBe(5);
      expect(result.progress).toBe(40); // 2/5 = 40%
    });
  });

  describe('Export and Import', () => {
    it('should export and import sessions', async () => {
      // Create a session with various thoughts
      await thoughtManager.processThought({
        thought: 'Main 1',
        nextThoughtNeeded: true,
        thoughtNumber: 1,
        totalThoughts: 3
      });

      const result = await thoughtManager.processThought({
        thought: 'Branch 1',
        nextThoughtNeeded: false,
        thoughtNumber: 2,
        totalThoughts: 3,
        branchId: 'test-branch'
      });

      const sessionId = result.sessionId;

      // Export session
      const exported = thoughtManager.exportSession(sessionId);
      expect(exported).toBeDefined();

      // Clear and import
      thoughtManager.clearSessions();
      expect(thoughtManager.getSession(sessionId)).toBeUndefined();

      const importedId = thoughtManager.importSession(exported!);
      expect(importedId).toBe(sessionId);

      const importedSession = thoughtManager.getSession(sessionId);
      expect(importedSession).toBeDefined();
      expect(importedSession!.thoughts.length).toBe(1);
      expect(importedSession!.branches.get('test-branch')?.length).toBe(1);
    });
  });

  describe('Input Validation', () => {
    it('should validate required fields', async () => {
      const invalidInputs = [
        { thought: '', nextThoughtNeeded: true, thoughtNumber: 1, totalThoughts: 3 },
        { thought: 'Valid', nextThoughtNeeded: 'invalid' as any, thoughtNumber: 1, totalThoughts: 3 },
        { thought: 'Valid', nextThoughtNeeded: true, thoughtNumber: 0, totalThoughts: 3 },
        { thought: 'Valid', nextThoughtNeeded: true, thoughtNumber: 1, totalThoughts: 0 }
      ];

      for (const input of invalidInputs) {
        await expect(thoughtManager.processThought(input)).rejects.toThrow();
      }
    });
  });
});