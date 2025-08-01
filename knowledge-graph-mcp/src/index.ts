#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { KnowledgeGraphTools } from './tools/knowledgeGraphTools.js';
import { DEFAULT_CONFIG, ServerConfig } from './models/types.js';

// Get data path from environment or use default
const currentDir = dirname(fileURLToPath(import.meta.url));
const defaultDataPath = join(currentDir, '..', 'data');

const config: ServerConfig = {
  ...DEFAULT_CONFIG,
  storage: {
    ...DEFAULT_CONFIG.storage,
    dataPath: process.env.KNOWLEDGE_GRAPH_DATA_PATH || defaultDataPath,
  },
};

const knowledgeGraphTools = new KnowledgeGraphTools(config);

// Define all MCP tools
const TOOLS: Tool[] = [
  {
    name: "create_entities",
    description: "Create multiple new entities in the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        entities: {
          type: "array",
          description: "Array of entities to create",
          items: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description: "Unique name/identifier for the entity",
                minLength: 1,
                maxLength: 100,
              },
              entityType: {
                type: "string",
                description: "Type/category of the entity (e.g., 'person', 'organization', 'event')",
                minLength: 1,
                maxLength: 50,
              },
              observations: {
                type: "array",
                description: "Array of observations (facts) about this entity",
                items: {
                  type: "string",
                  minLength: 1,
                  maxLength: 1000,
                },
                default: [],
              },
            },
            required: ["name", "entityType"],
            additionalProperties: false,
          },
        },
      },
      required: ["entities"],
      additionalProperties: false,
    },
  },
  {
    name: "create_relations",
    description: "Create multiple new relations between entities in the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        relations: {
          type: "array",
          description: "Array of relations to create",
          items: {
            type: "object",
            properties: {
              from: {
                type: "string",
                description: "Name of the source entity",
                minLength: 1,
              },
              to: {
                type: "string",
                description: "Name of the target entity",
                minLength: 1,
              },
              relationType: {
                type: "string",
                description: "Type of relationship in active voice (e.g., 'works_at', 'located_in', 'knows')",
                minLength: 1,
                maxLength: 50,
              },
            },
            required: ["from", "to", "relationType"],
            additionalProperties: false,
          },
        },
      },
      required: ["relations"],
      additionalProperties: false,
    },
  },
  {
    name: "add_observations",
    description: "Add new observations to existing entities in the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        observations: {
          type: "array",
          description: "Array of observation batches to add",
          items: {
            type: "object",
            properties: {
              entityName: {
                type: "string",
                description: "Name of the entity to add observations to",
                minLength: 1,
              },
              contents: {
                type: "array",
                description: "Array of observation content strings to add",
                items: {
                  type: "string",
                  minLength: 1,
                  maxLength: 1000,
                },
                minItems: 1,
              },
            },
            required: ["entityName", "contents"],
            additionalProperties: false,
          },
        },
      },
      required: ["observations"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_entities",
    description: "Delete multiple entities and their associated relations from the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        entityNames: {
          type: "array",
          description: "Array of entity names to delete",
          items: {
            type: "string",
            minLength: 1,
          },
          minItems: 1,
        },
      },
      required: ["entityNames"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_observations",
    description: "Delete specific observations from entities in the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        deletions: {
          type: "array",
          description: "Array of observation deletions to perform",
          items: {
            type: "object",
            properties: {
              entityName: {
                type: "string",
                description: "Name of the entity containing the observations",
                minLength: 1,
              },
              observations: {
                type: "array",
                description: "Array of observation strings to delete",
                items: {
                  type: "string",
                  minLength: 1,
                },
                minItems: 1,
              },
            },
            required: ["entityName", "observations"],
            additionalProperties: false,
          },
        },
      },
      required: ["deletions"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_relations",
    description: "Delete multiple relations from the knowledge graph",
    inputSchema: {
      type: "object",
      properties: {
        relations: {
          type: "array",
          description: "Array of relations to delete",
          items: {
            type: "object",
            properties: {
              from: {
                type: "string",
                description: "Name of the source entity",
                minLength: 1,
              },
              to: {
                type: "string",
                description: "Name of the target entity",
                minLength: 1,
              },
              relationType: {
                type: "string",
                description: "Type of relationship to delete",
                minLength: 1,
              },
            },
            required: ["from", "to", "relationType"],
            additionalProperties: false,
          },
        },
      },
      required: ["relations"],
      additionalProperties: false,
    },
  },
  {
    name: "read_graph",
    description: "Read the entire knowledge graph structure",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "search_nodes",
    description: "Search for nodes in the knowledge graph based on a query string",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query to match against entity names, types, and observation content",
          minLength: 1,
          maxLength: 200,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "open_nodes",
    description: "Retrieve specific nodes and their interconnections by entity names",
    inputSchema: {
      type: "object",
      properties: {
        names: {
          type: "array",
          description: "Array of entity names to retrieve",
          items: {
            type: "string",
            minLength: 1,
          },
          minItems: 1,
          maxItems: 100,
        },
      },
      required: ["names"],
      additionalProperties: false,
    },
  },
];

