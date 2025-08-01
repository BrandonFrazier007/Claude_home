import {
  Entity,
  Relation,
  SearchResult,
  SearchQuery,
  GraphNode,
  TraversalOptions,
  EntityIndex,
  RelationIndex,
} from '../models/types.js';

export class SearchEngine {
  constructor(
    private entityIndex: EntityIndex,
    private relationIndex: RelationIndex
  ) {}

  search(query: SearchQuery): SearchResult {
    const startTime = Date.now();
    const results = new Set<string>();
    const foundEntities: Entity[] = [];
    const foundRelations: Relation[] = [];

    // Tokenize query
    const queryTokens = this.tokenizeQuery(query.query);
    
    // Search in entity names (exact and fuzzy)
    for (const [entityName, entity] of this.entityIndex.byName) {
      if (this.matchesQuery(entityName, queryTokens, query.fuzzy)) {
        results.add(entityName);
      }
    }

    // Search in entity types
    for (const [entityType, entityNames] of this.entityIndex.byType) {
      if (query.entityTypes && !query.entityTypes.includes(entityType)) {
        continue;
      }
      
      if (this.matchesQuery(entityType, queryTokens, query.fuzzy)) {
        for (const entityName of entityNames) {
          results.add(entityName);
        }
      }
    }

    // Search in observations if enabled
    if (query.includeObservations) {
      for (const token of queryTokens) {
        // Exact match in observation index
        const exactMatches = this.entityIndex.byObservation.get(token.toLowerCase());
        if (exactMatches) {
          for (const entityName of exactMatches) {
            results.add(entityName);
          }
        }

        // Fuzzy search in observations if enabled
        if (query.fuzzy) {
          for (const [word, entityNames] of this.entityIndex.byObservation) {
            if (this.calculateLevenshteinDistance(token.toLowerCase(), word) <= 2) {
              for (const entityName of entityNames) {
                results.add(entityName);
              }
            }
          }
        }
      }
    }

    // Full text search
    for (const token of queryTokens) {
      const matches = this.entityIndex.fullText.get(token.toLowerCase());
      if (matches) {
        for (const entityName of matches) {
          results.add(entityName);
        }
      }
    }

    // Collect matching entities
    for (const entityName of results) {
      const entity = this.entityIndex.byName.get(entityName);
      if (entity) {
        foundEntities.push(entity);
      }
    }

    // Find relations between found entities if enabled
    if (query.includeRelations && foundEntities.length > 1) {
      const entityNames = new Set(foundEntities.map(e => e.name));
      
      for (const entity of foundEntities) {
        // Find outgoing relations
        const outgoingRelations = this.relationIndex.byFrom.get(entity.name);
        if (outgoingRelations) {
          for (const relation of outgoingRelations) {
            if (entityNames.has(relation.to)) {
              foundRelations.push(relation);
            }
          }
        }
      }
    }

    // Apply limit
    const limitedEntities = foundEntities.slice(0, query.limit);
    
    const queryTime = Date.now() - startTime;
    
    return {
      entities: limitedEntities,
      relations: foundRelations,
      totalCount: foundEntities.length,
      queryTime,
      suggestions: this.generateSuggestions(query.query, foundEntities),
    };
  }

  searchNodes(query: string): { entities: Entity[]; relations: Relation[] } {
    const searchQuery: SearchQuery = {
      query,
      limit: 1000,
      fuzzy: true,
      includeObservations: true,
      includeRelations: true,
    };
    
    const result = this.search(searchQuery);
    return {
      entities: result.entities,
      relations: result.relations,
    };
  }

  openNodes(names: string[]): { entities: Entity[]; relations: Relation[] } {
    const entities: Entity[] = [];
    const relations: Relation[] = [];
    const entityNames = new Set<string>();

    // Collect entities
    for (const name of names) {
      const entity = this.entityIndex.byName.get(name);
      if (entity) {
        entities.push(entity);
        entityNames.add(entity.name);
      }
    }

    // Find relations between the entities
    for (const entityName of entityNames) {
      const outgoingRelations = this.relationIndex.byFrom.get(entityName);
      if (outgoingRelations) {
        for (const relation of outgoingRelations) {
          if (entityNames.has(relation.to)) {
            relations.push(relation);
          }
        }
      }
    }

    return { entities, relations };
  }

  traverseGraph(startEntity: string, options: TraversalOptions): GraphNode[] {
    const visited = new Set<string>();
    const results: GraphNode[] = [];
    const queue: { name: string; depth: number }[] = [{ name: startEntity, depth: 0 }];

    while (queue.length > 0 && results.length < 1000) { // Safety limit
      const { name, depth } = queue.shift()!;
      
      if (visited.has(name) || depth > options.maxDepth) {
        continue;
      }
      
      visited.add(name);
      
      const entity = this.entityIndex.byName.get(name);
      if (!entity) {
        continue;
      }

      const node: GraphNode = {
        entity,
        relations: {
          inbound: [],
          outbound: [],
        },
        depth,
      };

      // Get outbound relations
      if (options.direction === 'outbound' || options.direction === 'both') {
        const outgoingRelations = this.relationIndex.byFrom.get(name);
        if (outgoingRelations) {
          for (const relation of outgoingRelations) {
            if (!options.relationTypes || options.relationTypes.includes(relation.relationType)) {
              node.relations.outbound.push(relation);
              
              if (depth < options.maxDepth) {
                queue.push({ name: relation.to, depth: depth + 1 });
              }
            }
          }
        }
      }

      // Get inbound relations
      if (options.direction === 'inbound' || options.direction === 'both') {
        const incomingRelations = this.relationIndex.byTo.get(name);
        if (incomingRelations) {
          for (const relation of incomingRelations) {
            if (!options.relationTypes || options.relationTypes.includes(relation.relationType)) {
              node.relations.inbound.push(relation);
              
              if (depth < options.maxDepth) {
                queue.push({ name: relation.from, depth: depth + 1 });
              }
            }
          }
        }
      }

      results.push(node);
    }

    return results;
  }

