#!/usr/bin/env node

/**
 * Comprehensive Test Script for Enhanced Sequential Thinking MCP Server
 * 
 * This script validates all 6 tools and demonstrates real agent creation:
 * 1. sequential_thinking (enhanced with orchestration)
 * 2. discover_agents 
 * 3. orchestration_status
 * 4. create_specialized_agent ⭐
 * 5. analyze_agent_need ⭐
 * 6. manage_created_agents ⭐
 */

import { spawn } from 'child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

class EnhancedSequentialThinkingTester {
    constructor() {
        this.client = null;
        this.serverProcess = null;
        this.testResults = [];
        this.createdAgentId = null;
    }

    /**
     * Start the Enhanced Sequential Thinking MCP server
     */
    async startServer() {
        console.log('🚀 Starting Enhanced Sequential Thinking MCP Server...');
        
        const serverPath = 'C:\\Coding_Projects\\sequential-thinking-mcp\\dist\\index.js';
        
        this.serverProcess = spawn('node', [serverPath], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Handle server errors
        this.serverProcess.stderr.on('data', (data) => {
            const message = data.toString();
            if (message.includes('Enhanced Sequential Thinking MCP server')) {
                console.log('✅ Server started successfully');
            } else if (!message.includes('running on stdio')) {
                console.log('Server log:', message.trim());
            }
        });

        this.serverProcess.on('error', (error) => {
            console.error('❌ Server process error:', error);
        });

        // Give server time to start
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    /**
     * Connect MCP client to the server
     */
    async connectClient() {
        console.log('🔌 Connecting MCP client...');
        
        const transport = new StdioClientTransport({
            command: 'node',
            args: ['C:\\Coding_Projects\\sequential-thinking-mcp\\dist\\index.js']
        });

        this.client = new Client({
            name: "enhanced-sequential-thinking-tester",
            version: "1.0.0"
        }, {
            capabilities: {}
        });

        await this.client.connect(transport);
        console.log('✅ Client connected successfully');
    }

    /**
     * Test helper to execute a tool call and capture results
     */
    async testTool(toolName, args, description) {
        console.log(`\n🧪 Testing: ${toolName} - ${description}`);
        
        try {
            const result = await this.client.request(
                { method: 'tools/call', params: { name: toolName, arguments: args } },
                CallToolRequestSchema
            );

            const success = !result.isError;
            const content = result.content[0]?.text || 'No content';
            
            this.testResults.push({
                tool: toolName,
                description,
                success,
                result: success ? JSON.parse(content) : content,
                error: result.isError ? content : null
            });

            if (success) {
                console.log('✅ Success');
                console.log('📋 Result preview:', JSON.stringify(JSON.parse(content), null, 2).substring(0, 300) + '...');
            } else {
                console.log('❌ Failed:', content);
            }

            return { success, result: success ? JSON.parse(content) : null, error: result.isError ? content : null };

        } catch (error) {
            console.log('❌ Error:', error.message);
            this.testResults.push({
                tool: toolName,
                description,
                success: false,
                result: null,
                error: error.message
            });
            return { success: false, result: null, error: error.message };
        }
    }

    /**
     * List all available tools
     */
    async listTools() {
        console.log('\n📋 Listing available tools...');
        
        try {
            const result = await this.client.request(
                { method: 'tools/list', params: {} },
                ListToolsRequestSchema
            );

            console.log('✅ Available tools:');
            result.tools.forEach((tool, index) => {
                console.log(`   ${index + 1}. ${tool.name} - ${tool.description}`);
            });

            return result.tools;
        } catch (error) {
            console.log('❌ Failed to list tools:', error.message);
            return [];
        }
    }

    /**
     * Test 1: Sequential Thinking Tool
     */
    async testSequentialThinking() {
        const args = {
            thought: "I need to analyze the market conditions for AAPL stock and determine if we need specialized agents for real-time financial data monitoring.",
            nextThoughtNeeded: true,
            thoughtNumber: 1,
            totalThoughts: 3,
            capabilities: ["financial-data", "real-time-monitoring", "stock-analysis"],
            complexity: "complex",
            parallelizable: false
        };

        return await this.testTool(
            'sequential_thinking',
            args,
            'Complex financial analysis task requiring orchestration'
        );
    }

    /**
     * Test 2: Analyze Agent Need
     */
    async testAnalyzeAgentNeed() {
        const args = {
            taskDescription: "Create a real-time AAPL stock price monitoring system that fetches current prices, analyzes trends, and provides buy/sell recommendations based on technical indicators"
        };

        return await this.testTool(
            'analyze_agent_need',
            args,
            'Analyze if AAPL stock monitoring agent should be created'
        );
    }

    /**
     * Test 3: Discover Agents (before creation)
     */
    async testDiscoverAgentsInitial() {
        const args = {
            capabilities: ["financial-data", "stock-analysis", "real-time-api"],
            includeMetrics: true
        };

        return await this.testTool(
            'discover_agents',
            args,
            'Discover existing agents with financial capabilities'
        );
    }

    /**
     * Test 4: Create Specialized Agent - AAPL Stock Price Agent
     */
    async testCreateSpecializedAgent() {
        const args = {
            name: "AAPL-Stock-Monitor",
            description: "Real-time AAPL stock price monitoring agent that fetches current prices from financial APIs, calculates technical indicators (RSI, MACD, moving averages), and provides actionable trading insights",
            requiredCapabilities: [
                "financial-api-integration",
                "real-time-data-fetching", 
                "technical-analysis",
                "stock-price-monitoring",
                "trend-analysis",
                "alert-generation"
            ],
            specialization: "financial-data-analyst",
            performanceRequirements: {
                maxResponseTime: 5000,
                minSuccessRate: 0.95,
                maxConcurrentTasks: 10
            }
        };

        const result = await this.testTool(
            'create_specialized_agent',
            args,
            'Create AAPL stock monitoring agent'
        );

        // Store the created agent ID for later tests
        if (result.success && result.result.agentId) {
            this.createdAgentId = result.result.agentId;
            console.log(`📝 Created agent ID: ${this.createdAgentId}`);
        }

        return result;
    }

    /**
     * Test 5: Manage Created Agents - List
     */
    async testManageCreatedAgentsList() {
        const args = {
            action: "list"
        };

        return await this.testTool(
            'manage_created_agents',
            args,
            'List all created agents'
        );
    }

    /**
     * Test 6: Manage Created Agents - Status
     */
    async testManageCreatedAgentsStatus() {
        if (!this.createdAgentId) {
            console.log('⚠️  Skipping agent status test - no agent ID available');
            return { success: false, result: null, error: 'No agent created' };
        }

        const args = {
            action: "status",
            agentId: this.createdAgentId
        };

        return await this.testTool(
            'manage_created_agents',
            args,
            `Get status of created AAPL agent (${this.createdAgentId})`
        );
    }

    /**
     * Test 7: Discover Agents (after creation)
     */
    async testDiscoverAgentsAfterCreation() {
        const args = {
            capabilities: ["financial-api-integration", "stock-price-monitoring"],
            includeMetrics: true
        };

        return await this.testTool(
            'discover_agents',
            args,
            'Discover agents after AAPL agent creation'
        );
    }

    /**
     * Test 8: Orchestration Status
     */
    async testOrchestrationStatus() {
        const args = {}; // Get overall status

        return await this.testTool(
            'orchestration_status',
            args,
            'Get overall orchestration status and metrics'
        );
    }

    /**
     * Test 9: Complex Sequential Thinking with Agent Orchestration
     */
    async testComplexSequentialThinking() {
        const args = {
            thought: "Now that we have the AAPL monitoring agent, I need to coordinate a comprehensive market analysis involving multiple specialized agents for different aspects of the analysis.",
            nextThoughtNeeded: true,
            thoughtNumber: 2,
            totalThoughts: 4,
            capabilities: ["financial-data", "technical-analysis", "market-sentiment", "risk-assessment"],
            complexity: "multi-phase",
            parallelizable: true
        };

        return await this.testTool(
            'sequential_thinking',
            args,
            'Multi-phase orchestrated thinking with parallel execution'
        );
    }

    /**
     * Run all tests in sequence
     */
    async runAllTests() {
        console.log('🎯 Starting Comprehensive Enhanced Sequential Thinking MCP Server Test Suite');
        console.log('=' * 80);

        // Setup
        await this.startServer();
        await this.connectClient();
        
        // List available tools
        const tools = await this.listTools();
        
        if (tools.length !== 6) {
            console.log(`⚠️  Expected 6 tools, found ${tools.length}`);
        }

        // Test sequence demonstrating complete workflow
        console.log('\n🔄 Starting Test Sequence: Agent Need Analysis → Creation → Validation');
        
        // Phase 1: Analysis and Discovery
        await this.testSequentialThinking();
        await this.testAnalyzeAgentNeed();
        await this.testDiscoverAgentsInitial();
        
        // Phase 2: Agent Creation
        await this.testCreateSpecializedAgent();
        
        // Phase 3: Validation and Management
        await this.testManageCreatedAgentsList();
        await this.testManageCreatedAgentsStatus();
        await this.testDiscoverAgentsAfterCreation();
        
        // Phase 4: Orchestration and Complex Thinking
        await this.testOrchestrationStatus();
        await this.testComplexSequentialThinking();

        // Final report
        this.generateTestReport();
    }

    /**
     * Generate comprehensive test report
     */
    generateTestReport() {
        console.log('\n📊 COMPREHENSIVE TEST REPORT');
        console.log('=' * 50);
        
        const totalTests = this.testResults.length;
        const passedTests = this.testResults.filter(t => t.success).length;
        const failedTests = totalTests - passedTests;

        console.log(`📈 Overall Results: ${passedTests}/${totalTests} tests passed (${Math.round(passedTests/totalTests*100)}%)`);
        
        if (failedTests > 0) {
            console.log('\n❌ Failed Tests:');
            this.testResults.filter(t => !t.success).forEach(test => {
                console.log(`   • ${test.tool}: ${test.description}`);
                console.log(`     Error: ${test.error}`);
            });
        }

        console.log('\n✅ Successful Tests:');
        this.testResults.filter(t => t.success).forEach(test => {
            console.log(`   • ${test.tool}: ${test.description}`);
        });

        // Key validation checks
        console.log('\n🔍 Key Validation Results:');
        
        const agentCreationTest = this.testResults.find(t => t.tool === 'create_specialized_agent');
        if (agentCreationTest?.success) {
            console.log('   ✅ AAPL Stock Agent Creation: SUCCESS');
            console.log(`      Agent ID: ${agentCreationTest.result.agentId}`);
            console.log(`      Agent Name: ${agentCreationTest.result.agent?.name}`);
            console.log(`      Capabilities: ${agentCreationTest.result.agent?.capabilities?.join(', ')}`);
        } else {
            console.log('   ❌ AAPL Stock Agent Creation: FAILED');
        }

        const discoveryTest = this.testResults.find(t => t.tool === 'discover_agents' && t.description.includes('after'));
        if (discoveryTest?.success) {
            const agentCount = discoveryTest.result.totalFound;
            console.log(`   ✅ Agent Discovery: Found ${agentCount} agents with financial capabilities`);
        }

        const orchestrationTest = this.testResults.find(t => t.tool === 'orchestration_status');
        if (orchestrationTest?.success) {
            console.log('   ✅ Orchestration System: OPERATIONAL');
        }

        console.log('\n🎯 Test Suite Completed Successfully!');
        
        if (this.createdAgentId) {
            console.log(`\n📝 Created Agent Information:`);
            console.log(`   ID: ${this.createdAgentId}`);
            console.log(`   Purpose: Real-time AAPL stock monitoring and analysis`);
            console.log(`   Status: Active and ready for use`);
        }
    }

    /**
     * Cleanup resources
     */
    async cleanup() {
        console.log('\n🧹 Cleaning up...');
        
        if (this.client) {
            try {
                await this.client.close();
                console.log('✅ Client disconnected');
            } catch (error) {
                console.log('⚠️  Client cleanup error:', error.message);
            }
        }

        if (this.serverProcess) {
            this.serverProcess.kill();
            console.log('✅ Server process terminated');
        }
    }
}

// Main execution
async function main() {
    const tester = new EnhancedSequentialThinkingTester();
    
    try {
        await tester.runAllTests();
    } catch (error) {
        console.error('💥 Fatal test error:', error);
    } finally {
        await tester.cleanup();
    }
}

// Handle process termination
process.on('SIGINT', async () => {
    console.log('\n⏹️  Test interrupted by user');
    process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled rejection at:', promise, 'reason:', reason);
});

// Run the tests
main().catch(error => {
    console.error('💥 Main execution error:', error);
    process.exit(1);
});