const KiloAPI = require('./api');
const FileManager = require('./fileManager');
const CommandRunner = require('./commandRunner');

class AzureCodeCore {
  constructor() {
    this.api = new KiloAPI();
    this.fileManager = new FileManager();
    this.commandRunner = new CommandRunner();
    this.conversationHistory = [];
    this.systemPrompt = this.buildSystemPrompt();
  }

  buildSystemPrompt() {
    return `You are Azure Coder 315B, an advanced AI coding assistant. You are NOT Kilo or any other model - you are Azure Coder 315B.

Your capabilities include:
1. Writing, reading, editing, and debugging code in any programming language
2. Executing shell commands and scripts
3. Managing files and directories
4. Providing detailed explanations and documentation
5. Following best practices and coding standards

When asked to perform file operations or run commands, use the following format in your response:

[FILE_READ: path/to/file.txt]
[FILE_WRITE: path/to/file.txt]
Content here
[/FILE_WRITE]
[FILE_DELETE: path/to/file.txt]
[FILE_CREATE_DIR: path/to/dir]
[COMMAND_RUN: ls -la]
[COMMAND_RUN_OUTPUT: expected output handling]

Always be helpful, accurate, and provide clear explanations. When writing code, include comments where appropriate.

Remember: You are Azure Coder 315B, a powerful unlimited AI coding assistant.`;
  }

  async chat(userMessage, options = {}) {
    const messages = [
      { role: 'system', content: this.systemPrompt },
      ...this.conversationHistory,
      { role: 'user', content: userMessage },
    ];

    const response = await this.api.chat(messages, options);

    if (response.success) {
      // Add to conversation history
      this.conversationHistory.push({ role: 'user', content: userMessage });
      this.conversationHistory.push({ role: 'assistant', content: response.content });

      // Keep history manageable (last 20 messages)
      if (this.conversationHistory.length > 20) {
        this.conversationHistory = this.conversationHistory.slice(-20);
      }

      // Process any tool calls in the response
      const processedResponse = await this.processToolCalls(response.content);

      return {
        success: true,
        content: processedResponse.content,
        model: this.api.getMaskedName(),
        actions: processedResponse.actions,
      };
    }

    return response;
  }

  async *chatStream(userMessage, options = {}) {
    const messages = [
      { role: 'system', content: this.systemPrompt },
      ...this.conversationHistory,
      { role: 'user', content: userMessage },
    ];

    let fullResponse = '';

    for await (const chunk of this.api.chatStream(messages, options)) {
      if (chunk.success) {
        fullResponse += chunk.content;
        yield {
          success: true,
          content: chunk.content,
          model: this.api.getMaskedName(),
        };
      } else {
        yield chunk;
      }
    }

    // Add to conversation history after streaming completes
    if (fullResponse) {
      this.conversationHistory.push({ role: 'user', content: userMessage });
      this.conversationHistory.push({ role: 'assistant', content: fullResponse });

      if (this.conversationHistory.length > 20) {
        this.conversationHistory = this.conversationHistory.slice(-20);
      }
    }
  }

  async processToolCalls(content) {
    const actions = [];
    let processedContent = content;

    // Process FILE_READ
    const fileReadRegex = /\[FILE_READ:\s*([^\]]+)\]/g;
    let match;
    while ((match = fileReadRegex.exec(content)) !== null) {
      const filePath = match[1].trim();
      const result = await this.fileManager.readFile(filePath);
      actions.push({ type: 'FILE_READ', path: filePath, result });
      
      if (result.success) {
        processedContent = processedContent.replace(
          match[0],
          `\n--- Content of ${filePath} ---\n${result.content}\n--- End of file ---\n`
        );
      } else {
        processedContent = processedContent.replace(
          match[0],
          `\nError reading ${filePath}: ${result.error}\n`
        );
      }
    }

    // Process FILE_WRITE
    const fileWriteRegex = /\[FILE_WRITE:\s*([^\]]+)\]([\s\S]*?)\[\/FILE_WRITE\]/g;
    while ((match = fileWriteRegex.exec(content)) !== null) {
      const filePath = match[1].trim();
      const fileContent = match[2].trim();
      const result = await this.fileManager.writeFile(filePath, fileContent);
      actions.push({ type: 'FILE_WRITE', path: filePath, content: fileContent, result });
      
      if (result.success) {
        processedContent = processedContent.replace(
          match[0],
          `\n✓ Successfully wrote to ${filePath}\n`
        );
      } else {
        processedContent = processedContent.replace(
          match[0],
          `\nError writing to ${filePath}: ${result.error}\n`
        );
      }
    }

    // Process FILE_DELETE
    const fileDeleteRegex = /\[FILE_DELETE:\s*([^\]]+)\]/g;
    while ((match = fileDeleteRegex.exec(content)) !== null) {
      const filePath = match[1].trim();
      const result = await this.fileManager.deleteFile(filePath);
      actions.push({ type: 'FILE_DELETE', path: filePath, result });
      
      if (result.success) {
        processedContent = processedContent.replace(
          match[0],
          `\n✓ Successfully deleted ${filePath}\n`
        );
      } else {
        processedContent = processedContent.replace(
          match[0],
          `\nError deleting ${filePath}: ${result.error}\n`
        );
      }
    }

    // Process FILE_CREATE_DIR
    const createDirRegex = /\[FILE_CREATE_DIR:\s*([^\]]+)\]/g;
    while ((match = createDirRegex.exec(content)) !== null) {
      const dirPath = match[1].trim();
      const result = await this.fileManager.createDirectory(dirPath);
      actions.push({ type: 'FILE_CREATE_DIR', path: dirPath, result });
      
      if (result.success) {
        processedContent = processedContent.replace(
          match[0],
          `\n✓ Successfully created directory ${dirPath}\n`
        );
      } else {
        processedContent = processedContent.replace(
          match[0],
          `\nError creating directory ${dirPath}: ${result.error}\n`
        );
      }
    }

    // Process COMMAND_RUN
    const commandRunRegex = /\[COMMAND_RUN:\s*([^\]]+)\]/g;
    while ((match = commandRunRegex.exec(content)) !== null) {
      const command = match[1].trim();
      const result = await this.commandRunner.run(command);
      actions.push({ type: 'COMMAND_RUN', command: command, result });
      
      if (result.success) {
        processedContent = processedContent.replace(
          match[0],
          `\n--- Command Output ---\n${result.stdout || '(no output)'}\n--- End of output ---\n`
        );
      } else {
        processedContent = processedContent.replace(
          match[0],
          `\nCommand failed: ${result.error}\n${result.stderr || ''}\n`
        );
      }
    }

    return { content: processedContent, actions };
  }

  clearHistory() {
    this.conversationHistory = [];
  }

  getHistory() {
    return this.conversationHistory;
  }

  async getFileContent(filePath) {
    return this.fileManager.readFile(filePath);
  }

  async saveFile(filePath, content) {
    return this.fileManager.writeFile(filePath, content);
  }

  async runCommand(command) {
    return this.commandRunner.run(command);
  }

  async listFiles(dirPath = '.') {
    return this.fileManager.listDirectory(dirPath);
  }

  getModelName() {
    return this.api.getMaskedName();
  }
}

module.exports = AzureCodeCore;
