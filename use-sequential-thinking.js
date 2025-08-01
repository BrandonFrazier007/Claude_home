import { spawn } from 'child_process';

async function useSequentialThinking() {
  console.log('Using Sequential Thinking MCP to analyze session continuity...\n');
  
  const server = spawn('node', ['sequential-thinking-mcp/dist/index.js'], {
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
      clientInfo: { name: "thinking-client", version: "1.0.0" }
    }
  };
  
  server.stdin.write(JSON.stringify(initRequest) + '\n');
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Sequential thinking steps about session continuity
  const thinkingSteps = [
    {
      thought: "Let me analyze how MCP servers will be accessible in future sessions. First, I need to understand the current configuration setup.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 8
    },
    {
      thought: "The MCP servers are configured in .mcp.json at project level with stdio connections to the built JavaScript files. This means they should automatically be available when Claude Code starts in this directory.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 8
    },
    {
      thought: "However, there's a potential issue: the servers were also added at user scope using 'claude mcp add'. I need to consider which configuration takes precedence.",
      nextThoughtNeeded: true,
      thoughtNumber: 3,
      totalThoughts: 8
    },
    {
      thought: "Claude Code's MCP discovery works hierarchically: project-level .mcp.json files are loaded when working in that directory, while user-level configs are global. Both should work, but project-level is more reliable for this specific setup.",
      nextThoughtNeeded: true,
      thoughtNumber: 4,
      totalThoughts: 8
    },
    {
      thought: "The key dependency is that the servers must be built (npm run build) and the dist/ directories must contain the compiled JavaScript. If those files are missing, the servers won't start.",
      nextThoughtNeeded: true,
      thoughtNumber: 5,
      totalThoughts: 8
    },
    {
      thought: "For the Knowledge Graph specifically, the data persistence is handled by the JSONL files in data/ directory. These contain the stored knowledge and will be automatically loaded when the server starts.",
      nextThoughtNeeded: true,
      thoughtNumber: 6,
      totalThoughts: 8
    },
    {
      thought: "The Sequential Thinking MCP doesn't have persistent state - it manages sessions in memory. Each new Claude Code session would start fresh, but that's actually the intended behavior for thinking sessions.",
      nextThoughtNeeded: true,
      thoughtNumber: 7,
      totalThoughts: 8
    },
    {
      thought: "In summary: As long as the project structure remains intact with built dist/ files and the .mcp.json configuration, both servers should automatically be available in future sessions. The knowledge graph will retain all stored data, making it truly persistent across sessions.",
      nextThoughtNeeded: false,
      thoughtNumber: 8,
      totalThoughts: 8
    }
  ];
  
  let output = '';
  server.stdout.on('data', (data) => {
    output += data.toString();
  });
  
  // Send each thinking step
  for (let i = 0; i < thinkingSteps.length; i++) {
    const thinkingRequest = {
      jsonrpc: "2.0",
      id: i + 1,
      method: "tools/call",
      params: {
        name: "sequential_thinking",
        arguments: thinkingSteps[i]
      }
    };
    
    server.stdin.write(JSON.stringify(thinkingRequest) + '\n');
    await new Promise(resolve => setTimeout(resolve, 800));
  }
  
  await new Promise(resolve => setTimeout(resolve, 2000));
  server.kill();
  
  // Display the thinking process
  console.log('🧠 SEQUENTIAL THINKING PROCESS');
  console.log('=' .repeat(60));
  
  const responses = output.split('\n').filter(line => line.trim());
  
  responses.forEach((response, i) => {
    try {
      const parsed = JSON.parse(response);
      if (parsed.result && parsed.result.content && parsed.id > 0) {
        const content = JSON.parse(parsed.result.content[0].text);
        
        console.log(`\n💭 THOUGHT ${content.thoughtNumber}/${content.totalThoughts}:`);
        console.log('-'.repeat(50));
        console.log(content.thought);
        
        if (content.nextThoughtNeeded) {
          console.log('\n▶️ Proceeding to next thought...');
        } else {
          console.log('\n✅ Thinking process complete!');
        }
      }
    } catch (e) {
      // Skip parsing errors
    }
  });
  
  console.log('\n' + '='.repeat(60));
}

useSequentialThinking().catch(console.error);