import { useState } from 'react';
import { Button } from '@/components/ui/button';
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

interface FileItem {
  id: string;
  name: string;
  type: 'file' | 'folder';
  language?: string;
  size?: string;
  modified?: string;
  children?: FileItem[];
}

interface Project {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  collaborators: number;
  lastModified: string;
}

interface ProjectSidebarProps {
  currentProject: Project;
  files: FileItem[];
  onFileSelect: (file: FileItem) => void;
  selectedFile?: FileItem;
}

export default function ProjectSidebar({ 
  currentProject, 
  files, 
  onFileSelect, 
  selectedFile 
}: ProjectSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateFileOpen, setIsCreateFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const filteredFiles = files.filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateFile = () => {
    // In real implementation, this would create file via Supabase
    console.log('Creating file:', newFileName);
    setIsCreateFileOpen(false);
    setNewFileName('');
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
                {getFileIcon(file)}
                <span className="text-sm truncate text-foreground">
                  {file.name}
                </span>
                {file.language && getLanguageBadge(file.language)}
              </div>
              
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
                  <DropdownMenuItem className="text-destructive">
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