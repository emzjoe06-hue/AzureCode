# AzureCode CLI

<div align="center">

```
    █████╗ ██╗   ██╗██████╗ ██████╗  █████╗ ████████╗███████╗
   ██╔══██╗██║   ██║██╔══██╗██╔══██╗██╔══██╗╚══██╔══╝██╔════╝
   ███████║██║   ██║██████╔╝██████╔╝███████║   ██║   █████╗  
   ██╔══██║██║   ██║██╔══██╗██╔══██╗██╔══██║   ██║   ██╔══╝  
   ██║  ██║╚██████╔╝██║  ██║██████╔╝██║  ██║   ██║   ███████╗
   ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝
                                                              
           ██████╗ ██████╗ ███╗   ██╗████████╗
          ██╔════╝██╔═══██╗███╗  ██║╚══██╔══╝
          ██║     ██║   ██║██╔██╗ ██║   ██║   
          ██║     ██║   ██║██║╚██╗██║   ██║   
          ╚██████╗╚██████╔╝██║ ╚████║   ██║   
           ╚═════╝ ╚═════╝ ╚═╝  ╚═══╝   ╚═╝   
```

**AI Coding Assistant powered by Azure Coder 315B**

[![Version](https://img.shields.io/npm/v/azurecode-cli)](https://www.npmjs.com/package/azurecode-cli)
[![License](https://img.shields.io/npm/l/azurecode-cli)](LICENSE)

</div>

---

## 🚀 Features

- **Unlimited AI Power** - Powered by Kilo AI's `kilo/auto-free` model with NO LIMITS
- **Masked Identity** - AI responds as "Azure Coder 315B"
- **Interactive Chat** - Full REPL interface with slash commands
- **File Operations** - Read, write, edit, search files
- **Command Execution** - Run shell commands safely
- **Git Integration** - Commit, diff, status commands
- **MCP Support** - Model Context Protocol server management
- **Memory System** - Persistent conversation memory
- **ASCII Mascot** - Friendly robot companion

## 📦 Installation

```bash
cd azurecode-cli
npm install
npm link
```

## 💡 Usage

### Interactive Chat Mode

```bash
azurecode chat
# or
azurecode c
```

### Quick Commands

```bash
# Ask a question
azurecode ask "How do I sort an array in JavaScript?"

# Read a file
azurecode read package.json

# Write to a file
azurecode write test.js "console.log('Hello!')"

# Execute command
azurecode exec ls -la

# List directory
azurecode list src/

# Show info
azurecode info
```

## 🤖 Slash Commands (Interactive Mode)

### Help & Info
| Command | Description |
|---------|-------------|
| `/help` | Show available commands |
| `/info` | Show AzureCode information |
| `/clear` | Clear conversation history |
| `/exit` | Exit AzureCode |

### File Operations
| Command | Description |
|---------|-------------|
| `/read <file>` | Read a file |
| `/write <file>` | Write to a file |
| `/edit <file>` | Edit a file |
| `/list [dir]` | List directory contents |
| `/delete <file>` | Delete a file |
| `/search <pattern>` | Search for files |
| `/grep <pattern>` | Search content in files |

### Commands
| Command | Description |
|---------|-------------|
| `/exec <cmd>` | Execute shell command |
| `/bash <cmd>` | Execute shell command |
| `/run <cmd>` | Run a command |

### Git
| Command | Description |
|---------|-------------|
| `/commit [msg]` | Git commit |
| `/diff` | View git diff |
| `/status` | Git status |

### MCP
| Command | Description |
|---------|-------------|
| `/mcp add` | Add MCP server |
| `/mcp remove` | Remove MCP server |
| `/mcp list` | List MCP servers |

### Memory
| Command | Description |
|---------|-------------|
| `/memory save` | Save a memory |
| `/memory list` | List memories |
| `/memory clear` | Clear all memories |
| `/memory stats` | Show memory stats |

### Tools & Architecture
| Command | Description |
|---------|-------------|
| `/list_tools` | List all available tools |
| `/list_commands` | List all commands |
| `/get_tool_source <Tool>` | Get tool source code |
| `/get_architecture` | Show architecture overview |
| `/explain_tool <tool>` | Explain a tool |
| `/explain_command <cmd>` | Explain a command |

### Other
| Command | Description |
|---------|-------------|
| `/plan` | Toggle plan mode |
| `/vim` | Toggle vim mode |
| `/theme <name>` | Change theme |
| `/review` | Code review |
| `/compact` | Compact context |
| `/cost` | Check usage cost |
| `/doctor` | Environment diagnostics |
| `/context` | Show current context |
| `/resume <session>` | Resume session |

## 🛠️ Available Tools

- **FileReadTool** - Read files (images, PDFs, notebooks)
- **FileWriteTool** - Create / overwrite files
- **FileEditTool** - Partial modification (string replacement)
- **GlobTool** - File pattern matching
- **GrepTool** - ripgrep-based content search
- **BashTool** - Shell command execution
- **MCPTool** - MCP server tool invocation
- **AgentTool** - Sub-agent spawning
- **TaskCreateTool/TaskUpdateTool** - Task management
- **EnterPlanModeTool/ExitPlanModeTool** - Plan mode toggle
- And many more...

## 🏗️ Architecture

```
src/
├── cli.js                 # Main CLI entrypoint
├── core/
│   └── chat.js            # Interactive chat interface
├── services/
│   ├── api.js             # Kilo AI API client
│   ├── mcp.js             # MCP service
│   └── memory.js          # Memory service
├── tools/
│   ├── FileTool.js        # File operations
│   └── CommandTool.js     # Command execution
└── buddy/
    └── mascot.js          # ASCII mascot
```

## 🔧 Configuration

Set environment variables:

```bash
export AZURECODE_API_KEY="your-api-key"  # Optional
```

## 🎨 Mascot

AzureCode comes with a friendly ASCII robot mascot that appears in different states:
- Waving (greeting)
- Thinking (processing)
- Coding (working)
- Success (completed)
- Error (problem)

## 📝 License

MIT

---

<div align="center">

**Powered by Azure Coder 315B | No Limits**

Made with ❤️ for developers

</div>