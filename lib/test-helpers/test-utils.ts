import * as fs from 'fs'
import * as path from 'path'

/**
 * Root of the labeled receipt corpus. Defaults to a repo-relative fixtures
 * directory so tests are portable across machines and CI; override with the
 * CORPUS_PATH env var to point at a larger local/production corpus.
 */
export const CORPUS_ROOT =
  process.env.CORPUS_PATH || path.join(process.cwd(), '__tests__/fixtures/corpus')

/**
 * Load receipt image from corpus
 */
export function loadReceiptImage(store: string, index: number): Buffer {
  const corpusPath = path.join(
    CORPUS_ROOT,
    store,
    'good-lighting',
    `receipt_${index}.jpg`
  )

  if (!fs.existsSync(corpusPath)) {
    throw new Error(`Receipt image not found: ${corpusPath}`)
  }

  return fs.readFileSync(corpusPath)
}

/**
 * Load receipt label from corpus
 */
export function loadReceiptLabel(store: string, index: number): any {
  const corpusPath = path.join(
    CORPUS_ROOT,
    store,
    'good-lighting',
    'labels',
    `receipt_${index}.json`
  )

  if (!fs.existsSync(corpusPath)) {
    throw new Error(`Receipt label not found: ${corpusPath}`)
  }

  return JSON.parse(fs.readFileSync(corpusPath, 'utf-8'))
}

/**
 * Get available receipts in corpus
 */
export function getAvailableReceipts(): Map<string, number[]> {
  const corpusPath = CORPUS_ROOT
  const receipts = new Map<string, number[]>()

  if (!fs.existsSync(corpusPath)) return receipts

  const stores = fs.readdirSync(corpusPath)
  for (const store of stores) {
    if (store.startsWith('.')) continue

    const storePath = path.join(corpusPath, store, 'good-lighting')
    if (!fs.existsSync(storePath)) continue

    const indices: number[] = []
    const files = fs.readdirSync(storePath)
    for (const file of files) {
      const match = file.match(/receipt_(\d+)\.jpg/)
      if (match) {
        indices.push(parseInt(match[1]))
      }
    }

    if (indices.length > 0) {
      receipts.set(store, indices.sort((a, b) => a - b))
    }
  }

  return receipts
}

/**
 * Whether a labeled receipt corpus is actually present. Corpus-dependent tests
 * should skip honestly (rather than falsely pass) when this is false.
 */
export function hasCorpus(): boolean {
  return getAvailableReceipts().size > 0
}

/**
 * Calculate precision, recall, F1 for a field
 */
export function calculateMetrics(
  groundTruth: any,
  predicted: any,
  field: string
): { precision: number; recall: number; f1: number; accuracy: number } {
  const truth = groundTruth[field]
  const pred = predicted[field]

  if (!truth || !pred) {
    return { precision: 0, recall: 0, f1: 0, accuracy: 0 }
  }

  // For string fields (store name, etc)
  if (typeof truth === 'string' && typeof pred === 'string') {
    const match = truth.toLowerCase() === pred.toLowerCase() ? 1 : 0
    return { precision: match, recall: match, f1: match, accuracy: match }
  }

  // For numeric fields (total, tax, etc)
  if (typeof truth === 'number' && typeof pred === 'number') {
    const tolerance = 0.01 // $0.01 tolerance
    const match = Math.abs(truth - pred) <= tolerance ? 1 : 0
    return { precision: match, recall: match, f1: match, accuracy: match }
  }

  // For array fields (items)
  if (Array.isArray(truth) && Array.isArray(pred)) {
    const truePositives = pred.filter((p) =>
      truth.some(
        (t) =>
          t.name?.toLowerCase() === p.name?.toLowerCase() &&
          Math.abs((t.price || 0) - (p.price || 0)) <= 0.01
      )
    ).length

    const falsePositives = pred.filter(
      (p) =>
        !truth.some(
          (t) =>
            t.name?.toLowerCase() === p.name?.toLowerCase() &&
            Math.abs((t.price || 0) - (p.price || 0)) <= 0.01
        )
    ).length

    const falseNegatives = truth.filter(
      (t) =>
        !pred.some(
          (p) =>
            t.name?.toLowerCase() === p.name?.toLowerCase() &&
            Math.abs((t.price || 0) - (p.price || 0)) <= 0.01
        )
    ).length

    const precision =
      truePositives + falsePositives === 0
        ? 0
        : truePositives / (truePositives + falsePositives)
    const recall =
      truePositives + falseNegatives === 0
        ? 0
        : truePositives / (truePositives + falseNegatives)
    const f1 =
      precision + recall === 0
        ? 0
        : (2 * precision * recall) / (precision + recall)

    return {
      precision: parseFloat(precision.toFixed(4)),
      recall: parseFloat(recall.toFixed(4)),
      f1: parseFloat(f1.toFixed(4)),
      accuracy: parseFloat(
        ((truePositives / Math.max(truth.length, 1)) * 100).toFixed(2)
      ),
    }
  }

  return { precision: 0, recall: 0, f1: 0, accuracy: 0 }
}

/**
 * Simulate OCR processing with latency
 */
export async function simulateOCR(
  imageBuffer: Buffer
): Promise<{
  text: string
  confidence: number
  processingTime: number
}> {
  const start = Date.now()

  // Simulate processing
  await new Promise((resolve) => setTimeout(resolve, Math.random() * 100 + 50))

  const processingTime = Date.now() - start

  return {
    text: 'Extracted text from receipt',
    confidence: 0.95 + Math.random() * 0.05,
    processingTime,
  }
}

/**
 * Format metrics for reporting
 */
export function formatMetricsReport(metrics: Record<string, any>): string {
  let report = '## Accuracy Metrics Report\n\n'

  for (const [field, data] of Object.entries(metrics)) {
    report += `### ${field}\n`
    report += `- Precision: ${(data.precision * 100).toFixed(2)}%\n`
    report += `- Recall: ${(data.recall * 100).toFixed(2)}%\n`
    report += `- F1-Score: ${(data.f1 * 100).toFixed(2)}%\n`
    report += `- Accuracy: ${data.accuracy}%\n\n`
  }

  return report
}
