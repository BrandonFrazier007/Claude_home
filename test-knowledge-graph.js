import { spawn } from 'child_process';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

// Test the knowledge graph MCP server
async function testKnowledgeGraph() {
  console.log('Testing Knowledge Graph MCP Server...\n');
  
  // Start the MCP server
  const server = spawn('node', ['knowledge-graph-mcp/dist/index.js'], {
    stdio: ['pipe', 'pipe', 'inherit']
  });
  
  const requests = [
    // 1. Create entities
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "create_entities",
        arguments: {
          entities: [
            {
              name: "Claude",
              entityType: "AI Assistant", 
              observations: ["Helpful AI assistant", "Created by Anthropic"],
              metadata: {
                tags: ["ai", "assistant"],
                confidence: 1.0
              }
            },
            {
              name: "Knowledge Graph",
              entityType: "Data Structure",
              observations: ["Graph-based knowledge representation", "Stores entities and relationships"],
              metadata: {
                tags: ["data", "graph", "knowledge"],
                confidence: 0.9
              }
            },
            {
              name: "MCP Server",
              entityType: "Software",
              observations: ["Model Context Protocol implementation", "Provides tools for Claude"],
              metadata: {
                tags: ["mcp", "server", "tools"],
                confidence: 1.0
              }
            }
          ]
        }
      }
    },
    
    // 2. Create relations
    {
      jsonrpc: "2.0", 
      id: 2,
      method: "tools/call",
      params: {
        name: "create_relations",
        arguments: {
          relations: [
            {
              from: "claude",
              to: "knowledge_graph", 
              relationType: "uses"
            },
            {
              from: "mcp_server", 
              to: "knowledge_graph",
              relationType: "implements"
            }
          ]
        }
      }
    },
    
    // 3. Add observations
    {
      jsonrpc: "2.0",
      id: 3, 
      method: "tools/call",
      params: {
        name: "add_observations",
        arguments: {
          observations: [
            {
              entityName: "claude",
              contents: [
                "Can remember information across conversations",
                "Uses knowledge graphs for persistent memory"
              ]
            }
          ]
        }
      }
    },
    
    // 4. Search nodes
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call", 
      params: {
        name: "search_nodes",
        arguments: {
          query: "Claude AI assistant",
          entityTypes: ["AI Assistant"],
          limit: 10
        }
      }
    },
    
    // 5. Read graph
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "read_graph",
        arguments: {
          includeObservations: true,
          limit: 20
        }
      }
    }
  ];
  
  // Initialize server
  const initRequest = {
    jsonrpc: "2.0",
    id: 0,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: {
        name: "test-client",
        version: "1.0.0"
      }
    }
  };
  
  server.stdin.write(JSON.stringify(initRequest) + '\n');
  
  // Send test requests
  for (const request of requests) {
    await new Promise(resolve => setTimeout(resolve, 500)); // Small delay
    server.stdin.write(JSON.stringify(request) + '\n');
  }
  
  // Collect responses
  let output = '';
  server.stdout.on('data', (data) => {
    output += data.toString();
  });
  
  // Wait for responses
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  server.kill();
  
  console.log('Raw server output:');
  console.log(output);
  
  // Parse and display results
  const responses = output.split('\n').filter(line => line.trim());
  responses.forEach((response, i) => {
    try {
      const parsed = JSON.parse(response);
      console.log(`\nResponse ${i + 1}:`, JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.log(`\nRaw response ${i + 1}:`, response);
    }
  });
}

testKnowledgeGraph().catch(console.error);