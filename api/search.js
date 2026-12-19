import { authenticateRequest, getServerClients } from './_auth.js'

const DEFAULT_MATCH_COUNT = 20
const MAX_GROUPED_RESULTS = 10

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
    const embedResponse = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: [query],
      config: { outputDimensionality: 768 },
    })

    const queryEmbedding = embedResponse.embeddings?.[0]?.values
    if (!queryEmbedding) {
      throw new Error('Failed to generate query embedding.')
    }

    const { data: matchedChunks, error: rpcError } = await supabaseAdmin.rpc(
      'match_chunks',
      {
        query_embedding: queryEmbedding,
        match_count: DEFAULT_MATCH_COUNT,
        p_user_id: user.id,
      },
    )

    if (rpcError) throw rpcError

    if (!matchedChunks || matchedChunks.length === 0) {
      return res.status(200).json({ results: [] })
    }

    // Group chunks by document_id, keeping the highest-similarity snippet per document
    const groupedByDoc = new Map()
    for (const chunk of matchedChunks) {
      const existing = groupedByDoc.get(chunk.document_id)
      if (!existing || chunk.similarity > existing.similarity) {
        groupedByDoc.set(chunk.document_id, {
          documentId: chunk.document_id,
          snippet: chunk.content,
          similarity: chunk.similarity,
        })
      }
    }

    const topGrouped = Array.from(groupedByDoc.values())
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, MAX_GROUPED_RESULTS)

    const docIds = topGrouped.map((item) => item.documentId)
    const { data: docs, error: docsError } = await supabaseAdmin
      .from('documents')
      .select('id, title, type, content, source_url, file_path, summary, tags, status, created_at')
      .eq('user_id', user.id)
      .in('id', docIds)

    if (docsError) throw docsError

    const docsById = new Map((docs || []).map((doc) => [doc.id, doc]))

    const results = topGrouped
      .map((item) => {
        const document = docsById.get(item.documentId)
        if (!document) return null
        return {
          document,
          snippet: item.snippet,
          similarity: item.similarity,
        }
      })
      .filter(Boolean)

    return res.status(200).json({ results })
  } catch (err) {
    console.error('[search] Failed:', err)
    return res.status(500).json({
      error: err.message || 'Failed to perform semantic search.',
    })
  }
}
