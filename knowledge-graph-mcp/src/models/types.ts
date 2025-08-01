import { z } from 'zod';

// Base entity schema with validation
export const EntitySchema = z.object({
  name: z.string().min(1, "Entity name cannot be empty").max(100, "Entity name too long"),
  entityType: z.string().min(1, "Entity type cannot be empty").max(50, "Entity type too long"),
  observations: z.array(z.string().min(1, "Observation cannot be empty")).default([]),
  metadata: z.object({
    createdAt: z.date().default(() => new Date()),
    updatedAt: z.date().default(() => new Date()),
    version: z.number().int().positive().default(1),
    tags: z.array(z.string()).default([]),
    confidence: z.number().min(0).max(1).default(1.0),
  }).default({}),
});

// Relation schema with validation
export const RelationSchema = z.object({
  from: z.string().min(1, "Source entity name cannot be empty"),
  to: z.string().min(1, "Target entity name cannot be empty"),
  relationType: z.string().min(1, "Relation type cannot be empty").max(50, "Relation type too long"),
  metadata: z.object({
    createdAt: z.date().default(() => new Date()),
    updatedAt: z.date().default(() => new Date()),
    weight: z.number().min(0).max(1).default(1.0),
    bidirectional: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
  }).default({}),
});

// Observation schema for batch operations
export const ObservationBatchSchema = z.object({
  entityName: z.string().min(1, "Entity name cannot be empty"),
  contents: z.array(z.string().min(1, "Observation content cannot be empty")),
  metadata: z.object({
    source: z.string().optional(),
    confidence: z.number().min(0).max(1).default(1.0),
    tags: z.array(z.string()).default([]),
  }).default({}),
});

// Search query schema
export const SearchQuerySchema = z.object({
  query: z.string().min(1, "Search query cannot be empty"),
  entityTypes: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(1000).default(100),
  fuzzy: z.boolean().default(true),
  includeObservations: z.boolean().default(true),
  includeRelations: z.boolean().default(true),
});

// Knowledge graph structure
export const KnowledgeGraphSchema = z.object({
  entities: z.array(EntitySchema),
  relations: z.array(RelationSchema),
  metadata: z.object({
    version: z.string().default("1.0.0"),
    createdAt: z.date().default(() => new Date()),
    lastModified: z.date().default(() => new Date()),
    entityCount: z.number().int().nonnegative().default(0),
    relationCount: z.number().int().nonnegative().default(0),
  }).default({}),
});

// TypeScript types derived from schemas
export type Entity = z.infer<typeof EntitySchema>;
export type Relation = z.infer<typeof RelationSchema>;
export type ObservationBatch = z.infer<typeof ObservationBatchSchema>;
export type SearchQuery = z.infer<typeof SearchQuerySchema>;
export type KnowledgeGraph = z.infer<typeof KnowledgeGraphSchema>;

// Input schemas for MCP tools (without metadata)
export const EntityInputSchema = z.object({
  name: z.string().min(1).max(100),
  entityType: z.string().min(1).max(50),
  observations: z.array(z.string().min(1)).default([]),
});

export const RelationInputSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  relationType: z.string().min(1).max(50),
});

export type EntityInput = z.infer<typeof EntityInputSchema>;
export type RelationInput = z.infer<typeof RelationInputSchema>;

// Error types
export class KnowledgeGraphError extends Error {
  constructor(message: string, public code: string, public details?: any) {
    super(message);
    this.name = 'KnowledgeGraphError';
  }
}

export class ValidationError extends KnowledgeGraphError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class StorageError extends KnowledgeGraphError {
  constructor(message: string, details?: any) {
    super(message, 'STORAGE_ERROR', details);
    this.name = 'StorageError';
  }
}

export class EntityNotFoundError extends KnowledgeGraphError {
  constructor(entityName: string) {
    super(`Entity '${entityName}' not found`, 'ENTITY_NOT_FOUND', { entityName });
    this.name = 'EntityNotFoundError';
  }
}

export class RelationNotFoundError extends KnowledgeGraphError {
  constructor(from: string, to: string, relationType: string) {
    super(`Relation '${from}' -> '${to}' (${relationType}) not found`, 'RELATION_NOT_FOUND', 
      { from, to, relationType });
    this.name = 'RelationNotFoundError';
  }
}

// Operation result types
export interface OperationResult<T = any> {
  success: boolean;
  data?: T;
  error?: KnowledgeGraphError;
  operationId: string;
  timestamp: Date;
}

export interface BatchOperationResult<T = any> {
  success: boolean;
  results: OperationResult<T>[];
  summary: {
    total: number;
    successful: number;
    failed: number;
  };
  timestamp: Date;
}

// Search result types
export interface SearchResult {
  entities: Entity[];
  relations: Relation[];
  totalCount: number;
  queryTime: number;
  suggestions?: string[];
}

// Graph traversal types
export interface TraversalOptions {
  maxDepth: number;
  includeRelations: boolean;
  relationTypes?: string[];
  direction?: 'inbound' | 'outbound' | 'both';
}

export interface GraphNode {
  entity: Entity;
  relations: {
    inbound: Relation[];
    outbound: Relation[];
  };
  depth: number;
}

// Storage format for JSONL persistence
export interface StorageRecord {
  type: 'entity' | 'relation';
  id: string;
  data: Entity | Relation;
  version: number;
  timestamp: string;
  operation: 'create' | 'update' | 'delete';
}

// Index structures for efficient querying
export interface EntityIndex {
  byName: Map<string, Entity>;
  byType: Map<string, Set<string>>;
  byObservation: Map<string, Set<string>>;
  fullText: Map<string, Set<string>>;
}

export interface RelationIndex {
  byFrom: Map<string, Set<Relation>>;
  byTo: Map<string, Set<Relation>>;
  byType: Map<string, Set<Relation>>;
  byFromTo: Map<string, Map<string, Set<Relation>>>;
}

// Configuration types
export interface StorageConfig {
  dataPath: string;
  backupPath?: string;
  enableBackups: boolean;
  backupInterval: number; // minutes
  maxBackups: number;
  enableCompression: boolean;
  enableEncryption: boolean;
  transactionTimeout: number; // milliseconds
}

export interface ServerConfig {
  storage: StorageConfig;
  search: {
    fuzzyThreshold: number;
    maxResults: number;
    enableFullText: boolean;
    indexUpdateInterval: number; // milliseconds
  };
  performance: {
    cacheSize: number;
    cacheTTL: number; // milliseconds
    enableBatching: boolean;
    batchSize: number;
  };
}

// Default configuration
export const DEFAULT_CONFIG: ServerConfig = {
  storage: {
    dataPath: './data',
    enableBackups: true,
    backupInterval: 60, // 1 hour
    maxBackups: 24, // 24 backups
    enableCompression: false,
    enableEncryption: false,
    transactionTimeout: 30000, // 30 seconds
  },
  search: {
    fuzzyThreshold: 0.7,
    maxResults: 1000,
    enableFullText: true,
    indexUpdateInterval: 5000, // 5 seconds
  },
  performance: {
    cacheSize: 10000,
    cacheTTL: 300000, // 5 minutes
    enableBatching: true,
    batchSize: 100,
  },
};