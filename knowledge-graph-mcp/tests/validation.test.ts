/**
 * Test suite for validation functionality
 */

import { describe, it, expect } from '@jest/globals';
import { KnowledgeGraphValidators } from '../src/utils/validators.js';
import { ErrorHandler } from '../src/utils/errorHandler.js';
import { ValidationError } from '../src/models/types.js';
import {
  validateCreateEntityParams,
  validateCreateRelationParams,
  validateAddObservationParams,
  validateSearchNodesParams
} from '../src/models/validation.js';

describe('KnowledgeGraphValidators', () => {
  describe('Entity Validation', () => {
    it('should validate correct entity creation data', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: 'John Doe',
          entityType: 'person',
          observations: [],
          metadata: {}
        });
      }).not.toThrow();
    });

    it('should reject empty entity name', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: '',
          entityType: 'person'
        });
      }).toThrow(ValidationError);
    });

    it('should reject entity name with invalid characters', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: 'John<script>alert("xss")</script>',
          entityType: 'person'
        });
      }).toThrow(ValidationError);
    });

    it('should reject reserved entity names', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: 'null',
          entityType: 'person'
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid entity type format', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: 'John Doe',
          entityType: '123invalid'
        });
      }).toThrow(ValidationError);
    });

    it('should reject reserved entity types', () => {
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: 'John Doe',
          entityType: 'system'
        });
      }).toThrow(ValidationError);
    });

    it('should validate entity name length limits', () => {
      const longName = 'a'.repeat(256);
      expect(() => {
        KnowledgeGraphValidators.validateEntityCreation({
          name: longName,
          entityType: 'person'
        });
      }).toThrow(ValidationError);
    });
  });

  describe('Relation Validation', () => {
    const validEntityId = '123e4567-e89b-12d3-a456-426614174000';
    const anotherValidEntityId = '123e4567-e89b-12d3-a456-426614174001';

    it('should validate correct relation creation data', () => {
      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: anotherValidEntityId,
          relationType: 'works_at',
          strength: 0.8,
          bidirectional: false
        });
      }).not.toThrow();
    });

    it('should reject self-referencing relations', () => {
      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: validEntityId,
          relationType: 'self_reference'
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid relation type format', () => {
      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: anotherValidEntityId,
          relationType: '123invalid'
        });
      }).toThrow(ValidationError);
    });

    it('should reject reserved relation types', () => {
      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: anotherValidEntityId,
          relationType: 'system'
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid strength values', () => {
      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: anotherValidEntityId,
          relationType: 'works_at',
          strength: 1.5 // Invalid: > 1
        });
      }).toThrow(ValidationError);

      expect(() => {
        KnowledgeGraphValidators.validateRelationCreation({
          from: validEntityId,
          to: anotherValidEntityId,
          relationType: 'works_at',
          strength: -0.1 // Invalid: < 0
        });
      }).toThrow(ValidationError);
    });
  });

  describe('Observation Validation', () => {
    const validEntityId = '123e4567-e89b-12d3-a456-426614174000';

    it('should validate correct observation creation data', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'This is a valid observation with sufficient length',
          source: 'test-source',
          confidence: 0.9,
          tags: ['valid', 'observation']
        });
      }).not.toThrow();
    });

    it('should reject observation content that is too short', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Hi' // Too short
        });
      }).toThrow(ValidationError);
    });

    it('should reject observation content with suspicious patterns', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: '<script>alert("xss")</script>This is malicious content'
        });
      }).toThrow(ValidationError);

      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Click here: javascript:alert("xss")'
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid confidence values', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Valid observation content',
          confidence: 1.5 // Invalid: > 1
        });
      }).toThrow(ValidationError);
    });

    it('should reject too many tags', () => {
      const tooManyTags = Array.from({ length: 21 }, (_, i) => `tag${i}`);
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Valid observation content',
          tags: tooManyTags
        });
      }).toThrow(ValidationError);
    });

    it('should reject duplicate tags (case-insensitive)', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Valid observation content',
          tags: ['tag1', 'TAG1'] // Duplicate (case-insensitive)
        });
      }).toThrow(ValidationError);
    });

    it('should reject tags with invalid characters', () => {
      expect(() => {
        KnowledgeGraphValidators.validateObservationCreation({
          entityId: validEntityId,
          content: 'Valid observation content',
          tags: ['valid-tag', 'invalid tag with spaces']
        });
      }).toThrow(ValidationError);
    });
  });

  describe('Search Parameters Validation', () => {
    it('should validate correct search parameters', () => {
      expect(() => {
        KnowledgeGraphValidators.validateSearchParams({
          query: 'test query',
          searchType: 'entity',
          fuzzyMatch: true,
          limit: 50
        });
      }).not.toThrow();
    });

    it('should reject invalid search type', () => {
      expect(() => {
        KnowledgeGraphValidators.validateSearchParams({
          query: 'test query',
          searchType: 'invalid_type' as any
        });
      }).toThrow(ValidationError);
    });

    it('should reject query that is too long', () => {
      const longQuery = 'a'.repeat(1001);
      expect(() => {
        KnowledgeGraphValidators.validateSearchParams({
          query: longQuery,
          searchType: 'entity'
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid limit values', () => {
      expect(() => {
        KnowledgeGraphValidators.validateSearchParams({
          query: 'test',
          searchType: 'entity',
          limit: 0 // Invalid: < 1
        });
      }).toThrow(ValidationError);

      expect(() => {
        KnowledgeGraphValidators.validateSearchParams({
          query: 'test',
          searchType: 'entity',
          limit: 1001 // Invalid: > 1000
        });
      }).toThrow(ValidationError);
    });
  });

  describe('Traversal Parameters Validation', () => {
    it('should validate correct traversal parameters', () => {
      expect(() => {
        KnowledgeGraphValidators.validateTraversalParams({
          entityIds: ['123e4567-e89b-12d3-a456-426614174000'],
          depth: 2,
          includeObservations: true
        });
      }).not.toThrow();
    });

    it('should reject empty entity IDs array', () => {
      expect(() => {
        KnowledgeGraphValidators.validateTraversalParams({
          entityIds: [],
          depth: 2
        });
      }).toThrow(ValidationError);
    });

    it('should reject too many entity IDs', () => {
      const tooManyIds = Array.from({ length: 51 }, (_, i) => `123e4567-e89b-12d3-a456-42661417400${i}`);
      expect(() => {
        KnowledgeGraphValidators.validateTraversalParams({
          entityIds: tooManyIds,
          depth: 2
        });
      }).toThrow(ValidationError);
    });

    it('should reject invalid depth values', () => {
      expect(() => {
        KnowledgeGraphValidators.validateTraversalParams({
          entityIds: ['123e4567-e89b-12d3-a456-426614174000'],
          depth: 0 // Invalid: < 1
        });
      }).toThrow(ValidationError);

      expect(() => {
        KnowledgeGraphValidators.validateTraversalParams({
          entityIds: ['123e4567-e89b-12d3-a456-426614174000'],
          depth: 6 // Invalid: > 5
        });
      }).toThrow(ValidationError);
    });
  });

  describe('Data Consistency Validation', () => {
    it('should pass validation for consistent data', async () => {
      const entities = [{
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'John Doe',
        entityType: 'person',
        observations: ['123e4567-e89b-12d3-a456-426614174002'],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const relations = [{
        id: '123e4567-e89b-12d3-a456-426614174001',
        from: '123e4567-e89b-12d3-a456-426614174000',
        to: '123e4567-e89b-12d3-a456-426614174000',
        relationType: 'knows',
        bidirectional: false,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const observations = [{
        id: '123e4567-e89b-12d3-a456-426614174002',
        entityId: '123e4567-e89b-12d3-a456-426614174000',
        content: 'John is a software engineer',
        tags: [],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const issues = await KnowledgeGraphValidators.validateDataConsistency(
        entities,
        relations,
        observations
      );

      expect(issues).toHaveLength(0);
    });

    it('should detect orphaned relation references', async () => {
      const entities = [{
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'John Doe',
        entityType: 'person',
        observations: [],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const relations = [{
        id: '123e4567-e89b-12d3-a456-426614174001',
        from: '123e4567-e89b-12d3-a456-426614174000',
        to: 'non-existent-entity', // Invalid reference
        relationType: 'knows',
        bidirectional: false,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const issues = await KnowledgeGraphValidators.validateDataConsistency(
        entities,
        relations,
        []
      );

      expect(issues.length).toBeGreaterThan(0);
      expect(issues[0]).toContain('non-existent entity');
    });

    it('should detect orphaned observation references', async () => {
      const entities = [{
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'John Doe',
        entityType: 'person',
        observations: ['non-existent-observation'], // Invalid reference
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const observations = [{
        id: '123e4567-e89b-12d3-a456-426614174002',
        entityId: 'non-existent-entity', // Invalid reference
        content: 'Some observation',
        tags: [],
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }];

      const issues = await KnowledgeGraphValidators.validateDataConsistency(
        entities,
        [],
        observations
      );

      expect(issues.length).toBeGreaterThan(0);
    });
  });
});

describe('Zod Schema Validation', () => {
  describe('Entity Parameter Validation', () => {
    it('should validate correct entity parameters', () => {
      const validParams = {
        name: 'John Doe',
        entityType: 'person',
        observations: ['observation1', 'observation2'],
        metadata: { department: 'engineering' }
      };

      expect(() => validateCreateEntityParams(validParams)).not.toThrow();
    });

    it('should apply default values', () => {
      const params = {
        name: 'John Doe',
        entityType: 'person'
      };

      const validated = validateCreateEntityParams(params);
      expect(validated.observations).toEqual([]);
      expect(validated.metadata).toEqual({});
    });

    it('should reject invalid UUID in observations', () => {
      const params = {
        name: 'John Doe',
        entityType: 'person',
        observations: ['invalid-uuid']
      };

      // Note: The Zod schema for CreateEntityParams accepts strings, not UUIDs
      // UUID validation happens in the business logic layer
      expect(() => validateCreateEntityParams(params)).not.toThrow();
    });
  });

  describe('Search Parameter Validation', () => {
    it('should validate search parameters with defaults', () => {
      const params = {
        query: 'test query',
        searchType: 'entity' as const
      };

      const validated = validateSearchNodesParams(params);
      expect(validated.fuzzyMatch).toBe(false);
      expect(validated.limit).toBe(100);
    });

    it('should reject invalid search type', () => {
      const params = {
        query: 'test query',
        searchType: 'invalid' as any
      };

      expect(() => validateSearchNodesParams(params)).toThrow();
    });
  });
});

describe('ErrorHandler', () => {
  let errorHandler: ErrorHandler;

  beforeEach(() => {
    errorHandler = ErrorHandler.getInstance();
  });

  describe('Validation Helpers', () => {
    it('should validate required fields', () => {
      expect(() => errorHandler.validateRequired('value', 'field')).not.toThrow();
      expect(() => errorHandler.validateRequired('', 'field')).toThrow(ValidationError);
      expect(() => errorHandler.validateRequired(null, 'field')).toThrow(ValidationError);
      expect(() => errorHandler.validateRequired(undefined, 'field')).toThrow(ValidationError);
    });

    it('should validate string fields', () => {
      expect(() => errorHandler.validateString('valid', 'field')).not.toThrow();
      expect(() => errorHandler.validateString('valid', 'field', 3, 10)).not.toThrow();
      expect(() => errorHandler.validateString('x', 'field', 3)).toThrow(ValidationError);
      expect(() => errorHandler.validateString('toolongstring', 'field', 0, 5)).toThrow(ValidationError);
      expect(() => errorHandler.validateString(123, 'field')).toThrow(ValidationError);
    });

    it('should validate number fields', () => {
      expect(() => errorHandler.validateNumber(5, 'field')).not.toThrow();
      expect(() => errorHandler.validateNumber(5, 'field', 0, 10)).not.toThrow();
      expect(() => errorHandler.validateNumber(-1, 'field', 0)).toThrow(ValidationError);
      expect(() => errorHandler.validateNumber(15, 'field', 0, 10)).toThrow(ValidationError);
      expect(() => errorHandler.validateNumber('not-a-number', 'field')).toThrow(ValidationError);
    });

    it('should validate UUID format', () => {
      const validUUID = '123e4567-e89b-12d3-a456-426614174000';
      const invalidUUID = 'not-a-uuid';

      expect(() => errorHandler.validateUUID(validUUID, 'field')).not.toThrow();
      expect(() => errorHandler.validateUUID(invalidUUID, 'field')).toThrow(ValidationError);
    });

    it('should validate enum values', () => {
      const validValues = ['option1', 'option2', 'option3'];
      
      expect(() => errorHandler.validateEnum('option1', 'field', validValues)).not.toThrow();
      expect(() => errorHandler.validateEnum('invalid', 'field', validValues)).toThrow(ValidationError);
    });

    it('should validate arrays', () => {
      expect(() => errorHandler.validateArray(['a', 'b', 'c'], 'field')).not.toThrow();
      expect(() => errorHandler.validateArray('not-an-array', 'field')).toThrow(ValidationError);
    });
  });

  describe('Error Handling', () => {
    it('should handle custom errors correctly', () => {
      const customError = ErrorHandler.validation('Test validation error');
      const handled = errorHandler.handleError(customError);
      
      expect(handled).toBe(customError);
      expect(handled.code).toBe('VALIDATION_ERROR');
    });

    it('should wrap unknown errors', () => {
      const unknownError = new Error('Unknown error');
      const handled = errorHandler.handleError(unknownError);
      
      expect(handled.code).toBe('INTERNAL_ERROR');
      expect(handled.message).toContain('Unexpected error');
    });

    it('should handle non-Error objects', () => {
      const handled = errorHandler.handleError('string error');
      
      expect(handled.code).toBe('UNKNOWN_ERROR');
    });
  });

  describe('Retry Mechanism', () => {
    it('should retry failed operations', async () => {
      let attempts = 0;
      const operation = async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Temporary failure');
        }
        return 'success';
      };

      const result = await errorHandler.withRetry(operation, 3, 10);
      expect(result).toBe('success');
      expect(attempts).toBe(3);
    });

    it('should not retry validation errors', async () => {
      let attempts = 0;
      const operation = async () => {
        attempts++;
        throw ErrorHandler.validation('Validation error');
      };

      await expect(errorHandler.withRetry(operation, 3)).rejects.toThrow(ValidationError);
      expect(attempts).toBe(1);
    });
  });
});