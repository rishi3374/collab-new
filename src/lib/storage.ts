import { FileItem, Project, ProjectData } from '@/types';

const STORAGE_KEYS = {
  projects: 'ccn.projects',
  projectDataPrefix: 'ccn.project.', // ccn.project.<id>
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ================= Backend integration helpers =================
// Prefer same-origin relative calls; fallback to explicit backend base to support local dev without proxy
const getApiUrl = (path: string) => {
  // Try relative first (works with Vite dev proxy and production rewrites)
  if (path.startsWith('/')) return path;
  return '/' + path;
};

async function backendCreateFile(projectId: string, f: FileItem) {
  await fetch(getApiUrl(`api/projects/${encodeURIComponent(projectId)}/files`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: f.name, language: f.language, content: f.content }),
    credentials: 'include',
  });
}

async function backendUpdateFile(f: FileItem) {
  if (!f?.id) return;
  await fetch(getApiUrl(`api/files/${encodeURIComponent(f.id)}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: f.name, language: f.language, content: f.content }),
    credentials: 'include',
  });
}

async function backendDeleteFile(fileId: string) {
  await fetch(getApiUrl(`api/files/${encodeURIComponent(fileId)}`), {
    method: 'DELETE',
    credentials: 'include',
  });
}

async function syncProjectFilesFromBackend(projectId: string) {
  try {
    const resp = await fetch(getApiUrl(`api/projects/${encodeURIComponent(projectId)}/files`), {
      credentials: 'include',
    });
    if (!resp.ok) return;
    const files = await resp.json();
    // Normalize to FileItem[]
    const mapped: FileItem[] = (files || []).map((r: any) => ({
      id: r.id,
      name: r.name,
      type: 'file',
      language: r.language || 'javascript',
      content: r.content || '',
      modified: new Date(r.updatedAt || Date.now()).toLocaleString(),
    }));
    upsertFiles(projectId, mapped);
  } catch {}
}

 

export function listProjects(): Project[] {
  return safeParse<Project[]>(localStorage.getItem(STORAGE_KEYS.projects), []);
}

function saveProjects(projects: Project[]): void {
  localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
}

function emitFilesUpdated(projectId: string) {
  try {
    window.dispatchEvent(new CustomEvent('ccn:files-updated', { detail: { projectId } }));
  } catch {}
}

export function loadProjectData(projectId: string): ProjectData | null {
  const raw = localStorage.getItem(`${STORAGE_KEYS.projectDataPrefix}${projectId}`);
  const cached = safeParse<ProjectData | null>(raw, null);
  // Background sync from backend to ensure cross-device persistence
  try { void syncProjectFilesFromBackend(projectId); } catch {}
  return cached;
}

export function saveProjectData(data: ProjectData): void {
  localStorage.setItem(
    `${STORAGE_KEYS.projectDataPrefix}${data.project.id}`,
    JSON.stringify(data)
  );
}

export function createProject(input: (Omit<Project, 'id' | 'lastModified' | 'fileCount' | 'collaborators' | 'isStarred'> & Partial<Pick<Project, 'isStarred'>>)): ProjectData {
  const id = crypto.randomUUID();
  const now = new Date().toLocaleString();
  const project: Project = {
    id,
    name: input.name,
    description: input.description,
    language: input.language,
    isPublic: input.isPublic,
    collaborators: 1,
    lastModified: now,
    fileCount: 0,
    isStarred: Boolean(input.isStarred),
  };

  const data: ProjectData = { project, files: [] };
  const projects = listProjects();
  projects.unshift(project);
  saveProjects(projects);
  saveProjectData(data);
  return data;
}

export function updateProjectMeta(project: Project): void {
  const projects = listProjects();
  const idx = projects.findIndex(p => p.id === project.id);
  if (idx >= 0) {
    projects[idx] = project;
    saveProjects(projects);
  }
}

export function deleteProject(projectId: string): void {
  const projects = listProjects().filter(p => p.id !== projectId);
  saveProjects(projects);
  localStorage.removeItem(`${STORAGE_KEYS.projectDataPrefix}${projectId}`);
}

export function addFile(projectId: string, file: Omit<FileItem, 'id' | 'modified' | 'size'>): FileItem | null {
  const data = loadProjectData(projectId);
  if (!data) return null;
  const newFile: FileItem = {
    id: crypto.randomUUID(),
    name: file.name,
    type: file.type,
    language: file.language,
    content: file.content ?? '',
    children: file.children,
    modified: new Date().toLocaleString(),
  };
  data.files.push(newFile);
  data.project.fileCount = data.files.length;
  data.project.lastModified = new Date().toLocaleString();
  saveProjectData(data);
  updateProjectMeta(data.project);
  emitFilesUpdated(projectId);
  // Persist to backend (fire & forget)
  try { void backendCreateFile(projectId, newFile); } catch {}
  return newFile;
}

export function updateFile(projectId: string, fileId: string, changes: Partial<FileItem>): FileItem | null {
  const data = loadProjectData(projectId);
  if (!data) return null;
  const idx = data.files.findIndex(f => f.id === fileId);
  if (idx < 0) return null;
  const merged: FileItem = { ...data.files[idx], ...changes, modified: new Date().toLocaleString() };
  data.files[idx] = merged;
  data.project.lastModified = new Date().toLocaleString();
  saveProjectData(data);
  updateProjectMeta(data.project);
  emitFilesUpdated(projectId);
  // Persist to backend (fire & forget)
  try { void backendUpdateFile(merged); } catch {}
  return merged;
}

export function deleteFile(projectId: string, fileId: string): boolean {
  const data = loadProjectData(projectId);
  if (!data) return false;
  const before = data.files.length;
  data.files = data.files.filter(f => f.id !== fileId);
  const changed = data.files.length !== before;
  if (changed) {
    data.project.fileCount = data.files.length;
    data.project.lastModified = new Date().toLocaleString();
    saveProjectData(data);
    updateProjectMeta(data.project);
    emitFilesUpdated(projectId);
    try { void backendDeleteFile(fileId); } catch {}
  }
  return changed;
}

export function clearProjectFiles(projectId: string): boolean {
  const data = loadProjectData(projectId);
  if (!data) return false;
  const hadFiles = data.files.length > 0;
  const ids = data.files.map(f => f.id);
  data.files = [];
  data.project.fileCount = 0;
  data.project.lastModified = new Date().toLocaleString();
  saveProjectData(data);
  updateProjectMeta(data.project);
  emitFilesUpdated(projectId);
  // Best-effort backend cleanup
  try { ids.forEach(id => void backendDeleteFile(id)); } catch {}
  return hadFiles;
}

export function clearAllProjectFiles(): { projectsAffected: number; filesRemoved: number } {
  const projects = listProjects();
  let projectsAffected = 0;
  let filesRemoved = 0;
  for (const p of projects) {
    const data = loadProjectData(p.id);
    if (!data) continue;
    if (data.files.length > 0) {
      filesRemoved += data.files.length;
      data.files = [];
      data.project.fileCount = 0;
      data.project.lastModified = new Date().toLocaleString();
      saveProjectData(data);
      updateProjectMeta(data.project);
      projectsAffected++;
    }
  }
  return { projectsAffected, filesRemoved };
}

export function upsertFiles(projectId: string, incoming: FileItem[]): void {
  const data = loadProjectData(projectId);
  if (!data || !Array.isArray(incoming) || incoming.length === 0) return;
  const byId = new Map<string, FileItem>();
  const byName = new Map<string, FileItem>();
  for (const f of data.files) {
    if (f.id) byId.set(f.id, f);
    byName.set(f.name, f);
  }
  let changed = false;
  for (const nf of incoming) {
    const existing = (nf.id && byId.get(nf.id)) || byName.get(nf.name);
    if (existing) {
      const merged: FileItem = { ...existing, ...nf, modified: new Date().toLocaleString() };
      // Update maps
      if (merged.id) byId.set(merged.id, merged);
      byName.set(merged.name, merged);
      changed = true;
    } else {
      const add: FileItem = {
        id: nf.id || crypto.randomUUID(),
        name: nf.name,
        type: nf.type || 'file',
        language: nf.language,
        content: nf.content ?? '',
        children: nf.children,
        modified: new Date().toLocaleString(),
      };
      if (add.id) byId.set(add.id, add);
      byName.set(add.name, add);
      changed = true;
    }
  }
  if (changed) {
    // Rebuild unique list preferring id uniqueness
    const unique = new Map<string, FileItem>();
    for (const v of byName.values()) unique.set(v.id, v);
    data.files = Array.from(unique.values());
    data.project.fileCount = data.files.length;
    data.project.lastModified = new Date().toLocaleString();
    saveProjectData(data);
    updateProjectMeta(data.project);
    emitFilesUpdated(projectId);
  }
}

export function addSampleFiles(projectId: string): FileItem[] | null {
  const data = loadProjectData(projectId);
  if (!data) return null;
  const now = new Date().toLocaleString();
  const samples: Array<Pick<FileItem, 'name' | 'type' | 'language' | 'content'>> = [
    { name: 'app.js', type: 'file', language: 'javascript', content: "// JavaScript sample\nconsole.log('Hello, JavaScript');\n" },
    { name: 'main.ts', type: 'file', language: 'typescript', content: "// TypeScript sample\nconst message: string = 'Hello, TypeScript';\nconsole.log(message);\n" },
    { name: 'main.py', type: 'file', language: 'python', content: "# Python sample\nprint('Hello, Python')\n" },
    { name: 'Main.java', type: 'file', language: 'java', content: "class Main { public static void main(String[] a){ System.out.println(\"Hello, Java\"); } }\n" },
    { name: 'main.cpp', type: 'file', language: 'cpp', content: "#include <iostream>\nint main(){ std::cout << \"Hello, C++\\n\"; }\n" },
    { name: 'main.go', type: 'file', language: 'go', content: "package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Hello, Go\") }\n" },
    { name: 'index.php', type: 'file', language: 'php', content: "<?php echo 'Hello, PHP\\n'; ?>\n" },
    { name: 'main.rb', type: 'file', language: 'ruby', content: "# Ruby sample\nputs 'Hello, Ruby'\n" },
    { name: 'main.rs', type: 'file', language: 'rust', content: "fn main(){ println!(\"Hello, Rust\"); }\n" },
    { name: 'README.md', type: 'file', language: 'markdown', content: "# Sample Files\n\nThis project includes basic starter files across multiple languages.\n" },
  ];

  const created: FileItem[] = samples.map(s => ({
    id: crypto.randomUUID(),
    name: s.name,
    type: s.type,
    language: s.language,
    content: s.content,
    modified: now,
  }));

  data.files.push(...created);
  data.project.fileCount = data.files.length;
  data.project.lastModified = new Date().toLocaleString();
  saveProjectData(data);
  updateProjectMeta(data.project);
  return created;
}

export function addRandomFiles(projectId: string, count: number = 5): FileItem[] | null {
  const data = loadProjectData(projectId);
  if (!data) return null;
  const now = new Date().toLocaleString();
  const templates: Record<string, { exts: string[]; content: string[] }> = {
    javascript: {
      exts: ['js', 'mjs'],
      content: [
        "// JS random\nconsole.log('Random JS ' + Math.floor(Math.random()*1000));\n",
        "function sum(a,b){return a+b;}\nconsole.log(sum(2,3));\n",
      ],
    },
    typescript: {
      exts: ['ts'],
      content: [
        "// TS random\nconst n: number = 42;\nconsole.log('TS', n);\n",
        "type User = { id: string; name: string };\nconst u: User = { id: '1', name: 'Ada' };\nconsole.log(u);\n",
      ],
    },
    python: {
      exts: ['py'],
      content: [
        "# Py random\nimport random\nprint('Py', random.randint(1,999))\n",
        "a,b=1,2\nprint(a+b)\n",
      ],
    },
    java: {
      exts: ['java'],
      content: [
        "class Main{ public static void main(String[] a){ System.out.println(\"Hi Java\"); } }\n",
      ],
    },
    cpp: {
      exts: ['cpp'],
      content: [
        "#include <iostream>\nint main(){ std::cout<<\"Hi C++\\n\"; }\n",
      ],
    },
    go: {
      exts: ['go'],
      content: [
        "package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Hi Go\") }\n",
      ],
    },
    php: {
      exts: ['php'],
      content: [
        "<?php echo 'Hi PHP\\n'; ?>\n",
      ],
    },
    ruby: {
      exts: ['rb'],
      content: [
        "puts 'Hi Ruby'\n",
      ],
    },
    rust: {
      exts: ['rs'],
      content: [
        "fn main(){ println!(\"Hi Rust\"); }\n",
      ],
    },
    markdown: {
      exts: ['md'],
      content: [
        "# Notes\n\nRandom note file.\n",
      ],
    },
  };

  const langs = Object.keys(templates);
  const created: FileItem[] = [];
  for (let i = 0; i < count; i++) {
    const lang = langs[Math.floor(Math.random() * langs.length)];
    const tpl = templates[lang];
    const ext = tpl.exts[Math.floor(Math.random() * tpl.exts.length)];
    const content = tpl.content[Math.floor(Math.random() * tpl.content.length)];
    const name = `file_${Date.now()}_${Math.floor(Math.random()*10000)}.${ext}`;
    const f: FileItem = {
      id: crypto.randomUUID(),
      name,
      type: 'file',
      language: lang,
      content,
      
      modified: now,
    };
    data.files.push(f);
    created.push(f);
  }

  data.project.fileCount = data.files.length;
  data.project.lastModified = new Date().toLocaleString();
  saveProjectData(data);
  updateProjectMeta(data.project);
  return created;
}

export function exportProject(projectId: string): string | null {
  const data = loadProjectData(projectId);
  return data ? JSON.stringify(data, null, 2) : null;
}

export function importProject(json: string): ProjectData | null {
  try {
    const data = JSON.parse(json) as ProjectData;
    if (!data?.project?.id) return null;
    saveProjectData(data);
    const projects = listProjects();
    const idx = projects.findIndex(p => p.id === data.project.id);
    if (idx >= 0) projects[idx] = data.project; else projects.unshift(data.project);
    saveProjects(projects);
    return data;
  } catch {
    return null;
  }
}

export function seedDemoData(): void {
  if (listProjects().length > 0) return;
  const langs = ['javascript','typescript','python','cpp','java','go','php','ruby','rust'];
  const templates: Record<string, { name: string; content: string }> = {
    javascript: { name: 'app.js', content: "console.log('Hello JS Seed');\n" },
    typescript: { name: 'main.ts', content: "const msg: string = 'Hello TS Seed';\nconsole.log(msg);\n" },
    python: { name: 'main.py', content: "print('Hello Python Seed')\n" },
    cpp: { name: 'main.cpp', content: "#include <iostream>\nint main(){ std::cout<<\"Hello C++ Seed\\n\"; }\n" },
    java: { name: 'Main.java', content: "class Main{ public static void main(String[] a){ System.out.println(\"Hello Java Seed\"); } }\n" },
    go: { name: 'main.go', content: "package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Hello Go Seed\") }\n" },
    php: { name: 'index.php', content: "<?php echo 'Hello PHP Seed\\n'; ?>\n" },
    ruby: { name: 'main.rb', content: "puts 'Hello Ruby Seed'\n" },
    rust: { name: 'main.rs', content: "fn main(){ println!(\"Hello Rust Seed\"); }\n" },
  };

  const adjectives = ['Agile','Swift','Bright','Quantum','Neon','Nimbus','Aurora','Nova','Echo','Vertex','Sonic','Nimbus','Delta','Omega','Atlas','Orion'];
  const nouns = ['Editor','Engine','Lab','Workbench','Playground','Studio','Sandbox','Forge','Workspace','Suite'];

  const total = 36; // ~30-40 projects
  for (let i = 0; i < total; i++) {
    const lang = langs[i % langs.length];
    const adj = adjectives[i % adjectives.length];
    const noun = nouns[i % nouns.length];
    const name = `${adj} ${noun} ${i + 1}`;
    const description = `Demo project ${i + 1} showcasing ${lang.toUpperCase()} code.`;
    const isPublic = i % 2 === 0;
    const created = createProject({
      name,
      description,
      language: lang,
      isPublic,
      isStarred: i % 3 === 0,
    });
    const tpl = templates[lang];
    addFile(created.project.id, { name: tpl.name, type: 'file', language: lang, content: tpl.content });
    // Add a second file occasionally
    if (i % 4 === 0) {
      addFile(created.project.id, { name: `readme_${i + 1}.md`, type: 'file', language: 'markdown', content: `# ${name}\n${description}\n` });
    }
  }
}


