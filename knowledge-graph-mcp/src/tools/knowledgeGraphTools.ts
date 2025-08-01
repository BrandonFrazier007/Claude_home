import { v4 as uuidv4 } from 'uuid';
import {
  Entity,
  Relation,
  EntityInput,
  RelationInput,
  ObservationBatch,
  KnowledgeGraph,
  OperationResult,
  BatchOperationResult,
  KnowledgeGraphError,
  ValidationError,
  StorageError,
  EntityNotFoundError,
  DEFAULT_CONFIG,
} from '../models/types.js';
import { ValidationUtils } from '../utils/validation.js';
import { StorageManager } from '../storage/storageManager.js';
import { SearchEngine } from '../storage/searchEngine.js';

export class KnowledgeGraphTools {
  private storageManager: StorageManager;
  private searchEngine!: SearchEngine;

  constructor(config = DEFAULT_CONFIG) {
    this.storageManager = new StorageManager(config.storage);
    // SearchEngine will be initialized after storage manager
  }

  private async ensureInitialized(): Promise<void> {
    await this.storageManager.initialize();
    
    if (!this.searchEngine) {
      this.searchEngine = new SearchEngine(
        this.storageManager.getEntityIndex(),
        this.storageManager.getRelationIndex()
      );
    }
  }

  private createOperationResult<T>(
    success: boolean, 
    data?: T, 
    error?: KnowledgeGraphError
  ): OperationResult<T> {
    return {
      success,
      data,
      error,
      operationId: uuidv4(),
      timestamp: new Date(),
    } as OperationResult<T>;
  }

  private createBatchResult<T>(results: OperationResult<T>[]): BatchOperationResult<T> {
    const successful = results.filter(r => r.success).length;
    const failed = results.length - successful;

    return {
      success: failed === 0,
      results,
      summary: {
        total: results.length,
        successful,
        failed,
      },
      timestamp: new Date(),
    } as BatchOperationResult<T>;
  }

  // Tool 1: create_entities
  async createEntities(entities: unknown): Promise<BatchOperationResult<Entity>> {
    await this.ensureInitialized();

    try {
      // Validate input
      const validatedEntities = ValidationUtils.validateEntityArray(entities);
      
      // Check for unique names
      ValidationUtils.validateUniqueEntityNames(validatedEntities);
      
      const results: OperationResult<Entity>[] = [];
      
      for (const entityInput of validatedEntities) {
        try {
          // Convert input to full entity with metadata
          const entity: Entity = {
            name: ValidationUtils.validateEntityName(entityInput.name),
            entityType: ValidationUtils.validateEntityType(entityInput.entityType),
            observations: entityInput.observations.map(obs => ValidationUtils.validateObservation(obs)),
            metadata: {
              createdAt: new Date(),
              updatedAt: new Date(),
              version: 1,
              tags: [],
              confidence: 1.0,
            },
          };

          const createdEntity = await this.storageManager.createEntity(entity);
          results.push(this.createOperationResult(true, createdEntity));
        } catch (error) {
          const knowledgeGraphError = error instanceof KnowledgeGraphError 
            ? error 
            : new StorageError(`Failed to create entity '${entityInput.name}': ${error}`);
          results.push(this.createOperationResult(false, undefined, knowledgeGraphError));
        }
      }

      return this.createBatchResult(results);
    } catch (error) {
      const validationError = error instanceof ValidationError 
        ? error 
        : new ValidationError(`Invalid input for create_entities: ${error}`);
      
      return this.createBatchResult([this.createOperationResult(false, undefined, validationError)]);
    }
  }

  // Tool 2: create_relations
  async createRelations(relations: unknown): Promise<BatchOperationResult<Relation>> {
    await this.ensureInitialized();

    try {
      // Validate input
      const validatedRelations = ValidationUtils.validateRelationArray(relations);
      
      const results: OperationResult<Relation>[] = [];
      
      for (const relationInput of validatedRelations) {
        try {
          // Convert input to full relation with metadata
          const relation: Relation = {
            from: ValidationUtils.validateEntityName(relationInput.from),
            to: ValidationUtils.validateEntityName(relationInput.to),
            relationType: ValidationUtils.validateRelationType(relationInput.relationType),
            metadata: {
              createdAt: new Date(),
              updatedAt: new Date(),
              weight: 1.0,
              bidirectional: false,
              tags: [],
            },
          };

          const createdRelation = await this.storageManager.createRelation(relation);
          results.push(this.createOperationResult(true, createdRelation));
        } catch (error) {
          const knowledgeGraphError = error instanceof KnowledgeGraphError 
            ? error 
            : new StorageError(`Failed to create relation '${relationInput.from}' -> '${relationInput.to}': ${error}`);
          results.push(this.createOperationResult(false, undefined, knowledgeGraphError));
        }
      }

      return this.createBatchResult(results);
    } catch (error) {
      const validationError = error instanceof ValidationError 
        ? error 
        : new ValidationError(`Invalid input for create_relations: ${error}`);
      
      return this.createBatchResult([this.createOperationResult(false, undefined, validationError)]);
    }
  }

