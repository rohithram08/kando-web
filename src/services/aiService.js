import { post } from '../api/client'

class AIService {
  constructor() {
    this.conversationHistory = []
  }

  // ─── Core API Call (via backend proxy) ──────────────────────────────────────

  async _post(endpoint, data) {
    return post('/ai' + endpoint, data, { timeout: 30000 })
  }

  // ─── JSON Parser ──────────────────────────────────────────────────────────

  parseJSON(text) {
    try {
      // Strip markdown code blocks if present
      const jsonMatch =
        text.match(/```json\n?([\s\S]*?)\n?```/) ||
        text.match(/```\n?([\s\S]*?)\n?```/)

      const jsonStr = jsonMatch ? jsonMatch[1] : text

      // Find first object or array
      const objMatch = jsonStr.match(/\{[\s\S]*\}/)
      const arrMatch = jsonStr.match(/\[[\s\S]*\]/)

      if (objMatch) return JSON.parse(objMatch[0])
      if (arrMatch) return JSON.parse(arrMatch[0])

      return JSON.parse(jsonStr.trim())
    } catch (err) {
      console.warn('JSON parse failed, returning raw text:', err.message)
      return {
        message: text,
        romaji: '',
        translation: 'Could not parse translation',
        corrections: null,
      }
    }
  }

  // ─── Chat Methods ─────────────────────────────────────────────────────────

  async startChat(systemPrompt, scenario) {
    this.conversationHistory = []

    const result = await this._post('/chat/start', { systemPrompt, scenario })
    const parsed = typeof result.data === 'string' ? this.parseJSON(result.data) : result.data

    this.conversationHistory.push({
      role: 'assistant',
      content: parsed.message,
    })

    return parsed
  }

  async chat(messages, userMessage, systemPrompt, scenarioId, onTurn) {
    this.conversationHistory = messages.map(m => ({
      role: m.role,
      content: m.content,
    }))

    const result = await this._post('/chat', {
      messages: this.conversationHistory.slice(-10),
      userMessage,
      scenarioId,
      systemPrompt,
    })

    if (result.attemptId) onTurn?.(result.attemptId)
    return typeof result.data === 'string' ? this.parseJSON(result.data) : result.data
  }

  // ─── Quiz Generation ──────────────────────────────────────────────────────

  async generateQuizQuestions(content, level, count = 5) {
    try {
      const result = await this._post('/generate-quiz', { content, level, count })
      return result.data || []
    } catch (err) {
      console.error('Quiz generation error:', err)
      return []
    }
  }

  // ─── Writing Checker ──────────────────────────────────────────────────────

  async checkWriting(text, level) {
    const result = await this._post('/check-writing', { text, level })
    return typeof result.data === 'string' ? this.parseJSON(result.data) : result.data
  }

  // ─── Mnemonic Generator ───────────────────────────────────────────────────

  async generateMnemonic(kanji, meaning) {
    const result = await this._post('/generate-mnemonic', { kanji, meaning })
    return typeof result.data === 'string' ? this.parseJSON(result.data) : result.data
  }

  // ─── Utility ──────────────────────────────────────────────────────────────

  resetHistory() {
    this.conversationHistory = []
  }
}

export const aiService = new AIService()