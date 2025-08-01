import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import {
  Entity,
  Relation,
  KnowledgeGraph,
  StorageError,
  EntityIndex,
  RelationIndex,
  StorageRecord,
  StorageConfig,
  EntityNotFoundError,
  RelationNotFoundError
} from '../models/types.js';
import { ValidationUtils } from '../utils/validation.js';

export class StorageManager {
  private entityIndex: EntityIndex;
  private relationIndex: RelationIndex;
  private config: StorageConfig;
  private initialized = false;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(config: StorageConfig) {
    this.config = {
      ...config,
      dataPath: config.dataPath.startsWith('./') || config.dataPath.startsWith('.\\')
        ? join(dirname(fileURLToPath(import.meta.url)), '..', '..', config.dataPath.slice(2))
        : config.dataPath
    };
    
    this.entityIndex = {
      byName: new Map(),
      byType: new Map(),
      byObservation: new Map(),
      fullText: new Map(),
    };
    
    this.relationIndex = {
      byFrom: new Map(),
      byTo: new Map(),
      byType: new Map(),
      byFromTo: new Map(),
    };
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    try {
      await this.ensureDataDirectory();
      await this.loadFromDisk();
      this.rebuildIndexes();
      this.initialized = true;
    } catch (error) {
      throw new StorageError(
        'Failed to initialize storage manager',
        { error: error instanceof Error ? error.message : String(error) }
      );
    }
  }

  private async ensureDataDirectory(): Promise<void> {
    try {
      await fs.access(this.config.dataPath);
    } catch {
      await fs.mkdir(this.config.dataPath, { recursive: true });
    }
  }

  private getEntityFilePath(): string {
    return join(this.config.dataPath, 'entities.jsonl');
  }

  private getRelationFilePath(): string {
    return join(this.config.dataPath, 'relations.jsonl');
  }

  private getBackupFilePath(type: 'entities' | 'relations', timestamp: string): string {
    return join(this.config.dataPath, 'backups', `${type}_${timestamp}.jsonl`);
  }

  private async loadFromDisk(): Promise<void> {
    // Load entities
    try {
      const entityData = await fs.readFile(this.getEntityFilePath(), 'utf-8');
      const entityLines = entityData.split('\n').filter(line => line.trim());
      
      for (const line of entityLines) {
        try {
          const record: StorageRecord = JSON.parse(line);
          if (record.type === 'entity' && record.operation !== 'delete') {
            const entity = this.deserializeEntity(record.data as Entity);
            this.entityIndex.byName.set(entity.name, entity);
          }
        } catch (parseError) {
          console.warn('Failed to parse entity record:', line, parseError);
        }
      }
    } catch (error) {
      if ((error as any).code !== 'ENOENT') {
        throw new StorageError('Failed to load entities from disk', { error });
      }
    }

    // Load relations
    try {
      const relationData = await fs.readFile(this.getRelationFilePath(), 'utf-8');
      const relationLines = relationData.split('\n').filter(line => line.trim());
      
      const relations: Relation[] = [];
      for (const line of relationLines) {
        try {
          const record: StorageRecord = JSON.parse(line);
          if (record.type === 'relation' && record.operation !== 'delete') {
            const relation = this.deserializeRelation(record.data as Relation);
            relations.push(relation);
          }
        } catch (parseError) {
          console.warn('Failed to parse relation record:', line, parseError);
        }
      }
      
      // Add relations to index after loading all entities
      for (const relation of relations) {
        this.addRelationToIndex(relation);
      }
    } catch (error) {
      if ((error as any).code !== 'ENOENT') {
        throw new StorageError('Failed to load relations from disk', { error });
      }
    }
  }

  private serializeEntity(entity: Entity): Entity {
    return {
      ...entity,
      metadata: {
        ...entity.metadata,
        createdAt: entity.metadata.createdAt,
        updatedAt: entity.metadata.updatedAt,
      }
    };
  }

  private deserializeEntity(data: Entity): Entity {
    return {
      ...data,
      metadata: {
        ...data.metadata,
        createdAt: new Date(data.metadata.createdAt),
        updatedAt: new Date(data.metadata.updatedAt),
      }
    };
  }

