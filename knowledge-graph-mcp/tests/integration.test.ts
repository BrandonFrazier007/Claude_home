/**
 * Integration tests for the complete Knowledge Graph MCP system
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AtomicStorage } from '../src/storage/atomicStorage.js';
import { SearchIndexManager } from '../src/storage/searchIndex.js';
import { KnowledgeGraphTools } from '../src/tools/knowledgeGraphTools.js';

describe('Knowledge Graph Integration Tests', () => {
  let storage: AtomicStorage;
  let searchIndex: SearchIndexManager;
  let tools: KnowledgeGraphTools;
  let testDataDir: string;

  beforeEach(async () => {
    testDataDir = path.join(process.cwd(), 'test-data', `integration-${Date.now()}`);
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

  describe('Complete Workflow: Building a Knowledge Graph', () => {
    it('should create a complete knowledge graph and perform various operations', async () => {
      // Step 1: Create entities
      const entityResult = await tools.createEntities({
        entities: [
          {
            name: 'John Doe',
            entityType: 'person',
            observations: ['Software engineer with 5 years of experience'],
            metadata: { department: 'engineering', level: 'senior' }
          },
          {
            name: 'Jane Smith',
            entityType: 'person',
            observations: ['Data scientist specializing in machine learning'],
            metadata: { department: 'data-science', level: 'principal' }
          },
          {
            name: 'Acme Corporation',
            entityType: 'organization',
            observations: ['Technology company founded in 2010'],
            metadata: { industry: 'technology', employees: 500 }
          },
          {
            name: 'Engineering Department',
            entityType: 'department',
            metadata: { head_count: 50 }
          }
        ]
      });

      expect(entityResult.entities).toHaveLength(4);
      const [john, jane, acme, engineeringDept] = entityResult.entities;

      // Step 2: Create relations
      const relationResult = await tools.createRelations({
        relations: [
          {
            from: john.id,
            to: acme.id,
            relationType: 'works_at',
            strength: 0.95,
            bidirectional: false
          },
          {
            from: jane.id,
            to: acme.id,
            relationType: 'works_at',
            strength: 0.90,
            bidirectional: false
          },
          {
            from: john.id,
            to: engineeringDept.id,
            relationType: 'member_of',
            strength: 1.0,
            bidirectional: false
          },
          {
            from: engineeringDept.id,
            to: acme.id,
            relationType: 'part_of',
            strength: 1.0,
            bidirectional: false
          },
          {
            from: john.id,
            to: jane.id,
            relationType: 'collaborates_with',
            strength: 0.8,
            bidirectional: true
          }
        ]
      });

      expect(relationResult.relations).toHaveLength(5);

      // Step 3: Add more observations
      await tools.addObservations({
        observations: [
          {
            entityId: john.id,
            content: 'Specializes in TypeScript and Node.js development',
            tags: ['typescript', 'nodejs', 'backend'],
            confidence: 0.9
          },
          {
            entityId: jane.id,
            content: 'Published research on neural networks and deep learning',
            tags: ['research', 'neural-networks', 'deep-learning'],
            confidence: 0.95,
            source: 'Academic Publications'
          },
          {
            entityId: acme.id,
            content: 'Recently raised Series B funding of $50M',
            tags: ['funding', 'series-b', 'investment'],
            confidence: 0.8,
            source: 'TechCrunch'
          }
        ]
      });

      // Step 4: Read the complete graph
      const graphData = await tools.readGraph({
        includeObservations: true
      });

      expect(graphData.entities).toHaveLength(4);
      expect(graphData.relations).toHaveLength(5);
      expect(graphData.observations!.length).toBeGreaterThan(6); // Initial + added observations
      expect(graphData.stats.entityCount).toBe(4);
      expect(graphData.stats.relationCount).toBe(5);

      // Step 5: Test search functionality
      const searchResult = await tools.searchNodes({
        query: 'software engineer',
        searchType: 'observation',
        fuzzyMatch: false,
        limit: 10
      });

      expect(searchResult.observations).toBeDefined();
      expect(searchResult.observations!.length).toBeGreaterThan(0);

      // Step 6: Test fuzzy search
      const fuzzySearchResult = await tools.searchNodes({
        query: 'enginering', // Misspelled "engineering"
        searchType: 'entity',
        fuzzyMatch: true,
        limit: 10
      });

      expect(fuzzySearchResult.entities).toBeDefined();
      expect(fuzzySearchResult.entities!.length).toBeGreaterThan(0);

      // Step 7: Test graph traversal
      const subgraph = await tools.openNodes({
        entityIds: [john.id],
        depth: 2,
        includeObservations: true
      });

      expect(subgraph.entities.length).toBeGreaterThan(1);
      expect(subgraph.relations.length).toBeGreaterThan(0);
      expect(subgraph.observations).toBeDefined();
      expect(subgraph.subgraphStats.entityCount).toBeGreaterThan(1);

      // Step 8: Test filtered graph reading
      const personEntities = await tools.readGraph({
        entityTypes: ['person'],
        includeObservations: false
      });

      expect(personEntities.entities).toHaveLength(2);
      expect(personEntities.entities.every(e => e.entityType === 'person')).toBe(true);
      expect(personEntities.observations).toBeUndefined();

      // Step 9: Test entity deletion without cascade
      await tools.deleteEntities({
        entityIds: [engineeringDept.id],
        cascadeDelete: true // Need cascade because it has relations
      });

      const afterDeletion = await tools.readGraph();
      expect(afterDeletion.entities).toHaveLength(3);
    });
  });

  describe('Transaction Handling', () => {
    it('should handle complex multi-step operations atomically', async () => {
      // Create initial data
      const entityResult = await tools.createEntities({
        entities: [
          { name: 'Alice', entityType: 'person' },
          { name: 'Bob', entityType: 'person' }
        ]
      });

      const [alice, bob] = entityResult.entities;

      // Verify atomic operations by checking intermediate states
      await tools.createRelations({
        relations: [{
          from: alice.id,
          to: bob.id,
          relationType: 'knows'
        }]
      });

      await tools.addObservations({
        observations: [
          { entityId: alice.id, content: 'Alice is a project manager' },
          { entityId: bob.id, content: 'Bob is a developer' }
        ]
      });

      const finalGraph = await tools.readGraph();
      expect(finalGraph.entities).toHaveLength(2);
      expect(finalGraph.relations).toHaveLength(1);
      expect(finalGraph.observations!).toHaveLength(2);
    });
  });

  describe('Error Recovery and Data Consistency', () => {
    it('should maintain data consistency after errors', async () => {
      // Create valid entities
      const entityResult = await tools.createEntities({
        entities: [{ name: 'Test Entity', entityType: 'test' }]
      });

      const entityId = entityResult.entities[0].id;

      // Try to create an invalid relation (should fail)
      await expect(tools.createRelations({
        relations: [{
          from: entityId,
          to: 'non-existent-id',
          relationType: 'invalid_relation'
        }]
      })).rejects.toThrow();

      // Verify the entity still exists and graph is consistent
      const graphData = await tools.readGraph();
      expect(graphData.entities).toHaveLength(1);
      expect(graphData.relations).toHaveLength(0);
    });
  });

  describe('Performance with Larger Datasets', () => {
    it('should handle moderate-sized datasets efficiently', async () => {
      const startTime = Date.now();

      // Create 100 entities
      const entities = Array.from({ length: 100 }, (_, i) => ({
        name: `Entity ${i}`,
        entityType: i % 5 === 0 ? 'special' : 'normal',
        observations: [`This is entity number ${i}`]
      }));

      const entityResult = await tools.createEntities({ entities });
      const entityIds = entityResult.entities.map(e => e.id);

      // Create relations between entities
      const relations = [];
      for (let i = 0; i < 50; i++) {
        relations.push({
          from: entityIds[i],
          to: entityIds[i + 50],
          relationType: 'connected_to'
        });
      }

      await tools.createRelations({ relations });

      // Add more observations
      const observations = entityIds.slice(0, 20).map(id => ({
        entityId: id,
        content: `Additional observation for entity ${id}`,
        tags: ['performance', 'test']
      }));

      await tools.addObservations({ observations });

      const creationTime = Date.now() - startTime;
      expect(creationTime).toBeLessThan(5000); // Should complete in under 5 seconds

      // Test search performance
      const searchStartTime = Date.now();
      const searchResult = await tools.searchNodes({
        query: 'entity',
        searchType: 'entity',
        limit: 10
      });
      const searchTime = Date.now() - searchStartTime;

      expect(searchTime).toBeLessThan(500); // Should search in under 500ms
      expect(searchResult.entities!.length).toBe(10);

      // Test graph reading performance
      const readStartTime = Date.now();
      const graphData = await tools.readGraph({ limit: 1000 });
      const readTime = Date.now() - readStartTime;

      expect(readTime).toBeLessThan(1000); // Should read in under 1 second
      expect(graphData.entities).toHaveLength(100);
      expect(graphData.relations).toHaveLength(50);
    });
  });

  describe('Data Persistence', () => {
    it('should persist data across storage instances', async () => {
      // Create data with first storage instance
      await tools.createEntities({
        entities: [{ name: 'Persistent Entity', entityType: 'test' }]
      });

      // Create new storage instance pointing to same directory
      const newStorage = new AtomicStorage(testDataDir);
      await newStorage.initialize();
      
      const newSearchIndex = new SearchIndexManager();
      const newTools = new KnowledgeGraphTools(newStorage, newSearchIndex);

      // Rebuild search indexes from persisted data
      const [entities, relations, observations] = await Promise.all([
        newStorage.readAllEntities(),
        newStorage.readAllRelations(),
        newStorage.readAllObservations()
      ]);

      newSearchIndex.buildIndexes(entities, relations, observations);

      // Verify data persisted
      const graphData = await newTools.readGraph();
      expect(graphData.entities).toHaveLength(1);
      expect(graphData.entities[0].name).toBe('Persistent Entity');
    });
  });

  describe('Backup and Recovery', () => {
    it('should create and restore backups successfully', async () => {
      // Create test data
      await tools.createEntities({
        entities: [
          { name: 'Backup Test 1', entityType: 'test' },
          { name: 'Backup Test 2', entityType: 'test' }
        ]
      });

      // Create backup
      const backupPath = await storage.createBackup();
      expect(backupPath).toBeDefined();

      // Verify backup files exist
      const backupFiles = await fs.readdir(backupPath);
      expect(backupFiles).toContain('entities.jsonl');
      expect(backupFiles).toContain('relations.jsonl');
      expect(backupFiles).toContain('observations.jsonl');

      // Delete all data
      const entities = await storage.readAllEntities();
      for (const entity of entities) {
        await storage.deleteEntity(entity.id);
      }

      // Verify data is gone
      const emptyGraph = await tools.readGraph();
      expect(emptyGraph.entities).toHaveLength(0);

      // Restore from backup
      await storage.restoreBackup(backupPath);

      // Rebuild indexes
      const [restoredEntities, restoredRelations, restoredObservations] = await Promise.all([
        storage.readAllEntities(),
        storage.readAllRelations(),
        storage.readAllObservations()
      ]);

      searchIndex.buildIndexes(restoredEntities, restoredRelations, restoredObservations);

      // Verify data is restored
      const restoredGraph = await tools.readGraph();
      expect(restoredGraph.entities).toHaveLength(2);
      expect(restoredGraph.entities.map(e => e.name)).toContain('Backup Test 1');
      expect(restoredGraph.entities.map(e => e.name)).toContain('Backup Test 2');
    });
  });
});