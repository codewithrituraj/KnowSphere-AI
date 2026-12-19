import { authenticateRequest, getServerClients } from './_auth.js'

const MATCH_COUNT = 8
const MAX_HISTORY_MESSAGES = 10
const MAX_QUESTION_CHARS = 4000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20

const rateLimitStore = new Map()

function checkRateLimit(userId) {
  const now = Date.now()
  const windowStart = now - RATE_LIMIT_WINDOW_MS
  const timestamps = (rateLimitStore.get(userId) || []).filter(
    (ts) => ts > windowStart,
  )

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0]
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000))
    rateLimitStore.set(userId, timestamps)
    return { allowed: false, retryAfterSec }
  }

  timestamps.push(now)
  rateLimitStore.set(userId, timestamps)
  return { allowed: true, retryAfterSec: 0 }
}

const SYSTEM_INSTRUCTION = [
  'You are KnowSphere AI, a personal knowledge assistant.',
  'Answer the user ONLY using the provided context from their personal knowledge base.',
  'If the provided context is empty or does not contain enough information to answer the question, clearly state that the answer is not in their saved knowledge base.',
  'Do not invent facts or rely on outside knowledge.',
  'Be concise, clear, and helpful. When referencing information, mention the relevant source title when helpful.',
].join(' ')

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let supabaseAdmin
  let ai
  try {
    ;({ supabaseAdmin, ai } = getServerClients())
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }

  const { user, error: authError } = await authenticateRequest(req, supabaseAdmin)
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Unauthorized' })
  }

  const rateLimit = checkRateLimit(user.id)
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfterSec))
    return res.status(429).json({
      error: `Rate limit exceeded. Please wait ${rateLimit.retryAfterSec}s before sending another message.`,
    })
  }

  const rawQuestion = req.body?.question ?? req.body?.message ?? ''
  const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : ''
  if (!question) {
    return res.status(400).json({ error: 'Question is required.' })
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return res.status(400).json({
      error: `Question must be ${MAX_QUESTION_CHARS} characters or fewer.`,
    })
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : []
  const recentHistory = rawHistory
    .slice(-MAX_HISTORY_MESSAGES)
    .filter(
      (msg) =>
        msg &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.content === 'string' &&
        msg.content.trim(),
    )

  try {
    const embedResponse = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: [question],
      config: { outputDimensionality: 768 },
    })

    const queryEmbedding = embedResponse.embeddings?.[0]?.values
    if (!queryEmbedding) {
      throw new Error('Failed to generate embedding for the question.')
    }

    const { data: matchedChunks, error: rpcError } = await supabaseAdmin.rpc(
      'match_chunks',
      {
        query_embedding: queryEmbedding,
        match_count: MATCH_COUNT,
        p_user_id: user.id,
      },
    )

    if (rpcError) throw rpcError

    const chunks = matchedChunks || []
    const docIds = Array.from(new Set(chunks.map((c) => c.document_id)))

    let docsById = new Map()
    if (docIds.length > 0) {
      const { data: docs, error: docsError } = await supabaseAdmin
        .from('documents')
        .select('id, title, type')
        .eq('user_id', user.id)
        .in('id', docIds)

      if (docsError) throw docsError
      docsById = new Map((docs || []).map((d) => [d.id, d]))
    }

    const contextBlocks = chunks
      .map((chunk, index) => {
        const doc = docsById.get(chunk.document_id)
        if (!doc) return null
        return `[Source ${index + 1}: "${doc.title}" (${doc.type})]\n${chunk.content}`
      })
      .filter(Boolean)

    const sourceMap = new Map()
    for (const chunk of chunks) {
      const doc = docsById.get(chunk.document_id)
      if (!doc) continue
      const existing = sourceMap.get(doc.id)
      if (!existing || chunk.similarity > existing.similarity) {
        sourceMap.set(doc.id, {
          id: doc.id,
          title: doc.title,
          type: doc.type,
          similarity: chunk.similarity,
        })
      }
    }

    const sources = Array.from(sourceMap.values()).sort(
      (a, b) => b.similarity - a.similarity,
    )

    const historyText =
      recentHistory.length > 0
        ? recentHistory
            .map(
              (m) =>
                `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.trim()}`,
            )
            .join('\n')
        : 'None'

    const contextText =
      contextBlocks.length > 0
        ? contextBlocks.join('\n\n---\n\n')
        : 'No matching documents were found in the user knowledge base.'

    const prompt = [
      '### Context from Knowledge Base',
      contextText,
      '',
      '### Recent Chat History',
      historyText,
      '',
      '### Current Question',
      question,
    ].join('\n')

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    })

    const answer =
      response.text?.trim() ||
      "I couldn't find an answer to that in your saved knowledge base."

    return res.status(200).json({
      answer,
      sources: contextBlocks.length > 0 ? sources : [],
    })
  } catch (err) {
    console.error('[chat] Failed:', err)
    return res.status(500).json({
      error: err.message || 'Failed to generate chat response.',
    })
  }
}
