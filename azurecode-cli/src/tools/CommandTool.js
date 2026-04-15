const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

/**
 * Command Runner Tool
 * Executes shell commands safely
 */
class CommandRunner {
  constructor(options = {}) {
    this.cwd = options.cwd || process.cwd();
    this.timeout = options.timeout || 60000;
    this.maxOutputSize = options.maxOutputSize || 100000;
    this.allowedCommands = options.allowedCommands || null; // null = all allowed
    this.blockedCommands = options.blockedCommands || [
      'rm -rf /',
      'mkfs',
      'dd if=/dev/zero',
      ':(){:|:&};:',
      'chmod -R 777 /',
      'chown -R'
    ];
  }

  /**
   * Execute a shell command
   * @param {string} command - Command to execute
   * @param {Object} options - Execution options
   * @returns {Promise<Object>} Command result
   */
  async execute(command, options = {}) {
    const normalizedCommand = command.trim();
    
    // Security checks
    this._validateCommand(normalizedCommand);
    
    try {
      const { stdout, stderr } = await execAsync(normalizedCommand, {
        cwd: options.cwd || this.cwd,
        timeout: options.timeout || this.timeout,
        maxBuffer: options.maxBuffer || 10 * 1024 * 1024,
        env: { ...process.env, ...(options.env || {}) },
        shell: options.shell || '/bin/bash'
      });

      return {
        success: true,
        command: normalizedCommand,
        stdout: this._truncateOutput(stdout),
        stderr: this._truncateOutput(stderr),
        exitCode: 0,
        cwd: options.cwd || this.cwd
      };
    } catch (error) {
      return {
        success: false,
        command: normalizedCommand,
        stdout: this._truncateOutput(error.stdout || ''),
        stderr: this._truncateOutput(error.stderr || error.message),
        exitCode: error.code || error.status || 1,
        error: error.message,
        cwd: options.cwd || this.cwd
      };
    }
  }

  /**
   * Execute command and stream output
   * @param {string} command - Command to execute
   * @param {Function} onOutput - Callback for output chunks
   * @returns {Promise<Object>} Command result
   */
  async executeStream(command, onOutput, options = {}) {
    // For now, use regular execute and simulate streaming
    const result = await this.execute(command, options);
    
    if (onOutput) {
      if (result.stdout) {
        onOutput(result.stdout);
      }
      if (result.stderr) {
        onOutput(result.stderr);
      }
    }
    
    return result;
  }

  /**
   * Validate command against security rules
   * @private
   */
  _validateCommand(command) {
    // Check blocked commands
    for (const blocked of this.blockedCommands) {
      if (command.includes(blocked)) {
        throw new Error(`Command blocked for security: ${blocked}`);
      }
    }

    // Check allowed commands whitelist if set
    if (this.allowedCommands && this.allowedCommands.length > 0) {
      const isAllowed = this.allowedCommands.some(allowed => 
        command.startsWith(allowed)
      );
      
      if (!isAllowed) {
        throw new Error(`Command not in allowed list`);
      }
    }

    // Check for dangerous patterns
    const dangerousPatterns = [
      /\brm\s+-rf\s+\//,
      /\bmkfs\b/,
      /\bdd\s+if=\/dev\/zero/,
      /:\(\)\{:\|:&\};:/,
      /\bchmod\s+-R\s+777\s+\//,
      /\bsudo\s+rm/,
      /\bpvcat\b/,
      />\s*\/dev\/sd[a-z]/,
      />\s*\/dev\/hd[a-z]/
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(command)) {
        throw new Error(`Dangerous command pattern detected`);
      }
    }
  }

  /**
   * Truncate output if too large
   * @private
   */
  _truncateOutput(output) {
    if (!output) return '';
    
    if (output.length > this.maxOutputSize) {
      return output.substring(0, this.maxOutputSize) + 
        '\n\n[Output truncated - too large]';
    }
    
    return output;
  }

  /**
   * Get current working directory
   */
  getWorkingDirectory() {
    return this.cwd;
  }

  /**
   * Set working directory
   */
  setWorkingDirectory(dir) {
    this.cwd = dir;
  }

  /**
   * Run multiple commands in sequence
   * @param {Array<string>} commands - Commands to run
   * @param {Object} options - Execution options
   * @returns {Promise<Array<Object>>} Results for each command
   */
  async runSequence(commands, options = {}) {
    const results = [];
    
    for (const command of commands) {
      const result = await this.execute(command, options);
      results.push(result);
      
      // Stop on failure if stopOnError is true
      if (options.stopOnError && !result.success) {
        break;
      }
    }
    
    return results;
  }

  /**
   * Run commands in parallel
   * @param {Array<string>} commands - Commands to run
   * @param {Object} options - Execution options
   * @returns {Promise<Array<Object>>} Results for each command
   */
  async runParallel(commands, options = {}) {
    const promises = commands.map(cmd => 
      this.execute(cmd, options).catch(err => ({
        success: false,
        command: cmd,
        error: err.message
      }))
    );
    
    return Promise.all(promises);
  }

  /**
   * Check if a command exists
   * @param {string} command - Command name
   * @returns {Promise<boolean>} Whether command exists
   */
  async commandExists(command) {
    try {
      const checkCmd = process.platform === 'win32' 
        ? `where ${command}` 
        : `command -v ${command}`;
      
      const result = await execAsync(checkCmd, { timeout: 5000 });
      return result.exitCode === 0;
    } catch {
      return false;
    }
  }

  /**
   * Get environment info
   */
  getEnvironmentInfo() {
    return {
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      cwd: this.cwd,
      home: process.env.HOME || process.env.USERPROFILE,
      shell: process.env.SHELL || 'bash'
    };
  }
}

module.exports = CommandRunner;
