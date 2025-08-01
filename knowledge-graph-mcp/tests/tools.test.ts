/**
 * Test suite for MCP tools functionality
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AtomicStorage } from '../src/storage/atomicStorage.js';
import { SearchIndexManager } from '../src/storage/searchIndex.js';
import { KnowledgeGraphTools } from '../src/tools/knowledgeGraphTools.js';
import { ValidationError, NotFoundError, ConflictError } from '../src/models/types.js';

describe('KnowledgeGraphTools', () => {
  let storage: AtomicStorage;
  let searchIndex: SearchIndexManager;
  let tools: KnowledgeGraphTools;
  let testDataDir: string;

  beforeEach(async () => {
    testDataDir = path.join(process.cwd(), 'test-data', `test-${Date.now()}`);
    storage = new AtomicStorage(testDataDir);
    await storage.initialize();
    
    searchIndex = new SearchIndexManager();
    tools = new KnowledgeGraphTools(storage, searchIndex);
  });

  afterEach(async () => {
    try {
      await fs.rm(testDataDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('create_entities', () => {
    it('should create single entity successfully', async () => {
      const result = await tools.createEntities({
        entities: [{
          name: 'John Doe',
          entityType: 'person',
          observations: ['He is a software engineer'],
          metadata: { department: 'engineering' }
        }]
      });

      expect(result.entities).toHaveLength(1);
      expect(result.entities[0].name).toBe('John Doe');
      expect(result.entities[0].entityType).toBe('person');
      expect(result.entities[0].observations).toHaveLength(1);
      expect(result.entities[0].metadata.department).toBe('engineering');
    });

    it('should create multiple entities successfully', async () => {
      const result = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Acme Corp', entityType: 'organization' }
        ]
      });

      expect(result.entities).toHaveLength(2);
      expect(result.entities.map(e => e.name)).toEqual(['John Doe', 'Acme Corp']);
    });

    it('should reject invalid entity data', async () => {
      await expect(tools.createEntities({
        entities: [{ name: '', entityType: 'person' }]
      })).rejects.toThrow(ValidationError);
    });

    it('should reject duplicate entities', async () => {
      await tools.createEntities({
        entities: [{ name: 'John Doe', entityType: 'person' }]
      });

      await expect(tools.createEntities({
        entities: [{ name: 'John Doe', entityType: 'person' }]
      })).rejects.toThrow(ConflictError);
    });

    it('should validate entity names for invalid characters', async () => {
      await expect(tools.createEntities({
        entities: [{ name: 'John<script>', entityType: 'person' }]
      })).rejects.toThrow(ValidationError);
    });
  });

  describe('create_relations', () => {
    let entityId1: string;
    let entityId2: string;

    beforeEach(async () => {
      const entities = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Acme Corp', entityType: 'organization' }
        ]
      });
      entityId1 = entities.entities[0].id;
      entityId2 = entities.entities[1].id;
    });

    it('should create relation successfully', async () => {
      const result = await tools.createRelations({
        relations: [{
          from: entityId1,
          to: entityId2,
          relationType: 'works_at',
          strength: 0.9,
          bidirectional: false
        }]
      });

      expect(result.relations).toHaveLength(1);
      expect(result.relations[0].from).toBe(entityId1);
      expect(result.relations[0].to).toBe(entityId2);
      expect(result.relations[0].relationType).toBe('works_at');
      expect(result.relations[0].strength).toBe(0.9);
    });

    it('should reject relations with non-existent entities', async () => {
      await expect(tools.createRelations({
        relations: [{
          from: 'non-existent-id',
          to: entityId2,
          relationType: 'works_at'
        }]
      })).rejects.toThrow(NotFoundError);
    });

    it('should reject self-referencing relations', async () => {
      await expect(tools.createRelations({
        relations: [{
          from: entityId1,
          to: entityId1,
          relationType: 'self_reference'
        }]
      })).rejects.toThrow(ValidationError);
    });

    it('should reject duplicate relations', async () => {
      await tools.createRelations({
        relations: [{
          from: entityId1,
          to: entityId2,
          relationType: 'works_at'
        }]
      });

      await expect(tools.createRelations({
        relations: [{
          from: entityId1,
          to: entityId2,
          relationType: 'works_at'
        }]
      })).rejects.toThrow(ConflictError);
    });
  });

  describe('add_observations', () => {
    let entityId: string;

    beforeEach(async () => {
      const entities = await tools.createEntities({
        entities: [{ name: 'John Doe', entityType: 'person' }]
      });
      entityId = entities.entities[0].id;
    });

    it('should add observation successfully', async () => {
      const result = await tools.addObservations({
        observations: [{
          entityId,
          content: 'John is a talented software engineer with 5 years of experience',
          source: 'HR Records',
          confidence: 0.95,
          tags: ['software', 'engineering', 'experience']
        }]
      });

      expect(result.observations).toHaveLength(1);
      expect(result.observations[0].content).toContain('software engineer');
      expect(result.observations[0].confidence).toBe(0.95);
      expect(result.observations[0].tags).toEqual(['software', 'engineering', 'experience']);
    });

    it('should reject observations for non-existent entities', async () => {
      await expect(tools.addObservations({
        observations: [{
          entityId: 'non-existent-id',
          content: 'Some observation'
        }]
      })).rejects.toThrow(NotFoundError);
    });

    it('should reject observations with potentially unsafe content', async () => {
      await expect(tools.addObservations({
        observations: [{
          entityId,
          content: '<script>alert("xss")</script>'
        }]
      })).rejects.toThrow(ValidationError);
    });

    it('should reject observations that are too short', async () => {
      await expect(tools.addObservations({
        observations: [{
          entityId,
          content: 'Hi'
        }]
      })).rejects.toThrow(ValidationError);
    });
  });

  describe('delete_entities', () => {
    let entityId1: string;
    let entityId2: string;
    let relationId: string;

    beforeEach(async () => {
      const entities = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Acme Corp', entityType: 'organization' }
        ]
      });
      entityId1 = entities.entities[0].id;
      entityId2 = entities.entities[1].id;

      const relations = await tools.createRelations({
        relations: [{
          from: entityId1,
          to: entityId2,
          relationType: 'works_at'
        }]
      });
      relationId = relations.relations[0].id;
    });

    it('should delete entity without cascade', async () => {
      // First delete the relation
      await tools.deleteRelations({ relationIds: [relationId] });
      
      const result = await tools.deleteEntities({
        entityIds: [entityId1],
        cascadeDelete: false
      });

      expect(result.deletedCount).toBe(1);
    });

    it('should delete entity with cascade', async () => {
      const result = await tools.deleteEntities({
        entityIds: [entityId1],
        cascadeDelete: true
      });

      expect(result.deletedCount).toBe(1);
      
      // Verify relations are also deleted
      const graphData = await tools.readGraph();
      expect(graphData.relations).toHaveLength(0);
    });

    it('should reject deletion without cascade when relations exist', async () => {
      await expect(tools.deleteEntities({
        entityIds: [entityId1],
        cascadeDelete: false
      })).rejects.toThrow(ConflictError);
    });

    it('should reject deletion of non-existent entity', async () => {
      await expect(tools.deleteEntities({
        entityIds: ['non-existent-id']
      })).rejects.toThrow(NotFoundError);
    });
  });

  describe('search_nodes', () => {
    beforeEach(async () => {
      // Create test data
      const entities = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Jane Smith', entityType: 'person' },
          { name: 'Acme Corporation', entityType: 'organization' }
        ]
      });

      await tools.createRelations({
        relations: [{
          from: entities.entities[0].id,
          to: entities.entities[2].id,
          relationType: 'works_at'
        }]
      });

      await tools.addObservations({
        observations: [{
          entityId: entities.entities[0].id,
          content: 'John is a software engineer specializing in TypeScript'
        }]
      });
    });

    it('should search entities by name', async () => {
      const result = await tools.searchNodes({
        query: 'john',
        searchType: 'entity'
      });

      expect(result.entities).toHaveLength(1);
      expect(result.entities![0].name).toBe('John Doe');
    });

    it('should search all node types', async () => {
      const result = await tools.searchNodes({
        query: 'works',
        searchType: 'all'
      });

      expect(result.relations).toHaveLength(1);
      expect(result.relations![0].relationType).toBe('works_at');
    });

    it('should support fuzzy matching', async () => {
      const result = await tools.searchNodes({
        query: 'jon', // Misspelled "john"
        searchType: 'entity',
        fuzzyMatch: true
      });

      expect(result.entities).toHaveLength(1);
      expect(result.entities![0].name).toBe('John Doe');
    });

    it('should limit search results', async () => {
      const result = await tools.searchNodes({
        query: 'person',
        searchType: 'entity',
        limit: 1
      });

      expect(result.entities!.length).toBeLessThanOrEqual(1);
    });
  });

  describe('open_nodes', () => {
    let entityIds: string[];

    beforeEach(async () => {
      // Create a small network
      const entities = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Jane Smith', entityType: 'person' },
          { name: 'Acme Corporation', entityType: 'organization' },
          { name: 'Tech Department', entityType: 'department' }
        ]
      });
      entityIds = entities.entities.map(e => e.id);

      // Create relations
      await tools.createRelations({
        relations: [
          { from: entityIds[0], to: entityIds[2], relationType: 'works_at' },
          { from: entityIds[1], to: entityIds[2], relationType: 'works_at' },
          { from: entityIds[0], to: entityIds[3], relationType: 'member_of' },
          { from: entityIds[3], to: entityIds[2], relationType: 'part_of' }
        ]
      });

      // Add observations
      await tools.addObservations({
        observations: [
          { entityId: entityIds[0], content: 'John is a software engineer' },
          { entityId: entityIds[1], content: 'Jane is a data scientist' }
        ]
      });
    });

    it('should open single node with depth 1', async () => {
      const result = await tools.openNodes({
        entityIds: [entityIds[0]],
        depth: 1
      });

      expect(result.entities.length).toBeGreaterThan(1);
      expect(result.relations.length).toBeGreaterThan(0);
      expect(result.subgraphStats.entityCount).toBeGreaterThan(1);
    });

    it('should open multiple nodes', async () => {
      const result = await tools.openNodes({
        entityIds: [entityIds[0], entityIds[1]],
        depth: 1
      });

      // Should include both starting entities plus connected ones
      expect(result.entities.length).toBeGreaterThanOrEqual(2);
    });

    it('should respect depth parameter', async () => {
      const result1 = await tools.openNodes({
        entityIds: [entityIds[0]],
        depth: 1
      });

      const result2 = await tools.openNodes({
        entityIds: [entityIds[0]],
        depth: 2
      });

      expect(result2.entities.length).toBeGreaterThanOrEqual(result1.entities.length);
    });

    it('should include observations when requested', async () => {
      const result = await tools.openNodes({
        entityIds: [entityIds[0]],
        depth: 1,
        includeObservations: true
      });

      expect(result.observations).toBeDefined();
      expect(result.observations!.length).toBeGreaterThan(0);
    });

    it('should exclude observations when not requested', async () => {
      const result = await tools.openNodes({
        entityIds: [entityIds[0]],
        depth: 1,
        includeObservations: false
      });

      expect(result.observations).toBeUndefined();
    });

    it('should reject opening non-existent entities', async () => {
      await expect(tools.openNodes({
        entityIds: ['non-existent-id']
      })).rejects.toThrow(NotFoundError);
    });
  });

  describe('read_graph', () => {
    beforeEach(async () => {
      // Create test graph
      const entities = await tools.createEntities({
        entities: [
          { name: 'John Doe', entityType: 'person' },
          { name: 'Acme Corp', entityType: 'organization' }
        ]
      });

      await tools.createRelations({
        relations: [{
          from: entities.entities[0].id,
          to: entities.entities[1].id,
          relationType: 'works_at'
        }]
      });

      await tools.addObservations({
        observations: [{
          entityId: entities.entities[0].id,
          content: 'John is a software engineer'
        }]
      });
    });

    it('should read entire graph', async () => {
      const result = await tools.readGraph();

      expect(result.entities).toHaveLength(2);
      expect(result.relations).toHaveLength(1);
      expect(result.observations).toHaveLength(1);
      expect(result.stats.entityCount).toBe(2);
    });

    it('should filter by entity types', async () => {
      const result = await tools.readGraph({
        entityTypes: ['person']
      });

      expect(result.entities).toHaveLength(1);
      expect(result.entities[0].entityType).toBe('person');
    });

    it('should exclude observations when requested', async () => {
      const result = await tools.readGraph({
        includeObservations: false
      });

      expect(result.observations).toBeUndefined();
    });

    it('should respect limit parameter', async () => {
      const result = await tools.readGraph({
        limit: 1
      });

      expect(result.entities).toHaveLength(1);
    });
  });

  describe('Tool Definitions', () => {
    it('should provide all 9 tool definitions', () => {
      const tools_def = tools.getToolDefinitions();
      
      expect(tools_def).toHaveLength(9);
      
      const toolNames = tools_def.map(t => t.name);
      expect(toolNames).toContain('create_entities');
      expect(toolNames).toContain('create_relations');
      expect(toolNames).toContain('add_observations');
      expect(toolNames).toContain('delete_entities');
      expect(toolNames).toContain('delete_relations');
      expect(toolNames).toContain('delete_observations');
      expect(toolNames).toContain('read_graph');
      expect(toolNames).toContain('search_nodes');
      expect(toolNames).toContain('open_nodes');
    });

    it('should have proper input schemas for all tools', () => {
      const tools_def = tools.getToolDefinitions();
      
      for (const tool of tools_def) {
        expect(tool.inputSchema).toBeDefined();
        expect(tool.inputSchema.type).toBe('object');
        expect(tool.description).toBeDefined();
        expect(tool.description.length).toBeGreaterThan(10);
      }
    });
  });
});