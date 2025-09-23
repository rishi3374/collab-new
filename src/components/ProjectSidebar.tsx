import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  FolderOpen,
  FileText,
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Download,
  Settings,
  Users,
  Lock,
  Globe
} from 'lucide-react';
import type { FileItem, Project } from '@/types';
import { addFile, deleteFile, clearProjectFiles } from '@/lib/storage';

export interface ProjectSidebarProps {
  currentProject: Project;
  files: FileItem[];
  onFileSelect: (file: FileItem) => void;
  selectedFile?: FileItem;
  onFilesChanged?: () => void;
}

const ProjectSidebar: React.FC<ProjectSidebarProps> = ({ 
  currentProject, 
  files, 
  onFileSelect, 
  selectedFile,
  onFilesChanged,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateFileOpen, setIsCreateFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Cross-tab and custom refresh when files update (e.g., dir_snapshot from peers)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      if (e.key === 'ccn.projects' || e.key === `ccn.project.${currentProject.id}`) {
        onFilesChanged?.();
      }
    };
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent).detail as { projectId?: string } | undefined;
      if (detail?.projectId === currentProject.id) {
        onFilesChanged?.();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('ccn:files-updated' as any, onCustom as any);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('ccn:files-updated' as any, onCustom as any);
    };
  }, [currentProject.id, onFilesChanged]);

  const filteredFiles = files.filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isAllSelected = filteredFiles.length > 0 && filteredFiles.every(f => selectedIds.has(f.id));

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (isAllSelected) {
        filteredFiles.forEach(f => next.delete(f.id));
      } else {
        filteredFiles.forEach(f => next.add(f.id));
      }
      return next;
    });
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    const ok = window.confirm(`Delete ${selectedIds.size} selected file(s)?`);
    if (!ok) return;
    Array.from(selectedIds).forEach(id => deleteFile(currentProject.id, id));
    setSelectedIds(new Set());
    onFilesChanged?.();
  };

  const handleCreateFile = () => {
    if (!newFileName.trim()) return;
    const ext = newFileName.split('.').pop() || '';
    const langMap: Record<string, string> = {
      js: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', java: 'java', cpp: 'cpp', c: 'cpp'
    };
    const language = langMap[ext.toLowerCase()] || 'javascript';
    const starterByLang: Record<string, string> = {
      javascript: "// New JavaScript file\nconsole.log('Hello, JS');\n",
      typescript: "// New TypeScript file\nconst msg: string = 'Hello, TS';\nconsole.log(msg);\n",
      python: "# New Python file\nprint('Hello, Python')\n",
      cpp: "#include <iostream>\nint main(){ std::cout << \"Hello, C++\\n\"; }\n",
      java: "class Main { public static void main(String[] a){ System.out.println(\"Hello, Java\"); } }\n",
    };
    const starter = starterByLang[language] || '';
    addFile(currentProject.id, {
      name: newFileName,
      type: 'file',
      language,
      content: starter,
    });
    setIsCreateFileOpen(false);
    setNewFileName('');
    onFilesChanged?.();
  };

  const getFileIcon = (file: FileItem) => {
    if (file.type === 'folder') {
      return <FolderOpen className="w-4 h-4 text-primary" />;
    }
    return <FileText className="w-4 h-4 text-muted-foreground" />;
  };

  const getLanguageBadge = (language: string) => {
    const colors: Record<string, string> = {
      javascript: 'bg-yellow-500/10 text-yellow-400',
      typescript: 'bg-blue-500/10 text-blue-400',
      python: 'bg-green-500/10 text-green-400',
      cpp: 'bg-purple-500/10 text-purple-400',
      java: 'bg-red-500/10 text-red-400',
    };
    
    return (
      <Badge 
        variant="outline" 
        className={`text-xs ${colors[language] || 'bg-gray-500/10 text-gray-400'}`}
      >
        {language}
      </Badge>
    );
  };

  return (
    <div className="w-80 bg-editor-sidebar border-r border-editor-border flex flex-col">
      {/* Project Header */}
      <div className="p-4 border-b border-editor-border">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-foreground truncate">
              {currentProject.name}
            </h2>
            {currentProject.isPublic ? (
              <Globe className="w-4 h-4 text-primary" />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <Settings className="w-4 h-4 mr-2" />
                Project Settings
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Users className="w-4 h-4 mr-2" />
                Manage Access
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Download className="w-4 h-4 mr-2" />
                Export Project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        
        <p className="text-sm text-muted-foreground mb-3">
          {currentProject.description}
        </p>
        
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {currentProject.collaborators}
          </div>
          <span>•</span>
          <span>Modified {currentProject.lastModified}</span>
        </div>
      </div>

      {/* File Operations */}
      <div className="p-4 border-b border-editor-border space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-editor-panel border-editor-border"
          />
        </div>
        
        <Dialog open={isCreateFileOpen} onOpenChange={setIsCreateFileOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full gap-2">
              <Plus className="w-4 h-4" />
              New File
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New File</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Input
                placeholder="filename.js"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateFileOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateFile} disabled={!newFileName}>
                  Create
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={isAllSelected}
              onCheckedChange={toggleSelectAll}
              aria-label="Select all"
            />
            <span className="text-muted-foreground">Select All</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={selectedIds.size === 0}
              onClick={deleteSelected}
            >
              Delete Selected ({selectedIds.size})
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              clearProjectFiles(currentProject.id);
              onFilesChanged?.();
            }}
          >
            Delete All Files
          </Button>
        </div>
      </div>

      {/* File Explorer */}
      <div className="flex-1 overflow-auto">
        <div className="p-2">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className={`
                flex items-center justify-between p-2 rounded-lg cursor-pointer 
                hover:bg-editor-hover transition-colors
                ${selectedFile?.id === file.id ? 'bg-editor-active' : ''}
              `}
              onClick={() => onFileSelect(file)}
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Checkbox
                  checked={selectedIds.has(file.id)}
                  onCheckedChange={() => toggleSelect(file.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${file.name}`}
                />
                {getFileIcon(file)}
                <span className="text-sm truncate text-foreground">
                  {file.name}
                </span>
                {file.language && getLanguageBadge(file.language)}
              </div>
              
              {/* Quick delete button */}
              <Button
                variant="ghost"
                size="sm"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation();
                  const ok = window.confirm(`Delete file \"${file.name}\"?`);
                  if (!ok) return;
                  deleteFile(currentProject.id, file.id);
                  onFilesChanged?.();
                }}
                title="Delete file"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreHorizontal className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>
                    <Edit className="w-4 h-4 mr-2" />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={(e) => {
                    e.stopPropagation();
                    deleteFile(currentProject.id, file.id);
                    onFilesChanged?.();
                  }}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ProjectSidebar;