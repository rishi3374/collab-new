import { useState } from 'react';
import ProjectDashboard from '@/components/ProjectDashboard';
import ProjectSidebar from '@/components/ProjectSidebar';
import CodeEditor from '@/components/CodeEditor';

interface Project {
  id: string;
  name: string;
  description: string;
  language: string;
  isPublic: boolean;
  collaborators: number;
  lastModified: string;
  fileCount: number;
  isStarred: boolean;
}

interface FileItem {
  id: string;
  name: string;
  type: 'file' | 'folder';
  language?: string;
  size?: string;
  modified?: string;
  children?: FileItem[];
}

interface User {
  id: string;
  name: string;
  color: string;
  cursor?: number;
}

const Index = () => {
  const [currentView, setCurrentView] = useState<'dashboard' | 'editor'>('dashboard');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);

  // Mock data for demo
  const mockFiles: FileItem[] = [
    {
      id: '1',
      name: 'index.js',
      type: 'file',
      language: 'javascript',
      size: '2.1 KB',
      modified: '2 hours ago'
    },
    {
      id: '2',
      name: 'components',
      type: 'folder',
      children: [
        {
          id: '3',
          name: 'App.tsx',
          type: 'file',
          language: 'typescript',
          size: '1.5 KB',
          modified: '1 hour ago'
        },
        {
          id: '4',
          name: 'Button.tsx',
          type: 'file',
          language: 'typescript',
          size: '890 B',
          modified: '3 hours ago'
        }
      ]
    },
    {
      id: '5',
      name: 'utils.py',
      type: 'file',
      language: 'python',
      size: '3.2 KB',
      modified: '1 day ago'
    }
  ];

  const mockUsers: User[] = [
    { id: '1', name: 'Alice Johnson', color: '#3B82F6' },
    { id: '2', name: 'Bob Smith', color: '#8B5CF6' },
    { id: '3', name: 'Carol Davis', color: '#10B981' }
  ];

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setCurrentView('editor');
    // Auto-select first file
    if (mockFiles.length > 0) {
      setSelectedFile(mockFiles[0]);
    }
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

  if (currentView === 'dashboard') {
    return <ProjectDashboard onProjectSelect={handleProjectSelect} />;
  }

  return (
    <div className="h-screen flex bg-editor-background">
      {selectedProject && (
        <ProjectSidebar
          currentProject={selectedProject}
          files={mockFiles}
          onFileSelect={handleFileSelect}
          selectedFile={selectedFile}
        />
      )}
      
      <div className="flex-1">
        {selectedFile ? (
          <CodeEditor
            fileName={selectedFile.name}
            language={selectedFile.language || 'javascript'}
            defaultValue={getDefaultCode(selectedFile)}
            users={mockUsers}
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
  );
};

export default Index;
