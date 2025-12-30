# Bun AI API

A high-performance AI API server built with Bun that rotates between multiple AI services (Groq, Cerebras, Gemini) with persistent context management and automatic service failover.

## Features

- ✅ **Multi-Service AI Rotation**: Automatically cycles through Groq → Cerebras → Gemini
- ✅ **Free Tier Optimized**: Leverage free API tiers from multiple providers (Groq, Cerebras, Gemini)
- ✅ **Context Persistence**: Maintains conversation history across service switches
- ✅ **Internal Context Messages**: IAs generate system context for the next service
- ✅ **Exchange Tracking**: Records which AI responded to which question
- ✅ **Token Counting**: Tracks token usage per response (estimated ~4 chars per token)
- ✅ **Streaming Responses**: Real-time response streaming with complete capture
- ✅ **Docker Ready**: Multi-architecture support (amd64, arm64)
- ✅ **Private Space**: Single conversation without user/session management

## Quick Start

### Prerequisites

- Bun v1.3.5+
- API keys for: Groq, Cerebras, Google GenAI

### Installation

```bash
git clone <repo-url>
cd bun-ai-api
bun install
```

### Environment Setup

Create a `.env` file:

```env
PORT=3001
MAX_TOKENS=8000
MAX_HISTORY_MESSAGES=50

# AI Service Keys
GROQ_API_KEY=your_groq_key
CEREBRAS_API_KEY=your_cerebras_key
GOOGLE_GENAI_API_KEY=your_gemini_key
```

### Run Locally

```bash
bun run index.ts
```

Server will start on `http://0.0.0.0:3001`

## API Endpoints

### POST /chat

Send a message to the AI service (rotates automatically).

**Request:**

```json
{
  "messages": [
    {
      "role": "user",
      "content": "Your question here"
    }
  ]
}
```

**Response:** Streaming text/event-stream with headers:

- `X-Service-Used`: Which AI service handled the request
- `X-Context-Messages`: Number of context messages sent
- `X-Tokens-Used`: Estimated tokens consumed

### GET /history

Get complete conversation history with all context and statistics.

**Response:**

```json
{
  "messages": [...user messages...],
  "contextMessages": [...system context messages...],
  "exchanges": [
    {
      "id": "...",
      "question": {...},
      "responses": [
        {
          "serviceName": "Groq",
          "content": "...",
          "tokensUsed": 45,
          "timestamp": "..."
        }
      ],
      "timestamp": "..."
    }
  ],
  "serviceUsageStats": [
    {
      "serviceName": "Groq",
      "responseCount": 2,
      "totalTokens": 120
    }
  ],
  "tokenCount": 320,
  "startedAt": "...",
  "lastMessageAt": "..."
}
```

### DELETE /history

Clear all conversation history and context.

## How It Works

### Context Flow

1. **User sends message**: `"¿Cuál es 15 + 25?"`
2. **Groq processes** with just that message → responds `"40"`
3. **System generates context**: `"Anterior: Usuario preguntó '¿Cuál es 15 + 25?' y Groq respondió '40'"`
4. **User sends next message**: `"Multiplica por 2"`
5. **Cerebras receives**:
   ```json
   [
     {
       "role": "system",
       "content": "Anterior: Usuario preguntó '¿Cuál es 15 + 25?' y Groq respondió '40'"
     },
     { "role": "user", "content": "Multiplica por 2" }
   ]
   ```
6. **Cerebras understands context** and responds `"80"` (not re-answering previous questions)

### Service Rotation

Services rotate in order: `Groq` → `Cerebras` → `Gemini` → `Groq` ...

Each service only sees:

- System context messages from previous services
- The latest user message

This prevents IAs from re-answering questions that were already handled.

## Docker Deployment

### Build Locally

```bash
docker build -t bun-ai-api .
```

### Docker Compose

```bash
docker-compose up -d
```

### Push to Docker Hub

```bash
chmod +x deploy-dockerhub.sh
./deploy-dockerhub.sh
```

Builds and pushes multi-architecture images (amd64, arm64).

## Project Structure

```
.
├── index.ts                 # Main server and endpoints
├── types.ts                 # TypeScript type definitions
├── services/
│   ├── context-manager.ts   # Conversation context management
│   ├── groq.ts              # Groq service integration
│   ├── cerebras.ts          # Cerebras service integration
│   └── gemini.ts            # Google Gemini service integration
├── Dockerfile               # Container image
├── docker-compose.yml       # Development environment
├── package.json             # Dependencies
└── README.md                # This file
```

## Testing

Example curl request:

```bash
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "What is 2 + 2?"}
    ]
  }'
```

Get history:

```bash
curl http://localhost:3001/history | jq
```

## Configuration

Environment variables:

| Variable               | Default | Description             |
| ---------------------- | ------- | ----------------------- |
| `PORT`                 | 3001    | Server port             |
| `MAX_TOKENS`           | 8000    | Max conversation tokens |
| `MAX_HISTORY_MESSAGES` | 50      | Max stored messages     |
| `GROQ_API_KEY`         | -       | Groq API key            |
| `CEREBRAS_API_KEY`     | -       | Cerebras API key        |
| `GOOGLE_GENAI_API_KEY` | -       | Google GenAI API key    |

## Performance

- **Response Time**: ~500-2000ms (depends on AI service)
- **Context Size**: Minimal (only last user message + previous context)
- **Token Efficiency**: ~4 chars per token (estimated)
- **Memory**: < 50MB for typical conversations

## VPS Deployment

1. Clone repository on your VPS
2. Create `.env` file with API keys
3. Run `docker-compose up -d`
4. Access on `http://your-vps-ip:3001`

## License

MIT
