import { spawn } from 'child_process';

async function retrieveKnowledge() {
  console.log('Retrieving knowledge from Knowledge Graph MCP Server...\n');
  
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
      clientInfo: { name: "knowledge-retriever", version: "1.0.0" }
    }
  };
  
  server.stdin.write(JSON.stringify(initRequest) + '\n');
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Search for MCP Protocol Expert knowledge
  const searchRequest = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "search_nodes",
      arguments: {
        query: "MCP Protocol Expert debugging connection",
        entityTypes: ["claude code agent"],
        limit: 5
      }
    }
  };
  
  server.stdin.write(JSON.stringify(searchRequest) + '\n');
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Get specific agent details using open_nodes
  const openNodesRequest = {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: {
      name: "open_nodes",
      arguments: {
        entityNames: ["mcp_protocol_expert"],
        includeRelations: true,
        relationDepth: 2
      }
    }
  };
  
  server.stdin.write(JSON.stringify(openNodesRequest) + '\n');
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Read the full knowledge graph for context
  const readGraphRequest = {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "read_graph",
      arguments: {
        includeObservations: true,
        entityTypes: ["claude code agent", "mcp server"],
        limit: 20
      }
    }
  };
  
  server.stdin.write(JSON.stringify(readGraphRequest) + '\n');
  
  // Collect responses
  let output = '';
  server.stdout.on('data', (data) => {
    output += data.toString();
  });
  
  await new Promise(resolve => setTimeout(resolve, 2000));
  server.kill();
  
  // Parse and display results
  console.log('='.repeat(60));
  console.log('📚 RETRIEVED KNOWLEDGE BLOCK');
  console.log('='.repeat(60));
  
  const responses = output.split('\n').filter(line => line.trim());
  
  responses.forEach((response, i) => {
    try {
      const parsed = JSON.parse(response);
      if (parsed.result && parsed.result.content && parsed.id > 0) {
        const content = JSON.parse(parsed.result.content[0].text);
        
        if (parsed.id === 1) {
          console.log('\n🔍 SEARCH RESULTS for "MCP Protocol Expert debugging connection":');
          console.log('-'.repeat(50));
          if (content.data && content.data.entities) {
            content.data.entities.forEach(entity => {
              console.log(`\n📋 ${entity.name.toUpperCase()}`);
              console.log(`Type: ${entity.entityType}`);
              console.log('Observations:');
              entity.observations.forEach(obs => console.log(`  • ${obs}`));
            });
          }
        }
        
        if (parsed.id === 2) {
          console.log('\n\n🎯 DETAILED NODE INFORMATION:');
          console.log('-'.repeat(50));
          if (content.data && content.data.entities) {
            content.data.entities.forEach(entity => {
              console.log(`\n🤖 ${entity.name.replace(/_/g, ' ').toUpperCase()}`);
              console.log(`Entity Type: ${entity.entityType}`);
              console.log(`Created: ${new Date(entity.metadata.createdAt).toLocaleString()}`);
              console.log(`Version: ${entity.metadata.version}`);
              console.log('\nCapabilities & Use Cases:');
              entity.observations.forEach(obs => console.log(`  ▶ ${obs}`));
            });
          }
          
          if (content.data && content.data.relations) {
            console.log('\n🔗 RELATIONSHIPS:');
            content.data.relations.forEach(rel => {
              console.log(`  ${rel.from.replace(/_/g, ' ')} --[${rel.relationType}]--> ${rel.to.replace(/_/g, ' ')}`);
            });
          }
        }
        
        if (parsed.id === 3) {
          console.log('\n\n📊 KNOWLEDGE GRAPH OVERVIEW:');
          console.log('-'.repeat(50));
          if (content.data && content.data.metadata) {
            console.log(`Total Entities: ${content.data.metadata.entityCount}`);
            console.log(`Total Relations: ${content.data.metadata.relationCount}`);
            console.log(`Last Modified: ${new Date(content.data.metadata.lastModified).toLocaleString()}`);
          }
          
          if (content.data && content.data.entities) {
            console.log('\n🏷️ ENTITY SUMMARY:');
            const agentCount = content.data.entities.filter(e => e.entityType === 'claude code agent').length;
            const serverCount = content.data.entities.filter(e => e.entityType === 'mcp server').length;
            const otherCount = content.data.entities.length - agentCount - serverCount;
            
            console.log(`  Claude Code Agents: ${agentCount}`);
            console.log(`  MCP Servers: ${serverCount}`);
            console.log(`  Other Entities: ${otherCount}`);
          }
        }
      }
    } catch (e) {
      // Skip parsing errors
    }
  });
  
  console.log('\n' + '='.repeat(60));
  console.log('✅ Knowledge retrieval complete!');
  console.log('='.repeat(60));
}

retrieveKnowledge().catch(console.error);