#!/usr/bin/env node

const { program } = require('commander');
const chalk = require('chalk');
const boxen = require('boxen');
const path = require('path');
const fs = require('fs');

const mascot = require('./buddy/mascot');
const ChatInterface = require('./core/chat');
const AzureCodeAPI = require('./services/api');
const FileManager = require('./tools/FileTool');
const CommandRunner = require('./tools/CommandTool');

// Package info
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf-8'));

program
  .name('azurecode')
  .description('AzureCode CLI - AI Coding Assistant powered by Azure Coder 315B')
  .version(pkg.version);

// Interactive chat mode
program
  .command('chat')
  .alias('c')
  .description('Start interactive chat session')
  .option('-m, --model <model>', 'Model to use', 'kilo/auto-free')
  .option('-u, --api-url <url>', 'API base URL', 'https://api.kilo.ai/api/gateway')
  .action(async (options) => {
    const chat = new ChatInterface({
      model: options.model,
      apiURL: options.apiUrl
    });
    await chat.start();
  });

// Quick ask command
program
  .command('ask <query>')
  .alias('a')
  .description('Ask a quick question')
  .option('-m, --model <model>', 'Model to use', 'kilo/auto-free')
  .action(async (query, options) => {
    console.log(mascot.small);
    console.log(chalk.green('\nAsking Azure Coder 315B...\n'));
    
    const api = new AzureCodeAPI({ model: options.model });
    
    try {
      const response = await api.chat([
        { role: 'user', content: query }
      ]);
      
      console.log(boxen(response.content, {
        padding: 1,
        borderColor: 'green',
        borderStyle: 'round'
      }));
    } catch (error) {
      console.error(chalk.red('Error:', error.message));
    }
  });

// Read file command
program
  .command('read <file>')
  .alias('r')
  .description('Read a file')
  .action(async (file) => {
    const fm = new FileManager();
    
    try {
      const result = await fm.read(file);
      console.log(chalk.green(`File: ${result.path}`));
      console.log(chalk.dim(`Size: ${result.size} bytes\n`));
      console.log(result.content);
    } catch (error) {
      console.error(chalk.red('Error:', error.message));
    }
  });

// Write file command
program
  .command('write <file> <content>')
  .alias('w')
  .description('Write content to a file')
  .action(async (file, content) => {
    const fm = new FileManager();
    
    try {
      const result = await fm.write(file, content);
      console.log(chalk.green('✓ File written successfully'));
      console.log(`Path: ${result.path}`);
      console.log(`Size: ${result.size} bytes`);
    } catch (error) {
      console.error(chalk.red('Error:', error.message));
    }
  });

// Execute command
program
  .command('execute <cmd...>')
  .alias('exec')
  .alias('x')
  .description('Execute a shell command')
  .action(async (cmd) => {
    const runner = new CommandRunner();
    const command = cmd.join(' ');
    
    console.log(chalk.dim(`Executing: ${command}\n`));
    
    const result = await runner.execute(command);
    
    if (result.success) {
      console.log(chalk.green('✓ Success\n'));
    } else {
      console.log(chalk.red('✗ Failed\n'));
    }
    
    if (result.stdout) {
      console.log(chalk.green('STDOUT:'));
      console.log(result.stdout);
    }
    
    if (result.stderr) {
      console.log(chalk.red('STDERR:'));
      console.log(result.stderr);
    }
  });

// List directory
program
  .command('list [dir]')
  .alias('ls')
  .alias('l')
  .description('List directory contents')
  .action(async (dir) => {
    const fm = new FileManager();
    
    try {
      const entries = await fm.list(dir || '.');
      
      console.log(chalk.cyan(`Directory: ${dir || '.'}\n`));
      
      for (const entry of entries) {
        const icon = entry.isDirectory ? '📁' : '📄';
        const color = entry.isDirectory ? chalk.blue : chalk.white;
        console.log(color(`${icon} ${entry.name}`));
      }
    } catch (error) {
      console.error(chalk.red('Error:', error.message));
    }
  });

// Info command
program
  .command('info')
  .alias('i')
  .description('Show AzureCode information')
  .action(() => {
    console.log(mascot.medium);
    
    console.log(boxen(chalk.bold('AzureCode Information'), {
      padding: 1,
      borderColor: 'cyan',
      borderStyle: 'round'
    }));
    
    console.log(chalk.green('Name:'), 'AzureCode CLI');
    console.log(chalk.green('Version:'), pkg.version);
    console.log(chalk.green('AI Model:'), 'Azure Coder 315B (kilo/auto-free)');
    console.log(chalk.green('API:'), 'https://api.kilo.ai/api/gateway');
    console.log(chalk.green('Limits:'), chalk.green('NONE - Unlimited!'));
    console.log(chalk.green('Description:'), 'Full-featured AI coding assistant');
    
    console.log(chalk.cyan('\nQuick Start:'));
    console.log('  azurecode chat          # Start interactive mode');
    console.log('  azurecode ask "hello"   # Ask a quick question');
    console.log('  azurecode read file.js  # Read a file');
    console.log('  azurecode exec ls -la   # Execute command');
  });

// Version command with ASCII art
program
  .command('banner')
  .description('Show AzureCode banner')
  .action(() => {
    console.log(mascot.large);
  });

// Help customization
program.on('--help', () => {
  console.log('\n' + mascot.small);
  console.log(chalk.green('\nExamples:'));
  console.log('  azurecode chat                 Start interactive chat');
  console.log('  azurecode ask "how to sort array"');
  console.log('  azurecode read package.json    Read a file');
  console.log('  azurecode write test.js "console.log(\'hi\')"');
  console.log('  azurecode exec npm install     Run commands');
  console.log('  azurecode list src/            List directory');
  console.log('  azurecode info                 Show information');
});

// Parse arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  console.log(mascot.medium);
  console.log(boxen(chalk.green('Welcome to AzureCode!'), {
    padding: 1,
    borderColor: 'green',
    borderStyle: 'round'
  }));
  console.log(chalk.dim('\nRun "azurecode --help" for available commands\n'));
  console.log(chalk.cyan('Quick start: ') + 'azurecode chat');
}
