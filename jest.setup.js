import '@testing-library/jest-dom'

// Setup environment variables for tests
process.env.NEXT_PUBLIC_CONVEX_URL = 'http://localhost:3210'
process.env.GROQ_API_KEY = 'test-key-mock'

// Mock fetch if needed
global.fetch = jest.fn()
