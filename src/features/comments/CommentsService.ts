export type Comment = {
  id: string;
  projectId: string;
  fileId: string;
  range: { start: number; end: number };
  text: string;
  author: { id: string; name: string };
  createdAt: string;
  resolved?: boolean;
};

export class CommentsService {
  constructor(private base = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:4000') {}

  async list(projectId: string, fileId: string): Promise<Comment[]> {
    try {
      const res = await fetch(`${this.base}/api/comments?projectId=${projectId}&fileId=${fileId}`);
      if (!res.ok) return [];
      return (await res.json()) as Comment[];
    } catch {
      return [];
    }
  }

  async add(projectId: string, fileId: string, range: { start: number; end: number }, text: string): Promise<Comment> {
    const res = await fetch(`${this.base}/api/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, fileId, range, text }),
    });
    return (await res.json()) as Comment;
  }

  async resolve(id: string): Promise<void> {
    await fetch(`${this.base}/api/comments/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolved: true }) });
  }
}