  // Tool 3: add_observations
  async addObservations(observations: unknown): Promise<BatchOperationResult<{ entityName: string; addedObservations: string[] }>> {
    await this.ensureInitialized();

    try {
      // Validate input
      const validatedObservations = ValidationUtils.validateObservationArray(observations);
      
      const results: OperationResult<{ entityName: string; addedObservations: string[] }>[] = [];
      
      for (const observationBatch of validatedObservations) {
        try {
          const entityName = ValidationUtils.validateEntityName(observationBatch.entityName);
          const validatedContents = observationBatch.contents.map(obs => ValidationUtils.validateObservation(obs));
          
          // Get existing entity
          const existingEntity = await this.storageManager.getEntity(entityName);
          
          // Filter out duplicate observations
          const newObservations = validatedContents.filter(obs => 
            !existingEntity.observations.includes(obs)
          );
          
          if (newObservations.length > 0) {
            // Update entity with new observations
            const updatedEntity = await this.storageManager.updateEntity(entityName, {
              observations: [...existingEntity.observations, ...newObservations],
            });
            
            results.push(this.createOperationResult(true, {
              entityName: updatedEntity.name,
              addedObservations: newObservations,
            }));
          } else {
            results.push(this.createOperationResult(true, {
              entityName,
              addedObservations: [],
            }));
          }
        } catch (error) {
          const knowledgeGraphError = error instanceof KnowledgeGraphError 
            ? error 
            : new StorageError(`Failed to add observations to '${observationBatch.entityName}': ${error}`);
          results.push(this.createOperationResult(false, undefined, knowledgeGraphError));
        }
      }

      return this.createBatchResult(results);
    } catch (error) {
      const validationError = error instanceof ValidationError 
        ? error 
        : new ValidationError(`Invalid input for add_observations: ${error}`);
      
      return this.createBatchResult([this.createOperationResult(false, undefined, validationError)]);
    }
  }

  // Tool 4: delete_entities
  async deleteEntities(entityNames: unknown): Promise<OperationResult<string[]>> {
    await this.ensureInitialized();

    try {
      const validatedNames = ValidationUtils.validateStringArray(entityNames, 'entityNames');
      const normalizedNames = validatedNames.map(name => ValidationUtils.validateEntityName(name));
      
      const deletedNames: string[] = [];
      const errors: string[] = [];
      
      for (const entityName of normalizedNames) {
        try {
          await this.storageManager.deleteEntity(entityName);
          deletedNames.push(entityName);
        } catch (error) {
          if (error instanceof EntityNotFoundError) {
            // Silently skip non-existent entities as per API spec
            continue;
          }
          errors.push(`Failed to delete '${entityName}': ${error}`);
        }
      }
      
      if (errors.length > 0) {
        return this.createOperationResult(false, deletedNames, new StorageError(
          `Some entities could not be deleted: ${errors.join(', ')}`
        ));
      }
      
      return this.createOperationResult(true, deletedNames);
    } catch (error) {
      const validationError = error instanceof ValidationError 
        ? error 
        : new ValidationError(`Invalid input for delete_entities: ${error}`);
      
      return this.createOperationResult<string[]>(false, undefined, validationError);
    }
  }

