import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "child_process";

// Example client implementation for connecting to the Sequential Thinking MCP Server

async function connectToServer() {
  // Spawn the server process
  const serverProcess = spawn("node", ["dist/index.js"], {
    stdio: ["pipe", "pipe", "stderr"],
  });

  // Create transport
  const transport = new StdioClientTransport({
    inputStream: serverProcess.stdout,
    outputStream: serverProcess.stdin,
  });

  // Create client
  const client = new Client({
    name: "sequential-thinking-client",
    version: "1.0.0",
  });

  // Connect to server
  await client.connect(transport);

  return client;
}

// Example usage
async function demonstrateSequentialThinking() {
  const client = await connectToServer();

  try {
    // List available tools
    const tools = await client.listTools();
    console.log("Available tools:", tools);

    // Example 1: Simple problem-solving sequence
    console.log("\n=== Example 1: Simple Problem Solving ===");
    
    const thought1 = await client.callTool("sequential_thinking", {
      thought: "I need to refactor a legacy codebase. Let me analyze the current state.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 4
    });
    console.log("Thought 1 result:", JSON.parse(thought1.content[0].text));

    const thought2 = await client.callTool("sequential_thinking", {
      thought: "The main issues are: 1) No TypeScript, 2) Inconsistent naming, 3) Large monolithic functions.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 4
    });
    console.log("Thought 2 result:", JSON.parse(thought2.content[0].text));

    const thought3 = await client.callTool("sequential_thinking", {
      thought: "Refactoring plan: 1) Add TypeScript incrementally, 2) Extract reusable functions, 3) Implement consistent naming convention.",
      nextThoughtNeeded: true,
      thoughtNumber: 3,
      totalThoughts: 4
    });
    console.log("Thought 3 result:", JSON.parse(thought3.content[0].text));

    const thought4 = await client.callTool("sequential_thinking", {
      thought: "Implementation order: Start with adding TypeScript config, then refactor one module at a time to minimize disruption.",
      nextThoughtNeeded: false,
      thoughtNumber: 4,
      totalThoughts: 4
    });
    console.log("Thought 4 result:", JSON.parse(thought4.content[0].text));

    // Example 2: Branching scenario
    console.log("\n=== Example 2: Branching Analysis ===");
    
    // Start new session
    const branch1 = await client.callTool("sequential_thinking", {
      thought: "Evaluating database options for our new application.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 5
    });
    console.log("Initial thought:", JSON.parse(branch1.content[0].text));

    // Branch 1: SQL approach
    const branch2 = await client.callTool("sequential_thinking", {
      thought: "SQL Option: PostgreSQL offers ACID compliance, mature ecosystem, and complex query capabilities.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 5,
      branchFromThought: 1,
      branchId: "sql-analysis"
    });
    console.log("SQL branch:", JSON.parse(branch2.content[0].text));

    // Branch 2: NoSQL approach
    const branch3 = await client.callTool("sequential_thinking", {
      thought: "NoSQL Option: MongoDB provides flexibility, horizontal scaling, and better performance for document-based data.",
      nextThoughtNeeded: true,
      thoughtNumber: 3,
      totalThoughts: 5,
      branchFromThought: 1,
      branchId: "nosql-analysis"
    });
    console.log("NoSQL branch:", JSON.parse(branch3.content[0].text));

    // Continue SQL branch
    const branch4 = await client.callTool("sequential_thinking", {
      thought: "PostgreSQL would be ideal for our use case due to complex relationships between entities and need for transactions.",
      nextThoughtNeeded: true,
      thoughtNumber: 4,
      totalThoughts: 5,
      branchId: "sql-analysis"
    });
    console.log("SQL branch continued:", JSON.parse(branch4.content[0].text));

    // Final decision
    const final = await client.callTool("sequential_thinking", {
      thought: "Decision: Choose PostgreSQL for its reliability, ACID compliance, and ability to handle our complex data relationships.",
      nextThoughtNeeded: false,
      thoughtNumber: 5,
      totalThoughts: 5
    });
    console.log("Final decision:", JSON.parse(final.content[0].text));

    // Example 3: Revision scenario
    console.log("\n=== Example 3: Revision Process ===");
    
    const rev1 = await client.callTool("sequential_thinking", {
      thought: "For user authentication, we'll implement basic username/password with sessions.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 3
    });
    console.log("Initial plan:", JSON.parse(rev1.content[0].text));

    const rev2 = await client.callTool("sequential_thinking", {
      thought: "Session data will be stored in Redis with 30-minute timeout.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 3
    });
    console.log("Session strategy:", JSON.parse(rev2.content[0].text));

    const rev3 = await client.callTool("sequential_thinking", {
      thought: "On second thought, OAuth2 with JWT tokens would be more secure and scalable than session-based auth.",
      nextThoughtNeeded: false,
      thoughtNumber: 3,
      totalThoughts: 3,
      isRevision: true,
      revisesThought: 1
    });
    console.log("Revised approach:", JSON.parse(rev3.content[0].text));

  } catch (error) {
    console.error("Error:", error);
  } finally {
    await client.close();
  }
}

// Run the demonstration
if (require.main === module) {
  demonstrateSequentialThinking().catch(console.error);
}

export { connectToServer, demonstrateSequentialThinking };