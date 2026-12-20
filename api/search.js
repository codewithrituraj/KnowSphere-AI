import { authenticateRequest, getServerClients } from './_auth.js'

const VECTOR_MATCH_COUNT = 25
const MAX_RESULTS = 10

// Minimum cosine similarity required when there are no keyword matches (pure semantic match)
const PURE_SEMANTIC_THRESHOLD = 0.65
// Minimum cosine similarity when only partial keywords match
const PARTIAL_KEYWORD_SEMANTIC_THRESHOLD = 0.62

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'how',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'that',
  'the',
  'this',
  'to',
  'what',
  'with',
])

function extractQueryTerms(query) {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9_+#.-]+/i)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))

  return Array.from(new Set(words))
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function countMatchedTerms(text, terms) {
  if (!text || terms.length === 0) return 0
  let count = 0
  for (const term of terms) {
    const regex = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i')
    if (regex.test(text)) count += 1
  }
  return count
}

function hasExactPhrase(text, phrase) {
  if (!text || !phrase) return false
  const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'i')
  return regex.test(text)
}

export async function performHybridSearch({ supabaseAdmin, ai, userId, query }) {
  const terms = extractQueryTerms(query)
  const normalizedPhrase = query.toLowerCase().replace(/\s+/g, ' ').trim()

  const embedResponse = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: [query],
    config: { outputDimensionality: 768 },
  })

  const queryEmbedding = embedResponse.embeddings?.[0]?.values
  if (!queryEmbedding) {
    throw new Error('Failed to generate query embedding.')
  }

  const { data: vectorChunks, error: rpcError } = await supabaseAdmin.rpc(
    'match_chunks',
    {
      query_embedding: queryEmbedding,
      match_count: VECTOR_MATCH_COUNT,
      p_user_id: userId,
    },
  )

  if (rpcError) throw rpcError

  let keywordChunks = []
  if (terms.length > 0) {
    const orFilter = terms
      .slice(0, 5)
      .map((t) => `content.ilike.%${t}%`)
      .join(',')

    const { data: kwData, error: kwError } = await supabaseAdmin
      .from('chunks')
      .select('document_id, content')
      .eq('user_id', userId)
      .or(orFilter)
      .limit(40)

    if (kwError) throw kwError
    keywordChunks = kwData || []
  }

  const { data: userDocs, error: docsError } = await supabaseAdmin
    .from('documents')
    .select('id, title, type, content, source_url, file_path, summary, tags, status, created_at')
    .eq('user_id', userId)

  if (docsError) throw docsError

  const docsById = new Map((userDocs || []).map((doc) => [doc.id, doc]))
  const candidatesByDoc = new Map()

  function ensureCandidate(docId) {
    if (!candidatesByDoc.has(docId)) {
      candidatesByDoc.set(docId, {
        documentId: docId,
        bestVectorSim: 0,
        chunks: [],
      })
    }
    return candidatesByDoc.get(docId)
  }

  for (const chunk of vectorChunks || []) {
    const entry = ensureCandidate(chunk.document_id)
    if (chunk.similarity > entry.bestVectorSim) {
      entry.bestVectorSim = chunk.similarity
    }
    entry.chunks.push({
      content: chunk.content,
      vectorSim: chunk.similarity,
    })
  }

  for (const chunk of keywordChunks) {
    const entry = ensureCandidate(chunk.document_id)
    const alreadyHas = entry.chunks.some((c) => c.content === chunk.content)
    if (!alreadyHas) {
      entry.chunks.push({
        content: chunk.content,
        vectorSim: 0,
      })
    }
  }

  const scoredResults = []

  for (const [docId, entry] of candidatesByDoc) {
    const doc = docsById.get(docId)
    if (!doc) continue

    const docMetaText = [
      doc.title || '',
      doc.summary || '',
      Array.isArray(doc.tags) ? doc.tags.join(' ') : '',
    ].join(' ')

    let bestChunk = entry.chunks[0] || {
      content: doc.summary || doc.content || '',
      vectorSim: 0,
    }
    let bestChunkScore = -1
    let chunkHasPhrase = false

    for (const chunk of entry.chunks) {
      const phraseMatch = hasExactPhrase(chunk.content, normalizedPhrase)
      const termHits = countMatchedTerms(chunk.content, terms)
      if (phraseMatch) chunkHasPhrase = true

      const chunkRank =
        (phraseMatch ? 2.0 : 0) +
        (terms.length > 0 ? termHits / terms.length : 0) +
        chunk.vectorSim

      if (chunkRank > bestChunkScore) {
        bestChunkScore = chunkRank
        bestChunk = chunk
      }
    }

    const metaPhraseMatch = hasExactPhrase(docMetaText, normalizedPhrase)
    const combinedText = `${docMetaText} ${bestChunk.content}`
    const totalTermHits = countMatchedTerms(combinedText, terms)
    const keywordCoverage = terms.length > 0 ? totalTermHits / terms.length : 0
    const exactPhrase = chunkHasPhrase || metaPhraseMatch
    const vectorSim = entry.bestVectorSim

    const isRelevant =
      exactPhrase ||
      (keywordCoverage >= 0.6 && vectorSim >= 0.45) ||
      (totalTermHits > 0 && vectorSim >= PARTIAL_KEYWORD_SEMANTIC_THRESHOLD) ||
      (totalTermHits === 0 && vectorSim >= PURE_SEMANTIC_THRESHOLD)

    if (!isRelevant) continue

    const hybridScore = Math.min(
      0.99,
      vectorSim + keywordCoverage * 0.14 + (exactPhrase ? 0.1 : 0),
    )

    scoredResults.push({
      document: doc,
      snippet: bestChunk.content,
      similarity: Number(hybridScore.toFixed(4)),
    })
  }

  scoredResults.sort((a, b) => b.similarity - a.similarity)
  return scoredResults.slice(0, MAX_RESULTS)
}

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

  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : ''
  if (!query) {
    return res.status(400).json({ error: 'Search query is required.' })
  }
  if (query.length > 1000) {
    return res.status(400).json({ error: 'Search query must be 1000 characters or fewer.' })
  }

  try {
    const results = await performHybridSearch({
      supabaseAdmin,
      ai,
      userId: user.id,
      query,
    })

    return res.status(200).json({ results })
  } catch (err) {
    console.error('[search] Failed:', err)
    return res.status(500).json({
      error: err.message || 'Failed to perform semantic search.',
    })
  }
}
