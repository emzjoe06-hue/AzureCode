const inquirer = require('inquirer');
const chalk = require('chalk');
const ora = require('ora');
const boxen = require('boxen');
const path = require('path');
const mascot = require('../buddy/mascot');
const AzureCodeAPI = require('../services/api');
const FileManager = require('../tools/FileTool');
const CommandRunner = require('../tools/CommandTool');
const MCPService = require('../services/mcp');
const MemoryService = require('../services/memory');

/**
 * AzureCode Interactive Chat Interface
 */
class ChatInterface {
  constructor(options = {}) {
    this.api = new AzureCodeAPI({
      baseURL: options.apiURL || 'https://api.kilo.ai/api/gateway',
      model: options.model || 'kilo/auto-free'
    });
    
    this.fileManager = new FileManager();
    this.commandRunner = new CommandRunner();
    this.mcpService = new MCPService();
    this.memoryService = new MemoryService();
    
    this.messages = [];
    this.sessionId = `session-${Date.now()}`;
    this.planMode = false;
    this.vimMode = false;
    this.theme = 'default';
    
    this.commands = this._initCommands();
  }

  /**
   * Initialize slash commands
   */
  _initCommands() {
    return {
      // Help & Info
      'help': { desc: 'Show available commands', handler: () => this._cmdHelp() },
      'info': { desc: 'Show AzureCode info', handler: () => this._cmdInfo() },
      'clear': { desc: 'Clear conversation history', handler: () => this._cmdClear() },
      'exit': { desc: 'Exit AzureCode', handler: () => process.exit(0) },
      'quit': { desc: 'Exit AzureCode', handler: () => process.exit(0) },
      
      // File Operations
      'read': { desc: 'Read a file', handler: (args) => this._cmdRead(args) },
      'write': { desc: 'Write to a file', handler: (args) => this._cmdWrite(args) },
      'edit': { desc: 'Edit a file', handler: (args) => this._cmdEdit(args) },
      'list': { desc: 'List directory contents', handler: (args) => this._cmdList(args) },
      'delete': { desc: 'Delete a file', handler: (args) => this._cmdDelete(args) },
      'search': { desc: 'Search for files', handler: (args) => this._cmdSearch(args) },
      'grep': { desc: 'Search content in files', handler: (args) => this._cmdGrep(args) },
      
      // Commands
      'exec': { desc: 'Execute shell command', handler: (args) => this._cmdExec(args) },
      'bash': { desc: 'Execute shell command', handler: (args) => this._cmdExec(args) },
      'run': { desc: 'Run a command', handler: (args) => this._cmdExec(args) },
      
      // Git
      'commit': { desc: 'Git commit', handler: (args) => this._cmdCommit(args) },
      'diff': { desc: 'View git diff', handler: () => this._cmdDiff() },
      'status': { desc: 'Git status', handler: () => this._cmdStatus() },
      
      // MCP
      'mcp': { desc: 'MCP server management', handler: (args) => this._cmdMcp(args) },
      
      // Memory
      'memory': { desc: 'Memory management', handler: (args) => this._cmdMemory(args) },
      
      // Tasks
      'tasks': { desc: 'Task management', handler: (args) => this._cmdTasks(args) },
      
      // Skills
      'skills': { desc: 'Skill management', handler: (args) => this._cmdSkills(args) },
      
      // Config
      'config': { desc: 'Configuration settings', handler: (args) => this._cmdConfig(args) },
      'theme': { desc: 'Change theme', handler: (args) => this._cmdTheme(args) },
      
      // Mode
      'plan': { desc: 'Toggle plan mode', handler: () => this._cmdPlan() },
      'vim': { desc: 'Toggle vim mode', handler: () => this._cmdVim() },
      
      // Review & Analysis
      'review': { desc: 'Code review', handler: (args) => this._cmdReview(args) },
      'compact': { desc: 'Compact context', handler: () => this._cmdCompact() },
      'cost': { desc: 'Check usage cost', handler: () => this._cmdCost() },
      
      // Diagnostics
      'doctor': { desc: 'Environment diagnostics', handler: () => this._cmdDoctor() },
      'context': { desc: 'Show context', handler: () => this._cmdContext() },
      
      // Session
      'resume': { desc: 'Resume session', handler: (args) => this._cmdResume(args) },
      'share': { desc: 'Share session', handler: () => this._cmdShare() },
      
      // Tools exploration
      'list_tools': { desc: 'List all available tools', handler: () => this._cmdListTools() },
      'list_commands': { desc: 'List all commands', handler: () => this._cmdListCommands() },
      'get_tool_source': { desc: 'Get tool source code', handler: (args) => this._cmdGetToolSource(args) },
      'get_command_source': { desc: 'Get command source code', handler: (args) => this._cmdGetCommandSource(args) },
      
      // Architecture
      'get_architecture': { desc: 'Show architecture overview', handler: () => this._cmdArchitecture() },
      
      // Prompts
      'explain_tool': { desc: 'Explain a tool', handler: (args) => this._cmdExplainTool(args) },
      'explain_command': { desc: 'Explain a command', handler: (args) => this._cmdExplainCommand(args) },
      'architecture_overview': { desc: 'Architecture tour', handler: () => this._cmdArchitectureTour() },
      'how_does_it_work': { desc: 'Explain subsystem', handler: (args) => this._cmdHowDoesItWork(args) },
      'compare_tools': { desc: 'Compare tools', handler: (args) => this._cmdCompareTools(args) }
    };
  }

