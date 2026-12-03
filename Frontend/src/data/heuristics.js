export function stripPii(text) {
  if (typeof text !== 'string') return ''
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL_REMOVIDO]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\d[\s.-]?){9,12}/g, '[CONTACTO_REMOVIDO]')
    .trim()
}

export function buildTrigrams(str) {
  const padded = `  ${String(str || '').toLowerCase().trim()}  `
  const set = new Set()
  for (let i = 0; i <= padded.length - 3; i += 1) {
    set.add(padded.slice(i, i + 3))
  }
  return set
}

export function computeSimilarityScore(query, target) {
  const q = String(query || '').toLowerCase().trim()
  const t = String(target || '').toLowerCase().trim()
  if (!q || !t) return 0
  if (t.includes(q)) return 0.95
  const qWords = q.split(/\s+/).filter((w) => w.length >= 2)
  const wordMatches = qWords.filter((word) => t.includes(word)).length
  const wordScore = qWords.length ? wordMatches / qWords.length : 0

  const a = buildTrigrams(q)
  const b = buildTrigrams(t)
  let intersection = 0
  for (const trigram of a) {
    if (b.has(trigram)) intersection += 1
  }
  const trigramScore = (2 * intersection) / (a.size + b.size || 1)
  return Math.max(trigramScore, wordScore * 0.85)
}

export function computeLocalHeuristicPrioritization(pedido) {
  const sanitizedTitle = stripPii(pedido?.title || '')
  const sanitizedDesc = stripPii(pedido?.description || '')
  const text = `${sanitizedTitle} ${sanitizedDesc}`.toLowerCase()
  const votes = Number(pedido?.voteCount || 0)

  let impact = pedido?.impact ?? (votes >= 20 ? 9 : votes >= 10 ? 8 : 6)
  let effort = pedido?.effort ?? (text.includes('integra') || text.includes('arquitet') ? 5 : 3)

  if (pedido?.category === 'BUG') {
    effort = Math.min(effort, 2)
    impact = Math.max(impact, 7)
  }

  const quadrant =
    impact >= 8 && effort <= 3
      ? 'quick_wins'
      : impact >= 8
      ? 'strategic'
      : impact <= 4
      ? 'reconsider'
      : 'fill_in'

  const recommendationMap = {
    quick_wins: 'Quick Win recomendado (Alto impacto / Baixo esforço)',
    strategic: 'Aposta estratégica — decompor em épico no Roadmap',
    fill_in: 'Melhoria incremental para folga de Sprint',
    reconsider: 'Reavaliar relação custo-benefício com stakeholders',
  }

  return {
    impact,
    effort,
    quadrant,
    recommendation: recommendationMap[quadrant],
    confidence: 'Heurística local (PII sanitizado)',
    piiSanitized: true,
    sanitizedPreview: sanitizedTitle,
  }
}