// Create MCP server instance
const server = new Server(
  {
    name: "knowledge-graph-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Handle tool list requests
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS,
  };
});

// Handle tool call requests
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result: any;

    switch (name) {
      case "create_entities":
        result = await knowledgeGraphTools.createEntities(args?.entities);
        break;

      case "create_relations":
        result = await knowledgeGraphTools.createRelations(args?.relations);
        break;

      case "add_observations":
        result = await knowledgeGraphTools.addObservations(args?.observations);
        break;

      case "delete_entities":
        result = await knowledgeGraphTools.deleteEntities(args?.entityNames);
        break;

      case "delete_observations":
        result = await knowledgeGraphTools.deleteObservations(args?.deletions);
        break;

      case "delete_relations":
        result = await knowledgeGraphTools.deleteRelations(args?.relations);
        break;

      case "read_graph":
        result = await knowledgeGraphTools.readGraph();
        break;

      case "search_nodes":
        result = await knowledgeGraphTools.searchNodes(args?.query);
        break;

      case "open_nodes":
        result = await knowledgeGraphTools.openNodes(args?.names);
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    // Format response based on whether it's a batch operation or single operation
    let responseText: string;
    if (result.results && Array.isArray(result.results)) {
      // Batch operation response
      responseText = JSON.stringify({
        success: result.success,
        summary: result.summary,
        results: result.results.map((r: any) => ({
          success: r.success,
          data: r.data,
          error: r.error ? {
            name: r.error.name,
            message: r.error.message,
            code: r.error.code,
          } : undefined,
          operationId: r.operationId,
          timestamp: r.timestamp,
        })),
        timestamp: result.timestamp,
      }, null, 2);
    } else {
      // Single operation response
      responseText = JSON.stringify({
        success: result.success,
        data: result.data,
        error: result.error ? {
          name: result.error.name,
          message: result.error.message,
          code: result.error.code,
        } : undefined,
        operationId: result.operationId,
        timestamp: result.timestamp,
      }, null, 2);
    }

    return {
      content: [
        {
          type: "text",
          text: responseText,
        },
      ],
      isError: !result.success,
    };
  } catch (error) {
    console.error(`Error executing tool ${name}:`, error);
    
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            success: false,
            error: {
              name: error instanceof Error ? error.constructor.name : 'UnknownError',
              message: error instanceof Error ? error.message : String(error),
              code: 'INTERNAL_ERROR',
            },
            operationId: 'unknown',
            timestamp: new Date(),
          }, null, 2),
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  try {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Knowledge Graph MCP Server running on stdio");
  } catch (error) {
    console.error("Fatal error starting server:", error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.error('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.error('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// Start the server
main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});