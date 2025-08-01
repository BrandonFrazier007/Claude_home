/**
 * Test suite for storage functionality
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AtomicStorage } from '../src/storage/atomicStorage.js';
import { Entity, Relation, Observation } from '../src/models/types.js';

describe('AtomicStorage', () => {
  let storage: AtomicStorage;
  let testDataDir: string;

  beforeEach(async () => {
    testDataDir = path.join(process.cwd(), 'test-data', `test-${Date.now()}`);
    storage = new AtomicStorage(testDataDir);
    await storage.initialize();
  });

  afterEach(async () => {
    try {
      await fs.rm(testDataDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Initialization', () => {
    it('should create data directory and files', async () => {
      const files = await fs.readdir(testDataDir);
      expect(files).toContain('entities.jsonl');
      expect(files).toContain('relations.jsonl');
      expect(files).toContain('observations.jsonl');
      expect(files).toContain('backups');
    });
  });

  describe('Entity Operations', () => {
    const sampleEntity: Entity = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Test Entity',
      entityType: 'test-type',
      observations: [],
      metadata: { test: true },
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01')
    };

    it('should write and read entities', async () => {
      await storage.writeEntity(sampleEntity);
      const retrieved = await storage.readEntity(sampleEntity.id);
      
      expect(retrieved).toEqual(sampleEntity);
    });

    it('should read all entities', async () => {
      await storage.writeEntity(sampleEntity);
      const entities = await storage.readAllEntities();
      
      expect(entities).toHaveLength(1);
      expect(entities[0]).toEqual(sampleEntity);
    });

    it('should update entities', async () => {
      await storage.writeEntity(sampleEntity);
      
      const updated = { ...sampleEntity, name: 'Updated Entity', updatedAt: new Date('2023-01-02') };
      await storage.updateEntity(updated);
      
      const retrieved = await storage.readEntity(sampleEntity.id);
      expect(retrieved.name).toBe('Updated Entity');
    });

    it('should delete entities', async () => {
      await storage.writeEntity(sampleEntity);
      await storage.deleteEntity(sampleEntity.id);
      
      await expect(storage.readEntity(sampleEntity.id)).rejects.toThrow('Entity not found');
    });

    it('should throw error for non-existent entity', async () => {
      await expect(storage.readEntity('non-existent')).rejects.toThrow('Entity not found');
    });
  });

  describe('Relation Operations', () => {
    const sampleRelation: Relation = {
      id: '123e4567-e89b-12d3-a456-426614174001',
      from: '123e4567-e89b-12d3-a456-426614174002',
      to: '123e4567-e89b-12d3-a456-426614174003',
      relationType: 'test-relation',
      strength: 0.8,
      bidirectional: false,
      metadata: { test: true },
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01')
    };

    it('should write and read relations', async () => {
      await storage.writeRelation(sampleRelation);
      const retrieved = await storage.readRelation(sampleRelation.id);
      
      expect(retrieved).toEqual(sampleRelation);
    });

    it('should read all relations', async () => {
      await storage.writeRelation(sampleRelation);
      const relations = await storage.readAllRelations();
      
      expect(relations).toHaveLength(1);
      expect(relations[0]).toEqual(sampleRelation);
    });

    it('should delete relations', async () => {
      await storage.writeRelation(sampleRelation);
      await storage.deleteRelation(sampleRelation.id);
      
      await expect(storage.readRelation(sampleRelation.id)).rejects.toThrow('Relation not found');
    });
  });

  describe('Observation Operations', () => {
    const sampleObservation: Observation = {
      id: '123e4567-e89b-12d3-a456-426614174004',
      entityId: '123e4567-e89b-12d3-a456-426614174000',
      content: 'This is a test observation',
      source: 'test-source',
      confidence: 0.9,
      tags: ['test', 'observation'],
      metadata: { test: true },
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01')
    };

    it('should write and read observations', async () => {
      await storage.writeObservation(sampleObservation);
      const retrieved = await storage.readObservation(sampleObservation.id);
      
      expect(retrieved).toEqual(sampleObservation);
    });

    it('should read all observations', async () => {
      await storage.writeObservation(sampleObservation);
      const observations = await storage.readAllObservations();
      
      expect(observations).toHaveLength(1);
      expect(observations[0]).toEqual(sampleObservation);
    });

    it('should delete observations', async () => {
      await storage.writeObservation(sampleObservation);
      await storage.deleteObservation(sampleObservation.id);
      
      await expect(storage.readObservation(sampleObservation.id)).rejects.toThrow('Observation not found');
    });
  });

  describe('Transaction Support', () => {
    const sampleEntity: Entity = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Test Entity',
      entityType: 'test-type',
      observations: [],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    };

    it('should commit transactions successfully', async () => {
      const transactionId = await storage.beginTransaction();
      await storage.writeEntity(sampleEntity, transactionId);
      await storage.commitTransaction(transactionId);
      
      const entities = await storage.readAllEntities();
      expect(entities).toHaveLength(1);
    });

    it('should rollback transactions on failure', async () => {
      const transactionId = await storage.beginTransaction();
      await storage.writeEntity(sampleEntity, transactionId);
      await storage.rollbackTransaction(transactionId);
      
      const entities = await storage.readAllEntities();
      expect(entities).toHaveLength(0);
    });

    it('should handle multiple operations in a transaction', async () => {
      const entity2: Entity = {
        ...sampleEntity,
        id: '123e4567-e89b-12d3-a456-426614174001',
        name: 'Test Entity 2'
      };

      const transactionId = await storage.beginTransaction();
      await storage.writeEntity(sampleEntity, transactionId);
      await storage.writeEntity(entity2, transactionId);
      await storage.commitTransaction(transactionId);
      
      const entities = await storage.readAllEntities();
      expect(entities).toHaveLength(2);
    });
  });

  describe('Backup and Restore', () => {
    const sampleEntity: Entity = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Test Entity',
      entityType: 'test-type',
      observations: [],
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    };

    it('should create backups', async () => {
      await storage.writeEntity(sampleEntity);
      const backupPath = await storage.createBackup();
      
      expect(backupPath).toMatch(/backup-.+/);
      
      const backupFiles = await fs.readdir(backupPath);
      expect(backupFiles).toContain('entities.jsonl');
      expect(backupFiles).toContain('relations.jsonl');
      expect(backupFiles).toContain('observations.jsonl');
    });

    it('should restore from backups', async () => {
      await storage.writeEntity(sampleEntity);
      const backupPath = await storage.createBackup();
      
      // Clear data
      await storage.deleteEntity(sampleEntity.id);
      expect(await storage.readAllEntities()).toHaveLength(0);
      
      // Restore
      await storage.restoreBackup(backupPath);
      const entities = await storage.readAllEntities();
      expect(entities).toHaveLength(1);
      expect(entities[0].id).toBe(sampleEntity.id);
    });
  });
});