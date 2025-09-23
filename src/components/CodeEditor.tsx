import { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { 
  Play, 
  Square, 
  Save, 
  Users, 
  FileText,
  FolderOpen,
  Settings,
  Download,
  Upload
} from 'lucide-react';
import { updateFile, loadProjectData, saveProjectData } from '@/lib/storage';
import { getSocket, type CodeChangePayload, type CursorUpdatePayload } from '@/lib/realtime';
import { joinProject as presenceJoin, leaveProject as presenceLeave, subscribe as presenceSubscribe, startHeartbeat as presenceStartHeartbeat } from '@/lib/presence';
import { UserAvatar } from './UserAvatar';
import type { User } from '@/types';

export interface CodeEditorProps {
  projectId: string;
  fileId: string;
  fileName: string;
  language: string;
  defaultValue: string;
  users: User[];
}

const CodeEditor: React.FC<CodeEditorProps> = ({ projectId, fileId, fileName, language, defaultValue, users }) => {
  const [code, setCode] = useState(defaultValue);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [programInput, setProgramInput] = useState('');
  const editorRef = useRef<any>(null);
  const pyodideRef = useRef<any>(null);
  const [isPyLoading, setIsPyLoading] = useState(false);
  const socketRef = useRef<any>(null);
  const codeChangeTimerRef = useRef<number | null>(null);
  const remoteDecorationsRef = useRef<Record<string, string[]>>({});
  const [liveUsers, setLiveUsers] = useState<User[]>([]);
  const { resolvedTheme, theme } = useTheme();
  const isDark = (resolvedTheme || theme) === 'dark';
  const monacoTheme = isDark ? 'vs-dark' : 'vs-light';

  const colorForUser = (uid: string) => {
    // Deterministic pastel color from user id
    let h = 0;
    for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) % 360;
    return `hsl(${h} 90% 60%)`;
  };

  const executeViaBackend = async (payload: { language: string; code: string; stdin: string }) => {
    // Try same-origin first (works with Vite dev proxy and same-origin deployments)
    const tryRelative = async () => {
      try {
        const resp = await fetch(`/api/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        return { ok: resp.ok, data: await resp.json() } as const;
      } catch (e) {
        return { ok: false, data: { error: (e as Error).message } } as const;
      }
    };

    // Then try explicit backend base URL
    const tryExplicit = async () => {
      const base = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:4000';
      // Avoid mixed-content on https pages when base is http
      if (window.location.protocol === 'https:' && base.startsWith('http://')) {
        return { ok: false, data: { error: `Blocked mixed-content: page is https but backend is ${base}` } } as const;
      }
      try {
        const resp = await fetch(`${base}/api/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        return { ok: resp.ok, data: await resp.json() } as const;
      } catch (e) {
        return { ok: false, data: { error: (e as Error).message } } as const;
      }
    };

    let res = await tryRelative();
    if (!res.ok) res = await tryExplicit();
    if (!res.ok) throw new Error(res.data?.error || 'Execution failed');
    return res.data;
  };

  useEffect(() => {
    // Reset editor state when switching files
    setCode(defaultValue);
    setOutput('');
    setProgramInput('');
    setIsRunning(false);
  }, [fileId, defaultValue]);

  // Setup realtime socket join/leave and listeners + local presence fallback
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    // Join project room
    let displayName: string | undefined;
    try {
      const raw = localStorage.getItem('ccn.user');
      if (raw) displayName = JSON.parse(raw)?.name;
    } catch {}
    socket.emit('join_project', { projectId, name: displayName });

    // Local presence fallback: join and start heartbeat
    presenceJoin(projectId, { name: displayName });
    const stopHeartbeat = presenceStartHeartbeat(projectId);
    const unsubscribePresence = presenceSubscribe(projectId, (snap) => {
      // Only update if server presence isn't overriding; we can still set to ensure UI updates
      setLiveUsers((snap.users || []).map((u) => ({ ...u, color: u.color || colorForUser(u.id) })));
      try {
        window.dispatchEvent(new CustomEvent('ccn:presence', { detail: { projectId, count: snap.count } }));
      } catch {}
    });

    // Ask peers for directory listing so newcomers get files
    socket.emit('request_dir', { projectId });

    const onCodeChange = (payload: CodeChangePayload & { userId?: string }) => {
      if (payload.projectId !== projectId || payload.fileId !== fileId) return;
      if (typeof payload.changes?.content === 'string' && payload.changes.content !== code) {
        setCode(payload.changes.content);
      }
    };

    const onCursorUpdate = (payload: CursorUpdatePayload & { userId?: string }) => {
      if (payload.projectId !== projectId || payload.fileId !== fileId) return;
      const uid = payload.userId || 'unknown';
      const editor = editorRef.current;
      if (!editor) return;
      const model = editor.getModel();
      if (!model) return;

      // Remove previous decorations for this user
      const existing = remoteDecorationsRef.current[uid] || [];
      if (existing.length) {
        editor.deltaDecorations(existing, []);
      }

      const { position, selectionStart, selectionEnd } = payload.cursor || {} as any;
      if (typeof position !== 'number') return;
      const pos = model.getPositionAt(position);
      const start = typeof selectionStart === 'number' ? model.getPositionAt(selectionStart) : pos;
      const end = typeof selectionEnd === 'number' ? model.getPositionAt(selectionEnd) : pos;
      const color = colorForUser(uid);

      const decorations = editor.deltaDecorations([], [
        // Cursor line decoration
        {
          range: {
            startLineNumber: pos.lineNumber,
            startColumn: pos.column,
            endLineNumber: pos.lineNumber,
            endColumn: pos.column,
          },
          options: {
            className: '',
            overviewRuler: {
              color,
              position: 4,
            },
            stickiness: 1,
            beforeContentClassName: '',
            after: {
              content: '\u200b',
              inlineClassNameAffectsLetterSpacing: true,
            },
          },
        },
        // Selection decoration
        {
          range: {
            startLineNumber: start.lineNumber,
            startColumn: start.column,
            endLineNumber: end.lineNumber,
            endColumn: end.column,
          },
          options: {
            className: '',
            isWholeLine: false,
            inlineClassName: '',
            overviewRuler: {
              color,
              position: 4,
            },
            minimap: { color, position: 1 },
            backgroundColor: color + '55',
          } as any,
        },
      ]);
      remoteDecorationsRef.current[uid] = decorations;
    };

    const onPresence = (payload: { users: User[]; count: number }) => {
      // Merge server presence with local snapshot to ensure at least self is shown
      let merged = [...(payload.users || [])];
      try {
        const localRaw = localStorage.getItem('ccn.presence.' + projectId);
        if (localRaw) {
          const store = JSON.parse(localRaw) || {};
          const localUsers: User[] = Object.keys(store).map((id) => ({
            id,
            name: store[id]?.name || `User ${id.slice(0, 4)}`,
            email: store[id]?.email,
            avatar: store[id]?.avatar,
            color: store[id]?.color || colorForUser(id),
            status: store[id]?.status || 'active',
          }));
          const byId = new Map(merged.map((u) => [u.id, u] as const));
          for (const u of localUsers) if (!byId.has(u.id)) merged.push(u);
        }
      } catch {}
      const enhanced = merged.map((u) => ({
        ...u,
        color: u.color || colorForUser(u.id),
        status: (u as any).status || 'active',
      }));
      setLiveUsers(enhanced);
      // Broadcast count so outer layouts (Index.tsx) can show X online
      try {
        window.dispatchEvent(new CustomEvent('ccn:presence', { detail: { projectId, count: enhanced.length } }));
      } catch {}
    };

    const onRequestSync = (payload: { requesterId: string; fileId: string }) => {
      if (payload.fileId !== fileId) return;
      const currentContent = editorRef.current?.getValue?.() ?? code;
      socket.emit('code_snapshot', { projectId, fileId, content: currentContent, requesterId: payload.requesterId });
    };

    const onCodeSnapshot = (payload: { fileId: string; content: string }) => {
      if (payload.fileId !== fileId) return;
      // If our code equals default or empty, adopt snapshot; otherwise ignore to avoid clobbering local edits
      if (!code || code === defaultValue) {
        setCode(payload.content);
        // persist so non-focused tabs/pages reflect latest
        updateFile(projectId, fileId, { content: payload.content });
      }
    };

    const onSavedContent = (payload: { fileId: string; content: string }) => {
      if (payload.fileId !== fileId) return;
      // Authoritative update: overwrite local content to ensure all pages are identical
      setCode(payload.content);
      // Persist authoritative content locally so other parts of the app reflect it
      updateFile(projectId, fileId, { content: payload.content });
    };

    // Respond to directory requests from newcomers
    const onRequestDir = (payload: { requesterId: string; projectId: string }) => {
      if (!payload || payload.projectId !== projectId) return;
      const data = loadProjectData(projectId);
      const files = (data?.files || []).map((f: any) => ({ id: f.id, name: f.name, language: f.language, type: f.type }));
      socket.emit('dir_snapshot', { projectId, files, requesterId: payload.requesterId });
    };

    // Merge incoming directory snapshot into local storage so sidebar can show files
    const onDirSnapshot = (payload: { projectId: string; files: Array<{ id?: string; name: string; language?: string; type?: string }> }) => {
      if (!payload || payload.projectId !== projectId) return;
      const data = loadProjectData(projectId);
      if (!data) return;
      const byId = new Map<string, any>();
      const byName = new Map<string, any>();
      for (const f of data.files) {
        if (f.id) byId.set(f.id, f);
        byName.set(f.name, f);
      }
      let changed = false;
      for (const nf of payload.files || []) {
        const existing = (nf.id && byId.get(nf.id)) || byName.get(nf.name);
        if (!existing) {
          data.files.push({
            id: nf.id || crypto.randomUUID(),
            name: nf.name,
            type: nf.type || 'file',
            language: nf.language || 'javascript',
            content: '',
            modified: new Date().toLocaleString(),
          } as any);
          changed = true;
        }
      }
      if (changed) {
        data.project.fileCount = data.files.length;
        data.project.lastModified = new Date().toLocaleString();
        saveProjectData(data);
        // Notify same-tab listeners
        try { window.dispatchEvent(new CustomEvent('ccn:files-updated', { detail: { projectId } })); } catch {}
      }
    };

    socket.on('code_change', onCodeChange);
    socket.on('cursor_update', onCursorUpdate);
    socket.on('presence', onPresence);
    socket.on('request_sync', onRequestSync);
    socket.on('code_snapshot', onCodeSnapshot);
    socket.on('saved_content', onSavedContent);
    socket.on('request_dir', onRequestDir);
    socket.on('dir_snapshot', onDirSnapshot);

    // Ask peers for initial snapshot
    socket.emit('request_sync', { projectId, fileId });

    return () => {
      socket.off('code_change', onCodeChange);
      socket.off('cursor_update', onCursorUpdate);
      socket.off('presence', onPresence);
      socket.off('request_sync', onRequestSync);
      socket.off('code_snapshot', onCodeSnapshot);
      socket.off('saved_content', onSavedContent);
       socket.off('request_dir', onRequestDir);
       socket.off('dir_snapshot', onDirSnapshot);
      socket.emit('leave_project', { projectId });

      // Leave local presence
      try { presenceLeave(projectId); } catch {}
      try { stopHeartbeat(); } catch {}
      try { unsubscribePresence(); } catch {}
    };
  }, [projectId, fileId, code]);

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;
    
    // Configure Monaco Editor theme
    editor.updateOptions({
      fontSize: 14,
      fontFamily: 'JetBrains Mono, Consolas, Monaco, monospace',
      lineHeight: 20,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      automaticLayout: true,
      formatOnPaste: true,
      formatOnType: true,
    });

    // Cursor updates (emit only; visualization will be added later)
    const model = editor.getModel();
    if (model) {
      editor.onDidChangeCursorSelection((e: any) => {
        const socket = socketRef.current;
        if (!socket) return;
        const pos = e.selection.getPosition();
        const start = e.selection.getStartPosition();
        const end = e.selection.getEndPosition();
        const positionOffset = model.getOffsetAt(pos);
        const selectionStart = model.getOffsetAt(start);
        const selectionEnd = model.getOffsetAt(end);
        const payload: CursorUpdatePayload = {
          projectId,
          fileId,
          cursor: { position: positionOffset, selectionStart, selectionEnd },
        };
        socket.emit('cursor_update', payload);
      });
    }
  };

  const handleCodeChange = (value: string | undefined) => {
    if (value !== undefined) {
      setCode(value);
      // Emit realtime code change (throttled)
      if (codeChangeTimerRef.current) window.clearTimeout(codeChangeTimerRef.current);
      codeChangeTimerRef.current = window.setTimeout(() => {
        const socket = socketRef.current;
        if (socket) {
          const payload: CodeChangePayload = { projectId, fileId, changes: { content: value } };
          socket.emit('code_change', payload);
        }
      }, 120);
    }
  };

  // Auto-save code changes after a short delay
  useEffect(() => {
    if (!projectId || !fileId) return;
    const timer = setTimeout(() => {
      updateFile(projectId, fileId, { content: code });
    }, 600);
    return () => clearTimeout(timer);
  }, [code, projectId, fileId]);

  const ensurePyodide = async () => {
    if (pyodideRef.current) return pyodideRef.current;
    setIsPyLoading(true);
    await new Promise<void>((resolve, reject) => {
      if ((window as any).loadPyodide) return resolve();
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/pyodide.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Pyodide'));
      document.body.appendChild(script);
    });
    const indexURL = 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/';
    const pyodide = await (window as any).loadPyodide({ indexURL });
    pyodideRef.current = pyodide;
    setIsPyLoading(false);
    return pyodide;
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running code...\n');
    try {
      if (language === 'javascript') {
        const logs: string[] = [];
        const originalLog = console.log;
        console.log = (...args: unknown[]) => {
          logs.push(args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' '));
        };
        try {
          const lines = programInput.split(/\r?\n/);
          let cursor = 0;
          const input = () => (cursor < lines.length ? lines[cursor++] : '');
          // Provide a safe print() to avoid invoking window.print()
          const safePrint = (...args: unknown[]) => {
            logs.push(args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' '));
          };
          // eslint-disable-next-line no-new-func
          const fn = new Function('input', 'prompt', 'print', code);
          fn(input, input, safePrint);
        } finally {
          console.log = originalLog;
        }
        setOutput(prev => prev + logs.join('\n'));
      } else if (language === 'python') {
        // Prefer in-browser execution for Python using Pyodide; fallback to backend if it fails
        try {
          const pyodide = await ensurePyodide();
          const lines = programInput.split(/\r?\n/);
          let cursor = 0;
          const jsInput = () => (cursor < lines.length ? lines[cursor++] : '');
          // Expose input function to Python
          pyodide.globals.set('js_input', jsInput);
          const out: string[] = [];
          // Collect characters correctly when Pyodide emits numeric code points
          const collect = (s: unknown) => {
            if (typeof s === 'number') out.push(String.fromCharCode(s));
            else out.push(String(s ?? ''));
          };
          const restoreOut = pyodide.setStdout({ raw: collect });
          const restoreErr = pyodide.setStderr({ raw: collect });
          try {
            const prelude = `import builtins\n\n# Replace input() to read from provided JS lines\nbuiltins.input = lambda prompt=None: js_input()`;
            await pyodide.runPythonAsync(prelude + "\n" + code);
          } finally {
            try { restoreOut(); } catch {}
            try { restoreErr(); } catch {}
          }
          setOutput((prev) => prev + out.join(''));
        } catch (pyErr) {
          // If Pyodide fails (e.g., blocked by CSP/offline), fallback to backend executor (relative first)
          const data = await executeViaBackend({ language, code, stdin: programInput });
          setOutput((prev) => prev + (data.output || ''));
        }
      } else {
        // Delegate to backend executor for multi-language support
        const data = await executeViaBackend({ language, code, stdin: programInput });
        setOutput(prev => prev + (data.output || ''));
      }
    } catch (err) {
      setOutput(prev => prev + `Error: ${(err as Error).message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const stopExecution = () => {
    setIsRunning(false);
    setOutput(prev => prev + '\nExecution stopped by user.\n');
  };

  const saveFile = () => {
    updateFile(projectId, fileId, { content: code });
    // Broadcast authoritative saved content so all peers adopt the same code
    const socket = socketRef.current;
    if (socket) {
      socket.emit('saved_content', { projectId, fileId, content: code });
    }
    setOutput(prev => prev + (prev ? '\n' : '') + 'Saved.');
  };

  const formatCode = async () => {
    // Prefer Monaco formatter
    if (editorRef.current) {
      const action = editorRef.current.getAction('editor.action.formatDocument');
      if (action) await action.run();
    }
    // Fallback formatter for Java (Monaco has limited support)
    if (language === 'java') {
      const src = editorRef.current?.getValue?.() ?? code;
      const pretty = (() => {
        // First, normalize by inserting line breaks after ';' and around '{' and '}'
        const normalized = src
          .replace(/\{/g, '{\n')
          .replace(/\}/g, '\n}\n')
          .replace(/;\s*/g, ';\n')
          .replace(/\n{2,}/g, '\n');
        const lines = normalized.split(/\r?\n/);
        const out: string[] = [];
        let indent = 0;
        const indentUnit = '  ';
        for (let raw of lines) {
          let line = raw.trim();
          if (line.length === 0) { out.push(''); continue; }
          // Reduce indent if line starts with a closing brace
          if (line.startsWith('}')) indent = Math.max(0, indent - 1);
          // Apply indent
          out.push(indentUnit.repeat(indent) + line);
          // Adjust indent for next lines
          const opens = (line.match(/\{/g) || []).length;
          const closes = (line.match(/\}/g) || []).length;
          indent = Math.max(0, indent + opens - closes);
        }
        return out.join('\n');
      })();
      setCode(pretty);
      editorRef.current?.setValue(pretty);
    }
  };

  return (
    <div className="flex flex-col h-full bg-editor-background">
      {/* Editor Header */}
      <div className="flex items-center justify-between p-4 border-b border-editor-border bg-editor-sidebar">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            <span className="font-medium text-foreground">{fileName}</span>
            <Badge variant="outline" className="text-xs">
              {language}
            </Badge>
          </div>
          
          {/* Connected Users (always show count) */}
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <div className="flex -space-x-2">
              {liveUsers.map((u) => (
                <UserAvatar
                  key={u.id}
                  user={{ ...u, color: u.color || colorForUser(u.id) }}
                  size="md"
                  showStatus
                />
              ))}
            </div>
            <span className="text-sm text-muted-foreground">{liveUsers.length} online</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={saveFile}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <Save className="w-4 h-4" />
            Save
          </Button>
          <Button
            onClick={formatCode}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <FileText className="w-4 h-4" />
            Format
          </Button>
          
          {isRunning ? (
            <Button
              onClick={stopExecution}
              variant="destructive"
              size="sm"
              className="gap-2"
            >
              <Square className="w-4 h-4" />
              Stop
            </Button>
          ) : (
            <Button
              onClick={runCode}
              variant="default"
              size="sm"
              className="gap-2 bg-primary hover:bg-primary/90"
            >
              <Play className="w-4 h-4" />
              Run
            </Button>
          )}
        </div>
      </div>

      {/* Editor Content */}
      <div className="flex-1 flex">
        <div className="flex-1">
          <Editor
            height="100%"
            language={language}
            value={code}
            onChange={handleCodeChange}
            onMount={handleEditorDidMount}
            theme={monacoTheme}
            options={{
              fontSize: 14,
              fontFamily: 'JetBrains Mono, Consolas, Monaco, monospace',
              lineHeight: 20,
              minimap: { enabled: true },
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              automaticLayout: true,
              bracketPairColorization: { enabled: true },
              guides: {
                bracketPairs: true,
                indentation: true,
              },
            }}
          />
        </div>

        {/* Program I/O Panel */}
        <Card className="w-96 m-4 flex flex-col bg-editor-panel border-editor-border">
          <div className="p-3 border-b border-editor-border">
            <h3 className="font-medium text-foreground">Program I/O</h3>
          </div>
          <div className="p-3 space-y-3 border-b border-editor-border">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Standard Input</div>
              <Textarea
                placeholder="Type input here... Each line is one input() / input() call"
                value={programInput}
                onChange={(e) => setProgramInput(e.target.value)}
                className="bg-editor-background border-editor-border min-h-[96px]"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setProgramInput('')}>Clear Input</Button>
              <Button variant="outline" size="sm" onClick={() => setOutput('')}>Clear Output</Button>
            </div>
          </div>
          <div className="flex-1 p-3 overflow-auto">
            <div className="text-xs text-muted-foreground mb-1">Standard Output</div>
            <pre className="text-sm text-muted-foreground font-mono whitespace-pre-wrap">
              {output || 'Ready to run code...'}
            </pre>
          </div>
          {isRunning && (
            <div className="p-3 border-t border-editor-border">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                Executing...
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default CodeEditor;