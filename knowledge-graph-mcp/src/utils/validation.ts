import { z } from 'zod';
import { 
  EntitySchema, 
  RelationSchema, 
  ObservationBatchSchema,
  EntityInputSchema,
  RelationInputSchema,
  ValidationError,
  Entity,
  Relation,
  EntityInput,
  RelationInput,
  ObservationBatch
} from '../models/types.js';

export class ValidationUtils {
  static validateEntity(data: unknown): Entity {
    try {
      return EntitySchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          `Entity validation failed: ${error.errors.map(e => e.message).join(', ')}`,
          { zodError: error.errors, input: data }
        );
      }
      throw error;
    }
  }

  static validateEntityInput(data: unknown): EntityInput {
    try {
      return EntityInputSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          `Entity input validation failed: ${error.errors.map(e => e.message).join(', ')}`,
          { zodError: error.errors, input: data }
        );
      }
      throw error;
    }
  }

  static validateRelation(data: unknown): Relation {
    try {
      return RelationSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          `Relation validation failed: ${error.errors.map(e => e.message).join(', ')}`,
          { zodError: error.errors, input: data }
        );
      }
      throw error;
    }
  }

  static validateRelationInput(data: unknown): RelationInput {
    try {
      return RelationInputSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          `Relation input validation failed: ${error.errors.map(e => e.message).join(', ')}`,
          { zodError: error.errors, input: data }
        );
      }
      throw error;
    }
  }

  static validateObservationBatch(data: unknown): ObservationBatch {
    try {
      return ObservationBatchSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          `Observation batch validation failed: ${error.errors.map(e => e.message).join(', ')}`,
          { zodError: error.errors, input: data }
        );
      }
      throw error;
    }
  }

  static validateEntityArray(data: unknown): EntityInput[] {
    if (!Array.isArray(data)) {
      throw new ValidationError('Expected an array of entities');
    }
    
    return data.map((item, index) => {
      try {
        return this.validateEntityInput(item);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw new ValidationError(
            `Entity at index ${index}: ${error.message}`,
            { ...error.details, index }
          );
        }
        throw error;
      }
    });
  }

  static validateRelationArray(data: unknown): RelationInput[] {
    if (!Array.isArray(data)) {
      throw new ValidationError('Expected an array of relations');
    }
    
    return data.map((item, index) => {
      try {
        return this.validateRelationInput(item);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw new ValidationError(
            `Relation at index ${index}: ${error.message}`,
            { ...error.details, index }
          );
        }
        throw error;
      }
    });
  }

  static validateObservationArray(data: unknown): ObservationBatch[] {
    if (!Array.isArray(data)) {
      throw new ValidationError('Expected an array of observation batches');
    }
    
    return data.map((item, index) => {
      try {
        return this.validateObservationBatch(item);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw new ValidationError(
            `Observation batch at index ${index}: ${error.message}`,
            { ...error.details, index }
          );
        }
        throw error;
      }
    });
  }

  static validateStringArray(data: unknown, fieldName: string): string[] {
    if (!Array.isArray(data)) {
      throw new ValidationError(`Expected ${fieldName} to be an array of strings`);
    }
    
    return data.map((item, index) => {
      if (typeof item !== 'string') {
        throw new ValidationError(
          `${fieldName} at index ${index} must be a string, got ${typeof item}`
        );
      }
      if (item.trim() === '') {
        throw new ValidationError(
          `${fieldName} at index ${index} cannot be empty`
        );
      }
      return item.trim();
    });
  }

  static sanitizeString(input: string): string {
    return input
      .trim()
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/\s+/g, ' '); // Normalize whitespace
  }

  static sanitizeEntityName(name: string): string {
    const sanitized = this.sanitizeString(name);
    
    // Remove or replace problematic characters for entity names
    return sanitized
      .replace(/[<>:"/\\|?*]/g, '_') // Replace filesystem unsafe chars
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .toLowerCase();
  }

  static validateEntityName(name: string): string {
    if (!name || typeof name !== 'string') {
      throw new ValidationError('Entity name must be a non-empty string');
    }
    
    const sanitized = this.sanitizeEntityName(name);
    
    if (sanitized.length === 0) {
      throw new ValidationError('Entity name cannot be empty after sanitization');
    }
    
    if (sanitized.length > 100) {
      throw new ValidationError('Entity name too long (max 100 characters)');
    }
    
    return sanitized;
  }

  static validateRelationType(relationType: string): string {
    if (!relationType || typeof relationType !== 'string') {
      throw new ValidationError('Relation type must be a non-empty string');
    }
    
    const sanitized = this.sanitizeString(relationType);
    
    if (sanitized.length === 0) {
      throw new ValidationError('Relation type cannot be empty');
    }
    
    if (sanitized.length > 50) {
      throw new ValidationError('Relation type too long (max 50 characters)');
    }
    
    // Ensure relation type is in lowercase snake_case for consistency
    return sanitized.toLowerCase().replace(/\s+/g, '_');
  }

  static validateEntityType(entityType: string): string {
    if (!entityType || typeof entityType !== 'string') {
      throw new ValidationError('Entity type must be a non-empty string');
    }
    
    const sanitized = this.sanitizeString(entityType);
    
    if (sanitized.length === 0) {
      throw new ValidationError('Entity type cannot be empty');
    }
    
    if (sanitized.length > 50) {
      throw new ValidationError('Entity type too long (max 50 characters)');
    }
    
    // Ensure entity type is in lowercase for consistency
    return sanitized.toLowerCase();
  }

  static validateObservation(observation: string): string {
    if (!observation || typeof observation !== 'string') {
      throw new ValidationError('Observation must be a non-empty string');
    }
    
    const sanitized = this.sanitizeString(observation);
    
    if (sanitized.length === 0) {
      throw new ValidationError('Observation cannot be empty after sanitization');
    }
    
    if (sanitized.length > 1000) {
      throw new ValidationError('Observation too long (max 1000 characters)');
    }
    
    return sanitized;
  }

  static checkCircularReference(relations: Relation[], from: string, to: string): boolean {
    // Simple cycle detection using DFS
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    
    function hasCycle(node: string): boolean {
      if (recursionStack.has(node)) {
        return true;
      }
      
      if (visited.has(node)) {
        return false;
      }
      
      visited.add(node);
      recursionStack.add(node);
      
      // Find all outgoing relations from this node
      const outgoing = relations.filter(r => r.from === node);
      
      for (const relation of outgoing) {
        if (hasCycle(relation.to)) {
          return true;
        }
      }
      
      recursionStack.delete(node);
      return false;
    }
    
    // Check if adding this relation would create a cycle
    const testRelations = [...relations, { from, to, relationType: 'test', metadata: {} }];
    
    return hasCycle(from);
  }

  static validateUniqueEntityNames(entities: EntityInput[]): void {
    const names = new Set<string>();
    const duplicates: string[] = [];
    
    for (const entity of entities) {
      const normalizedName = this.validateEntityName(entity.name);
      if (names.has(normalizedName)) {
        duplicates.push(normalizedName);
      } else {
        names.add(normalizedName);
      }
    }
    
    if (duplicates.length > 0) {
      throw new ValidationError(
        `Duplicate entity names found: ${duplicates.join(', ')}`,
        { duplicates }
      );
    }
  }

  static validateRelationReferences(relations: RelationInput[], entityNames: Set<string>): void {
    const invalidRelations: RelationInput[] = [];
    
    for (const relation of relations) {
      const fromNormalized = this.validateEntityName(relation.from);
      const toNormalized = this.validateEntityName(relation.to);
      
      if (!entityNames.has(fromNormalized) || !entityNames.has(toNormalized)) {
        invalidRelations.push(relation);
      }
    }
    
    if (invalidRelations.length > 0) {
      throw new ValidationError(
        `Relations reference non-existent entities`,
        { invalidRelations }
      );
    }
  }
}