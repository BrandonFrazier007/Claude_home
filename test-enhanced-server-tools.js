#!/usr/bin/env node

import { spawn } from 'child_process';
import { setTimeout } from 'timers/promises';

async function testServerTools() {
    console.log('Testing Enhanced Sequential Thinking MCP Server Tools...\n');

    const serverProcess = spawn('node', ['C:/Coding_Projects/sequential-thinking-mcp/dist/index.js'], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    serverProcess.stderr.on('data', (data) => {
        console.log('Server stderr:', data.toString());
    });

    let responseData = '';
    serverProcess.stdout.on('data', (data) => {
        responseData += data.toString();
    });

    // Send list_tools request
    const listToolsRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {}
    };

    console.log('Sending list_tools request...');
    serverProcess.stdin.write(JSON.stringify(listToolsRequest) + '\n');

    // Wait for response
    await setTimeout(2000);

    serverProcess.kill();

    console.log('\nServer Response:');
    console.log(responseData);

    try {
        const lines = responseData.trim().split('\n');
        for (const line of lines) {
            if (line.trim()) {
                const response = JSON.parse(line);
                if (response.result && response.result.tools) {
                    console.log('\nDiscovered Tools:');
                    response.result.tools.forEach((tool, index) => {
                        console.log(`${index + 1}. ${tool.name}`);
                        console.log(`   Description: ${tool.description}`);
                    });
                    console.log(`\nTotal tools found: ${response.result.tools.length}`);
                    return;
                }
            }
        }
    } catch (error) {
        console.error('Error parsing response:', error.message);
    }
}

testServerTools().catch(console.error);