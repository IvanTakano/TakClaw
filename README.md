# 🦅 TakClaw

TakClaw is a powerful personal AI agent that runs locally and interacts with you via a Telegram bot. It features a advanced reasoning loop (Thought-Action-Observation) and has direct access to your local file system to help with complex tasks.

## 🚀 Key Features

- **Telegram Interface**: Interact with your personal assistant from anywhere using Telegram.
- **Smart Memory**: Uses SQLite for long-term memory of your conversations.
- **Tool Execution**: Can list, read, create, edit, and delete files on your local machine.
- **Advanced LLM Support**: Powered by Google Gemini (optimized for 2.5-flash with custom retry logic).
- **Skill System**: Extensible architecture to add new capabilities easily.

## 🛠️ Technology Stack

- **Runtime**: Node.js & TypeScript
- **AI Engine**: Google Generative AI (Gemini SDK)
- **Telegram Bot**: GrammY
- **Database**: Better-SQLite3
- **Dev Tools**: Nodemon, Dotenv

## 📦 Installation

To get TakClaw running locally, follow these steps:

### 1. Clone the repository
```bash
git clone https://github.com/IvanTakano/TakClaw.git
cd TakClaw
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory and fill in your credentials:

```env
TELEGRAM_BOT_TOKEN="your_bot_token_here"
TELEGRAM_ALLOWED_USER_IDS="your_id_here"

DEFAULT_LLM_PROVIDER="gemini"
GEMINI_API_KEY="your_api_key_here"
GEMINI_MODEL="gemini-2.5-flash"

MAX_ITERATIONS="5"
MEMORY_WINDOW_SIZE="10"
```

### 4. Initialize the Project
The project expects a `data` folder for the database. It will be created automatically on the first run, but ensure the folder exists if you encounter issues.

```bash
mkdir data
```

## 🏃 Running the Project

### Development Mode
Runs the project with automated reload on file changes:
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

## 📁 Project Structure

- `src/core/`: The heart of the agent, including the ReAct loop and controller.
- `src/providers/`: LLM provider implementations (Gemini).
- `src/tools/`: Built-in tools for file system access and more.
- `src/telegram/`: Telegram bot logic and UI handlers.
- `src/memory/`: SQLite persistence and conversation history management.
- `src/skills/`: Domain-specific skill modules.

## 🤝 Contribution

Feel free to fork this project and submit Pull Requests. For major changes, please open an issue first to discuss what you would like to change.

## 📄 License
ISC
