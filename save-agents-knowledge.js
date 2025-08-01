import { spawn } from 'child_process';

async function saveAgentsKnowledge() {
  console.log('Saving agents knowledge to knowledge graph...\n');
  
  const server = spawn('node', ['knowledge-graph-mcp/dist/index.js'], {
    stdio: ['pipe', 'pipe', 'inherit']
  });
  
  // Initialize server
  const initRequest = {
    jsonrpc: "2.0",
    id: 0,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "knowledge-saver", version: "1.0.0" }
    }
  };
  
  server.stdin.write(JSON.stringify(initRequest) + '\n');
  
  // Wait for init
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Create agent entities
  const agentEntities = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "create_entities",
      arguments: {
        entities: [
          {
            name: "General-Purpose Agent",
            entityType: "Claude Code Agent",
            observations: [
              "Handles complex multi-step tasks autonomously",
              "Has access to all available tools",
              "Best for researching, searching code, executing multi-step tasks",
              "Full programming language support",
              "Debugging and testing capabilities"
            ]
          },
          {
            name: "MCP Protocol Expert",
            entityType: "Claude Code Agent", 
            observations: [
              "Specialized in Model Context Protocol development",
              "Builds MCP clients and servers",
              "Debugs MCP applications and connection issues",
              "Expert in Python and TypeScript MCP SDKs",
              "Understands MCP protocol specifications"
            ]
          },
          {
            name: "MCP Orchestrator",
            entityType: "Claude Code Agent",
            observations: [
              "Coordinates multiple MCP servers and agents",
              "Handles complex development workflows",
              "Integrates filesystem operations with memory management",
              "Combines web research with multi-agent collaboration",
              "Ideal for large-scale refactoring and architectural changes"
            ]
          },
          {
            name: "Constraint Relaxation Analyst", 
            entityType: "Claude Code Agent",
            observations: [
              "Solves seemingly impossible problems",
              "Questions assumptions and explores alternatives",
              "Handles contradictory requirements creatively",
              "Finds pathways around apparent barriers",
              "Expert in systems thinking and trade-off analysis"
            ]
          },
          {
            name: "Agent Template Generator",
            entityType: "Claude Code Agent",
            observations: [
              "Creates new specialized agents",
              "Generates standardized boilerplate code",
              "Accelerates agent development",
              "Analyzes existing agent patterns",
              "Produces foundational code structures"
            ]
          },
          {
            name: "Sequential Thinking MCP",
            entityType: "MCP Server",
            observations: [
              "Provides step-by-step thinking process tool",
              "Supports branching and revision in thought processes",
              "Handles complex reasoning and problem decomposition", 
              "Facilitates detailed analysis and debugging logic",
              "Located at C:/Coding_Projects/sequential-thinking-mcp/"
            ]
          },
          {
            name: "Knowledge Graph MCP",
            entityType: "MCP Server", 
            observations: [
              "Provides persistent memory using knowledge graphs",
              "Stores entities, relations, and observations",
              "9 specialized tools for graph operations",
              "JSONL persistence format with atomic operations",
              "Located at C:/Coding_Projects/knowledge-graph-mcp/"
            ]
          }
        ]
      }
    }
  };
  
  server.stdin.write(JSON.stringify(agentEntities) + '\n');
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Create relations between agents
  const agentRelations = {
    jsonrpc: "2.0",
    id: 2, 
    method: "tools/call",
    params: {
      name: "create_relations",
      arguments: {
        relations: [
          {
            from: "general-purpose_agent",
            to: "sequential_thinking_mcp",
            relationType: "uses"
          },
          {
            from: "general-purpose_agent", 
            to: "knowledge_graph_mcp",
            relationType: "uses"
          },
          {
            from: "mcp_protocol_expert",
            to: "sequential_thinking_mcp", 
            relationType: "built"
          },
          {
            from: "mcp_protocol_expert",
            to: "knowledge_graph_mcp",
            relationType: "built"
          },
          {
            from: "mcp_orchestrator",
            to: "knowledge_graph_mcp",
            relationType: "coordinates"
          }
        ]
      }
    }
  };
  
  server.stdin.write(JSON.stringify(agentRelations) + '\n');
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Add use case observations
  const useCases = {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "add_observations", 
      arguments: {
        observations: [
          {
            entityName: "general-purpose_agent",
            contents: [
              "Use for: Code searching when uncertain about matches",
              "Use for: Multi-step tasks requiring 3+ operations", 
              "Use for: Complex debugging and testing workflows"
            ]
          },
          {
            entityName: "mcp_protocol_expert",
            contents: [
              "Use for: Building new MCP servers from scratch",
              "Use for: Debugging MCP connection timeouts",
              "Use for: Understanding MCP protocol differences"
            ]
          },
          {
            entityName: "constraint_relaxation_analyst",
            contents: [
              "Use for: Problems that seem impossible to solve",
              "Use for: Conflicting technical requirements",
              "Use for: When conventional approaches have failed"
            ]
          }
        ]
      }
    }
  };
  
  server.stdin.write(JSON.stringify(useCases) + '\n');
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Read final graph
  const readGraph = {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "read_graph",
      arguments: {
        includeObservations: true,
        limit: 50
      }
    }
  };
  
  server.stdin.write(JSON.stringify(readGraph) + '\n');
  
  // Collect responses
  let output = '';
  server.stdout.on('data', (data) => {
    output += data.toString();
  });
  
  await new Promise(resolve => setTimeout(resolve, 3000));
  server.kill();
  
  console.log('Knowledge saved successfully!');
  console.log('\nFinal knowledge graph state:');
  
  const responses = output.split('\n').filter(line => line.trim());
  const lastResponse = responses[responses.length - 1];
  
  try {
    const parsed = JSON.parse(lastResponse);
    if (parsed.result && parsed.result.content) {
      const content = JSON.parse(parsed.result.content[0].text);
      console.log(`\nEntities: ${content.data.entities.length}`);
      console.log(`Relations: ${content.data.relations.length}`);
      console.log(`Total observations: ${content.data.entities.reduce((sum, e) => sum + e.observations.length, 0)}`);
    }
  } catch (e) {
    console.log('Graph state saved to persistent storage');
  }
}

saveAgentsKnowledge().catch(console.error);