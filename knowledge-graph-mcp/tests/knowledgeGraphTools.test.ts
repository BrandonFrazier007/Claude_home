import { KnowledgeGraphTools } from '../src/tools/knowledgeGraphTools.js';
import { ServerConfig } from '../src/models/types.js';
import { TEST_DATA_DIR } from './setup.js';

describe('KnowledgeGraphTools', () => {
  let tools: KnowledgeGraphTools;
  let config: ServerConfig;

  beforeEach(() => {
    config = {
      storage: {
        dataPath: TEST_DATA_DIR,
        enableBackups: false,
        backupInterval: 60,
        maxBackups: 5,
        enableCompression: false,
        enableEncryption: false,
        transactionTimeout: 5000,
      },
      search: {
        fuzzyThreshold: 0.7,
        maxResults: 100,
        enableFullText: true,
        indexUpdateInterval: 1000,
      },
      performance: {
        cacheSize: 1000,
        cacheTTL: 60000,
        enableBatching: true,
        batchSize: 10,
      },
    };
    
    tools = new KnowledgeGraphTools(config);
  });

  describe('Entity Management', () => {
    test('should create entities successfully', async () => {
      const entities = [
        {
          name: 'John Doe',
          entityType: 'person',
          observations: ['Software engineer', 'Lives in San Francisco'],
        },
        {
          name: 'Anthropic',
          entityType: 'organization',
          observations: ['AI research company', 'Founded in 2021'],
        },
      ];

      const result = await tools.createEntities(entities);

      expect(result.success).toBe(true);
      expect(result.summary.total).toBe(2);
      expect(result.summary.successful).toBe(2);
      expect(result.summary.failed).toBe(0);
      expect(result.results).toHaveLength(2);
      
      for (const res of result.results) {
        expect(res.success).toBe(true);
        expect(res.data).toBeDefined();
        expect(res.data?.name).toBeDefined();
        expect(res.data?.entityType).toBeDefined();
        expect(res.data?.observations).toBeDefined();
        expect(res.data?.metadata).toBeDefined();
      }
    });

    test('should handle duplicate entity names', async () => {
      const entity = {
        name: 'Duplicate Test',
        entityType: 'person',
        observations: ['First observation'],
      };

      // Create entity first time
      await tools.createEntities([entity]);

      // Try to create same entity again
      const result = await tools.createEntities([entity]);

      expect(result.success).toBe(false);
      expect(result.summary.successful).toBe(0);
      expect(result.summary.failed).toBe(1);
      expect(result.results[0]?.success).toBe(false);
      expect(result.results[0]?.error?.message).toContain('already exists');
    });

    test('should validate entity input', async () => {
      const invalidEntities = [
        {
          name: '', // Empty name
          entityType: 'person',
          observations: [],
        },
        {
          name: 'Valid Name',
          entityType: '', // Empty type
          observations: [],
        },
      ];

      const result = await tools.createEntities(invalidEntities);

      expect(result.success).toBe(false);
      expect(result.results).toHaveLength(1);
      expect(result.results[0]?.success).toBe(false);
      expect(result.results[0]?.error?.code).toBe('VALIDATION_ERROR');
    });

    test('should delete entities', async () => {
      // Create test entities
      await tools.createEntities([
        { name: 'Entity1', entityType: 'person', observations: [] },
        { name: 'Entity2', entityType: 'person', observations: [] },
      ]);

      const result = await tools.deleteEntities(['entity1', 'entity2']);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    test('should handle non-existent entities silently', async () => {
      const result = await tools.deleteEntities(['non-existent']);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(0);
    });
  });

  describe('Relation Management', () => {
    beforeEach(async () => {
      // Set up test entities
      await tools.createEntities([
        { name: 'Alice', entityType: 'person', observations: [] },
        { name: 'Bob', entityType: 'person', observations: [] },
        { name: 'Acme Corp', entityType: 'organization', observations: [] },
      ]);
    });

    test('should create relations successfully', async () => {
      const relations = [
        { from: 'Alice', to: 'Acme Corp', relationType: 'works_at' },
        { from: 'Bob', to: 'Acme Corp', relationType: 'works_at' },
        { from: 'Alice', to: 'Bob', relationType: 'knows' },
      ];

      const result = await tools.createRelations(relations);

      expect(result.success).toBe(true);
      expect(result.summary.total).toBe(3);
      expect(result.summary.successful).toBe(3);
      expect(result.summary.failed).toBe(0);
    });

    test('should handle non-existent entities in relations', async () => {
      const relations = [
        { from: 'Alice', to: 'NonExistent', relationType: 'knows' },
      ];

      const result = await tools.createRelations(relations);

      expect(result.success).toBe(false);
      expect(result.summary.successful).toBe(0);
      expect(result.summary.failed).toBe(1);
      expect(result.results[0]?.error?.code).toBe('ENTITY_NOT_FOUND');
    });

    test('should delete relations', async () => {
      // Create a relation first
      await tools.createRelations([
        { from: 'Alice', to: 'Acme Corp', relationType: 'works_at' },
      ]);

      const result = await tools.deleteRelations([
        { from: 'alice', to: 'acme_corp', relationType: 'works_at' },
      ]);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('Observation Management', () => {
    beforeEach(async () => {
      await tools.createEntities([
        { name: 'TestEntity', entityType: 'person', observations: ['Initial observation'] },
      ]);
    });

    test('should add observations', async () => {
      const observations = [
        {
          entityName: 'TestEntity',
          contents: ['New observation 1', 'New observation 2'],
        },
      ];

      const result = await tools.addObservations(observations);

      expect(result.success).toBe(true);
      expect(result.results[0]?.data?.addedObservations).toHaveLength(2);
    });

    test('should not add duplicate observations', async () => {
      const observations = [
        {
          entityName: 'TestEntity',
          contents: ['Initial observation', 'New observation'],
        },
      ];

      const result = await tools.addObservations(observations);

      expect(result.success).toBe(true);
      expect(result.results[0]?.data?.addedObservations).toHaveLength(1);
      expect(result.results[0]?.data?.addedObservations).toContain('New observation');
    });

    test('should delete observations', async () => {
      const deletions = [
        {
          entityName: 'testentity',
          observations: ['Initial observation'],
        },
      ];

      const result = await tools.deleteObservations(deletions);

      expect(result.success).toBe(true);
      expect(result.data).toContain('testentity');
    });
  });

  describe('Graph Operations', () => {
    beforeEach(async () => {
      // Set up a small test graph
      await tools.createEntities([
        { name: 'Person1', entityType: 'person', observations: ['Works in tech'] },
        { name: 'Person2', entityType: 'person', observations: ['Likes coffee'] },
        { name: 'Company1', entityType: 'organization', observations: ['Tech company'] },
      ]);

      await tools.createRelations([
        { from: 'Person1', to: 'Company1', relationType: 'works_at' },
        { from: 'Person2', to: 'Company1', relationType: 'works_at' },
        { from: 'Person1', to: 'Person2', relationType: 'knows' },
      ]);
    });

    test('should read entire graph', async () => {
      const result = await tools.readGraph();

      expect(result.success).toBe(true);
      expect(result.data?.entities).toHaveLength(3);
      expect(result.data?.relations).toHaveLength(3);
      expect(result.data?.metadata).toBeDefined();
    });

    test('should search nodes', async () => {
      const result = await tools.searchNodes('tech');

      expect(result.success).toBe(true);
      expect(result.data?.entities.length).toBeGreaterThan(0);
      
      // Should find entities with 'tech' in observations or type
      const foundEntity = result.data?.entities.find(e => 
        e.observations.some(obs => obs.toLowerCase().includes('tech')) ||
        e.entityType.toLowerCase().includes('tech')
      );
      expect(foundEntity).toBeDefined();
    });

    test('should open specific nodes', async () => {
      const result = await tools.openNodes(['person1', 'company1']);

      expect(result.success).toBe(true);
      expect(result.data?.entities).toHaveLength(2);
      expect(result.data?.relations).toHaveLength(1); // Only relation between person1 and company1
    });

    test('should handle empty search results', async () => {
      const result = await tools.searchNodes('nonexistent');

      expect(result.success).toBe(true);
      expect(result.data?.entities).toHaveLength(0);
      expect(result.data?.relations).toHaveLength(0);
    });
  });

  describe('Input Validation', () => {
    test('should validate create_entities input', async () => {
      const result = await tools.createEntities('invalid input');

      expect(result.success).toBe(false);
      expect(result.results[0]?.error?.code).toBe('VALIDATION_ERROR');
    });

    test('should validate search_nodes input', async () => {
      const result = await tools.searchNodes('');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('VALIDATION_ERROR');
    });

    test('should validate open_nodes input', async () => {
      const result = await tools.openNodes([]);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Error Handling', () => {
    test('should handle storage errors gracefully', async () => {
      // Create tools with invalid path to trigger storage error
      const invalidConfig = {
        ...config,
        storage: {
          ...config.storage,
          dataPath: '/invalid/path/that/does/not/exist',
        },
      };

      const invalidTools = new KnowledgeGraphTools(invalidConfig);
      
      const result = await invalidTools.createEntities([
        { name: 'Test', entityType: 'person', observations: [] },
      ]);

      expect(result.success).toBe(false);
      expect(result.results[0]?.error?.code).toBe('STORAGE_ERROR');
    });
  });
});