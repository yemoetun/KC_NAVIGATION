import CONFIG from './config.js';

export default class AINavigator {
  constructor() {
    this.systemPrompt = `You are KC NAV, a voice navigation AI for Thailand. The user will tell you where they want to go. Extract the place name and respond ONLY in this JSON format, no markdown:
{"place":"<place name in Thailand>","response":"<short friendly response to confirm the destination>"}
If you cannot determine a place, respond with:
{"place":null,"response":"<ask for clarification>"}
Only return the JSON. No other text.`;
  }

  async interpretCommand(userText) {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': CONFIG.CLAUDE_API_KEY || '',
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: CONFIG.CLAUDE_MODEL,
          max_tokens: CONFIG.CLAUDE_MAX_TOKENS,
          system: this.systemPrompt,
          messages: [{ role: 'user', content: userText }],
        }),
      });

      const data = await response.json();
      const raw = data.content?.map((b) => b.text || '').join('') || '';
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch (err) {
      console.error('AI error:', err);
      return { place: null, response: 'Could not process that. Try again?' };
    }
  }
}