  private serializeRelation(relation: Relation): Relation {
    return {
      ...relation,
      metadata: {
        ...relation.metadata,
        createdAt: relation.metadata.createdAt,
        updatedAt: relation.metadata.updatedAt,
      }
    };
  }

  private deserializeRelation(data: Relation): Relation {
    return {
      ...data,
      metadata: {
        ...data.metadata,
        createdAt: new Date(data.metadata.createdAt),
        updatedAt: new Date(data.metadata.updatedAt),
      }
    };
  }

  private async writeRecord(filePath: string, record: StorageRecord): Promise<void> {
    const recordLine = JSON.stringify({
      ...record,
      timestamp: new Date().toISOString(),
    }) + '\n';
    
    // Queue writes to prevent corruption
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        await fs.appendFile(filePath, recordLine, 'utf-8');
      } catch (error) {
        throw new StorageError('Failed to write record to disk', { error, filePath });
      }
    });
    
    await this.writeQueue;
  }

  private rebuildIndexes(): void {
    // Clear indexes
    this.entityIndex.byType.clear();
    this.entityIndex.byObservation.clear();
    this.entityIndex.fullText.clear();
    
    // Rebuild entity indexes
    for (const entity of this.entityIndex.byName.values()) {
      this.addEntityToIndex(entity);
    }
  }

  private addEntityToIndex(entity: Entity): void {
    // Index by type
    if (!this.entityIndex.byType.has(entity.entityType)) {
      this.entityIndex.byType.set(entity.entityType, new Set());
    }
    this.entityIndex.byType.get(entity.entityType)!.add(entity.name);

    // Index by observations
    for (const observation of entity.observations) {
      const words = this.tokenizeText(observation);
      for (const word of words) {
        if (!this.entityIndex.byObservation.has(word)) {
          this.entityIndex.byObservation.set(word, new Set());
        }
        this.entityIndex.byObservation.get(word)!.add(entity.name);
      }
    }

    // Full text index
    const allText = [entity.name, entity.entityType, ...entity.observations].join(' ');
    const words = this.tokenizeText(allText);
    for (const word of words) {
      if (!this.entityIndex.fullText.has(word)) {
        this.entityIndex.fullText.set(word, new Set());
      }
      this.entityIndex.fullText.get(word)!.add(entity.name);
    }
  }

  private removeEntityFromIndex(entity: Entity): void {
    // Remove from type index
    const typeSet = this.entityIndex.byType.get(entity.entityType);
    if (typeSet) {
      typeSet.delete(entity.name);
      if (typeSet.size === 0) {
        this.entityIndex.byType.delete(entity.entityType);
      }
    }

    // Remove from observation index
    for (const observation of entity.observations) {
      const words = this.tokenizeText(observation);
      for (const word of words) {
        const wordSet = this.entityIndex.byObservation.get(word);
        if (wordSet) {
          wordSet.delete(entity.name);
          if (wordSet.size === 0) {
            this.entityIndex.byObservation.delete(word);
          }
        }
      }
    }

    // Remove from full text index
    const allText = [entity.name, entity.entityType, ...entity.observations].join(' ');
    const words = this.tokenizeText(allText);
    for (const word of words) {
      const wordSet = this.entityIndex.fullText.get(word);
      if (wordSet) {
        wordSet.delete(entity.name);
        if (wordSet.size === 0) {
          this.entityIndex.fullText.delete(word);
        }
      }
    }
  }

  private addRelationToIndex(relation: Relation): void {
    // Index by from
    if (!this.relationIndex.byFrom.has(relation.from)) {
      this.relationIndex.byFrom.set(relation.from, new Set());
    }
    this.relationIndex.byFrom.get(relation.from)!.add(relation);

    // Index by to
    if (!this.relationIndex.byTo.has(relation.to)) {
      this.relationIndex.byTo.set(relation.to, new Set());
    }
    this.relationIndex.byTo.get(relation.to)!.add(relation);

    // Index by type
    if (!this.relationIndex.byType.has(relation.relationType)) {
      this.relationIndex.byType.set(relation.relationType, new Set());
    }
    this.relationIndex.byType.get(relation.relationType)!.add(relation);

    // Index by from-to pair
    if (!this.relationIndex.byFromTo.has(relation.from)) {
      this.relationIndex.byFromTo.set(relation.from, new Map());
    }
    const fromMap = this.relationIndex.byFromTo.get(relation.from)!;
    if (!fromMap.has(relation.to)) {
      fromMap.set(relation.to, new Set());
    }
    fromMap.get(relation.to)!.add(relation);
  }

  private removeRelationFromIndex(relation: Relation): void {
    // Remove from byFrom index
    const fromSet = this.relationIndex.byFrom.get(relation.from);
    if (fromSet) {
      fromSet.delete(relation);
      if (fromSet.size === 0) {
        this.relationIndex.byFrom.delete(relation.from);
      }
    }

    // Remove from byTo index
    const toSet = this.relationIndex.byTo.get(relation.to);
    if (toSet) {
      toSet.delete(relation);
      if (toSet.size === 0) {
        this.relationIndex.byTo.delete(relation.to);
      }
    }

    // Remove from byType index
    const typeSet = this.relationIndex.byType.get(relation.relationType);
    if (typeSet) {
      typeSet.delete(relation);
      if (typeSet.size === 0) {
        this.relationIndex.byType.delete(relation.relationType);
      }
    }

    // Remove from byFromTo index
    const fromMap = this.relationIndex.byFromTo.get(relation.from);
    if (fromMap) {
      const toSet = fromMap.get(relation.to);
      if (toSet) {
        toSet.delete(relation);
        if (toSet.size === 0) {
          fromMap.delete(relation.to);
          if (fromMap.size === 0) {
            this.relationIndex.byFromTo.delete(relation.from);
          }
        }
      }
    }
  }

  private tokenizeText(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 0);
  }

  // Public API methods

  async createEntity(entityData: Entity): Promise<Entity> {
    await this.initialize();
    
    const entity = ValidationUtils.validateEntity(entityData);
    
    if (this.entityIndex.byName.has(entity.name)) {
      throw new StorageError(`Entity '${entity.name}' already exists`);
    }

    // Add to index
    this.entityIndex.byName.set(entity.name, entity);
    this.addEntityToIndex(entity);

    // Write to disk
    const record: StorageRecord = {
      type: 'entity',
      id: entity.name,
      data: this.serializeEntity(entity),
      version: entity.metadata.version,
      timestamp: new Date().toISOString(),
      operation: 'create',
    };

    await this.writeRecord(this.getEntityFilePath(), record);
    
    return entity;
  }

  async getEntity(name: string): Promise<Entity> {
    await this.initialize();
    
    const entity = this.entityIndex.byName.get(name);
    if (!entity) {
      throw new EntityNotFoundError(name);
    }
    
    return entity;
  }

  async getAllEntities(): Promise<Entity[]> {
    await this.initialize();
    return Array.from(this.entityIndex.byName.values());
  }

  async updateEntity(name: string, updates: Partial<Entity>): Promise<Entity> {
    await this.initialize();
    
    const existingEntity = await this.getEntity(name);
    
    // Remove from indexes
    this.removeEntityFromIndex(existingEntity);
    
    // Create updated entity
    const updatedEntity: Entity = {
      ...existingEntity,
      ...updates,
      name: existingEntity.name, // Name cannot be changed
      metadata: {
        ...existingEntity.metadata,
        ...updates.metadata,
        updatedAt: new Date(),
        version: existingEntity.metadata.version + 1,
      },
    };

    // Update in index
    this.entityIndex.byName.set(name, updatedEntity);
    this.addEntityToIndex(updatedEntity);

    // Write to disk
    const record: StorageRecord = {
      type: 'entity',
      id: name,
      data: this.serializeEntity(updatedEntity),
      version: updatedEntity.metadata.version,
      timestamp: new Date().toISOString(),
      operation: 'update',
    };

    await this.writeRecord(this.getEntityFilePath(), record);
    
    return updatedEntity;
  }

  async deleteEntity(name: string): Promise<void> {
    await this.initialize();
    
    const entity = await this.getEntity(name);
    
    // Remove from indexes
    this.entityIndex.byName.delete(name);
    this.removeEntityFromIndex(entity);

    // Remove related relations
    const relationsToDelete: Relation[] = [];
    
    // Find relations where this entity is involved
    const outgoingRelations = this.relationIndex.byFrom.get(name);
    if (outgoingRelations) {
      relationsToDelete.push(...Array.from(outgoingRelations));
    }
    
    const incomingRelations = this.relationIndex.byTo.get(name);
    if (incomingRelations) {
      relationsToDelete.push(...Array.from(incomingRelations));
    }
    
    // Remove relations from indexes
    for (const relation of relationsToDelete) {
      this.removeRelationFromIndex(relation);
      
      // Write relation deletion to disk
      const relationRecord: StorageRecord = {
        type: 'relation',
        id: `${relation.from}-${relation.to}-${relation.relationType}`,
        data: this.serializeRelation(relation),
        version: 1,
        timestamp: new Date().toISOString(),
        operation: 'delete',
      };
      
      await this.writeRecord(this.getRelationFilePath(), relationRecord);
    }

    // Write entity deletion to disk
    const record: StorageRecord = {
      type: 'entity',
      id: name,
      data: this.serializeEntity(entity),
      version: entity.metadata.version,
      timestamp: new Date().toISOString(),
      operation: 'delete',
    };

    await this.writeRecord(this.getEntityFilePath(), record);
  }

  async createRelation(relationData: Relation): Promise<Relation> {
    await this.initialize();
    
    const relation = ValidationUtils.validateRelation(relationData);
    
    // Check if entities exist
    if (!this.entityIndex.byName.has(relation.from)) {
      throw new EntityNotFoundError(relation.from);
    }
    if (!this.entityIndex.byName.has(relation.to)) {
      throw new EntityNotFoundError(relation.to);
    }

    // Check for duplicate relation
    const existingRelations = this.relationIndex.byFromTo.get(relation.from)?.get(relation.to);
    if (existingRelations) {
      for (const existing of existingRelations) {
        if (existing.relationType === relation.relationType) {
          throw new StorageError(
            `Relation '${relation.from}' -> '${relation.to}' (${relation.relationType}) already exists`
          );
        }
      }
    }

    // Add to index
    this.addRelationToIndex(relation);

    // Write to disk
    const record: StorageRecord = {
      type: 'relation',
      id: `${relation.from}-${relation.to}-${relation.relationType}`,
      data: this.serializeRelation(relation),
      version: 1,
      timestamp: new Date().toISOString(),
      operation: 'create',
    };

    await this.writeRecord(this.getRelationFilePath(), record);
    
    return relation;
  }

  async getRelation(from: string, to: string, relationType: string): Promise<Relation> {
    await this.initialize();
    
    const relations = this.relationIndex.byFromTo.get(from)?.get(to);
    if (!relations) {
      throw new RelationNotFoundError(from, to, relationType);
    }
    
    for (const relation of relations) {
      if (relation.relationType === relationType) {
        return relation;
      }
    }
    
    throw new RelationNotFoundError(from, to, relationType);
  }

  async getAllRelations(): Promise<Relation[]> {
    await this.initialize();
    
    const relations: Relation[] = [];
    for (const fromMap of this.relationIndex.byFromTo.values()) {
      for (const relationSet of fromMap.values()) {
        relations.push(...Array.from(relationSet));
      }
    }
    
    return relations;
  }

  async deleteRelation(from: string, to: string, relationType: string): Promise<void> {
    await this.initialize();
    
    const relation = await this.getRelation(from, to, relationType);
    
    // Remove from indexes
    this.removeRelationFromIndex(relation);

    // Write deletion to disk
    const record: StorageRecord = {
      type: 'relation',
      id: `${from}-${to}-${relationType}`,
      data: this.serializeRelation(relation),
      version: 1,
      timestamp: new Date().toISOString(),
      operation: 'delete',
    };

    await this.writeRecord(this.getRelationFilePath(), record);
  }

  async getKnowledgeGraph(): Promise<KnowledgeGraph> {
    await this.initialize();
    
    const entities = await this.getAllEntities();
    const relations = await this.getAllRelations();
    
    return {
      entities,
      relations,
      metadata: {
        version: '1.0.0',
        createdAt: new Date(),
        lastModified: new Date(),
        entityCount: entities.length,
        relationCount: relations.length,
      },
    };
  }

  // Search methods will be implemented in the next file
  getEntityIndex(): EntityIndex {
    return this.entityIndex;
  }

  getRelationIndex(): RelationIndex {
    return this.relationIndex;
  }
}