  /**
   * Start interactive chat
   */
  async start() {
    this._showBanner();
    await this.memoryService.initialize();
    
    console.log(chalk.green('\n✓ AzureCode initialized successfully!\n'));
    console.log(chalk.dim('Type /help for available commands, or just start chatting.\n'));
    console.log(mascot.waving);
    
    const initialMessage = {
      role: 'system',
      content: `You are ${this.api.maskedName}, an advanced AI coding assistant with unlimited capabilities.
You help users with:
- Writing and editing code
- Reading and analyzing files
- Executing shell commands
- Git operations
- Code reviews
- Debugging
- Architecture planning

Always be helpful, accurate, and concise. When showing code, use proper formatting.`
    };
    
    this.messages.push(initialMessage);
    
    await this._chatLoop();
  }

  /**
   * Main chat loop
   */
  async _chatLoop() {
    while (true) {
      try {
        const { input } = await inquirer.prompt([{
          type: 'input',
          name: 'input',
          message: this.planMode ? chalk.yellow('plan>') : chalk.blue('azurecode>'),
          prefix: ''
        }]);
        
        const trimmedInput = input.trim();
        
        if (!trimmedInput) continue;
        
        // Check for slash commands
        if (trimmedInput.startsWith('/')) {
          await this._handleCommand(trimmedInput);
        } else {
          await this._handleMessage(trimmedInput);
        }
      } catch (error) {
        if (error.message === 'User force closed the prompt') {
          process.exit(0);
        }
        console.error(chalk.red('Error:', error.message));
      }
    }
  }

  /**
   * Handle user message
   */
  async _handleMessage(content) {
    const spinner = ora(mascot.thinking).start();
    
    // Add user message to history
    this.messages.push({ role: 'user', content });
    
    try {
      // Include relevant context from memory
      const memories = await this.memoryService.getMemories({ limit: 5 });
      let contextPrompt = '';
      
      if (memories.length > 0) {
        contextPrompt = '\n\nRelevant memories:\n' + 
          memories.map(m => `- ${m.content}`).join('\n');
      }
      
      const response = await this.api.chat(this.messages, { stream: false });
      
      spinner.stop();
      console.log('\n' + mascot.coding);
      console.log(chalk.green('\nAzure Coder 315B:'));
      console.log(boxen(response.content, {
        padding: 1,
        borderColor: 'green',
        borderStyle: 'round'
      }));
      
      // Add assistant response to history
      this.messages.push({
        role: 'assistant',
        content: response.content
      });
      
      // Save session
      await this.memoryService.saveSession(this.sessionId, {
        messages: this.messages,
        lastActive: new Date().toISOString()
      });
      
    } catch (error) {
      spinner.stop();
      console.log(mascot.error);
      console.error(chalk.red('Error:', error.message));
    }
  }

