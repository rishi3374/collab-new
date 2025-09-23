export type SuggestParams = { language: string; code: string; cursor?: number };
export type Suggestion = { text: string; range?: { start: number; end: number } };

export class AIAssistService {
  constructor(private base = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:4000') {}

  async suggest(params: SuggestParams): Promise<Suggestion[]> {
    try {
      const res = await fetch(`${this.base}/api/ai/suggest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!res.ok) return [];
      return (await res.json()) as Suggestion[];
    } catch {
      return [];
    }
  }

  async review(language: string, code: string): Promise<{ issues: string[] }> {
    try {
      const res = await fetch(`${this.base}/api/ai/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code }),
      });
      if (!res.ok) return { issues: [] };
      return (await res.json()) as { issues: string[] };
    } catch {
      return { issues: [] };
    }
  }

  async docs(language: string, code: string, selection?: string): Promise<{ docs: string }> {
    try {
      const res = await fetch(`${this.base}/api/ai/docs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code, selection }),
      });
      if (!res.ok) return { docs: '' };
      return (await res.json()) as { docs: string };
    } catch {
      return { docs: '' };
    }
  }
}
