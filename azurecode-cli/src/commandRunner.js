const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

class CommandRunner {
  constructor() {
    this.cwd = process.cwd();
  }

  async run(command, options = {}) {
    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: options.cwd || this.cwd,
        env: { ...process.env, ...options.env },
        maxBuffer: options.maxBuffer || 1024 * 1024 * 10, // 10MB buffer
        timeout: options.timeout || 60000, // 1 minute default timeout
      });

      return {
        success: true,
        stdout: stdout,
        stderr: stderr,
        command: command,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        stdout: error.stdout || '',
        stderr: error.stderr || '',
        command: command,
        exitCode: error.code,
      };
    }
  }

  async runWithOutput(command, onOutput, options = {}) {
    return new Promise((resolve) => {
      const child = exec(command, {
        cwd: options.cwd || this.cwd,
        env: { ...process.env, ...options.env },
        maxBuffer: options.maxBuffer || 1024 * 1024 * 10,
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        const str = data.toString();
        stdout += str;
        if (onOutput) {
          onOutput(str, 'stdout');
        }
      });

      child.stderr.on('data', (data) => {
        const str = data.toString();
        stderr += str;
        if (onOutput) {
          onOutput(str, 'stderr');
        }
      });

      child.on('close', (code) => {
        resolve({
          success: code === 0,
          stdout: stdout,
          stderr: stderr,
          command: command,
          exitCode: code,
        });
      });

      child.on('error', (error) => {
        resolve({
          success: false,
          error: error.message,
          stdout: stdout,
          stderr: stderr,
          command: command,
        });
      });
    });
  }

  async isCommandAvailable(command) {
    try {
      const checkCommand = process.platform === 'win32' 
        ? `where ${command}` 
        : `which ${command}`;
      
      const result = await this.run(checkCommand);
      return result.success;
    } catch {
      return false;
    }
  }

  async getShellInfo() {
    try {
      const shell = process.env.SHELL || 'unknown';
      const platform = process.platform;
      
      return {
        success: true,
        shell: shell,
        platform: platform,
        nodeVersion: process.version,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async runInBg(command, options = {}) {
    const child = exec(command, {
      cwd: options.cwd || this.cwd,
      env: { ...process.env, ...options.env },
      detached: true,
      stdio: 'ignore',
    });

    child.unref();
    
    return {
      success: true,
      pid: child.pid,
      command: command,
    };
  }
}

module.exports = CommandRunner;
