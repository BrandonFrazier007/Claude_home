// Example: Using the Sequential Thinking MCP Server for problem-solving

// Example 1: Simple Linear Thinking Process
const linearThinkingExample = {
  // Thought 1: Problem identification
  call1: {
    tool: "sequential_thinking",
    arguments: {
      thought: "The user wants to optimize their React app performance. Let me break this down into steps.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 4
    }
  },
  response1: {
    sessionId: "session-123",
    thoughtId: "thought-1",
    thoughtNumber: 1,
    totalThoughtsEstimate: 4,
    progress: 25,
    isComplete: false,
    thoughtHistory: { main: 1, branches: {}, revisions: 0 },
    message: "Thought 1 processed. Progress: 25%"
  },

  // Thought 2: Analysis
  call2: {
    tool: "sequential_thinking",
    arguments: {
      thought: "First, I need to identify the performance bottlenecks. Common issues include: unnecessary re-renders, large bundle sizes, and inefficient data fetching.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 4
    }
  },
  response2: {
    progress: 50,
    message: "Thought 2 processed. Progress: 50%"
  },

  // Thought 3: Solution planning
  call3: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Based on the analysis, I'll recommend: 1) Implement React.memo for expensive components, 2) Use code splitting with lazy loading, 3) Optimize images and assets.",
      nextThoughtNeeded: true,
      thoughtNumber: 3,
      totalThoughts: 4
    }
  },
  response3: {
    progress: 75,
    message: "Thought 3 processed. Progress: 75%"
  },

  // Thought 4: Implementation steps
  call4: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Implementation plan: Start with React.memo on list components, then add dynamic imports for routes, finally optimize images with next-gen formats.",
      nextThoughtNeeded: false,
      thoughtNumber: 4,
      totalThoughts: 4
    }
  },
  response4: {
    progress: 100,
    isComplete: true,
    message: "Thought 4 processed. Progress: 100%. Thinking process complete."
  }
};

// Example 2: Thinking with Revisions
const revisionExample = {
  // Initial thoughts
  call1: {
    tool: "sequential_thinking",
    arguments: {
      thought: "To implement authentication, I'll use JWT tokens stored in localStorage.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 3
    }
  },

  call2: {
    tool: "sequential_thinking",
    arguments: {
      thought: "The JWT will contain user ID and role, with a 24-hour expiration.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 3
    }
  },

  // Revision after reconsidering security
  call3: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Actually, storing JWT in localStorage is vulnerable to XSS attacks. I should use httpOnly cookies instead for better security.",
      nextThoughtNeeded: false,
      thoughtNumber: 3,
      totalThoughts: 3,
      isRevision: true,
      revisesThought: 1
    }
  },
  response3: {
    thoughtHistory: { main: 3, branches: {}, revisions: 1 },
    message: "Thought 3 processed (revision of thought 1). Progress: 100%. Thinking process complete."
  }
};

// Example 3: Branching for Alternative Approaches
const branchingExample = {
  // Main approach
  call1: {
    tool: "sequential_thinking",
    arguments: {
      thought: "For the data fetching strategy, I'll evaluate different approaches.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 5
    }
  },

  // Branch 1: REST API approach
  call2: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Approach 1: Use REST API with fetch() and implement caching with React Query.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 5,
      branchFromThought: 1,
      branchId: "rest-approach"
    }
  },
  response2: {
    currentBranch: "rest-approach",
    message: "Thought 2 processed on branch 'rest-approach' (branched from thought 1). Progress: 40%"
  },

  // Branch 2: GraphQL approach
  call3: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Approach 2: Use GraphQL with Apollo Client for more efficient data fetching.",
      nextThoughtNeeded: true,
      thoughtNumber: 3,
      totalThoughts: 5,
      branchFromThought: 1,
      branchId: "graphql-approach"
    }
  },
  response3: {
    currentBranch: "graphql-approach",
    thoughtHistory: { main: 1, branches: { "rest-approach": 1, "graphql-approach": 1 }, revisions: 0 }
  },

  // Continue REST branch
  call4: {
    tool: "sequential_thinking",
    arguments: {
      thought: "REST approach pros: simpler setup, widespread knowledge. Cons: potential over-fetching, multiple requests needed.",
      nextThoughtNeeded: true,
      thoughtNumber: 4,
      totalThoughts: 5,
      branchId: "rest-approach"
    }
  },

  // Final decision on main branch
  call5: {
    tool: "sequential_thinking",
    arguments: {
      thought: "After evaluating both approaches, GraphQL is better for this complex data-heavy application due to its efficient querying capabilities.",
      nextThoughtNeeded: false,
      thoughtNumber: 5,
      totalThoughts: 5
    }
  },
  response5: {
    isComplete: true,
    thoughtHistory: { main: 2, branches: { "rest-approach": 2, "graphql-approach": 1 }, revisions: 0 },
    message: "Thought 5 processed. Progress: 100%. Thinking process complete."
  }
};

// Example 4: Complex Scenario with Dynamic Total Adjustment
const complexExample = {
  // Start with initial estimate
  call1: {
    tool: "sequential_thinking",
    arguments: {
      thought: "Designing a microservices architecture for the e-commerce platform.",
      nextThoughtNeeded: true,
      thoughtNumber: 1,
      totalThoughts: 3
    }
  },

  // Realize more complexity
  call2: {
    tool: "sequential_thinking",
    arguments: {
      thought: "After initial analysis, I need to consider service boundaries, communication patterns, data consistency, and deployment strategies.",
      nextThoughtNeeded: true,
      thoughtNumber: 2,
      totalThoughts: 7  // Increased from 3 to 7
    }
  },
  response2: {
    totalThoughtsEstimate: 7,
    progress: 29,  // 2/7 ≈ 29%
    message: "Thought 2 processed. Progress: 29%"
  },

  // Continue with expanded analysis...
};

export {
  linearThinkingExample,
  revisionExample,
  branchingExample,
  complexExample
};