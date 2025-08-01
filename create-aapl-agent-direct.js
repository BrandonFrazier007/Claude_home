#!/usr/bin/env node

import { spawn } from 'child_process';
import { setTimeout } from 'timers/promises';

async function createAaplAgent() {
    console.log('Creating AAPL Stock Analysis Agent via Enhanced MCP Server...\n');

    const serverProcess = spawn('node', ['C:/Coding_Projects/sequential-thinking-mcp/dist/index.js'], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    serverProcess.stderr.on('data', (data) => {
        console.log('Server:', data.toString().trim());
    });

    let responseData = '';
    serverProcess.stdout.on('data', (data) => {
        responseData += data.toString();
    });

    // Create specialized agent request
    const createAgentRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
            name: 'create_specialized_agent',
            arguments: {
                name: 'AAPL-Stock-Analyst',
                description: 'Specialized agent for real-time AAPL stock analysis, price tracking, and investment insights',
                requiredCapabilities: ['stock-data', 'financial-analysis', 'real-time-data', 'trend-analysis'],
                specialization: 'financial-analyst',
                performanceRequirements: {
                    maxResponseTime: 5000,
                    minSuccessRate: 0.95,
                    maxConcurrentTasks: 3
                }
            }
        }
    };

    console.log('Sending create_specialized_agent request...');
    serverProcess.stdin.write(JSON.stringify(createAgentRequest) + '\n');

    // Wait for response
    await setTimeout(3000);

    // Also test agent discovery
    const discoverAgentsRequest = {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
            name: 'discover_agents',
            arguments: {
                capabilities: ['financial-analysis'],
                includeMetrics: true
            }
        }
    };

    console.log('\nSending discover_agents request...');
    serverProcess.stdin.write(JSON.stringify(discoverAgentsRequest) + '\n');

    // Wait for response
    await setTimeout(2000);

    // Test management functionality
    const manageAgentsRequest = {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
            name: 'manage_created_agents',
            arguments: {
                action: 'list'
            }
        }
    };

    console.log('\nSending manage_created_agents request...');
    serverProcess.stdin.write(JSON.stringify(manageAgentsRequest) + '\n');

    // Wait for response
    await setTimeout(2000);

    serverProcess.kill();

    console.log('\n=== FULL SERVER RESPONSES ===');
    console.log(responseData);

    // Parse and display responses
    try {
        const lines = responseData.trim().split('\n');
        console.log('\n=== PARSED RESULTS ===');
        
        for (const line of lines) {
            if (line.trim()) {
                try {
                    const response = JSON.parse(line);
                    if (response.result && response.id) {
                        console.log(`\n--- Response ${response.id} ---`);
                        if (response.result.content && response.result.content[0]) {
                            const content = JSON.parse(response.result.content[0].text);
                            console.log(JSON.stringify(content, null, 2));
                        }
                    }
                } catch (parseError) {
                    // Skip malformed JSON lines
                    continue;
                }
            }
        }
    } catch (error) {
        console.error('Error processing responses:', error.message);
    }
}

createAaplAgent().catch(console.error);