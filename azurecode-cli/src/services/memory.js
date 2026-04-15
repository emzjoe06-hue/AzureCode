const fs = require('fs').promises;
const path = require('path');

/**
 * Memory Service
 * Manages persistent memory for AzureCode
 */
class MemoryService {
  constructor(options = {}) {
    this.memDir = options.memDir || path.join(
      process.env.HOME || process.env.USERPROFILE,
      '.azurecode',
      'memory'
    );
    this.sessionMemDir = path.join(this.memDir, 'sessions');
    this.persistentMemFile = path.join(this.memDir, 'persistent.json');
  }

  /**
   * Initialize memory directories
   */
  async initialize() {
    await fs.mkdir(this.memDir, { recursive: true });
    await fs.mkdir(this.sessionMemDir, { recursive: true });
    
    // Create persistent memory file if it doesn't exist
    try {
      await fs.access(this.persistentMemFile);
    } catch {
      await fs.writeFile(this.persistentMemFile, JSON.stringify({
        memories: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }, null, 2), 'utf-8');
    }
  }

  /**
   * Save a memory
   * @param {string} content - Memory content
   * @param {Object} options - Memory options
   */
  async saveMemory(content, options = {}) {
    await this.initialize();
    
    const data = await this._loadPersistentMemory();
    
    const memory = {
      id: `mem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      content,
      type: options.type || 'general',
      tags: options.tags || [],
      importance: options.importance || 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    data.memories.push(memory);
    data.updatedAt = new Date().toISOString();
    
    await this._savePersistentMemory(data);
    
    return memory;
  }

  /**
   * Get all memories
   * @param {Object} filters - Filter options
   */
  async getMemories(filters = {}) {
    await this.initialize();
    const data = await this._loadPersistentMemory();
    
    let memories = data.memories;
    
    if (filters.type) {
      memories = memories.filter(m => m.type === filters.type);
    }
    
    if (filters.tags && filters.tags.length > 0) {
      memories = memories.filter(m => 
        filters.tags.some(tag => m.tags.includes(tag))
      );
    }
    
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      memories = memories.filter(m => 
        m.content.toLowerCase().includes(searchLower)
      );
    }
    
    // Sort by importance and date
    memories.sort((a, b) => {
      if (b.importance !== a.importance) {
        return b.importance - a.importance;
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    
    return memories;
  }

  /**
   * Delete a memory
   * @param {string} memoryId - Memory ID
   */
  async deleteMemory(memoryId) {
    await this.initialize();
    const data = await this._loadPersistentMemory();
    
    const index = data.memories.findIndex(m => m.id === memoryId);
    
    if (index === -1) {
      throw new Error(`Memory not found: ${memoryId}`);
    }
    
    const deleted = data.memories.splice(index, 1)[0];
    data.updatedAt = new Date().toISOString();
    
    await this._savePersistentMemory(data);
    
    return deleted;
  }

  /**
   * Update a memory
   * @param {string} memoryId - Memory ID
   * @param {Object} updates - Updates to apply
   */
  async updateMemory(memoryId, updates) {
    await this.initialize();
    const data = await this._loadPersistentMemory();
    
    const memory = data.memories.find(m => m.id === memoryId);
    
    if (!memory) {
      throw new Error(`Memory not found: ${memoryId}`);
    }
    
    Object.assign(memory, updates, {
      updatedAt: new Date().toISOString()
    });
    
    data.updatedAt = new Date().toISOString();
    await this._savePersistentMemory(data);
    
    return memory;
  }

  /**
   * Save session memory
   * @param {string} sessionId - Session ID
   * @param {Object} data - Session data
   */
  async saveSession(sessionId, data) {
    await this.initialize();
    
    const sessionFile = path.join(this.sessionMemDir, `${sessionId}.json`);
    
    await fs.writeFile(sessionFile, JSON.stringify({
      sessionId,
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, null, 2), 'utf-8');
    
    return { sessionId, success: true };
  }

  /**
   * Load session memory
   * @param {string} sessionId - Session ID
   */
  async loadSession(sessionId) {
    await this.initialize();
    
    const sessionFile = path.join(this.sessionMemDir, `${sessionId}.json`);
    
    try {
      const content = await fs.readFile(sessionFile, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Session not found: ${sessionId}`);
      }
      throw error;
    }
  }

  /**
   * List all sessions
   */
  async listSessions() {
    await this.initialize();
    
    const files = await fs.readdir(this.sessionMemDir);
    const sessions = [];
    
    for (const file of files) {
      if (file.endsWith('.json')) {
        const filePath = path.join(this.sessionMemDir, file);
        const stats = await fs.stat(filePath);
        
        sessions.push({
          sessionId: file.replace('.json', ''),
          created: stats.birthtime,
          modified: stats.mtime,
          size: stats.size
        });
      }
    }
    
    sessions.sort((a, b) => b.modified - a.modified);
    
    return sessions;
  }

  /**
   * Delete a session
   * @param {string} sessionId - Session ID
   */
  async deleteSession(sessionId) {
    await this.initialize();
    
    const sessionFile = path.join(this.sessionMemDir, `${sessionId}.json`);
    
    try {
      await fs.unlink(sessionFile);
      return { sessionId, success: true };
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Session not found: ${sessionId}`);
      }
      throw error;
    }
  }

  /**
   * Extract memories from conversation
   * @param {Array} messages - Conversation messages
   * @returns {Promise<Array>} Extracted memories
   */
  async extractMemories(messages) {
    // Simple extraction logic - in production this would use AI
    const potentialMemories = [];
    
    for (const msg of messages) {
      if (msg.role === 'user') {
        // Look for important statements
        const content = msg.content;
        
        if (content.includes('I always') || 
            content.includes('I prefer') ||
            content.includes('My project') ||
            content.includes('The codebase')) {
          potentialMemories.push({
            content: content.substring(0, 500),
            type: 'preference',
            importance: 2
          });
        }
      }
    }
    
    // Save extracted memories
    const saved = [];
    for (const mem of potentialMemories) {
      saved.push(await this.saveMemory(mem.content, {
        type: mem.type,
        importance: mem.importance
      }));
    }
    
    return saved;
  }

  /**
   * Clear all memories
   */
  async clearAll() {
    await this.initialize();
    
    await fs.writeFile(this.persistentMemFile, JSON.stringify({
      memories: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, null, 2), 'utf-8');
    
    // Clear sessions
    const files = await fs.readdir(this.sessionMemDir);
    for (const file of files) {
      if (file.endsWith('.json')) {
        await fs.unlink(path.join(this.sessionMemDir, file));
      }
    }
    
    return { success: true };
  }

  /**
   * Export memories
   * @param {string} filePath - Export path
   */
  async exportMemories(filePath) {
    await this.initialize();
    const data = await this._loadPersistentMemory();
    
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    
    return { success: true, count: data.memories.length };
  }

  /**
   * Import memories
   * @param {string} filePath - Import path
   */
  async importMemories(filePath) {
    await this.initialize();
    
    const content = await fs.readFile(filePath, 'utf-8');
    const imported = JSON.parse(content);
    
    const existing = await this._loadPersistentMemory();
    
    // Merge memories, avoiding duplicates
    const existingIds = new Set(existing.memories.map(m => m.id));
    
    for (const memory of imported.memories) {
      if (!existingIds.has(memory.id)) {
        existing.memories.push(memory);
      }
    }
    
    existing.updatedAt = new Date().toISOString();
    await this._savePersistentMemory(existing);
    
    return { 
      success: true, 
      imported: imported.memories.length,
      duplicates: existingIds.size
    };
  }

  /**
   * Load persistent memory from file
   * @private
   */
  async _loadPersistentMemory() {
    try {
      const content = await fs.readFile(this.persistentMemFile, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {
          memories: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      }
      throw error;
    }
  }

  /**
   * Save persistent memory to file
   * @private
   */
  async _savePersistentMemory(data) {
    await fs.writeFile(
      this.persistentMemFile,
      JSON.stringify(data, null, 2),
      'utf-8'
    );
  }

  /**
   * Get memory statistics
   */
  async getStats() {
    await this.initialize();
    const data = await this._loadPersistentMemory();
    const sessions = await this.listSessions();
    
    const byType = {};
    for (const memory of data.memories) {
      byType[memory.type] = (byType[memory.type] || 0) + 1;
    }
    
    return {
      totalMemories: data.memories.length,
      byType,
      totalSessions: sessions.length,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt
    };
  }
}

module.exports = MemoryService;
