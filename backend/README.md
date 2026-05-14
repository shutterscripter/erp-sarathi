# High Level Architecture

```
[] PDF Upload
    ↓
[] Text Extraction
    ↓
[] Chunking
    ↓
Embeddings
    ↓
Vector Database
    ↓
Similarity Search
    ↓
Context Injection
    ↓
LLM Response
```

```curl
curl -X POST http://localhost:8000/ask `
  -H "Content-Type: application/json" `
  -d "{\"question\":\"what is system design?\"}"
```

```curl
curl -N -X POST http://localhost:8000/ask/stream `
  -H "Content-Type: application/json" `
  -d "{\"question\":\"what is system design?\"}"

```
