const fs = require('fs');
const path = require('path');

class FileManager {
  constructor() {
    this.cwd = process.cwd();
  }

  async readFile(filePath) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      const content = await fs.promises.readFile(absolutePath, 'utf-8');
      return {
        success: true,
        content: content,
        path: absolutePath,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async writeFile(filePath, content) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      const dir = path.dirname(absolutePath);
      
      // Create directory if it doesn't exist
      if (!fs.existsSync(dir)) {
        await fs.promises.mkdir(dir, { recursive: true });
      }
      
      await fs.promises.writeFile(absolutePath, content, 'utf-8');
      return {
        success: true,
        path: absolutePath,
        message: `Successfully wrote to ${filePath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async appendFile(filePath, content) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      await fs.promises.appendFile(absolutePath, content, 'utf-8');
      return {
        success: true,
        path: absolutePath,
        message: `Successfully appended to ${filePath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async deleteFile(filePath) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      await fs.promises.unlink(absolutePath);
      return {
        success: true,
        path: absolutePath,
        message: `Successfully deleted ${filePath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async listDirectory(dirPath = '.') {
    try {
      const absolutePath = path.resolve(this.cwd, dirPath);
      const entries = await fs.promises.readdir(absolutePath, { withFileTypes: true });
      
      const files = [];
      for (const entry of entries) {
        files.push({
          name: entry.name,
          isDirectory: entry.isDirectory(),
          isFile: entry.isFile(),
        });
      }
      
      return {
        success: true,
        files: files,
        path: absolutePath,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async fileExists(filePath) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      const exists = fs.existsSync(absolutePath);
      return {
        success: true,
        exists: exists,
        path: absolutePath,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async createDirectory(dirPath) {
    try {
      const absolutePath = path.resolve(this.cwd, dirPath);
      await fs.promises.mkdir(absolutePath, { recursive: true });
      return {
        success: true,
        path: absolutePath,
        message: `Successfully created directory ${dirPath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async moveFile(fromPath, toPath) {
    try {
      const fromAbsolute = path.resolve(this.cwd, fromPath);
      const toAbsolute = path.resolve(this.cwd, toPath);
      await fs.promises.rename(fromAbsolute, toAbsolute);
      return {
        success: true,
        from: fromAbsolute,
        to: toAbsolute,
        message: `Successfully moved ${fromPath} to ${toPath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async copyFile(fromPath, toPath) {
    try {
      const fromAbsolute = path.resolve(this.cwd, fromPath);
      const toAbsolute = path.resolve(this.cwd, toPath);
      await fs.promises.copyFile(fromAbsolute, toAbsolute);
      return {
        success: true,
        from: fromAbsolute,
        to: toAbsolute,
        message: `Successfully copied ${fromPath} to ${toPath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async searchFiles(pattern, dirPath = '.') {
    try {
      const absolutePath = path.resolve(this.cwd, dirPath);
      const results = [];
      
      const searchDir = async (dir) => {
        const entries = await fs.promises.readdir(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          
          if (entry.isDirectory()) {
            if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
              await searchDir(fullPath);
            }
          } else if (entry.isFile()) {
            if (entry.name.includes(pattern) || new RegExp(pattern).test(entry.name)) {
              results.push(fullPath);
            }
          }
        }
      };
      
      await searchDir(absolutePath);
      
      return {
        success: true,
        files: results,
        pattern: pattern,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async getFileStats(filePath) {
    try {
      const absolutePath = path.resolve(this.cwd, filePath);
      const stats = await fs.promises.stat(absolutePath);
      
      return {
        success: true,
        stats: {
          size: stats.size,
          created: stats.birthtime,
          modified: stats.mtime,
          accessed: stats.atime,
          isFile: stats.isFile(),
          isDirectory: stats.isDirectory(),
        },
        path: absolutePath,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = FileManager;
