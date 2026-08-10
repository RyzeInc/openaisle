/**
 * Mock Groq Client for testing
 */
export class MockGroqClient {
  private responses: Map<string, any> = new Map()

  constructor() {
    // Default mock responses
    this.registerResponse('standard', {
      choices: [
        {
          message: {
            content: JSON.stringify({
              store: 'Walmart',
              date: '2024-01-15',
              time: '14:30',
              items: [
                { name: 'Milk', price: 3.99, quantity: 1 },
                { name: 'Bread', price: 2.49, quantity: 1 },
              ],
              subtotal: 6.48,
              tax: 0.52,
              total: 7.00,
            }),
          },
        },
      ],
    })
  }

  registerResponse(key: string, response: any) {
    this.responses.set(key, response)
  }

  async chat(options: any) {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 10))

    const key = options.messages?.[0]?.content?.includes('error')
      ? 'error'
      : 'standard'

    if (!this.responses.has(key)) {
      throw new Error(`No mock response registered for key: ${key}`)
    }

    return this.responses.get(key)
  }
}

/**
 * Mock Apple Vision OCR for testing
 */
export class MockAppleVision {
  async recognizeText(imageData: ArrayBuffer) {
    // Simulate OCR result
    await new Promise((resolve) => setTimeout(resolve, 5))

    return {
      observations: [
        {
          topCandidates: [
            {
              string: 'Walmart Supercenter\n123 Main St\nNew York, NY',
            },
          ],
        },
      ],
    }
  }
}

/**
 * Mock Convex database for testing
 */
export class MockConvexDB {
  private storage: Map<string, any> = new Map()
  private idCounter = 1

  async createReceipt(data: any) {
    const id = `receipt_${this.idCounter++}`
    const receipt = {
      _id: id,
      _creationTime: Date.now(),
      ...data,
    }
    this.storage.set(id, receipt)
    return receipt
  }

  async getReceipt(id: string) {
    return this.storage.get(id)
  }

  async listReceipts(query?: any) {
    return Array.from(this.storage.values())
  }

  async updateReceipt(id: string, data: any) {
    const receipt = this.storage.get(id)
    if (!receipt) throw new Error(`Receipt ${id} not found`)
    const updated = { ...receipt, ...data }
    this.storage.set(id, updated)
    return updated
  }

  async deleteReceipt(id: string) {
    this.storage.delete(id)
  }

  clear() {
    this.storage.clear()
    this.idCounter = 1
  }
}

/**
 * Mock file system for testing
 */
export class MockFileSystem {
  private files: Map<string, Buffer> = new Map()

  async readFile(path: string): Promise<Buffer> {
    const file = this.files.get(path)
    if (!file) throw new Error(`File not found: ${path}`)
    return file
  }

  async writeFile(path: string, data: Buffer) {
    this.files.set(path, data)
  }

  async fileExists(path: string): Promise<boolean> {
    return this.files.has(path)
  }

  registerFile(path: string, data: Buffer) {
    this.files.set(path, data)
  }

  clear() {
    this.files.clear()
  }
}