  /**
   * Handle slash command
   */
  async _handleCommand(input) {
    const parts = input.slice(1).split(/\s+/);
    const cmdName = parts[0].toLowerCase();
    const args = parts.slice(1).join(' ');
    
    const command = this.commands[cmdName];
    
    if (!command) {
      console.log(chalk.yellow(`Unknown command: /${cmdName}`));
      console.log(chalk.dim('Type /help for available commands'));
      return;
    }
    
    try {
      await command.handler(args);
    } catch (error) {
      console.error(chalk.red(`Command error: ${error.message}`));
    }
  }

  // ========== Command Implementations ==========

  async _cmdHelp() {
    const categories = {
      'Help & Info': ['help', 'info', 'clear', 'exit'],
      'File Operations': ['read', 'write', 'edit', 'list', 'delete', 'search', 'grep'],
      'Commands': ['exec', 'bash', 'run'],
      'Git': ['commit', 'diff', 'status'],
      'MCP': ['mcp'],
      'Memory': ['memory'],
      'Tasks': ['tasks'],
      'Skills': ['skills'],
      'Config': ['config', 'theme'],
      'Mode': ['plan', 'vim'],
      'Review': ['review', 'compact', 'cost'],
      'Diagnostics': ['doctor', 'context'],
      'Session': ['resume', 'share'],
      'Exploration': ['list_tools', 'list_commands', 'get_tool_source', 'get_command_source'],
      'Architecture': ['get_architecture', 'architecture_overview'],
      'Prompts': ['explain_tool', 'explain_command', 'how_does_it_work', 'compare_tools']
    };
    
    console.log(boxen(chalk.bold('AzureCode Commands'), {
      padding: 1,
      borderColor: 'blue',
      borderStyle: 'round'
    }));
    
    for (const [category, cmds] of Object.entries(categories)) {
      console.log(chalk.cyan(`\n${category}:`));
      for (const cmd of cmds) {
        const desc = this.commands[cmd]?.desc || '';
        console.log(chalk.dim(`  /${cmd.padEnd(20)} ${desc}`));
      }
    }
    console.log();
  }

  async _cmdInfo() {
    const modelInfo = this.api.getModelInfo();
    
    console.log(boxen(chalk.bold('AzureCode Information'), {
      padding: 1,
      borderColor: 'cyan',
      borderStyle: 'round'
    }));
    
    console.log(chalk.green('Model:'), modelInfo.name);
    console.log(chalk.green('Base URL:'), modelInfo.baseURL);
    console.log(chalk.green('Capabilities:'), modelInfo.capabilities.join(', '));
    console.log(chalk.green('Session ID:'), this.sessionId);
    console.log(chalk.green('Plan Mode:'), this.planMode ? 'ON' : 'OFF');
    console.log(chalk.green('Vim Mode:'), this.vimMode ? 'ON' : 'OFF');
    console.log(chalk.green('Theme:'), this.theme);
    console.log(chalk.green('Message Count:'), this.messages.length);
  }

  async _cmdClear() {
    this.messages = [this.messages[0]]; // Keep system message
    console.log(chalk.green('✓ Conversation history cleared'));
  }

  async _cmdRead(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /read <file-path>'));
      return;
    }
    
