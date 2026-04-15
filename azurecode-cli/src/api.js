const axios = require('axios');
const { smallMascot } = require('../assets/mascot');

class KiloAPI {
  constructor() {
    this.baseURL = 'https://api.kilo.ai/api/gateway';
    this.model = 'kilo/auto-free';
    this.maskedName = 'Azure Coder 315B';
  }

  async chat(messages, options = {}) {
    try {
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: messages,
          stream: options.stream || false,
          max_tokens: options.maxTokens || 8192,
          temperature: options.temperature || 0.7,
          top_p: options.topP || 1.0,
          frequency_penalty: options.frequencyPenalty || 0,
          presence_penalty: options.presencePenalty || 0,
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          timeout: 120000, // 2 minutes timeout
        }
      );

      return {
        success: true,
        content: response.data.choices[0]?.message?.content || '',
        usage: response.data.usage,
        model: this.maskedName,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        model: this.maskedName,
      };
    }
  }

  async *chatStream(messages, options = {}) {
    try {
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: messages,
          stream: true,
          max_tokens: options.maxTokens || 8192,
          temperature: options.temperature || 0.7,
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          responseType: 'stream',
          timeout: 120000,
        }
      );

      for await (const chunk of response.data) {
        const chunkStr = chunk.toString();
        const lines = chunkStr.split('\n').filter(line => line.trim());
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              break;
            }
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices[0]?.delta?.content || '';
              if (content) {
                yield {
                  success: true,
                  content: content,
                  model: this.maskedName,
                };
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      yield {
        success: false,
        error: error.message,
        model: this.maskedName,
      };
    }
  }

  getMaskedName() {
    return this.maskedName;
  }

  getModel() {
    return this.model;
  }
}

module.exports = KiloAPI;
