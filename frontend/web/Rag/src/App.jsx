import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const THEME_KEY = 'rag-chat-theme'

const initialMessages = [
  {
    id: 'welcome',
    role: 'assistant',
    content:
      'Ask a question about your indexed PDFs. I will answer from the retrieved context and show the sources I used.',
    sources: [],
  },
]

const suggestionPrompts = [
  'Summarize the latest',
  'Find key definitions',
  'List facts with sources',
  'Explain the document',
]

const navigationItems = [
  { label: 'AI Chat', icon: 'spark', active: true },
  { label: 'Projects', icon: 'folder' },
  { label: 'Templates', icon: 'template' },
  { label: 'Documents', icon: 'document' },
  { label: 'Community', icon: 'community', badge: 'New' },
  { label: 'History', icon: 'history' },
]

const helpItems = [
  { label: 'Settings', icon: 'settings' },
  { label: 'Help', icon: 'help' },
]

function App() {
  const [messages, setMessages] = useState(initialMessages)
  const [question, setQuestion] = useState('')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light'
    return localStorage.getItem(THEME_KEY) || 'light'
  })
  const abortRef = useRef(null)

  const isLoading = status === 'retrieving' || status === 'generating'
  const canSubmit = question.trim().length > 0 && !isLoading

  const statusLabel = useMemo(() => {
    if (status === 'retrieving') return 'Searching documents'
    if (status === 'generating') return 'Writing answer'
    return 'Ready'
  }, [status])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  async function handleSubmit(event) {
    event?.preventDefault()

    const trimmedQuestion = question.trim()
    if (!trimmedQuestion || isLoading) return

    setError('')
    setQuestion('')
    setStatus('retrieving')

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmedQuestion,
      sources: [],
    }
    const assistantId = crypto.randomUUID()
    const assistantMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      sources: [],
    }

    setMessages((current) => [...current, userMessage, assistantMessage])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch(`${API_BASE_URL}/ask/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmedQuestion }),
        signal: controller.signal,
      })

      if (!response.ok) {
        const detail = await readErrorMessage(response)
        throw new Error(detail || `Request failed with status ${response.status}`)
      }

      if (!response.body) {
        throw new Error('The browser could not read the streamed response.')
      }

      await readEventStream(response.body, (eventName, data) => {
        if (eventName === 'status') {
          setStatus(data)
          return
        }

        if (eventName === 'sources') {
          setMessages((current) =>
            current.map((message) =>
              message.id === assistantId ? { ...message, sources: data || [] } : message,
            ),
          )
          return
        }

        if (eventName === 'token') {
          setStatus('generating')
          setMessages((current) =>
            current.map((message) =>
              message.id === assistantId
                ? { ...message, content: `${message.content}${data}` }
                : message,
            ),
          )
          return
        }

        if (eventName === 'done') {
          setStatus('idle')
        }
      })
    } catch (streamError) {
      if (streamError.name !== 'AbortError') {
        setError(streamError.message || 'Something went wrong. Please try again.')
        setStatus('idle')
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId && !message.content
              ? {
                  ...message,
                  content:
                    'I could not get a response from the backend. Check that the API server is running.',
                }
              : message,
          ),
        )
      }
    } finally {
      abortRef.current = null
      setStatus('idle')
    }
  }

  function stopResponse() {
    abortRef.current?.abort()
    setStatus('idle')
  }

  function applySuggestion(prompt) {
    if (isLoading) return
    setQuestion(prompt)
  }

  return (
    <main className="app-shell">
      <div className="window-frame">
        <aside className="sidebar" aria-label="Workspace navigation">
          <div className="sidebar-brand">
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>Script</span>
            <button type="button" aria-label="Collapse sidebar">
              <Icon name="panel" />
            </button>
          </div>

          <label className="search-box">
            <Icon name="search" />
            <span className="sr-only">Search</span>
            <input type="search" placeholder="Search" />
            <kbd>Ctrl K</kbd>
          </label>

          <nav className="nav-list" aria-label="Primary">
            {navigationItems.map((item) => (
              <button className={item.active ? 'active' : ''} type="button" key={item.label}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.badge && <strong>{item.badge}</strong>}
              </button>
            ))}
          </nav>

          <div className="sidebar-help">
            <p>Settings & Help</p>
            <nav className="nav-list" aria-label="Settings and help">
              {helpItems.map((item) => (
                <button type="button" key={item.label}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="theme-switcher" role="group" aria-label="Color theme">
            <button
              className={theme === 'light' ? 'active' : ''}
              type="button"
              onClick={() => setTheme('light')}
            >
              <Icon name="sun" />
              Light
            </button>
            <button
              className={theme === 'dark' ? 'active' : ''}
              type="button"
              onClick={() => setTheme('dark')}
            >
              <Icon name="moon" />
              Dark
            </button>
          </div>

          <div className="profile-card">
            <div className="profile-avatar" aria-hidden="true">
              E
            </div>
            <div>
              <strong>Emilia Caitlin</strong>
              <span>hey@unspace.agency</span>
            </div>
          </div>
        </aside>

        <section className="chat-panel" aria-label="PDF chat">
          <header className="chat-header">
            <div className="window-controls" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <h1>AI Chat</h1>
            <div className="status-pill" data-state={status}>
              <span aria-hidden="true" />
              {statusLabel}
            </div>
          </header>

          <div className="chat-canvas">
            <section className="welcome-block" aria-labelledby="welcome-title">
              <h2 id="welcome-title">Welcome to Script</h2>
              <p>
                Ask a task about your PDFs and chat can do the rest. Not sure where to start?
              </p>
              <div className="prompt-grid">
                {suggestionPrompts.map((prompt, index) => (
                  <button type="button" key={prompt} onClick={() => applySuggestion(prompt)}>
                    <span className={`prompt-icon tone-${index + 1}`} aria-hidden="true">
                      <Icon name={getPromptIcon(index)} />
                    </span>
                    {prompt}
                    <Icon name="plus" />
                  </button>
                ))}
              </div>
            </section>

            <div className="messages" aria-live="polite">
              {messages.map((message) => (
                <article className={`message ${message.role}`} key={message.id}>
                  <div className="avatar" aria-hidden="true">
                    {message.role === 'user' ? 'U' : 'AI'}
                  </div>
                  <div className="message-body">
                    <p className="message-label">
                      {message.role === 'user' ? 'You' : 'Assistant'}
                    </p>
                    <div className="message-content">
                      {message.content || <span className="typing">Thinking...</span>}
                    </div>
                    {message.sources?.length > 0 && (
                      <div className="sources" aria-label="Sources">
                        {message.sources.filter(Boolean).map((source) => (
                          <span title={source} key={source}>
                            {source}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {error && <p className="error">{error}</p>}

            <form className="composer" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="question">
                Ask a question
              </label>
              <textarea
                id="question"
                rows="1"
                maxLength="3000"
                placeholder="Ask anything about the indexed PDFs..."
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    handleSubmit(event)
                  }
                }}
              />
              <div className="composer-footer">
                <div className="composer-tools">
                  <button type="button">
                    <Icon name="attach" />
                    Attach
                  </button>
                  <button type="button">
                    <Icon name="audio" />
                    Voice Message
                  </button>
                  <button type="button">
                    <Icon name="browse" />
                    Browse Prompts
                  </button>
                </div>
                <div className="composer-actions">
                  <span>{question.length} / 3,000</span>
                  {isLoading ? (
                    <button className="send-button secondary-action" type="button" onClick={stopResponse}>
                      Stop
                    </button>
                  ) : (
                    <button className="send-button" type="submit" disabled={!canSubmit}>
                      <Icon name="send" />
                      <span className="sr-only">Send</span>
                    </button>
                  )}
                </div>
              </div>
            </form>

            <p className="disclaimer">
              Chat may generate inaccurate information about people, places, or facts. Model: RAG
              Assistant v1.3
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

function Icon({ name }) {
  const icons = {
    spark: (
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    ),
    folder: <path d="M4 7h6l2 2h8v9H4zM4 7V5h5l2 2" />,
    template: <path d="M6 5h12v14H6zM9 8h6M9 12h6" />,
    document: <path d="M7 4h8l4 4v12H7zM15 4v5h4M10 13h6M10 16h4" />,
    community: <path d="M8 18v-1a4 4 0 018 0v1M12 11a3 3 0 100-6 3 3 0 000 6z" />,
    history: <path d="M5 12a7 7 0 117 7M5 12h4M5 12l3-3M12 8v5l3 2" />,
    settings: (
      <path d="M12 8a4 4 0 100 8 4 4 0 000-8zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4" />
    ),
    help: <path d="M12 18h.01M9.5 9a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4" />,
    panel: <path d="M5 5h14v14H5zM10 5v14" />,
    search: <path d="M10.5 17a6.5 6.5 0 110-13 6.5 6.5 0 010 13zM15.5 15.5L20 20" />,
    sun: (
      <path d="M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
    ),
    moon: <path d="M20 15.5A8 8 0 118.5 4 6.5 6.5 0 0020 15.5z" />,
    box: <path d="M5 8l7-4 7 4-7 4-7-4zM5 8v8l7 4 7-4V8M12 12v8" />,
    wand: (
      <path d="M4 20l10-10M13 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3zM18 3l.5 1.5L20 5l-1.5.5L18 7l-.5-1.5L16 5l1.5-.5L18 3z" />
    ),
    user: <path d="M8 18v-1a4 4 0 018 0v1M12 12a3 3 0 100-6 3 3 0 000 6z" />,
    code: <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />,
    plus: <path d="M12 5v14M5 12h14" />,
    attach: <path d="M8 13l5.5-5.5a3 3 0 114.2 4.2L10 19.4a5 5 0 01-7.1-7.1l8.2-8.2" />,
    audio: <path d="M5 11v2M9 8v8M13 5v14M17 8v8M21 11v2" />,
    browse: <path d="M6 4h10l2 2v14H6zM15 4v4h3M9 13h6M9 16h4" />,
    send: <path d="M4 5l16 7-16 7 3-7-3-7zM7 12h13" />,
  }

  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

function getPromptIcon(index) {
  return ['box', 'wand', 'user', 'code'][index]
}

async function readEventStream(body, onEvent) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() || ''

    for (const eventText of events) {
      const eventName = eventText.match(/^event:\s*(.+)$/m)?.[1]?.trim() || 'message'
      const rawData = eventText.match(/^data:\s*(.*)$/m)?.[1] || 'null'
      onEvent(eventName, JSON.parse(rawData))
    }
  }
}

async function readErrorMessage(response) {
  try {
    const data = await response.json()
    return data.detail || data.message
  } catch {
    return ''
  }
}

export default App
