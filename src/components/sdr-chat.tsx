import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Sparkles,
  User,
} from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'

type ChatMessage = {
  id: number
  role: 'user' | 'assistant'
  content: string
}

const QUICK_PROMPTS = [
  'Find the right buyers at these accounts',
  'Prioritize accounts for outreach',
  'Draft a strong first-touch message',
]

export function SdrChat({
  onBack,
}: {
  onBack: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')

  const canSend = input.trim().length > 0

  const conversationTitle = useMemo(() => {
    const firstUserMessage = messages.find((message) => message.role === 'user')
    if (!firstUserMessage) return 'New conversation'
    return firstUserMessage.content.length > 34
      ? firstUserMessage.content.slice(0, 34) + '…'
      : firstUserMessage.content
  }, [messages])

  function sendMessage(value = input) {
    const trimmed = value.trim()
    if (!trimmed) return

    const now = Date.now()

    setMessages((current) => [
      ...current,
      {
        id: now,
        role: 'user',
        content: trimmed,
      },
      {
        id: now + 1,
        role: 'assistant',
        content:
          'The SDR chat interface is live. The assistant backend will be connected next.',
      },
    ])
    setInput('')
  }

  function startNewChat() {
    setMessages([])
    setInput('')
  }

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <aside className="hidden w-[270px] shrink-0 border-r bg-card/70 lg:flex lg:flex-col">
        <div className="border-b p-4">
          <button
            type="button"
            onClick={onBack}
            className="mb-4 flex w-full items-center gap-2.5 rounded-lg p-1 text-left transition-colors hover:bg-accent"
            aria-label="Switch workspace"
            title="Switch workspace"
          >
            <div className="flex size-8 items-center justify-center rounded-lg border bg-background">
              <Bot className="size-4" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-[-0.02em]">LYNX SDR</div>
              <div className="text-[10px] text-muted-foreground">Sales development copilot</div>
            </div>
          </button>

          <button
            type="button"
            onClick={startNewChat}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            New chat
          </button>
        </div>

        <div className="p-3">
          <div className="flex h-8 items-center gap-2 rounded-lg border bg-background px-2.5 text-muted-foreground">
            <Search className="size-3.5" aria-hidden="true" />
            <span className="text-[11px]">Search conversations</span>
          </div>
        </div>

        <div className="flex-1 px-3">
          <p className="px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Conversations
          </p>

          {messages.length > 0 ? (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg bg-accent px-2.5 py-2 text-left"
            >
              <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate text-[11px] font-medium">{conversationTitle}</span>
            </button>
          ) : (
            <p className="px-2 py-3 text-[11px] leading-5 text-muted-foreground">
              Your SDR conversations will appear here.
            </p>
          )}
        </div>

        <div className="border-t p-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Switch workspace
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
              aria-label="Switch workspace"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-[-0.02em]">SDR Assistant</div>
              <div className="text-[10px] text-muted-foreground">Sales development workspace</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[10px] text-muted-foreground sm:inline-flex">
              <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
              UI ready
            </span>
            <ThemeToggle />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            {messages.length === 0 ? (
              <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-5 py-12 text-center">
                <div className="mb-5 flex size-12 items-center justify-center rounded-2xl border bg-card shadow-sm">
                  <Sparkles className="size-5" strokeWidth={1.7} aria-hidden="true" />
                </div>

                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  LYNX SDR
                </p>
                <h1 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                  Who are we selling to today?
                </h1>
                <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
                  Research accounts, identify the right buyers, prepare outreach, and move prospects toward real conversations.
                </p>

                <div className="mt-8 grid w-full gap-2 sm:grid-cols-3">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border bg-card p-3 text-left text-[11px] leading-5 text-muted-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-foreground/15 hover:text-foreground hover:shadow-md"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
                <div className="space-y-6">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={[
                        'flex gap-3',
                        message.role === 'user' ? 'justify-end' : 'justify-start',
                      ].join(' ')}
                    >
                      {message.role === 'assistant' && (
                        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card">
                          <Bot className="size-3.5" aria-hidden="true" />
                        </div>
                      )}

                      <div
                        className={[
                          'max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6',
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'border bg-card',
                        ].join(' ')}
                      >
                        {message.content}
                      </div>

                      {message.role === 'user' && (
                        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card">
                          <User className="size-3.5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t bg-background/95 px-4 py-4 backdrop-blur-xl sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              <div className="rounded-2xl border bg-card shadow-[0_8px_30px_rgba(28,25,23,0.08)]">
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      sendMessage()
                    }
                  }}
                  rows={2}
                  placeholder="Ask LYNX SDR about accounts, buyers, outreach, or follow-ups..."
                  className="min-h-[64px] w-full resize-none bg-transparent px-4 pt-3 text-sm outline-none placeholder:text-muted-foreground"
                />

                <div className="flex items-center justify-between px-3 pb-3">
                  <button
                    type="button"
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    aria-label="Attach file"
                  >
                    <Paperclip className="size-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    disabled={!canSend}
                    className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                    aria-label="Send message"
                  >
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-center text-[10px] text-muted-foreground">
                Built for SDR workflows — account research, buyer targeting, outreach, and follow-up.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
