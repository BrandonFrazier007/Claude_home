import { promises as fs } from 'fs';
import { join } from 'path';
export class AgentPersistenceManager {
    config;
    autoSaveTimer;
    isDirty = false;
    PERSISTENCE_VERSION = '1.0.0';
    constructor(config = {}) {
        this.config = {
            dataDirectory: config.dataDirectory || join(process.cwd(), 'data', 'agents'),
            agentsConfigFile: config.agentsConfigFile || 'created-agents.json',
            generatedCodeDirectory: config.generatedCodeDirectory || 'generated-code',
            backupRetention: config.backupRetention || 5,
            autoSaveInterval: config.autoSaveInterval
        };
        // Start auto-save if configured
        if (this.config.autoSaveInterval) {
            this.startAutoSave();
        }
    }
    /**
     * Initialize persistence storage directories
     */
    async initialize() {
        try {
            // Create data directory
            await fs.mkdir(this.config.dataDirectory, { recursive: true });
            // Create generated code directory
            const codeDir = join(this.config.dataDirectory, this.config.generatedCodeDirectory);
            await fs.mkdir(codeDir, { recursive: true });
            console.error('✅ Agent persistence manager initialized');
            console.error(`   Data directory: ${this.config.dataDirectory}`);
            console.error(`   Config file: ${this.config.agentsConfigFile}`);
        }
        catch (error) {
            console.error('❌ Failed to initialize agent persistence:', error);
            throw error;
        }
    }
    /**
     * Save created agents to persistent storage
     */
    async saveCreatedAgents(createdAgents) {
        try {
            const persistedAgents = await Promise.all(createdAgents.map(async (agentInfo) => {
                // Save generated code to separate files if it exists
                const codeFiles = {};
                if (agentInfo.generatedCode) {
                    const codeFileName = `${agentInfo.agent.id}.ts`;
                    const codeFilePath = join(this.config.dataDirectory, this.config.generatedCodeDirectory, codeFileName);
                    await fs.writeFile(codeFilePath, agentInfo.generatedCode, 'utf8');
                    codeFiles[codeFileName] = codeFilePath;
                }
                // Save configuration files
                if (agentInfo.configurationFiles) {
                    for (const [filename, content] of Object.entries(agentInfo.configurationFiles)) {
                        const configFileName = `${agentInfo.agent.id}-${filename}`;
                        const configFilePath = join(this.config.dataDirectory, this.config.generatedCodeDirectory, configFileName);
                        await fs.writeFile(configFilePath, content, 'utf8');
                        codeFiles[configFileName] = configFilePath;
                    }
                }
                return {
                    agent: agentInfo.agent,
                    creationRequest: agentInfo.creationRequest,
                    createdAt: agentInfo.createdAt.toISOString(),
                    generatedCode: agentInfo.generatedCode,
                    configurationFiles: codeFiles, // Store file paths instead of content
                    version: this.PERSISTENCE_VERSION,
                    persistedAt: new Date().toISOString()
                };
            }));
            const registry = {
                version: this.PERSISTENCE_VERSION,
                persistedAt: new Date().toISOString(),
                totalAgents: persistedAgents.length,
                agents: persistedAgents,
                metadata: {
                    serverVersion: '2.0.0',
                    createdBy: 'Enhanced Sequential Thinking MCP Server',
                    lastModified: new Date().toISOString()
                }
            };
            // Create backup of existing file
            await this.createBackup();
            // Save main configuration file
            const configPath = join(this.config.dataDirectory, this.config.agentsConfigFile);
            await fs.writeFile(configPath, JSON.stringify(registry, null, 2), 'utf8');
            this.isDirty = false;
            console.error(`✅ Saved ${persistedAgents.length} agents to persistent storage`);
        }
        catch (error) {
            console.error('❌ Failed to save created agents:', error);
            throw error;
        }
    }
    /**
     * Load created agents from persistent storage
     */
    async loadCreatedAgents() {
        try {
            const configPath = join(this.config.dataDirectory, this.config.agentsConfigFile);
            // Check if config file exists
            try {
                await fs.access(configPath);
            }
            catch {
                console.error('ℹ️  No existing agent configuration found');
                return [];
            }
            // Load configuration file
            const configContent = await fs.readFile(configPath, 'utf8');
            const registry = JSON.parse(configContent);
            // Validate version compatibility
            if (!this.isVersionCompatible(registry.version)) {
                console.error(`⚠️  Configuration version ${registry.version} may not be compatible with current version ${this.PERSISTENCE_VERSION}`);
            }
            // Load agents and their associated files
            const createdAgents = await Promise.all(registry.agents.map(async (persistedAgent) => {
                // Load generated code from file if it exists
                let generatedCode;
                if (persistedAgent.generatedCode) {
                    generatedCode = persistedAgent.generatedCode;
                }
                // Load configuration files
                let configurationFiles;
                if (persistedAgent.configurationFiles) {
                    configurationFiles = {};
                    for (const [filename, filePath] of Object.entries(persistedAgent.configurationFiles)) {
                        try {
                            if (typeof filePath === 'string') {
                                const content = await fs.readFile(filePath, 'utf8');
                                configurationFiles[filename] = content;
                            }
                        }
                        catch (error) {
                            console.error(`⚠️  Could not load configuration file ${filename}:`, error);
                        }
                    }
                }
                return {
                    agent: persistedAgent.agent,
                    creationRequest: persistedAgent.creationRequest,
                    createdAt: new Date(persistedAgent.createdAt),
                    generatedCode,
                    configurationFiles
                };
            }));
            console.error(`✅ Loaded ${createdAgents.length} agents from persistent storage`);
            return createdAgents;
        }
        catch (error) {
            console.error('❌ Failed to load created agents:', error);
            throw error;
        }
    }
    /**
     * Save a single agent (for immediate persistence)
     */
    async saveAgent(agentInfo) {
        try {
            // Load existing agents
            const existingAgents = await this.loadCreatedAgents();
            // Update or add the agent
            const existingIndex = existingAgents.findIndex(existing => existing.agent.id === agentInfo.agent.id);
            if (existingIndex >= 0) {
                existingAgents[existingIndex] = agentInfo;
            }
            else {
                existingAgents.push(agentInfo);
            }
            // Save all agents
            await this.saveCreatedAgents(existingAgents);
        }
        catch (error) {
            console.error(`❌ Failed to save agent ${agentInfo.agent.id}:`, error);
            throw error;
        }
    }
    /**
     * Remove an agent from persistent storage
     */
    async removeAgent(agentId) {
        try {
            // Load existing agents
            const existingAgents = await this.loadCreatedAgents();
            // Find and remove the agent
            const agentIndex = existingAgents.findIndex(agentInfo => agentInfo.agent.id === agentId);
            if (agentIndex === -1) {
                return false; // Agent not found
            }
            const removedAgent = existingAgents[agentIndex];
            existingAgents.splice(agentIndex, 1);
            // Remove associated files
            await this.cleanupAgentFiles(removedAgent);
            // Save updated list
            await this.saveCreatedAgents(existingAgents);
            console.error(`✅ Removed agent ${agentId} from persistent storage`);
            return true;
        }
        catch (error) {
            console.error(`❌ Failed to remove agent ${agentId}:`, error);
            throw error;
        }
    }
    /**
     * Check if an agent exists in persistent storage
     */
    async agentExists(agentId) {
        try {
            const agents = await this.loadCreatedAgents();
            return agents.some(agentInfo => agentInfo.agent.id === agentId);
        }
        catch (error) {
            console.error(`❌ Failed to check agent existence for ${agentId}:`, error);
            return false;
        }
    }
    /**
     * Get persistence statistics
     */
    async getStatistics() {
        try {
            const configPath = join(this.config.dataDirectory, this.config.agentsConfigFile);
            const codeDir = join(this.config.dataDirectory, this.config.generatedCodeDirectory);
            let configFileSize = 0;
            let lastModified;
            let totalAgents = 0;
            try {
                const stats = await fs.stat(configPath);
                configFileSize = stats.size;
                lastModified = stats.mtime;
                const agents = await this.loadCreatedAgents();
                totalAgents = agents.length;
            }
            catch {
                // Config file doesn't exist yet
            }
            // Count generated code files
            let generatedCodeFiles = 0;
            try {
                const codeFiles = await fs.readdir(codeDir);
                generatedCodeFiles = codeFiles.length;
            }
            catch {
                // Directory doesn't exist yet
            }
            return {
                totalAgents,
                dataDirectory: this.config.dataDirectory,
                lastModified,
                configFileSize,
                generatedCodeFiles
            };
        }
        catch (error) {
            console.error('❌ Failed to get persistence statistics:', error);
            throw error;
        }
    }
    /**
     * Create backup of existing configuration
     */
    async createBackup() {
        try {
            const configPath = join(this.config.dataDirectory, this.config.agentsConfigFile);
            // Check if main config exists
            try {
                await fs.access(configPath);
            }
            catch {
                return; // No existing config to backup
            }
            // Create backup filename with timestamp
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupPath = join(this.config.dataDirectory, `${this.config.agentsConfigFile}.backup.${timestamp}`);
            // Copy main config to backup
            await fs.copyFile(configPath, backupPath);
            // Clean up old backups
            await this.cleanupOldBackups();
        }
        catch (error) {
            console.error('⚠️  Failed to create backup:', error);
            // Don't throw - backup failure shouldn't stop the main operation
        }
    }
    /**
     * Clean up old backup files
     */
    async cleanupOldBackups() {
        try {
            const files = await fs.readdir(this.config.dataDirectory);
            const backupFiles = files
                .filter(file => file.startsWith(`${this.config.agentsConfigFile}.backup.`))
                .map(file => ({
                name: file,
                path: join(this.config.dataDirectory, file)
            }))
                .sort((a, b) => b.name.localeCompare(a.name)); // Sort by name (timestamp) descending
            // Remove old backups beyond retention limit
            const filesToDelete = backupFiles.slice(this.config.backupRetention);
            for (const file of filesToDelete) {
                await fs.unlink(file.path);
            }
            if (filesToDelete.length > 0) {
                console.error(`🧹 Cleaned up ${filesToDelete.length} old backup files`);
            }
        }
        catch (error) {
            console.error('⚠️  Failed to cleanup old backups:', error);
        }
    }
    /**
     * Clean up files associated with a removed agent
     */
    async cleanupAgentFiles(agentInfo) {
        try {
            const codeDir = join(this.config.dataDirectory, this.config.generatedCodeDirectory);
            // Remove generated code file
            const codeFile = join(codeDir, `${agentInfo.agent.id}.ts`);
            try {
                await fs.unlink(codeFile);
            }
            catch {
                // File might not exist
            }
            // Remove configuration files
            if (agentInfo.configurationFiles) {
                for (const filename of Object.keys(agentInfo.configurationFiles)) {
                    const configFile = join(codeDir, `${agentInfo.agent.id}-${filename}`);
                    try {
                        await fs.unlink(configFile);
                    }
                    catch {
                        // File might not exist
                    }
                }
            }
        }
        catch (error) {
            console.error(`⚠️  Failed to cleanup files for agent ${agentInfo.agent.id}:`, error);
        }
    }
    /**
     * Check version compatibility
     */
    isVersionCompatible(version) {
        // Simple version compatibility check
        // In a production system, you might want more sophisticated version comparison
        const majorVersion = version.split('.')[0];
        const currentMajorVersion = this.PERSISTENCE_VERSION.split('.')[0];
        return majorVersion === currentMajorVersion;
    }
    /**
     * Start auto-save timer
     */
    startAutoSave() {
        if (this.autoSaveTimer) {
            clearInterval(this.autoSaveTimer);
        }
        this.autoSaveTimer = setInterval(() => {
            if (this.isDirty) {
                console.error('🔄 Auto-saving agents...');
                // Note: This would need to be connected to the actual agent registry
                // For now, it's just a placeholder for the auto-save mechanism
            }
        }, this.config.autoSaveInterval);
    }
    /**
     * Mark data as dirty (needs saving)
     */
    markDirty() {
        this.isDirty = true;
    }
    /**
     * Stop auto-save timer
     */
    destroy() {
        if (this.autoSaveTimer) {
            clearInterval(this.autoSaveTimer);
            this.autoSaveTimer = undefined;
        }
    }
}
//# sourceMappingURL=agentPersistenceManager.js.map