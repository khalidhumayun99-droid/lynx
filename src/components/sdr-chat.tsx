import { useEffect, useMemo, useRef, useState } from 'react'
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
import { LynxLogo } from '@/components/lynx-logo'
import { previewClientQuestion, submitClientQuestion, type CqiResult } from '@/integrations/cqi/chat'
import { checkSdrSession, type SdrSessionState } from '@/integrations/cqi/session-client'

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
  const [clientId, setClientId] = useState('')
  const [reviewPreview, setReviewPreview] = useState<CqiResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [accessState, setAccessState] = useState<SdrSessionState | 'checking'>('checking')
  const epoch = useRef(0)
  const sequence = useRef(0)

  useEffect(() => {
    let active = true
    void checkSdrSession().then((status) => {
      if (active) setAccessState(status)
    })
    return () => { active = false }
  }, [])

  async function refreshAccess() {
    setAccessState('checking')
    const result = await checkSdrSession()
    setAccessState(result)
  }

  // Only the server's signed-Access session response can unlock live Q&A.
  // No VITE-only switch or browser-provided client role grants permission.
  const liveClientChatEnabled = accessState === 'authenticated'
  const canSend = input.trim().length > 0 && input.length <= 600 && !busy && !reviewPreview

  function appendAssistant(content: string) {
    const id = ++sequence.current
    setMessages((current) => [...current, { id, role: 'assistant', content }])
  }

  const conversationTitle = useMemo(() => {
    const firstUserMessage = messages.find((message) => message.role === 'user')
    if (!firstUserMessage) return 'New conversation'
    return firstUserMessage.content.length > 34
      ? firstUserMessage.content.slice(0, 34) + '…'
      : firstUserMessage.content
  }, [messages])

  async function sendMessage(value = input) {
    const trimmed = value.trim()
    if (!trimmed || busy || reviewPreview) return

    const selectedClient = clientId.trim()
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(selectedClient)) {
      appendAssistant('Enter a client ID (for example, DPI) before asking a client-specific question.')
      return
    }
    if (trimmed.length > 600) {
      appendAssistant('Questions must be 600 characters or fewer.')
      return
    }

    const id = ++sequence.current
    const requestEpoch = epoch.current
    setMessages((current) => [...current, { id, role: 'user', content: trimmed }])
    setInput('')
    setBusy(true)

    // The public SDR selector is NOT authentication. Any Access challenge,
    // missing config or disabled gateway keeps questions local-only.
    if (!liveClientChatEnabled) {
      setReviewPreview({
        status: 'PREVIEW_REQUIRED',
        clientId: selectedClient,
        clientName: selectedClient,
        question: trimmed,
        message: 'Local draft only. Review submission is not available yet.',
      })
      setBusy(false)
      return
    }

    try {
      const result = await previewClientQuestion({
        clientId: selectedClient, question: trimmed,
      })
      if (epoch.current !== requestEpoch) return
      if (result.status === 'PREVIEW_REQUIRED' || result.status === 'ALREADY_PENDING') {
        setReviewPreview(result)
      } else if (result.status === 'ANSWERED' && result.answer) {
        appendAssistant(result.answer.text + ' (ATL-approved answer, version ' + result.answer.approvalVersion + ')')
      } else {
        appendAssistant(result.message || 'An approved client answer is not available.')
      }
    } catch {
      if (epoch.current === requestEpoch) {
        appendAssistant('The client knowledge service is currently unavailable.')
      }
    } finally {
      if (epoch.current === requestEpoch) setBusy(false)
    }
  }

  async function sendForReview() {
    const draft = reviewPreview
    if (!draft || !liveClientChatEnabled || !draft.confirmationToken || busy) return
    const requestEpoch = epoch.current
    setBusy(true)
    try {
      const result = await submitClientQuestion({
        clientId: draft.clientId,
        question: draft.question,
        confirmationToken: draft.confirmationToken,
        eventKey: crypto.randomUUID(),
      })
      if (epoch.current !== requestEpoch) return
      if (result.status === 'HANDOFF' || result.status === 'APPROVAL_REQUIRED') {
        setReviewPreview(null)
        appendAssistant(result.questionId
          ? 'Question ' + result.questionId + ' was recorded. ' +
            (result.handoffStatus === 'SAVED_AWAITING_REVIEW_ROUTING'
              ? 'The Slack review relay is not active yet.' : 'Review is pending.')
          : 'Question status updated. No unapproved answer is available.')
      } else if (result.status === 'ANSWERED' && result.answer) {
        setReviewPreview(null)
        appendAssistant(result.answer.text + ' (ATL-approved answer)')
      } else {
        appendAssistant(result.message || 'Review submission was not completed.')
      }
    } catch {
      if (epoch.current === requestEpoch) appendAssistant('Review submission failed. Nothing was confirmed.')
    } finally {
      if (epoch.current === requestEpoch) setBusy(false)
    }
  }

  function editPreview() {
    if (!reviewPreview || busy) return
    setClientId(reviewPreview.clientId)
    setInput(reviewPreview.question)
    setReviewPreview(null)
  }

  function cancelPreview() {
    if (busy) return
    setReviewPreview(null)
    appendAssistant('Draft canceled. No question was submitted for review.')
  }

  function startNewChat() {
    epoch.current += 1
    setMessages([])
    setInput('')
    setClientId('')
    setReviewPreview(null)
    setBusy(false)
  }

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <aside className="hidden w-[270px] shrink-0 border-r bg-card/70 lg:flex lg:flex-col">
        <div className="border-b p-4">
          <button
            type="button"
            onClick={onBack}
            className="mb-4 flex w-full items-center rounded-lg p-1 text-left text-foreground transition-all hover:opacity-70"
            aria-label="Switch workspace"
            title="Switch workspace"
          >
            <LynxLogo className="h-7 w-auto" />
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
            <span className="text-[11px]">History not saved</span>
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
            {accessState === 'login_required' && (
              <>
                <a
                  href="/api/cqi/session"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border px-2 py-1 text-[11px] font-medium hover:bg-accent"
                >
                  Sign in to SDR
                </a>
                <button
                  type="button"
                  onClick={() => { void refreshAccess() }}
                  className="rounded-md border px-2 py-1 text-[11px] font-medium hover:bg-accent"
                >
                  Check Access
                </button>
              </>
            )}
            <span className="hidden items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[10px] text-muted-foreground sm:inline-flex">
              <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
              {liveClientChatEnabled ? 'Secure client answers' :
                accessState === 'login_required' ? 'SDR sign-in needed' :
                accessState === 'checking' ? 'Checking SDR access' : 'Local drafts only'}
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
                      onClick={() => { void sendMessage(prompt) }}
                      disabled={busy || Boolean(reviewPreview)}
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
                  {reviewPreview && (
                    <div
                      role="region"
                      aria-label="Unanswered question review preview"
                      className="rounded-2xl border bg-card p-4 shadow-sm"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Question preview — not submitted
                      </p>
                      <p className="mt-3 text-xs font-semibold text-muted-foreground">Client</p>
                      <p className="text-sm font-medium">{reviewPreview.clientName}</p>
                      <p className="mt-3 text-xs font-semibold text-muted-foreground">Question</p>
                      <p className="whitespace-pre-wrap text-sm leading-6">{reviewPreview.question}</p>
                      {reviewPreview.questionId && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Already awaiting review: {reviewPreview.questionId}
                        </p>
                      )}
                      <p className="mt-3 text-xs leading-5 text-muted-foreground">
                        {!liveClientChatEnabled
                          ? 'Local-only preview. Your question has not been sent, saved, or shared with Slack.'
                          : reviewPreview.message}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => { void sendForReview() }}
                          disabled={!liveClientChatEnabled || !reviewPreview.confirmationToken || busy}
                          title={!liveClientChatEnabled ? 'Requires a verified SDR login and client access' : undefined}
                          className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {busy ? 'Submitting…' : 'Send for Review'}
                        </button>
                        <button
                          type="button"
                          onClick={editPreview}
                          disabled={busy}
                          className="rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={cancelPreview}
                          disabled={busy}
                          className="rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t bg-background/95 px-4 py-4 backdrop-blur-xl sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              <label className="mb-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="shrink-0 font-medium">Client ID</span>
                <input
                  type="text"
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  placeholder="e.g. DPI"
                  maxLength={64}
                  disabled={busy || Boolean(reviewPreview)}
                  className="h-9 min-w-0 flex-1 rounded-lg border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                />
              </label>
              <div className="rounded-2xl border bg-card shadow-[0_8px_30px_rgba(28,25,23,0.08)]">
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void sendMessage()
                    }
                  }}
                  rows={2}
                  maxLength={600}
                  disabled={busy || Boolean(reviewPreview)}
                  placeholder="Ask LYNX SDR about accounts, buyers, outreach, or follow-ups..."
                  className="min-h-[64px] w-full resize-none bg-transparent px-4 pt-3 text-sm outline-none placeholder:text-muted-foreground"
                />

                <div className="flex items-center justify-between px-3 pb-3">
                  <button
                    type="button"
                    disabled
                    title="File attachments are not available"
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    aria-label="Attach file"
                  >
                    <Paperclip className="size-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => { void sendMessage() }}
                    disabled={!canSend}
                    className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                    aria-label="Send message"
                  >
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-center text-[10px] text-muted-foreground">
                No login or saved history. Until client access is verified, all review drafts remain in this browser only.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
