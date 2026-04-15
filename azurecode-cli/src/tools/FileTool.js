const fs = require('fs').promises;
const path = require('path');

/**
 * File Management Tool
 * Handles all file operations for AzureCode
 */
class FileManager {
  constructor(options = {}) {
    this.rootDir = options.rootDir || process.cwd();
    this.maxFileSize = options.maxFileSize || 10 * 1024 * 1024; // 10MB
    this.allowedExtensions = options.allowedExtensions || null;
  }

  /**
   * Read a file's contents
   * @param {string} filePath - Path to the file
   * @returns {Promise<Object>} File content and metadata
   */
  async read(filePath) {
    const fullPath = this._resolvePath(filePath);
    
    try {
      await this._checkAccess(fullPath);
      
      const stats = await fs.stat(fullPath);
      
      if (stats.isDirectory()) {
        throw new Error('Cannot read directory as file');
      }
      
      if (stats.size > this.maxFileSize) {
        throw new Error(`File too large (${stats.size} bytes). Max: ${this.maxFileSize}`);
      }
      
      const content = await fs.readFile(fullPath, 'utf-8');
      
      return {
        path: fullPath,
        content,
        size: stats.size,
        modified: stats.mtime,
        created: stats.birthtime
      };
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`File not found: ${fullPath}`);
      }
      throw error;
    }
  }

  /**
   * Write content to a file
   * @param {string} filePath - Path to the file
   * @param {string} content - Content to write
   * @param {Object} options - Write options
   * @returns {Promise<Object>} Result metadata
   */
  async write(filePath, content, options = {}) {
    const fullPath = this._resolvePath(filePath);
    
    try {
      // Create directory if it doesn't exist
      const dir = path.dirname(fullPath);
      await fs.mkdir(dir, { recursive: true });
      
      await this._checkAccess(dir, fs.constants.W_OK);
      
      await fs.writeFile(fullPath, content, 'utf-8');
      
      const stats = await fs.stat(fullPath);
      
      return {
        path: fullPath,
        success: true,
        size: stats.size,
        modified: stats.mtime,
        operation: options.append ? 'append' : 'write'
      };
    } catch (error) {
      if (error.code === 'EACCES') {
        throw new Error(`Permission denied: ${fullPath}`);
      }
      throw error;
    }
  }

  /**
   * Edit a file with partial replacement
   * @param {string} filePath - Path to the file
   * @param {string} oldText - Text to replace
   * @param {string} newText - Replacement text
   * @returns {Promise<Object>} Result metadata
   */
  async edit(filePath, oldText, newText) {
    const file = await this.read(filePath);
    
    if (!file.content.includes(oldText)) {
      throw new Error('Old text not found in file');
    }
    
    const newContent = file.content.replace(oldText, newText);
    await this.write(filePath, newContent);
    
    return {
      path: file.path,
      success: true,
      replacements: (file.content.match(new RegExp(oldText, 'g')) || []).length
    };
  }

  /**
   * Delete a file
   * @param {string} filePath - Path to the file
   * @returns {Promise<Object>} Result
   */
  async delete(filePath) {
    const fullPath = this._resolvePath(filePath);
    
    await this._checkAccess(fullPath);
    await fs.unlink(fullPath);
    
    return {
      path: fullPath,
      success: true,
      operation: 'delete'
    };
  }

  /**
   * List directory contents
   * @param {string} dirPath - Path to directory
   * @param {Object} options - List options
   * @returns {Promise<Array>} Directory entries
   */
  async list(dirPath, options = {}) {
    const fullPath = this._resolvePath(dirPath || '.');
    
    try {
      const entries = await fs.readdir(fullPath, { withFileTypes: true });
      
      const results = await Promise.all(
        entries.map(async (entry) => {
          const entryPath = path.join(fullPath, entry.name);
          const stats = await fs.stat(entryPath);
          
          return {
            name: entry.name,
            path: entryPath,
            isDirectory: entry.isDirectory(),
            isFile: entry.isFile(),
            isSymlink: entry.isSymbolicLink(),
            size: stats.size,
            modified: stats.mtime,
            permissions: stats.mode.toString(8).slice(-3)
          };
        })
      );
      
      // Sort: directories first, then files
      results.sort((a, b) => {
        if (a.isDirectory && !b.isDirectory) return -1;
        if (!a.isDirectory && b.isDirectory) return 1;
        return a.name.localeCompare(b.name);
      });
      
      return results;
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Directory not found: ${fullPath}`);
      }
      throw error;
    }
  }

  /**
   * Search for files matching a pattern
   * @param {string} pattern - Glob pattern
   * @param {string} basePath - Base path to search from
   * @returns {Promise<Array>} Matching files
   */
  async search(pattern, basePath = '.') {
    const fullBase = this._resolvePath(basePath);
    const results = [];
    
    async function walk(dir) {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.name.startsWith('.') && entry.name !== pattern) {
          continue;
        }
        
        const entryPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          await walk(entryPath);
        } else if (entry.isFile()) {
          if (minimatch(entry.name, pattern)) {
            results.push(entryPath);
          }
        }
      }
    }
    
    // Simple pattern matching without minimatch dependency
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    
    async function simpleWalk(dir) {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;
          
          const entryPath = path.join(dir, entry.name);
          
          if (entry.isDirectory()) {
            await simpleWalk(entryPath);
          } else if (entry.isFile()) {
            if (regex.test(entry.name)) {
              results.push(entryPath);
            }
          }
        }
      } catch (e) {
        // Skip inaccessible directories
      }
    }
    
    await simpleWalk(fullBase);
    return results;
  }

  /**
   * Grep for content in files
   * @param {string} pattern - Search pattern
   * @param {string} basePath - Base path to search from
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Matches with context
   */
  async grep(pattern, basePath = '.', options = {}) {
    const fullBase = this._resolvePath(basePath);
    const results = [];
    const regex = new RegExp(pattern, options.ignoreCase ? 'i' : '');
    
    async function searchInFile(filePath) {
      try {
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.split('\n');
        const matches = [];
        
        for (let i = 0; i < lines.length; i++) {
          if (regex.test(lines[i])) {
            matches.push({
              line: i + 1,
              content: lines[i],
              file: filePath
            });
          }
        }
        
        if (matches.length > 0) {
          results.push({
            file: filePath,
            matches,
            count: matches.length
          });
        }
      } catch (e) {
        // Skip binary or unreadable files
      }
    }
    
    async function walk(dir) {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;
          
          const entryPath = path.join(dir, entry.name);
          
          if (entry.isDirectory()) {
            if (options.recursive !== false) {
              await walk(entryPath);
            }
          } else if (entry.isFile()) {
            await searchInFile(entryPath);
          }
        }
      } catch (e) {
        // Skip inaccessible directories
      }
    }
    
    await walk(fullBase);
    return results;
  }

  /**
   * Resolve and validate file path
   * @private
   */
  _resolvePath(filePath) {
    if (path.isAbsolute(filePath)) {
      return path.normalize(filePath);
    }
    return path.normalize(path.join(this.rootDir, filePath));
  }

  /**
   * Check file access permissions
   * @private
   */
  async _checkAccess(filePath, mode = fs.constants.R_OK) {
    try {
      await fs.access(filePath, mode);
    } catch (error) {
      if (error.code === 'EACCES') {
        throw new Error(`Permission denied: ${filePath}`);
      }
      // Don't throw for non-existent files in read check
      if (mode === fs.constants.R_OK && error.code === 'ENOENT') {
        return;
      }
      throw error;
    }
  }

  /**
   * Get file info without reading content
   * @param {string} filePath - Path to file
   * @returns {Promise<Object>} File statistics
   */
  async info(filePath) {
    const fullPath = this._resolvePath(filePath);
    const stats = await fs.stat(fullPath);
    
    return {
      path: fullPath,
      isFile: stats.isFile(),
      isDirectory: stats.isDirectory(),
      isSymlink: stats.isSymbolicLink(),
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      accessed: stats.atime,
      permissions: stats.mode.toString(8).slice(-3),
      owner: stats.uid,
      group: stats.gid
    };
  }
}

module.exports = FileManager;
