# Sequential Thinking MCP Server

An MCP (Model Context Protocol) server implementation that provides a tool for dynamic and reflective problem-solving through a structured thinking process.

## Features

- **Sequential Thinking**: Break down complex problems into manageable steps
- **Revision Support**: Revise and refine thoughts as understanding deepens
- **Branching**: Explore alternative paths of reasoning
- **Dynamic Progress**: Adjust the total number of thoughts dynamically
- **Session Management**: Track complete thinking sessions with history
- **Export/Import**: Save and restore thinking sessions

## Installation

```bash
npm install
npm run build
```

## Usage

### Starting the Server

```bash
npm start
```

### Using with an MCP Client

The server exposes a single tool called `sequential_thinking` that accepts the following parameters:

- `thought` (string, required): The current thinking step
- `nextThoughtNeeded` (boolean, required): Whether another thought step is needed
- `thoughtNumber` (integer, required): Current thought number (start with 1)
- `totalThoughts` (integer, required): Estimated total thoughts needed
- `isRevision` (boolean, optional): Whether this revises previous thinking
- `revisesThought` (integer, optional): Which thought is being reconsidered
- `branchFromThought` (integer, optional): Branching point thought number
- `branchId` (string, optional): Branch identifier

### Response Format

```json
{
  "sessionId": "unique-session-id",
  "thoughtId": "unique-thought-id",
  "thoughtNumber": 1,
  "totalThoughtsEstimate": 5,
  "progress": 20,
  "isComplete": false,
  "currentBranch": "branch-name",
  "thoughtHistory": {
    "main": 2,
    "branches": {
      "branch-1": 3,
      "branch-2": 1
    },
    "revisions": 1
  },
  "message": "Thought 1 processed. Progress: 20%"
}
```

## Examples

### Linear Thinking Process

```javascript
// Step 1: Start thinking
{
  "thought": "Analyzing the problem of optimizing database queries",
  "nextThoughtNeeded": true,
  "thoughtNumber": 1,
  "totalThoughts": 3
}

// Step 2: Continue analysis
{
  "thought": "The main bottleneck appears to be N+1 queries in the ORM",
  "nextThoughtNeeded": true,
  "thoughtNumber": 2,
  "totalThoughts": 3
}

// Step 3: Conclude with solution
{
  "thought": "Solution: Implement eager loading and query batching",
  "nextThoughtNeeded": false,
  "thoughtNumber": 3,
  "totalThoughts": 3
}
```

### Thinking with Revisions

```javascript
// Initial thought
{
  "thought": "Use caching to improve performance",
  "nextThoughtNeeded": true,
  "thoughtNumber": 1,
  "totalThoughts": 2
}

// Revise after reconsideration
{
  "thought": "Actually, caching won't help here - the data changes too frequently",
  "nextThoughtNeeded": false,
  "thoughtNumber": 2,
  "totalThoughts": 2,
  "isRevision": true,
  "revisesThought": 1
}
```

### Branching Analysis

```javascript
// Main thought
{
  "thought": "Evaluating frontend framework options",
  "nextThoughtNeeded": true,
  "thoughtNumber": 1,
  "totalThoughts": 4
}

// Branch 1: React analysis
{
  "thought": "React offers component reusability and large ecosystem",
  "nextThoughtNeeded": true,
  "thoughtNumber": 2,
  "totalThoughts": 4,
  "branchFromThought": 1,
  "branchId": "react-analysis"
}

// Branch 2: Vue analysis
{
  "thought": "Vue provides simpler learning curve and built-in state management",
  "nextThoughtNeeded": true,
  "thoughtNumber": 3,
  "totalThoughts": 4,
  "branchFromThought": 1,
  "branchId": "vue-analysis"
}

// Final decision
{
  "thought": "Based on team expertise and project needs, React is the better choice",
  "nextThoughtNeeded": false,
  "thoughtNumber": 4,
  "totalThoughts": 4
}
```

## Development

### Running Tests

```bash
npm test
```

### Project Structure

```
sequential-thinking-mcp/
├── src/
│   ├── index.ts           # Main server implementation
│   └── thoughtManager.ts  # Core thinking logic
├── tests/
│   └── thoughtManager.test.ts
├── examples/
│   ├── problem-solving-example.ts
│   └── client-example.ts
├── package.json
├── tsconfig.json
└── README.md
```

## API Reference

### ThoughtManager Methods

- `processThought(input: ThoughtInput): Promise<ThoughtProcessResult>` - Process a new thought
- `getSession(sessionId: string): Session | undefined` - Retrieve a specific session
- `getAllSessions(): Session[]` - Get all sessions
- `clearSessions(): void` - Clear all sessions
- `exportSession(sessionId: string): string | null` - Export session as JSON
- `importSession(jsonData: string): string` - Import session from JSON

## License

MIT