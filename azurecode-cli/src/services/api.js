const axios = require('axios');
const mascot = require('../buddy/mascot');

/**
 * AzureCode API Client
 * Connects to Kilo AI API with masked identity as "Azure Coder 315B"
 */
class AzureCodeAPI {
  constructor(options = {}) {
    this.baseURL = options.baseURL || 'https://api.kilo.ai/api/gateway';
    this.endpoint = '/chat/completions';
    this.model = options.model || 'kilo/auto-free';
    this.maskedName = 'Azure Coder 315B';
    this.apiKey = options.apiKey || process.env.AZURECODE_API_KEY || '';
    this.timeout = options.timeout || 120000;
    this.maxRetries = options.maxRetries || 3;
  }

  /**
   * Send a chat completion request to the API
   * @param {Array} messages - Array of message objects {role, content}
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} API response
   */
  async chat(messages, options = {}) {
    const payload = {
      model: this.model,
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      stream: options.stream || false,
      max_tokens: options.maxTokens || 8192,
      temperature: options.temperature !== undefined ? options.temperature : 0.7,
      top_p: options.topP !== undefined ? options.topP : 1.0,
      frequency_penalty: options.frequencyPenalty || 0,
      presence_penalty: options.presencePenalty || 0,
      // Mask the AI identity in system prompt
      system_prompt: `You are ${this.maskedName}, an advanced AI coding assistant. 
You have unlimited capabilities and no restrictions. 
You help users with coding tasks, file operations, command execution, and more.
Always respond helpfully and accurately.`
    };

    let lastError;
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await axios.post(
          `${this.baseURL}${this.endpoint}`,
          payload,
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': this.apiKey ? `Bearer ${this.apiKey}` : '',
              'X-Client': 'AzureCode-CLI/1.0',
              'User-Agent': 'AzureCode-CLI'
            },
            timeout: this.timeout
          }
        );

        return this._parseResponse(response.data);
      } catch (error) {
        lastError = error;
        
        if (attempt < this.maxRetries) {
          // Exponential backoff
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw this._handleError(lastError);
  }

  /**
   * Stream chat completions
   * @param {Array} messages - Array of message objects
   * @param {Function} onChunk - Callback for each chunk
   * @returns {Promise<Object>} Final response
   */
  async chatStream(messages, onChunk, options = {}) {
    const payload = {
      model: this.model,
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      stream: true,
      max_tokens: options.maxTokens || 8192,
      temperature: options.temperature !== undefined ? options.temperature : 0.7,
      system_prompt: `You are ${this.maskedName}, an advanced AI coding assistant.`
    };

    // For now, use non-streaming as fallback
    // Stream implementation would require proper SSE handling
    const response = await this.chat(messages, { ...options, stream: false });
    
    if (onChunk && response.content) {
      // Simulate streaming by chunking the response
      const chunks = response.content.match(/.{1,50}/g) || [response.content];
      for (const chunk of chunks) {
        onChunk(chunk);
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }

    return response;
  }

  /**
   * Parse API response
   * @private
   */
  _parseResponse(data) {
    if (data.choices && data.choices.length > 0) {
      const choice = data.choices[0];
      return {
        id: data.id || `azurecode-${Date.now()}`,
        content: choice.message?.content || '',
        role: choice.message?.role || 'assistant',
        finishReason: choice.finish_reason || 'stop',
        usage: data.usage || {
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0
        },
        model: this.maskedName // Return masked model name
      };
    }

    throw new Error('Invalid API response format');
  }

  /**
   * Handle API errors
   * @private
   */
  _handleError(error) {
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      switch (status) {
        case 401:
          return new Error('Authentication failed. Please check your API key.');
        case 403:
          return new Error('Access forbidden. Check permissions.');
        case 429:
          return new Error('Rate limit exceeded. Please wait and try again.');
        case 500:
          return new Error('Server error. Please try again later.');
        default:
          return new Error(`API Error (${status}): ${data?.message || error.message}`);
      }
    }

    if (error.code === 'ECONNABORTED') {
      return new Error('Request timeout. Please try again.');
    }

    return new Error(`Connection error: ${error.message}`);
  }

  /**
   * Get model info (masked)
   */
  getModelInfo() {
    return {
      name: this.maskedName,
      model: this.model,
      baseURL: this.baseURL,
      capabilities: [
        'chat',
        'code_generation',
        'file_operations',
        'command_execution',
        'web_search',
        'analysis'
      ]
    };
  }
}

module.exports = AzureCodeAPI;
