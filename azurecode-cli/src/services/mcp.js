const fs = require('fs').promises;
const path = require('path');

/**
 * MCP (Model Context Protocol) Service
 * Manages MCP server connections and tools
 */
class MCPService {
  constructor(options = {}) {
    this.servers = new Map();
    this.configPath = options.configPath || path.join(
      process.env.HOME || process.env.USERPROFILE,
      '.azurecode',
      'mcp-config.json'
    );
  }

  /**
   * Add an MCP server
   * @param {string} name - Server name
   * @param {Object} config - Server configuration
   */
  async addServer(name, config) {
    const servers = await this._loadConfig();
    
    servers[name] = {
      ...config,
      enabled: config.enabled !== false,
      addedAt: new Date().toISOString()
    };
    
    await this._saveConfig(servers);
    this.servers.set(name, servers[name]);
    
    return { success: true, name, config: servers[name] };
  }

  /**
   * Remove an MCP server
   * @param {string} name - Server name
   */
  async removeServer(name) {
    const servers = await this._loadConfig();
    
    if (!servers[name]) {
      throw new Error(`MCP server not found: ${name}`);
    }
    
    delete servers[name];
    await this._saveConfig(servers);
    this.servers.delete(name);
    
    return { success: true, name };
  }

  /**
   * List all MCP servers
   */
  async listServers() {
    const servers = await this._loadConfig();
    return Object.entries(servers).map(([name, config]) => ({
      name,
      ...config
    }));
  }

  /**
   * Get a specific MCP server
   * @param {string} name - Server name
   */
  async getServer(name) {
    const servers = await this._loadConfig();
    
    if (!servers[name]) {
      throw new Error(`MCP server not found: ${name}`);
    }
    
    return { name, ...servers[name] };
  }

  /**
   * Enable an MCP server
   * @param {string} name - Server name
   */
  async enableServer(name) {
    const servers = await this._loadConfig();
    
    if (!servers[name]) {
      throw new Error(`MCP server not found: ${name}`);
    }
    
    servers[name].enabled = true;
    await this._saveConfig(servers);
    
    return { success: true, name };
  }

  /**
   * Disable an MCP server
   * @param {string} name - Server name
   */
  async disableServer(name) {
    const servers = await this._loadConfig();
    
    if (!servers[name]) {
      throw new Error(`MCP server not found: ${name}`);
    }
    
    servers[name].enabled = false;
    await this._saveConfig(servers);
    
    return { success: true, name };
  }

  /**
   * Get available tools from MCP servers
   */
  async getAvailableTools() {
    const servers = await this._loadConfig();
    const tools = [];
    
    for (const [name, config] of Object.entries(servers)) {
      if (config.enabled) {
        // In a real implementation, this would connect to the MCP server
        // and fetch available tools
        tools.push({
          server: name,
          tools: config.tools || [],
          status: 'connected'
        });
      }
    }
    
    return tools;
  }

  /**
   * Call a tool from an MCP server
   * @param {string} serverName - Server name
   * @param {string} toolName - Tool name
   * @param {Object} args - Tool arguments
   */
  async callTool(serverName, toolName, args = {}) {
    const servers = await this._loadConfig();
    
    if (!servers[serverName]) {
      throw new Error(`MCP server not found: ${serverName}`);
    }
    
    if (!servers[serverName].enabled) {
      throw new Error(`MCP server is disabled: ${serverName}`);
    }

    // In a real implementation, this would make an actual MCP call
    // For now, return a simulated response
    return {
      success: true,
      server: serverName,
      tool: toolName,
      result: {
        message: `Tool ${toolName} called on server ${serverName}`,
        data: args
      }
    };
  }

  /**
   * Load configuration from file
   * @private
   */
  async _loadConfig() {
    try {
      const content = await fs.readFile(this.configPath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {};
      }
      throw error;
    }
  }

  /**
   * Save configuration to file
   * @private
   */
  async _saveConfig(config) {
    const dir = path.dirname(this.configPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
  }

  /**
   * Import MCP configuration
   * @param {string} filePath - Path to config file
   */
  async importConfig(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    const config = JSON.parse(content);
    
    const existing = await this._loadConfig();
    const merged = { ...existing, ...config };
    
    await this._saveConfig(merged);
    
    return { success: true, imported: Object.keys(config).length };
  }

  /**
   * Export MCP configuration
   * @param {string} filePath - Path to save config
   */
  async exportConfig(filePath) {
    const config = await this._loadConfig();
    
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(config, null, 2), 'utf-8');
    
    return { success: true, exported: Object.keys(config).length };
  }

  /**
   * Validate MCP server configuration
   * @param {Object} config - Configuration to validate
   */
  validateConfig(config) {
    const errors = [];
    
    if (!config.command && !config.url) {
      errors.push('MCP server must have either "command" or "url"');
    }
    
    if (config.command && typeof config.command !== 'string') {
      errors.push('"command" must be a string');
    }
    
    if (config.args && !Array.isArray(config.args)) {
      errors.push('"args" must be an array');
    }
    
    if (config.env && typeof config.env !== 'object') {
      errors.push('"env" must be an object');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }
}

module.exports = MCPService;
