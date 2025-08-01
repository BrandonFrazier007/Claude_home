/**
 * Test suite for search indexing functionality
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { SearchIndexManager } from '../src/storage/searchIndex.js';
import { Entity, Relation, Observation } from '../src/models/types.js';

describe('SearchIndexManager', () => {
  let searchIndex: SearchIndexManager;

  beforeEach(() => {
    searchIndex = new SearchIndexManager();
  });

  const sampleEntities: Entity[] = [
    {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'John Doe',
      entityType: 'person',
      observations: [],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: '123e4567-e89b-12d3-a456-426614174001',
      name: 'Jane Smith',
      entityType: 'person',
      observations: [],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: '123e4567-e89b-12d3-a456-426614174002',
      name: 'Acme Corporation',
      entityType: 'organization',
      observations: [],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  const sampleRelations: Relation[] = [
    {
      id: '123e4567-e89b-12d3-a456-426614174003',
      from: '123e4567-e89b-12d3-a456-426614174000',
      to: '123e4567-e89b-12d3-a456-426614174002',
      relationType: 'works_at',
      bidirectional: false,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  const sampleObservations: Observation[] = [
    {
      id: '123e4567-e89b-12d3-a456-426614174004',
      entityId: '123e4567-e89b-12d3-a456-426614174000',
      content: 'John is a software engineer with 5 years of experience',
      tags: ['software', 'engineering', 'experience'],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: '123e4567-e89b-12d3-a456-426614174005',
      entityId: '123e4567-e89b-12d3-a456-426614174001',
      content: 'Jane specializes in machine learning and artificial intelligence',
      tags: ['machine-learning', 'ai', 'specialist'],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  describe('Index Building', () => {
    it('should build indexes from data', () => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
      
      const stats = searchIndex.getIndexStats();
      expect(stats.entityNames).toBeGreaterThan(0);
      expect(stats.entityTypes).toBeGreaterThan(0);
      expect(stats.relationTypes).toBeGreaterThan(0);
      expect(stats.observationContent).toBeGreaterThan(0);
      expect(stats.observationTags).toBeGreaterThan(0);
    });

    it('should clear indexes', () => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
      searchIndex.clearIndexes();
      
      const stats = searchIndex.getIndexStats();
      expect(stats.entityNames).toBe(0);
      expect(stats.entityTypes).toBe(0);
      expect(stats.relationTypes).toBe(0);
      expect(stats.observationContent).toBe(0);
      expect(stats.observationTags).toBe(0);
    });
  });

  describe('Entity Search', () => {
    beforeEach(() => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
    });

    it('should search entity names exactly', () => {
      const results = searchIndex.searchEntityNames('john doe');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    });

    it('should search entity names with prefix matching', () => {
      const results = searchIndex.searchEntityNames('john');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    });

    it('should search entity names with fuzzy matching', () => {
      const results = searchIndex.searchEntityNames('jon', true, 0.7);
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    });

    it('should search entity types', () => {
      const results = searchIndex.searchEntityTypes('person');
      expect(results.size).toBe(2);
      expect(results.has('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(results.has('123e4567-e89b-12d3-a456-426614174001')).toBe(true);
    });

    it('should return empty results for non-matching queries', () => {
      const results = searchIndex.searchEntityNames('nonexistent');
      expect(results.size).toBe(0);
    });
  });

  describe('Relation Search', () => {
    beforeEach(() => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
    });

    it('should search relation types', () => {
      const results = searchIndex.searchRelationTypes('works_at');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174003')).toBe(true);
    });

    it('should search relation types with fuzzy matching', () => {
      const results = searchIndex.searchRelationTypes('works', true, 0.7);
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174003')).toBe(true);
    });
  });

  describe('Observation Search', () => {
    beforeEach(() => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
    });

    it('should search observation content', () => {
      const results = searchIndex.searchObservationContent('software engineer');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174004')).toBe(true);
    });

    it('should search observation content with multiple terms (AND search)', () => {
      const results = searchIndex.searchObservationContent('software experience');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174004')).toBe(true);
    });

    it('should search observation content with fuzzy matching', () => {
      const results = searchIndex.searchObservationContent('sofware', true, 0.7);
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174004')).toBe(true);
    });

    it('should search observation tags', () => {
      const results = searchIndex.searchObservationTags(['software']);
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174004')).toBe(true);
    });

    it('should search observation tags with multiple tags (AND search)', () => {
      const results = searchIndex.searchObservationTags(['machine-learning', 'ai']);
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174005')).toBe(true);
    });

    it('should return empty results for non-matching observation tags', () => {
      const results = searchIndex.searchObservationTags(['nonexistent']);
      expect(results.size).toBe(0);
    });
  });

  describe('Dynamic Index Updates', () => {
    beforeEach(() => {
      searchIndex.buildIndexes(sampleEntities, sampleRelations, sampleObservations);
    });

    it('should add new entities to index', () => {
      const newEntity: Entity = {
        id: '123e4567-e89b-12d3-a456-426614174010',
        name: 'Bob Johnson',
        entityType: 'person',
        observations: [],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      };

      searchIndex.addEntity(newEntity);
      
      const results = searchIndex.searchEntityNames('bob johnson');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174010')).toBe(true);
    });

    it('should remove entities from index', () => {
      const entityToRemove = sampleEntities[0];
      searchIndex.removeEntity(entityToRemove);
      
      const results = searchIndex.searchEntityNames('john doe');
      expect(results.size).toBe(0);
    });

    it('should add new observations to index', () => {
      const newObservation: Observation = {
        id: '123e4567-e89b-12d3-a456-426614174011',
        entityId: '123e4567-e89b-12d3-a456-426614174000',
        content: 'John loves programming in TypeScript',
        tags: ['typescript', 'programming'],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      };

      searchIndex.addObservation(newObservation);
      
      const results = searchIndex.searchObservationContent('typescript');
      expect(results.size).toBe(1);
      expect(results.has('123e4567-e89b-12d3-a456-426614174011')).toBe(true);
    });

    it('should remove observations from index', () => {
      const observationToRemove = sampleObservations[0];
      searchIndex.removeObservation(observationToRemove);
      
      const results = searchIndex.searchObservationContent('software engineer');
      expect(results.size).toBe(0);
    });
  });

  describe('Performance', () => {
    it('should handle large datasets efficiently', () => {
      // Create a larger dataset
      const largeEntities: Entity[] = [];
      const largeObservations: Observation[] = [];

      for (let i = 0; i < 1000; i++) {
        largeEntities.push({
          id: `entity-${i}`,
          name: `Entity ${i}`,
          entityType: i % 10 === 0 ? 'special' : 'normal',
          observations: [],
          metadata: {},
          createdAt: new Date(),
          updatedAt: new Date()
        });

        largeObservations.push({
          id: `observation-${i}`,
          entityId: `entity-${i}`,
          content: `This is observation ${i} with some searchable content`,
          tags: [`tag-${i % 5}`, 'common'],
          metadata: {},
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }

      const startTime = Date.now();
      searchIndex.buildIndexes(largeEntities, [], largeObservations);
      const buildTime = Date.now() - startTime;

      expect(buildTime).toBeLessThan(1000); // Should build in under 1 second

      const searchStartTime = Date.now();
      const results = searchIndex.searchEntityTypes('special');
      const searchTime = Date.now() - searchStartTime;

      expect(searchTime).toBeLessThan(100); // Should search in under 100ms
      expect(results.size).toBe(100); // Should find 100 'special' entities
    });
  });
});