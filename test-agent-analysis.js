#!/usr/bin/env node

import { spawn } from 'child_process';
import { setTimeout } from 'timers/promises';

async function testAgentAnalysis() {
    console.log('Testing Agent Need Analysis via Enhanced MCP Server...\n');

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

    // Test analyze_agent_need
    const analyzeRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
            name: 'analyze_agent_need',
            arguments: {
                taskDescription: 'I need to monitor Tesla (TSLA) stock prices in real-time and provide automated trading recommendations based on technical indicators'
            }
        }
    };

    console.log('Analyzing need for Tesla trading agent...');
    serverProcess.stdin.write(JSON.stringify(analyzeRequest) + '\n');

    await setTimeout(2000);

    // Test orchestration status
    const statusRequest = {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
            name: 'orchestration_status',
            arguments: {}
        }
    };

    console.log('\nChecking orchestration status...');
    serverProcess.stdin.write(JSON.stringify(statusRequest) + '\n');

    await setTimeout(2000);

    serverProcess.kill();

    console.log('\n=== RESULTS ===');
    
    // Parse responses
    try {
        const lines = responseData.trim().split('\n');
        
        for (const line of lines) {
            if (line.trim()) {
                try {
                    const response = JSON.parse(line);
                    if (response.result && response.id) {
                        console.log(`\n--- Analysis Result ${response.id} ---`);
                        if (response.result.content && response.result.content[0]) {
                            const content = JSON.parse(response.result.content[0].text);
                            console.log(JSON.stringify(content, null, 2));
                        }
                    }
                } catch (parseError) {
                    continue;
                }
            }
        }
    } catch (error) {
        console.error('Error processing responses:', error.message);
    }
}

testAgentAnalysis().catch(console.error);