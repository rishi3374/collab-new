import { useEffect, useState } from 'react';
import ProjectDashboard from '@/components/ProjectDashboard';
import ProjectSidebar from '@/components/ProjectSidebar';
import CodeEditor from '@/components/CodeEditor';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import type { ProjectSidebarProps } from '@/components/ProjectSidebar';
import type { CodeEditorProps } from '@/components/CodeEditor';
import { loadProjectData, listProjects, importProject } from '@/lib/storage';
import { Input } from '@/components/ui/input';
import type { Project, FileItem } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import AuthPage from '@/components/auth/AuthPage';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

// Types moved to shared `types.ts`

const Index = () => {
  const [currentView, setCurrentView] = useState<'dashboard' | 'editor'>('dashboard');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const { user, logout } = useAuth();
  const [joinCode, setJoinCode] = useState('');
  const [presenceCount, setPresenceCount] = useState<number>(0);

  useEffect(() => {
    if (!selectedProject) return;
    const data = loadProjectData(selectedProject.id);
    setFiles(data?.files ?? []);
    // Default selection: first file; may be overridden by URL param below
    setSelectedFile(data?.files?.[0] ?? null);
  }, [selectedProject]);

  // Handle invite link: /?project=<id>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pid = params.get('project');
    if (pid) {
      let proj = listProjects().find(p => p.id === pid);
      if (!proj) {
        // Create a minimal local project entry so the editor can open and realtime can sync content
        const data = importProject(JSON.stringify({
          project: {
            id: pid,
            name: `Session ${pid.slice(0, 6)}`,
            description: 'Joined via code',
            language: 'javascript',
            isPublic: true,
            collaborators: 1,
            lastModified: new Date().toLocaleString(),
            fileCount: 0,
            isStarred: false,
          },
          files: [],
        }));
        proj = data?.project || null as any;
      }
      if (proj) {
        setSelectedProject(proj);
        setCurrentView('editor');
      }
    }
  }, []);

  // If URL contains a file param, select that file when project & files are ready
  useEffect(() => {
    if (!selectedProject || files.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const fid = params.get('file');
    if (!fid) return;
    // Try by id first, then by name
    const byId = files.find(f => f.id === fid);
    const byName = files.find(f => f.name === fid);
    const target = byId || byName || null;
    if (target) setSelectedFile(target);
  }, [selectedProject, files]);

  // Listen for presence count updates from CodeEditor
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { projectId?: string; count?: number };
      if (!detail) return;
      if (detail.projectId && selectedProject && detail.projectId === selectedProject.id) {
        setPresenceCount(detail.count ?? 0);
      }
    };
    window.addEventListener('ccn:presence' as any, handler as any);
    return () => window.removeEventListener('ccn:presence' as any, handler as any);
  }, [selectedProject]);

  // Use realtime presence only; no mock users

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setCurrentView('editor');
  };

  const handleFileSelect = (file: FileItem) => {
    setSelectedFile(file);
  };

  const getDefaultCode = (file: FileItem | null) => {
    if (!file) return '';
    
    const codeExamples: Record<string, string> = {
      javascript: `// Welcome to Code Collaborator!
// This is a real-time collaborative code editor

function greet(name) {
  console.log(\`Hello, \${name}! Welcome to collaborative coding.\`);
}

// Try editing this code - other users will see your changes in real-time
greet("World");

// Features available:
// - Real-time collaboration
// - Syntax highlighting
// - Code execution
// - Project management
// - File explorer`,
      
      typescript: `// TypeScript Example
interface User {
  id: string;
  name: string;
  email: string;
}

class ProjectManager {
  private users: User[] = [];
  
  addUser(user: User): void {
    this.users.push(user);
    console.log(\`User \${user.name} added to project\`);
  }
  
  getUsers(): User[] {
    return this.users;
  }
}

const manager = new ProjectManager();
manager.addUser({
  id: "1",
  name: "John Doe", 
  email: "john@example.com"
});`,
      
      python: `# Python Example - Data Analysis
import pandas as pd
import numpy as np

def analyze_data(data):
    """Analyze dataset and return insights"""
    print("Analyzing data...")
    
    # Basic statistics
    stats = {
        'mean': np.mean(data),
        'median': np.median(data),
        'std': np.std(data)
    }
    
    return stats

# Sample data
sample_data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
results = analyze_data(sample_data)
print(f"Analysis results: {results}")

# This code can be executed in real-time!`
    };
    
    return codeExamples[file.language || 'javascript'] || '// Start coding here...';
  };

  if (!user) {
    return <AuthPage />;
  }
  if (currentView === 'dashboard') {
    return (
      <div className="h-screen flex flex-col bg-editor-background">
        <div className="p-2 border-b border-editor-border bg-editor-sidebar flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <form className="flex items-center gap-2" onSubmit={(e) => {
              e.preventDefault();
              const code = joinCode.trim();
              if (!code) return;
              const params = new URLSearchParams(window.location.search);
              params.set('project', code);
              const url = `${window.location.pathname}?${params.toString()}`;
              window.history.replaceState({}, '', url);
              // Trigger same logic as link handler
              let proj = listProjects().find(p => p.id === code);
              if (!proj) {
                const data = importProject(JSON.stringify({
                  project: {
                    id: code,
                    name: `Session ${code.slice(0, 6)}`,
                    description: 'Joined via code',
                    language: 'javascript',
                    isPublic: true,
                    collaborators: 1,
                    lastModified: new Date().toLocaleString(),
                    fileCount: 0,
                    isStarred: false,
                  },
                  files: [],
                }));
                proj = data?.project || null as any;
              }
              if (proj) {
                setSelectedProject(proj);
                setCurrentView('editor');
              }
            }}>
              <Input
                placeholder="Enter invite code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                className="w-56 h-8"
              />
              <Button type="submit" size="sm" variant="outline">Join</Button>
            </form>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {currentView === 'editor' && selectedProject && (
              <div className="text-xs px-2 py-1 rounded-md border border-editor-border bg-editor-panel text-muted-foreground" title="Live collaborators">
                {presenceCount} online
              </div>
            )}
            <div className="text-sm text-foreground">{user.name}</div>
            <div className="text-xs text-muted-foreground">{user.email}</div>
            <Button variant="outline" size="sm" onClick={logout}>Logout</Button>
          </div>
        </div>
        <div className="flex-1">
          <ProjectDashboard onProjectSelect={handleProjectSelect} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-editor-background">
      <div className="p-2 border-b border-editor-border bg-editor-sidebar flex items-center gap-2 justify-between">
        <div className="flex items-center gap-2">
        {currentView === 'editor' && (
          <Button variant="ghost" size="sm" className="gap-2" onClick={() => {
            setCurrentView('dashboard');
            setSelectedProject(null);
            setSelectedFile(null);
          }}>
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>
        )}
        </div>
        {currentView === 'editor' && selectedProject && (
          <div className="flex items-center gap-2 pr-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const url = new URL(window.location.href);
                url.searchParams.set('project', selectedProject.id);
                if (selectedFile?.id) url.searchParams.set('file', selectedFile.id);
                await navigator.clipboard.writeText(url.toString());
              }}
            >
              Copy Invite Link
            </Button>
            <ThemeToggle />
            <div className="text-xs px-2 py-1 rounded-md border border-editor-border bg-editor-panel text-muted-foreground" title="Live collaborators">
              {presenceCount} online
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-1">
      {selectedProject && (
        <ProjectSidebar
          currentProject={selectedProject}
          files={files}
          onFileSelect={handleFileSelect}
          selectedFile={selectedFile}
          onFilesChanged={() => {
            if (!selectedProject) return;
            const data = loadProjectData(selectedProject.id);
            setFiles(data?.files ?? []);
          }}
        />
      )}
      
      <div className="flex-1">
        {selectedFile ? (
          <CodeEditor
            projectId={selectedProject.id}
            fileId={selectedFile.id}
            fileName={selectedFile.name}
            language={selectedFile.language || 'javascript'}
            defaultValue={(selectedFile.content && selectedFile.content.length > 0) ? selectedFile.content : getDefaultCode(selectedFile)}
            users={[]}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h2 className="text-xl font-medium text-foreground mb-2">
                Select a file to start coding
              </h2>
              <p className="text-muted-foreground">
                Choose a file from the sidebar to begin collaborative editing
              </p>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};

export default Index;
