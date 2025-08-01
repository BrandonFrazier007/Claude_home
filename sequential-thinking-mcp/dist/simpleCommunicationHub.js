export class SimpleCommunicationHub {
    messageQueue = new Map();
    responseHandlers = new Map();
    activeTasks = new Map(); // agentId -> Set of taskIds
    messageHistory = [];
    maxHistorySize = 1000;
    constructor() {
        // Start message processing loop
        this.startMessageProcessing();
    }
    async sendMessage(agentId, message) {
        const envelope = {
            id: this.generateMessageId(),
            from: 'orchestrator',
            to: agentId,
            timestamp: new Date(),
            messageType: message.type || 'task_request',
            priority: message.priority || 'normal',
            payload: message
        };
        // Add to message history
        this.addToHistory(envelope);
        // Queue message for processing
        if (!this.messageQueue.has(agentId)) {
            this.messageQueue.set(agentId, []);
        }
        this.messageQueue.get(agentId).push(envelope);
        // Track active task
        if (message.taskId) {
            if (!this.activeTasks.has(agentId)) {
                this.activeTasks.set(agentId, new Set());
            }
            this.activeTasks.get(agentId).add(message.taskId);
        }
        // Return a promise that resolves when we get a response
        return new Promise((resolve, reject) => {
            this.responseHandlers.set(envelope.id, (response) => {
                if (response.success) {
                    resolve(response.result);
                }
                else {
                    reject(new Error(response.error || 'Unknown error'));
                }
            });
            // Set timeout for response
            setTimeout(() => {
                if (this.responseHandlers.has(envelope.id)) {
                    this.responseHandlers.delete(envelope.id);
                    reject(new Error(`Message timeout for agent ${agentId}`));
                }
            }, 30000); // 30 second timeout
        });
    }
    async cancelTask(agentId, taskId) {
        const cancelMessage = {
            type: 'task_cancel',
            taskId: taskId,
            timestamp: new Date()
        };
        try {
            await this.sendMessage(agentId, cancelMessage);
            // Remove from active tasks
            const agentTasks = this.activeTasks.get(agentId);
            if (agentTasks) {
                agentTasks.delete(taskId);
                if (agentTasks.size === 0) {
                    this.activeTasks.delete(agentId);
                }
            }
        }
        catch (error) {
            console.error(`Failed to cancel task ${taskId} for agent ${agentId}:`, error);
            throw error;
        }
    }
    async openStream(agentId, streamType) {
        // In a real implementation, this would establish a persistent connection
        // For now, we'll simulate it with a message-based approach
        const streamMessage = {
            type: 'stream_open',
            streamType: streamType,
            timestamp: new Date()
        };
        const response = await this.sendMessage(agentId, streamMessage);
        return {
            streamId: response.streamId,
            send: async (data) => {
                return await this.sendMessage(agentId, {
                    type: 'stream_data',
                    streamId: response.streamId,
                    data: data
                });
            },
            close: async () => {
                return await this.sendMessage(agentId, {
                    type: 'stream_close',
                    streamId: response.streamId
                });
            }
        };
    }
    // Additional utility methods
    getActiveTaskCount(agentId) {
        const tasks = this.activeTasks.get(agentId);
        return tasks ? tasks.size : 0;
    }
    getAllActiveTasks() {
        const result = {};
        for (const [agentId, tasks] of this.activeTasks) {
            result[agentId] = Array.from(tasks);
        }
        return result;
    }
    getMessageHistory(agentId, limit = 100) {
        let history = this.messageHistory;
        if (agentId) {
            history = history.filter(msg => msg.to === agentId || msg.from === agentId);
        }
        return history.slice(-limit);
    }
    getQueueStatus() {
        const status = {};
        for (const [agentId, queue] of this.messageQueue) {
            status[agentId] = queue.length;
        }
        return status;
    }
    clearQueue(agentId) {
        const queue = this.messageQueue.get(agentId);
        const count = queue ? queue.length : 0;
        if (queue) {
            queue.length = 0;
        }
        return count;
    }
    getConnectionStatus(agentId) {
        const queue = this.messageQueue.get(agentId);
        const queuedMessages = queue ? queue.length : 0;
        const activeTasks = this.getActiveTaskCount(agentId);
        // Find last message time
        const agentMessages = this.messageHistory.filter(msg => msg.to === agentId || msg.from === agentId);
        const lastMessageTime = agentMessages.length > 0
            ? agentMessages[agentMessages.length - 1].timestamp
            : undefined;
        // Simple connection status based on recent activity
        const isConnected = lastMessageTime ?
            (Date.now() - lastMessageTime.getTime()) < 60000 : // Active within last minute
            false;
        return {
            isConnected,
            lastMessageTime,
            queuedMessages,
            activeTasks
        };
    }
    startMessageProcessing() {
        // Simple message processing loop
        setInterval(() => {
            this.processMessages();
        }, 100); // Process messages every 100ms
    }
    async processMessages() {
        for (const [agentId, queue] of this.messageQueue) {
            if (queue.length > 0) {
                const message = queue.shift();
                await this.processMessage(agentId, message);
            }
        }
    }
    async processMessage(agentId, message) {
        try {
            // Simulate message processing and response
            const response = await this.simulateAgentResponse(agentId, message);
            // Handle response
            if (this.responseHandlers.has(message.id)) {
                const handler = this.responseHandlers.get(message.id);
                this.responseHandlers.delete(message.id);
                handler(response);
            }
            // Update active tasks if completed
            if (message.payload.taskId && response.success) {
                const agentTasks = this.activeTasks.get(agentId);
                if (agentTasks) {
                    agentTasks.delete(message.payload.taskId);
                    if (agentTasks.size === 0) {
                        this.activeTasks.delete(agentId);
                    }
                }
            }
        }
        catch (error) {
            console.error(`Error processing message for agent ${agentId}:`, error);
            // Send error response
            if (this.responseHandlers.has(message.id)) {
                const handler = this.responseHandlers.get(message.id);
                this.responseHandlers.delete(message.id);
                handler({
                    id: this.generateMessageId(),
                    originalMessageId: message.id,
                    from: agentId,
                    to: message.from,
                    timestamp: new Date(),
                    success: false,
                    error: error instanceof Error ? error.message : String(error)
                });
            }
        }
    }
    async simulateAgentResponse(agentId, message) {
        // Simulate processing delay based on agent and message type
        const baseDelay = this.getAgentResponseTime(agentId);
        const messageDelay = this.getMessageTypeDelay(message.messageType);
        const totalDelay = baseDelay + messageDelay + (Math.random() * 200); // Add some randomness
        await new Promise(resolve => setTimeout(resolve, totalDelay));
        // Simulate occasional failures
        const failureRate = this.getAgentFailureRate(agentId);
        if (Math.random() < failureRate) {
            return {
                id: this.generateMessageId(),
                originalMessageId: message.id,
                from: agentId,
                to: message.from,
                timestamp: new Date(),
                success: false,
                error: `Simulated failure from agent ${agentId}`
            };
        }
        // Generate successful response based on message type
        let result;
        switch (message.messageType) {
            case 'task_request':
                result = {
                    taskId: message.payload.taskId,
                    status: 'completed',
                    result: `Task ${message.payload.taskId} completed by ${agentId}`,
                    processingTime: totalDelay
                };
                break;
            case 'task_cancel':
                result = {
                    taskId: message.payload.taskId,
                    status: 'cancelled',
                    cancelledAt: new Date()
                };
                break;
            case 'stream_open':
                result = {
                    streamId: `stream-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    status: 'opened',
                    streamType: message.payload.streamType
                };
                break;
            case 'stream_close':
                result = {
                    streamId: message.payload.streamId,
                    status: 'closed'
                };
                break;
            default:
                result = {
                    message: `Processed ${message.messageType} from ${message.from}`,
                    timestamp: new Date()
                };
        }
        return {
            id: this.generateMessageId(),
            originalMessageId: message.id,
            from: agentId,
            to: message.from,
            timestamp: new Date(),
            success: true,
            result
        };
    }
    getAgentResponseTime(agentId) {
        // Different agents have different response times
        const agentResponseTimes = {
            'sequential-thinking-primary': 300,
            'analysis-specialist': 500,
            'research-agent': 800,
            'planning-coordinator': 400,
            'implementation-agent': 600
        };
        return agentResponseTimes[agentId] || 500;
    }
    getMessageTypeDelay(messageType) {
        const messageDelays = {
            'task_request': 200,
            'task_cancel': 50,
            'stream_open': 100,
            'stream_close': 50,
            'stream_data': 20
        };
        return messageDelays[messageType] || 100;
    }
    getAgentFailureRate(agentId) {
        // Different agents have different failure rates
        const agentFailureRates = {
            'sequential-thinking-primary': 0.05,
            'analysis-specialist': 0.08,
            'research-agent': 0.12,
            'planning-coordinator': 0.06,
            'implementation-agent': 0.10
        };
        return agentFailureRates[agentId] || 0.08;
    }
    addToHistory(message) {
        this.messageHistory.push(message);
        // Trim history if it gets too large
        if (this.messageHistory.length > this.maxHistorySize) {
            this.messageHistory.splice(0, this.messageHistory.length - this.maxHistorySize);
        }
    }
    generateMessageId() {
        return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
}
//# sourceMappingURL=simpleCommunicationHub.js.map