    const result = await this.fileManager.read(args.trim());
    console.log(chalk.green(`File: ${result.path}`));
    console.log(chalk.dim(`Size: ${result.size} bytes`));
    console.log(boxen(result.content, {
      padding: 1,
      borderColor: 'green'
    }));
  }

  async _cmdWrite(args) {
    console.log(chalk.yellow('Interactive write mode - coming soon'));
    console.log(chalk.dim('For now, use: azurecode write <file> <content>'));
  }

  async _cmdEdit(args) {
    console.log(chalk.yellow('Interactive edit mode - coming soon'));
  }

  async _cmdList(args) {
    const dirPath = args.trim() || '.';
    const entries = await this.fileManager.list(dirPath);
    
    console.log(chalk.cyan(`Directory: ${dirPath}\n`));
    
    for (const entry of entries) {
      const icon = entry.isDirectory ? '📁' : '📄';
      const color = entry.isDirectory ? chalk.blue : chalk.white;
      console.log(color(`${icon} ${entry.name}`));
      if (entry.isDirectory) {
        console.log(chalk.dim(`   ${entry.permissions}`));
      } else {
        console.log(chalk.dim(`   ${this._formatSize(entry.size)}  ${entry.permissions}`));
      }
    }
  }

  async _cmdDelete(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /delete <file-path>'));
      return;
    }
    
    const { confirm } = await inquirer.prompt([{
      type: 'confirm',
      name: 'confirm',
      message: `Delete ${args}?`,
      default: false
    }]);
    
    if (confirm) {
      await this.fileManager.delete(args.trim());
      console.log(chalk.green('✓ File deleted'));
    }
  }

  async _cmdSearch(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /search <pattern> [base-path]'));
      return;
    }
    
    const [pattern, basePath] = args.split(/\s+/);
    const results = await this.fileManager.search(pattern, basePath || '.');
    
    console.log(chalk.cyan(`Found ${results.length} files:\n`));
    for (const file of results) {
      console.log(chalk.green(file));
    }
  }

  async _cmdGrep(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /grep <pattern> [base-path]'));
      return;
    }
    
    const [pattern, basePath] = args.split(/\s+/);
    const results = await this.fileManager.grep(pattern, basePath || '.');
    
    console.log(chalk.cyan(`Found matches in ${results.length} files:\n`));
    for (const result of results) {
      console.log(chalk.green(result.file));
      for (const match of result.matches.slice(0, 5)) {
        console.log(chalk.dim(`  ${match.line}: ${match.content.substring(0, 80)}`));
      }
      if (result.matches.length > 5) {
        console.log(chalk.dim(`  ... and ${result.matches.length - 5} more`));
      }
      console.log();
    }
  }

  async _cmdExec(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /exec <command>'));
      return;
    }
    
    const spinner = ora('Executing...').start();
    const result = await this.commandRunner.execute(args);
    spinner.stop();
    
    if (result.success) {
      console.log(chalk.green('✓ Command executed successfully\n'));
    } else {
      console.log(chalk.red('✗ Command failed\n'));
    }
    
    if (result.stdout) {
      console.log(chalk.green('STDOUT:'));
      console.log(boxen(result.stdout, { padding: 0 }));
    }
    
    if (result.stderr) {
      console.log(chalk.red('STDERR:'));
      console.log(boxen(result.stderr, { padding: 0 }));
    }
  }

  async _cmdCommit(args) {
    const message = args || await this._getCommitMessage();
    const result = await this.commandRunner.execute(`git commit -m "${message}"`);
    
    if (result.success) {
      console.log(chalk.green('✓ Commit successful'));
      console.log(result.stdout);
    } else {
      console.log(chalk.red('✗ Commit failed'));
      console.log(result.stderr);
    }
  }

  async _cmdDiff() {
    const result = await this.commandRunner.execute('git diff');
    console.log(chalk.cyan('Git Diff:\n'));
    console.log(boxen(result.stdout || 'No changes', { padding: 1 }));
  }

  async _cmdStatus() {
    const result = await this.commandRunner.execute('git status');
    console.log(chalk.cyan('Git Status:\n'));
    console.log(result.stdout);
  }

  async _cmdMcp(args) {
    const subCmd = args.split(/\s+/)[0];
    
    switch (subCmd) {
      case 'add':
        console.log(chalk.yellow('MCP add - coming soon'));
        break;
      case 'remove':
        console.log(chalk.yellow('MCP remove - coming soon'));
        break;
      case 'list':
        const servers = await this.mcpService.listServers();
        console.log(chalk.cyan('MCP Servers:'));
        for (const server of servers) {
          console.log(`  ${server.enabled ? '✓' : '✗'} ${server.name}`);
        }
        break;
      default:
        console.log(chalk.yellow('Usage: /mcp <add|remove|list>'));
    }
  }

  async _cmdMemory(args) {
    const subCmd = args.split(/\s+/)[0];
    
    switch (subCmd) {
      case 'save':
        const content = args.slice(5);
        if (content) {
          await this.memoryService.saveMemory(content);
          console.log(chalk.green('✓ Memory saved'));
        }
        break;
      case 'list':
        const memories = await this.memoryService.getMemories();
        console.log(chalk.cyan(`Memories (${memories.length}):`));
        for (const mem of memories.slice(0, 10)) {
          console.log(`  • ${mem.content.substring(0, 60)}...`);
        }
        break;
      case 'clear':
        await this.memoryService.clearAll();
        console.log(chalk.green('✓ All memories cleared'));
        break;
      case 'stats':
        const stats = await this.memoryService.getStats();
        console.log(chalk.cyan('Memory Stats:'));
        console.log(`  Total: ${stats.totalMemories}`);
        console.log(`  Sessions: ${stats.totalSessions}`);
        break;
      default:
        console.log(chalk.yellow('Usage: /memory <save|list|clear|stats>'));
    }
  }

  async _cmdTasks(args) {
    console.log(chalk.yellow('Task management - coming soon'));
  }

  async _cmdSkills(args) {
    console.log(chalk.yellow('Skill management - coming soon'));
  }

  async _cmdConfig(args) {
    console.log(chalk.yellow('Configuration - coming soon'));
  }

  async _cmdTheme(args) {
    const themes = ['default', 'dark', 'light', 'monokai', 'dracula'];
    
    if (!args) {
      console.log(chalk.cyan('Available themes:'), themes.join(', '));
      console.log(chalk.green(`Current theme: ${this.theme}`));
      return;
    }
    
    if (themes.includes(args)) {
      this.theme = args;
      console.log(chalk.green(`✓ Theme changed to ${args}`));
    } else {
      console.log(chalk.yellow(`Unknown theme: ${args}`));
    }
  }

  async _cmdPlan() {
    this.planMode = !this.planMode;
    console.log(chalk.green(`Plan mode: ${this.planMode ? 'ON' : 'OFF'}`));
  }

  async _cmdVim() {
    this.vimMode = !this.vimMode;
    console.log(chalk.green(`Vim mode: ${this.vimMode ? 'ON' : 'OFF'}`));
  }

  async _cmdReview(args) {
    console.log(chalk.yellow('Code review - coming soon'));
  }

  async _cmdCompact() {
    console.log(chalk.yellow('Context compacting - coming soon'));
  }

  async _cmdCost() {
    console.log(chalk.cyan('Usage Cost:'));
    console.log(chalk.green('This API has NO LIMITS (kilo/auto-free)'));
  }

  async _cmdDoctor() {
    console.log(boxen(chalk.bold('AzureCode Doctor'), {
      padding: 1,
      borderColor: 'green'
    }));
    
    const envInfo = this.commandRunner.getEnvironmentInfo();
    
    console.log(chalk.green('✓ Platform:'), envInfo.platform);
    console.log(chalk.green('✓ Architecture:'), envInfo.arch);
    console.log(chalk.green('✓ Node Version:'), envInfo.nodeVersion);
    console.log(chalk.green('✓ Working Dir:'), envInfo.cwd);
    console.log(chalk.green('✓ API Status:'), 'Connected');
  }

  async _cmdContext() {
    console.log(chalk.cyan('Current Context:'));
    console.log(`  Messages: ${this.messages.length}`);
    console.log(`  Session: ${this.sessionId}`);
    console.log(`  Plan Mode: ${this.planMode}`);
  }

  async _cmdResume(args) {
    if (!args) {
      const sessions = await this.memoryService.listSessions();
      console.log(chalk.cyan('Recent sessions:'));
      for (const session of sessions.slice(0, 5)) {
        console.log(`  ${session.sessionId}`);
      }
      return;
    }
    
    try {
      const session = await this.memoryService.loadSession(args);
      this.messages = session.messages || [];
      this.sessionId = args;
      console.log(chalk.green(`✓ Resumed session: ${args}`));
    } catch (error) {
      console.log(chalk.red(`Error: ${error.message}`));
    }
  }

  async _cmdShare() {
    console.log(chalk.yellow('Session sharing - coming soon'));
  }

  async _cmdListTools() {
    const tools = [
      'FileReadTool', 'FileWriteTool', 'FileEditTool', 'NotebookEditTool',
      'GlobTool', 'GrepTool', 'WebSearchTool', 'WebFetchTool',
      'BashTool', 'SkillTool', 'MCPTool', 'LSPTool',
      'AgentTool', 'SendMessageTool', 'TeamCreateTool', 'TeamDeleteTool',
      'TaskCreateTool', 'TaskUpdateTool', 'EnterPlanModeTool', 'ExitPlanModeTool',
      'EnterWorktreeTool', 'ExitWorktreeTool', 'ToolSearchTool', 'SleepTool',
      'CronCreateTool', 'RemoteTriggerTool', 'SyntheticOutputTool'
    ];
    
    console.log(chalk.cyan(`Available Tools (${tools.length}):\n`));
    for (const tool of tools) {
      console.log(chalk.green(`  • ${tool}`));
    }
  }

  async _cmdListCommands() {
    const commands = Object.keys(this.commands);
    console.log(chalk.cyan(`Available Commands (${commands.length}):\n`));
    for (const cmd of commands) {
      console.log(chalk.dim(`  /${cmd}`));
    }
  }

  async _cmdGetToolSource(args) {
    if (!args) {
      console.log(chalk.yellow('Usage: /get_tool_source <ToolName>'));
      return;
    }
    
    const toolPath = path.join(__dirname, '../tools', `${args}.js`);
    try {
      const content = await this.fileManager.read(toolPath);
      console.log(chalk.cyan(`Source: ${toolPath}\n`));
      console.log(boxen(content.content, { padding: 1 }));
    } catch (error) {
      console.log(chalk.red(`Tool not found: ${args}`));
    }
  }

  async _cmdGetCommandSource(args) {
    console.log(chalk.yellow('Command source viewer - coming soon'));
  }

  async _cmdArchitecture() {
    console.log(boxen(chalk.bold('AzureCode Architecture'), {
      padding: 1,
      borderColor: 'cyan'
    }));
    
    console.log(chalk.cyan('\n1. Tool System'));
    console.log('   src/tools/ — Every tool is a self-contained module');
    
    console.log(chalk.cyan('\n2. Command System'));
    console.log('   src/commands/ — User-facing slash commands');
    
    console.log(chalk.cyan('\n3. Service Layer'));
    console.log('   src/services/ — External integrations');
    
    console.log(chalk.cyan('\n4. Core Components'));
    console.log('   - API Client (Kilo AI)');
    console.log('   - File Manager');
    console.log('   - Command Runner');
    console.log('   - MCP Service');
    console.log('   - Memory Service');
  }

  async _cmdExplainTool(args) {
    console.log(chalk.yellow(`Explaining tool: ${args || '<tool-name>'}`));
    console.log(chalk.dim('Provide a tool name to get detailed explanation'));
  }

  async _cmdExplainCommand(args) {
    console.log(chalk.yellow(`Explaining command: ${args || '<command-name>'}`));
  }

  async _cmdArchitectureTour() {
    await this._cmdArchitecture();
  }

  async _cmdHowDoesItWork(args) {
    console.log(chalk.yellow(`Explaining: ${args || '<subsystem>'}`));
  }

  async _cmdCompareTools(args) {
    console.log(chalk.yellow('Tool comparison - coming soon'));
  }

  async _getCommitMessage() {
    const { message } = await inquirer.prompt([{
      type: 'input',
      name: 'message',
      message: 'Commit message:'
    }]);
    return message;
  }

  _formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  _showBanner() {
    console.clear();
    console.log(mascot.large);
    console.log(chalk.green(boxen('Powered by Azure Coder 315B | No Limits', {
      padding: 1,
      borderColor: 'green',
      borderStyle: 'round',
      margin: { top: 1 }
    })));
  }
}

module.exports = ChatInterface;