  findShortestPath(from: string, to: string): string[] {
    if (from === to) return [from];
    
    const queue: { name: string; path: string[] }[] = [{ name: from, path: [from] }];
    const visited = new Set<string>();
    
    while (queue.length > 0) {
      const { name, path } = queue.shift()!;
      
      if (visited.has(name)) continue;
      visited.add(name);
      
      const outgoingRelations = this.relationIndex.byFrom.get(name);
      if (outgoingRelations) {
        for (const relation of outgoingRelations) {
          if (relation.to === to) {
            return [...path, relation.to];
          }
          
          if (!visited.has(relation.to)) {
            queue.push({
              name: relation.to,
              path: [...path, relation.to],
            });
          }
        }
      }
    }
    
    return []; // No path found
  }

  getEntityNeighbors(entityName: string, maxDistance = 1): Entity[] {
    const neighbors = new Set<string>();
    const queue: { name: string; distance: number }[] = [{ name: entityName, distance: 0 }];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const { name, distance } = queue.shift()!;
      
      if (visited.has(name) || distance > maxDistance) continue;
      visited.add(name);
      
      if (distance > 0) {
        neighbors.add(name);
      }

      // Add connected entities
      const outgoingRelations = this.relationIndex.byFrom.get(name);
      if (outgoingRelations) {
        for (const relation of outgoingRelations) {
          if (!visited.has(relation.to)) {
            queue.push({ name: relation.to, distance: distance + 1 });
          }
        }
      }

      const incomingRelations = this.relationIndex.byTo.get(name);
      if (incomingRelations) {
        for (const relation of incomingRelations) {
          if (!visited.has(relation.from)) {
            queue.push({ name: relation.from, distance: distance + 1 });
          }
        }
      }
    }

    const entities: Entity[] = [];
    for (const neighborName of neighbors) {
      const entity = this.entityIndex.byName.get(neighborName);
      if (entity) {
        entities.push(entity);
      }
    }

    return entities;
  }

  private tokenizeQuery(query: string): string[] {
    return query
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 0);
  }

  private matchesQuery(text: string, queryTokens: string[], fuzzy: boolean): boolean {
    const textLower = text.toLowerCase();
    
    // Exact match
    for (const token of queryTokens) {
      if (textLower.includes(token)) {
        return true;
      }
    }

    // Fuzzy match
    if (fuzzy) {
      const textTokens = this.tokenizeQuery(text);
      for (const queryToken of queryTokens) {
        for (const textToken of textTokens) {
          if (this.calculateLevenshteinDistance(queryToken, textToken) <= 2) {
            return true;
          }
        }
      }
    }

    return false;
  }

  private calculateLevenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  private generateSuggestions(query: string, entities: Entity[]): string[] {
    const suggestions: string[] = [];
    const queryLower = query.toLowerCase();
    
    // Suggest similar entity names
    for (const [entityName] of this.entityIndex.byName) {
      if (entityName.toLowerCase().includes(queryLower) && 
          !entities.some(e => e.name === entityName)) {
        suggestions.push(entityName);
      }
    }
    
    // Suggest entity types
    for (const entityType of this.entityIndex.byType.keys()) {
      if (entityType.toLowerCase().includes(queryLower)) {
        suggestions.push(`type:${entityType}`);
      }
    }
    
    return suggestions.slice(0, 5); // Limit suggestions
  }

  getStatistics(): {
    entityCount: number;
    relationCount: number;
    entityTypes: string[];
    relationTypes: string[];
    averageObservationsPerEntity: number;
    averageRelationsPerEntity: number;
  } {
    const entityCount = this.entityIndex.byName.size;
    const relationCount = this.getAllRelationsCount();
    const entityTypes = Array.from(this.entityIndex.byType.keys());
    const relationTypes = Array.from(this.relationIndex.byType.keys());
    
    let totalObservations = 0;
    for (const entity of this.entityIndex.byName.values()) {
      totalObservations += entity.observations.length;
    }
    
    const averageObservationsPerEntity = entityCount > 0 ? totalObservations / entityCount : 0;
    const averageRelationsPerEntity = entityCount > 0 ? relationCount / entityCount : 0;
    
    return {
      entityCount,
      relationCount,
      entityTypes,
      relationTypes,
      averageObservationsPerEntity,
      averageRelationsPerEntity,
    };
  }

  private getAllRelationsCount(): number {
    let count = 0;
    for (const fromMap of this.relationIndex.byFromTo.values()) {
      for (const relationSet of fromMap.values()) {
        count += relationSet.size;
      }
    }
    return count;
  }
}