/**
 * Browser-facing CQI contract for a future authenticated Lynx backend.
 * NEVER provide ECHO ingress tokens, VAULT service tokens, or actor privileges here.
 *
 * The live Lynx Worker deliberately keeps /api/cqi/preview and /submit disabled
 * until server-verified SDR identities and client entitlements are available.
 */
export type CqiStatus =
  | 'ANSWERED'
  | 'PREVIEW_REQUIRED'
  | 'ALREADY_PENDING'
  | 'HANDOFF'
  | 'APPROVAL_REQUIRED'
  | 'CLARIFICATION_REQUIRED'
  | 'CONFIRMATION_REQUIRED'
  | 'ACCESS_DENIED'
  | 'UNAVAILABLE'

export type CqiAnswer = {
  text: string
  sourceRefs: string[]
  verifiedAt: string
  approvalVersion: number
}

export type CqiResult = {
  status: CqiStatus
  clientId: string
  clientName: string
  question: string
  message: string
  answer?: CqiAnswer
  questionId?: string
  confirmationToken?: string
  confirmationExpiresAt?: string
  handoffStatus?: string
  reviewStatus?: string
}

export type ClientQuestion = {
  clientId: string
  question: string
}

type ApiObject = Record<string, unknown>

export function cqiBrowserEnabled(): boolean {
  // This is ONLY a frontend UX switch, NOT a security boundary. Worker auth
  // must remain deny-by-default regardless of this build-time value.
  return import.meta.env?.VITE_CQI_SDR_ENABLED === 'true'
}

const unavailable = (input: ClientQuestion): CqiResult => ({
  status: 'UNAVAILABLE',
  clientId: input.clientId,
  clientName: input.clientId,
  question: input.question,
  message: 'Client intelligence is not enabled for this workspace. No question was submitted.',
})

function value(obj: ApiObject, name: string): string | undefined {
  const item = obj[name]
  return typeof item === 'string' && item.trim() ? item : undefined
}

function normalizeResponse(raw: unknown, input: ClientQuestion): CqiResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return unavailable(input)
  const body = raw as ApiObject
  const status = value(body, 'status')
  const clientName = value(body, 'client_name') ?? input.clientId
  const base = {
    clientId: input.clientId,
    clientName,
    question: input.question,
    message: value(body, 'message') ?? '',
  }

  if (status === 'ANSWERED') {
    const payload = body.answer_payload
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return unavailable(input)
    const answer = payload as ApiObject
    const text = value(answer, 'text')
    const verifiedAt = value(body, 'verified_at')
    const version = body.approval_version
    const visibility = value(body, 'sensitivity')
    if (!text || !verifiedAt || typeof version !== 'number' || version < 1 ||
        !['PUBLIC', 'INTERNAL'].includes(visibility ?? '')) return unavailable(input)
    const sources = body.provenance_refs
    return {
      ...base, status,
      message: 'Approved client answer.',
      answer: {
        text,
        sourceRefs: Array.isArray(sources) ? sources.filter((item): item is string => typeof item === 'string') : [],
        verifiedAt, approvalVersion: version,
      },
    }
  }

  if (status === 'PREVIEW_REQUIRED' || status === 'ALREADY_PENDING') {
    const token = value(body, 'confirmation_token')
    if (!token) return unavailable(input)
    return {
      ...base,status,
      question: value(body, 'question') ?? input.question,
      questionId: value(body, 'question_id'),
      confirmationToken: token,
      confirmationExpiresAt: value(body, 'confirmation_expires_at'),
    }
  }

  if (status === 'HANDOFF' || status === 'APPROVAL_REQUIRED') {
    return {
      ...base,status,
      questionId: value(body, 'question_id'),
      handoffStatus: value(body, 'handoff_status'),
      reviewStatus: value(body, 'review_status'),
    }
  }

  if (['ACCESS_DENIED', 'CLARIFICATION_REQUIRED', 'CONFIRMATION_REQUIRED', 'UNAVAILABLE'].includes(status ?? '')) {
    return {
      ...base,
      status: status as CqiStatus,
      message: base.message || unavailable(input).message,
    }
  }
  return unavailable(input)
}

async function send(
  path: '/api/cqi/preview' | '/api/cqi/submit',
  payload: Record<string, unknown>,
  input: ClientQuestion,
  fetcher: typeof fetch,
): Promise<CqiResult> {
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(input.clientId) ||
      !input.question.trim() || input.question.length > 600) return unavailable(input)

  try {
    const response = await fetcher(path,{
      method:'POST',
      credentials:'same-origin',
      headers:{'content-type':'application/json'},
      cache:'no-store',
      body:JSON.stringify(payload),
    })
    if (!response.ok) return unavailable(input)
    const result: unknown = await response.json()
    return normalizeResponse(result,input)
  } catch {
    return unavailable(input)
  }
}

export async function previewClientQuestion(
  input: ClientQuestion,
  fetcher: typeof fetch = fetch,
): Promise<CqiResult> {
  return send('/api/cqi/preview',{
    client_id:input.clientId,
    question:input.question,
  },input,fetcher)
}

export async function submitClientQuestion(
  input: ClientQuestion & {confirmationToken:string; eventKey:string},
  fetcher: typeof fetch = fetch,
): Promise<CqiResult> {
  if (!input.confirmationToken || !input.eventKey) return unavailable(input)
  return send('/api/cqi/submit',{
    client_id:input.clientId,
    question:input.question,
    confirmation_token:input.confirmationToken,
    event_key:input.eventKey,
  },input,fetcher)
}