  // Tool 5: delete_observations
  async deleteObservations(deletions: unknown): Promise<OperationResult<string[]>> {
    await this.ensureInitialized();

    try {
      if (!Array.isArray(deletions)) {
        throw new ValidationError('Expected an array of deletion objects');
      }
      
      const processedEntities: string[] = [];
      
      for (const deletion of deletions) {
        if (!deletion || typeof deletion !== 'object') {
          throw new ValidationError('Each deletion must be an object');
        }
        
        const { entityName, observations } = deletion as any;
        const normalizedEntityName = ValidationUtils.validateEntityName(entityName);
        const validatedObservations = ValidationUtils.validateStringArray(observations, 'observations');
        
        try {
          // Get existing entity
          const existingEntity = await this.storageManager.getEntity(normalizedEntityName);
          
          // Filter out observations to delete
          const remainingObservations = existingEntity.observations.filter(obs => 
            !validatedObservations.includes(obs)
          );
          
          // Update entity if observations were removed
          if (remainingObservations.length !== existingEntity.observations.length) {
            await this.storageManager.updateEntity(normalizedEntityName, {
              observations: remainingObservations,
            });
          }
          
          processedEntities.push(normalizedEntityName);
        } catch (error) {
          if (error instanceof EntityNotFoundError) {
            // Silently skip non-existent entities as per API spec
            continue;
          }
          throw error;
        }
      }
      
      return this.createOperationResult(true, processedEntities);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid input for delete_observations: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }

  // Tool 6: delete_relations
  async deleteRelations(relations: unknown): Promise<OperationResult<string[]>> {
    await this.ensureInitialized();

    try {
      const validatedRelations = ValidationUtils.validateRelationArray(relations);
      
      const deletedRelations: string[] = [];
      
      for (const relationInput of validatedRelations) {
        try {
          const from = ValidationUtils.validateEntityName(relationInput.from);
          const to = ValidationUtils.validateEntityName(relationInput.to);
          const relationType = ValidationUtils.validateRelationType(relationInput.relationType);
          
          await this.storageManager.deleteRelation(from, to, relationType);
          deletedRelations.push(`${from} -> ${to} (${relationType})`);
        } catch (error) {
          if (error instanceof KnowledgeGraphError && error.code === 'RELATION_NOT_FOUND') {
            // Silently skip non-existent relations as per API spec
            continue;
          }
          throw error;
        }
      }
      
      return this.createOperationResult(true, deletedRelations);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid input for delete_relations: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }

  // Tool 7: read_graph
  async readGraph(): Promise<OperationResult<KnowledgeGraph>> {
    await this.ensureInitialized();

    try {
      const graph = await this.storageManager.getKnowledgeGraph();
      return this.createOperationResult(true, graph);
    } catch (error) {
      const storageError = error instanceof StorageError 
        ? error 
        : new StorageError(`Failed to read knowledge graph: ${error}`);
      
      return this.createOperationResult(false, undefined, storageError);
    }
  }

  // Tool 8: search_nodes
  async searchNodes(query: unknown): Promise<OperationResult<{ entities: Entity[]; relations: Relation[] }>> {
    await this.ensureInitialized();

    try {
      if (!query || typeof query !== 'string') {
        throw new ValidationError('Query must be a non-empty string');
      }
      
      const searchQuery = ValidationUtils.sanitizeString(query);
      if (searchQuery.length === 0) {
        throw new ValidationError('Query cannot be empty after sanitization');
      }
      
      const result = this.searchEngine.searchNodes(searchQuery);
      return this.createOperationResult(true, result);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid search query: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }

  // Tool 9: open_nodes
  async openNodes(names: unknown): Promise<OperationResult<{ entities: Entity[]; relations: Relation[] }>> {
    await this.ensureInitialized();

    try {
      const validatedNames = ValidationUtils.validateStringArray(names, 'names');
      const normalizedNames = validatedNames.map(name => ValidationUtils.validateEntityName(name));
      
      const result = this.searchEngine.openNodes(normalizedNames);
      return this.createOperationResult(true, result);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid input for open_nodes: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }

  // Additional utility methods

  async getStatistics(): Promise<OperationResult<any>> {
    await this.ensureInitialized();

    try {
      const stats = this.searchEngine.getStatistics();
      return this.createOperationResult(true, stats);
    } catch (error) {
      const storageError = error instanceof StorageError 
        ? error 
        : new StorageError(`Failed to get statistics: ${error}`);
      
      return this.createOperationResult(false, undefined, storageError);
    }
  }

  async findShortestPath(from: string, to: string): Promise<OperationResult<string[]>> {
    await this.ensureInitialized();

    try {
      const normalizedFrom = ValidationUtils.validateEntityName(from);
      const normalizedTo = ValidationUtils.validateEntityName(to);
      
      const path = this.searchEngine.findShortestPath(normalizedFrom, normalizedTo);
      return this.createOperationResult(true, path);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid input for findShortestPath: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }

  async getEntityNeighbors(entityName: string, maxDistance = 1): Promise<OperationResult<Entity[]>> {
    await this.ensureInitialized();

    try {
      const normalizedName = ValidationUtils.validateEntityName(entityName);
      const neighbors = this.searchEngine.getEntityNeighbors(normalizedName, maxDistance);
      return this.createOperationResult(true, neighbors);
    } catch (error) {
      const knowledgeGraphError = error instanceof KnowledgeGraphError 
        ? error 
        : new ValidationError(`Invalid input for getEntityNeighbors: ${error}`);
      
      return this.createOperationResult(false, undefined, knowledgeGraphError);
    }
  }
}