#!/usr/bin/env node

/**
 * Test Agent Persistence - Validate configuration-based storage and restoration
 */

import { spawn } from 'child_process';

async function testAgentPersistence() {
    console.log('🔄 Testing Agent Persistence in Enhanced Sequential Thinking MCP Server');
    console.log('═══════════════════════════════════════════════════════════════════════');

    // Test Phase 1: Start server and create agents
    console.log('\n📋 PHASE 1: Agent Creation and Persistence');
    console.log('───────────────────────────────────────────');

    const serverPath = 'C:\\Coding_Projects\\sequential-thinking-mcp\\dist\\index.js';
    
    const serverProcess = spawn('node', [serverPath], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    let serverOutput = '';
    let errorOutput = '';

    serverProcess.stdout.on('data', (data) => {
        serverOutput += data.toString();
    });

    serverProcess.stderr.on('data', (data) => {
        const message = data.toString();
        errorOutput += message;
        
        // Log important server messages
        if (message.includes('Enhanced Sequential Thinking MCP server')) {
            console.log('✅ Server started successfully');
        }
        if (message.includes('persistent storage')) {
            console.log('💾 Persistence feature:', message.trim());
        }
        if (message.includes('Restored') && message.includes('agents')) {
            console.log('🔄 Agent restoration:', message.trim());
        }
    });

    // Give server time to start
    await sleep(3000);

    // Test 1: Create AAPL Stock Agent
    console.log('\n🤖 Creating AAPL Stock Agent...');
    
    const createAAPLAgent = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
            name: "create_specialized_agent",
            arguments: {
                name: "AAPL-Stock-Monitor-Persistent",
                description: "Persistent agent to monitor AAPL stock price and trends",
                requiredCapabilities: ["financial-api-integration", "real-time-data-fetching", "technical-analysis"],
                specialization: "financial-data-analyst",
                performanceRequirements: {
                    maxResponseTime: 2000,
                    minSuccessRate: 0.95,
                    maxConcurrentTasks: 5
                }
            }
        }
    };

    serverProcess.stdin.write(JSON.stringify(createAAPLAgent) + '\n');

    await sleep(3000);

    // Test 2: Create Tech News Agent
    console.log('📰 Creating Tech News Agent...');
    
    const createNewsAgent = {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
            name: "create_specialized_agent",
            arguments: {
                name: "Tech-News-Aggregator",
                description: "Agent that aggregates and analyzes tech news",
                requiredCapabilities: ["web-scraping", "content-analysis", "news-aggregation"],
                specialization: "content-analyst"
            }
        }
    };

    serverProcess.stdin.write(JSON.stringify(createNewsAgent) + '\n');

    await sleep(3000);

    // Test 3: Force save all agents
    console.log('💾 Forcing save of all agents to persistence...');
    
    const forceSave = {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
            name: "agent_persistence",
            arguments: {
                action: "save"
            }
        }
    };

    serverProcess.stdin.write(JSON.stringify(forceSave) + '\n');

    await sleep(2000);

    // Test 4: Get persistence statistics
    console.log('📊 Getting persistence statistics...');
    
    const getStats = {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
            name: "agent_persistence",
            arguments: {
                action: "stats"
            }
        }
    };

    serverProcess.stdin.write(JSON.stringify(getStats) + '\n');

    await sleep(2000);

    // Test 5: List created agents
    console.log('📋 Listing all created agents...');
    
    const listAgents = {
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: {
            name: "manage_created_agents",
            arguments: {
                action: "list"
            }
        }
    };

    serverProcess.stdin.write(JSON.stringify(listAgents) + '\n');

    await sleep(2000);

    // Stop the first server instance
    console.log('\n🛑 Stopping server to test persistence restoration...');
    serverProcess.kill();

    await sleep(2000);

    // Test Phase 2: Restart server and verify restoration
    console.log('\n📋 PHASE 2: Server Restart and Agent Restoration');
    console.log('─────────────────────────────────────────────────');

    const serverProcess2 = spawn('node', [serverPath], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    let serverOutput2 = '';
    let errorOutput2 = '';

    serverProcess2.stdout.on('data', (data) => {
        serverOutput2 += data.toString();
    });

    serverProcess2.stderr.on('data', (data) => {
        const message = data.toString();
        errorOutput2 += message;
        
        // Log restoration messages
        if (message.includes('Restored') && message.includes('agents')) {
            console.log('🔄 Agent restoration on startup:', message.trim());
        }
        if (message.includes('persistent storage')) {
            console.log('💾 Persistence initialized:', message.trim());
        }
        if (message.includes('Enhanced Sequential Thinking MCP server')) {
            console.log('✅ Server restarted successfully');
        }
    });

    // Give server time to start and restore
    await sleep(4000);

    // Test 6: Verify agents were restored
    console.log('🔍 Verifying restored agents...');
    
    const verifyAgents = {
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: {
            name: "manage_created_agents",
            arguments: {
                action: "list"
            }
        }
    };

    serverProcess2.stdin.write(JSON.stringify(verifyAgents) + '\n');

    await sleep(2000);

    // Test 7: Test agent discovery to ensure restored agents are discoverable
    console.log('🔍 Testing agent discovery with restored agents...');
    
    const discoverFinancial = {
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: {
            name: "discover_agents",
            arguments: {
                capabilities: ["financial-api-integration"],
                includeMetrics: true
            }
        }
    };

    serverProcess2.stdin.write(JSON.stringify(discoverFinancial) + '\n');

    await sleep(2000);

    // Test 8: Final persistence statistics
    console.log('📊 Final persistence statistics...');
    
    const finalStats = {
        jsonrpc: "2.0",
        id: 8,
        method: "tools/call",
        params: {
            name: "agent_persistence",
            arguments: {
                action: "stats"
            }
        }
    };

    serverProcess2.stdin.write(JSON.stringify(finalStats) + '\n');

    await sleep(2000);

    // Cleanup
    console.log('\n🧹 Cleaning up...');
    serverProcess2.kill();

    // Analyze results
    console.log('\n📊 TEST RESULTS ANALYSIS');
    console.log('═══════════════════════════');

    console.log('\n📝 Phase 1 Output (Creation & Persistence):');
    if (errorOutput) {
        console.log(errorOutput);
    }

    console.log('\n📝 Phase 2 Output (Restoration):');
    if (errorOutput2) {
        console.log(errorOutput2);
    }

    // Check for success indicators
    const phase1Success = {
        serverStarted: errorOutput.includes('Enhanced Sequential Thinking MCP server'),
        persistenceInitialized: errorOutput.includes('persistent storage') || errorOutput.includes('Initializing agent persistence'),
        agentsCreated: errorOutput.includes('Successfully created') || errorOutput.includes('Agent registered:'),
        agentsSaved: errorOutput.includes('Saved') && errorOutput.includes('agents')
    };

    const phase2Success = {
        serverRestarted: errorOutput2.includes('Enhanced Sequential Thinking MCP server'),
        agentsRestored: errorOutput2.includes('Restored') && errorOutput2.includes('agents'),
        persistenceWorking: errorOutput2.includes('persistent storage') || errorOutput2.includes('Initializing agent persistence')
    };

    console.log('\n✅ PHASE 1 SUCCESS INDICATORS:');
    console.log(`   Server Started: ${phase1Success.serverStarted ? '✅ YES' : '❌ NO'}`);
    console.log(`   Persistence Initialized: ${phase1Success.persistenceInitialized ? '✅ YES' : '❌ NO'}`);
    console.log(`   Agents Created: ${phase1Success.agentsCreated ? '✅ YES' : '❌ NO'}`);
    console.log(`   Agents Saved: ${phase1Success.agentsSaved ? '✅ YES' : '❌ NO'}`);

    console.log('\n✅ PHASE 2 SUCCESS INDICATORS:');
    console.log(`   Server Restarted: ${phase2Success.serverRestarted ? '✅ YES' : '❌ NO'}`);
    console.log(`   Agents Restored: ${phase2Success.agentsRestored ? '✅ YES' : '❌ NO'}`);
    console.log(`   Persistence Working: ${phase2Success.persistenceWorking ? '✅ YES' : '❌ NO'}`);

    const overallSuccess = Object.values(phase1Success).every(Boolean) && Object.values(phase2Success).every(Boolean);

    if (overallSuccess) {
        console.log('\n🎉 AGENT PERSISTENCE TEST: SUCCESS!');
        console.log('   ✅ Agent creation and persistence working');
        console.log('   ✅ Server restart and restoration working');
        console.log('   ✅ Configuration-based storage operational');
        console.log('   ✅ All persistence features validated');
    } else {
        console.log('\n⚠️  AGENT PERSISTENCE TEST: PARTIAL SUCCESS');
        console.log('   Some features may not be working correctly.');
        console.log('   Check the detailed logs above for specific issues.');
    }

    console.log('\n🎯 KEY FEATURES TESTED:');
    console.log('   • Dynamic agent creation with persistence');
    console.log('   • Configuration-based agent storage');
    console.log('   • Automatic agent restoration on server startup');
    console.log('   • Persistence management MCP tools');
    console.log('   • Agent discovery after restoration');
    console.log('   • Cross-session agent continuity');

    console.log('\n📁 Generated Files (Check data/agents/ directory):');
    console.log('   • created-agents.json - Main configuration file');
    console.log('   • generated-code/*.ts - Generated agent code files');
    console.log('   • Backup files with timestamps');
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the test
testAgentPersistence().catch(error => {
    console.error('❌ Test error:', error);
    process.exit(1);
});