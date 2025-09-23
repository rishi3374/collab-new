import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus,
  Search,
  Clock,
  Users,
  Code,
  Globe,
  Lock,
  Star,
  GitBranch,
  Calendar,
  MoreHorizontal,
  FilePlus,
  Trash2
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { listProjects, createProject, seedDemoData, addFile as addFileToProject, addSampleFiles, clearProjectFiles, deleteProject, addRandomFiles, clearAllProjectFiles } from '@/lib/storage';
import { getSocket } from '@/lib/realtime';
import { getSnapshot as getLocalPresenceSnapshot, subscribe as subscribeLocalPresence } from '@/lib/presence';
import { UserAvatar } from './UserAvatar';
import type { Project, User } from '@/types';

// Types moved to shared `types.ts`

interface ProjectDashboardProps {
  onProjectSelect: (project: Project) => void;
}

export default function ProjectDashboard({ onProjectSelect }: ProjectDashboardProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newProject, setNewProject] = useState({
    name: '',
    description: '',
    language: 'javascript',
    isPublic: false
  });

  const [projects, setProjects] = useState<Project[]>([]);
  const [isAddFileOpen, setIsAddFileOpen] = useState(false);
  const [targetProjectId, setTargetProjectId] = useState<string | null>(null);
  const [newFileName, setNewFileName] = useState('');
  const [presence, setPresence] = useState<Record<string, { users: User[]; count: number }>>({});

  useEffect(() => {
    // Seed demo data if empty
    seedDemoData();
    setProjects(listProjects());
  }, []);

  // Dashboard presence peek (no join): poll every 5s and on mount
  useEffect(() => {
    const socket = getSocket();
    const onPresencePeek = (payload: { projectId: string; users: User[]; count: number }) => {
      // Enhance users with default values if missing
      const enhancedUsers = payload.users.map(user => ({
        ...user,
        color: user.color || `hsl(${Math.floor(Math.random() * 360)} 70% 60%)`,
        status: user.status || 'active' as const,
      }));
      setPresence(prev => ({ ...prev, [payload.projectId]: { users: enhancedUsers, count: payload.count } }));
    };
    socket.on('presence_peek', onPresencePeek);

    const requestAll = () => {
      // Ask backend (if available)
      projects.forEach((p) => socket.emit('peek_presence', { projectId: p.id }));
      // Also merge local presence fallback for each project
      projects.forEach((p) => {
        try {
          const snap = getLocalPresenceSnapshot(p.id);
          if (!snap) return;
          const enhancedUsers = (snap.users || []).map(user => ({
            ...user,
            color: user.color || `hsl(${Math.floor(Math.random() * 360)} 70% 60%)`,
            status: (user as any).status || 'active' as const,
          }));
          setPresence(prev => ({ ...prev, [p.id]: { users: enhancedUsers, count: snap.count } }));
        } catch {}
      });
    };
    requestAll();
    const timer = window.setInterval(requestAll, 5000);

    // Live local presence subscriptions per project for instant updates
    const unsubscribers: Array<() => void> = [];
    projects.forEach((p) => {
      try {
        const unsub = subscribeLocalPresence(p.id, (snap) => {
          const enhancedUsers = (snap.users || []).map(user => ({
            ...user,
            color: user.color || `hsl(${Math.floor(Math.random() * 360)} 70% 60%)`,
            status: (user as any).status || 'active' as const,
          }));
          setPresence(prev => ({ ...prev, [p.id]: { users: enhancedUsers, count: snap.count } }));
        });
        unsubscribers.push(unsub);
      } catch {}
    });
    return () => {
      socket.off('presence_peek', onPresencePeek);
      window.clearInterval(timer);
      unsubscribers.forEach(u => { try { u(); } catch {} });
    };
  }, [projects]);

  // Cross-tab updates: reflect fileCount/lastModified changes after saves in other tabs
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (!e.key) return;
      if (e.key === 'ccn.projects' || e.key.startsWith('ccn.project.')) {
        setProjects(listProjects());
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  const filteredProjects = projects.filter(project =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateProject = () => {
    const created = createProject({
      name: newProject.name,
      description: newProject.description,
      language: newProject.language,
      isPublic: newProject.isPublic,
      isStarred: false,
    });
    setProjects(prev => [created.project, ...prev]);
    toast({
      title: 'Project created successfully!',
      description: `${created.project.name} is ready for collaboration.`,
    });
    setIsCreateModalOpen(false);
    setNewProject({ name: '', description: '', language: 'javascript', isPublic: false });
    onProjectSelect(created.project);
  };

  const openAddFileModal = (projectId: string) => {
    setTargetProjectId(projectId);
    setNewFileName('');
    setIsAddFileOpen(true);
  };

  const handleAddFile = () => {
    if (!targetProjectId || !newFileName.trim()) return;
    const ext = newFileName.split('.').pop() || '';
    const langMap: Record<string, string> = {
      js: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', java: 'java', cpp: 'cpp', c: 'cpp', go: 'go', php: 'php', rb: 'ruby', rs: 'rust', md: 'markdown'
    };
    const language = langMap[ext.toLowerCase()] || 'javascript';
    const starterByLang: Record<string, string> = {
      javascript: "// New JavaScript file\nconsole.log('Hello, JS');\n",
      typescript: "// New TypeScript file\nconst msg: string = 'Hello, TS';\nconsole.log(msg);\n",
      python: "# New Python file\nprint('Hello, Python')\n",
      cpp: "#include <iostream>\nint main(){ std::cout << \"Hello, C++\\n\"; }\n",
      java: "class Main { public static void main(String[] a){ System.out.println(\"Hello, Java\"); } }\n",
      go: "package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Hello, Go\") }\n",
      php: "<?php echo 'Hello, PHP\\n'; ?>\n",
      ruby: "# New Ruby file\nputs 'Hello, Ruby'\n",
      rust: "fn main(){ println!(\"Hello, Rust\"); }\n",
      markdown: "# New Document\n\nStart writing...\n",
    };
    const starter = starterByLang[language] || '';
    addFileToProject(targetProjectId, { name: newFileName, type: 'file', language, content: starter });
    setIsAddFileOpen(false);
    setNewFileName('');
    setTargetProjectId(null);
    setProjects(listProjects());
    toast({ title: 'File added', description: `${newFileName} was added to the project.` });
  };

  const handleAddSamples = (projectId: string) => {
    addSampleFiles(projectId);
    setProjects(listProjects());
    toast({ title: 'Sample files added', description: 'Basic files across languages were added.' });
  };

  const handleDeleteAllFiles = (projectId: string) => {
    clearProjectFiles(projectId);
    setProjects(listProjects());
    toast({ title: 'All files deleted', description: 'The project is now empty.' });
  };

  const handleDeleteProject = (projectId: string) => {
    deleteProject(projectId);
    setProjects(listProjects());
    toast({ title: 'Project deleted', description: 'The project was removed from your dashboard.' });
  };

  const handleAddRandomFiles = (projectId: string) => {
    addRandomFiles(projectId, 5);
    setProjects(listProjects());
    toast({ title: 'Random files added', description: 'Generated 5 random files with code.' });
  };

  const handleCreateRandomProject = () => {
    const created = createProject({
      name: 'Random Code Demo',
      description: 'Random demo files to explore the editor and features',
      language: 'javascript',
      isPublic: true,
      isStarred: false,
    });
    // Add a mix of random files
    addRandomFiles(created.project.id, 8);
    setProjects(listProjects());
    toast({ title: 'Demo project created', description: 'Added 8 random code files.' });
    onProjectSelect(created.project);
  };

  const getLanguageColor = (language: string) => {
    const colors: Record<string, string> = {
      javascript: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
      typescript: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      python: 'bg-green-500/10 text-green-400 border-green-500/20',
      cpp: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      java: 'bg-red-500/10 text-red-400 border-red-500/20',
    };
    return colors[language] || 'bg-gray-500/10 text-gray-400 border-gray-500/20';
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Code Collaborator
            </h1>
            <p className="text-muted-foreground">
              Build, share, and collaborate on code in real-time
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleCreateRandomProject} className="gap-2">
              <FilePlus className="w-4 h-4" />
              New Random Project
            </Button>
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary hover:bg-primary/90">
                <Plus className="w-4 h-4" />
                New Project
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create New Project</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Project Name</label>
                  <Input
                    placeholder="My Awesome Project"
                    value={newProject.name}
                    onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">Description</label>
                  <Textarea
                    placeholder="Describe your project..."
                    value={newProject.description}
                    onChange={(e) => setNewProject(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">Primary Language</label>
                  <Select 
                    value={newProject.language} 
                    onValueChange={(value) => setNewProject(prev => ({ ...prev, language: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="javascript">JavaScript</SelectItem>
                      <SelectItem value="typescript">TypeScript</SelectItem>
                      <SelectItem value="python">Python</SelectItem>
                      <SelectItem value="cpp">C++</SelectItem>
                      <SelectItem value="java">Java</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateProject} disabled={!newProject.name}>
                    Create Project
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {/* Search + Global Actions */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <Card 
              key={project.id} 
              className="cursor-pointer hover:shadow-lg transition-all border-editor-border bg-card hover:bg-card/80"
              onClick={() => onProjectSelect(project)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg mb-1 flex items-center gap-2">
                      {project.name}
                      {project.isStarred && (
                        <Star className="w-4 h-4 text-yellow-400 fill-current" />
                      )}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {project.description}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {project.isPublic ? (
                      <Globe className="w-4 h-4 text-primary" />
                    ) : (
                      <Lock className="w-4 h-4 text-muted-foreground" />
                    )}
                    {/* Presence preview: avatars + count (always show count) */}
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()} title="Live collaborators">
                      <div className="flex -space-x-2">
                        {(presence[project.id]?.users || []).slice(0, 3).map((user) => (
                          <UserAvatar
                            key={user.id}
                            user={user}
                            size="sm"
                            showStatus={true}
                            className="border-card"
                          />
                        ))}
                        {(presence[project.id]?.users || []).length > 3 && (
                          <div className="w-6 h-6 rounded-full border-2 border-card flex items-center justify-center text-[10px] font-medium bg-muted text-muted-foreground">
                            +{(presence[project.id]?.users || []).length - 3}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">{presence[project.id]?.count ?? 0} online</span>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openAddFileModal(project.id); }}>
                          <FilePlus className="w-4 h-4 mr-2" />
                          Add File…
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleAddSamples(project.id); }}>
                          <FilePlus className="w-4 h-4 mr-2" />
                          Add Sample Files
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleAddRandomFiles(project.id); }}>
                          <FilePlus className="w-4 h-4 mr-2" />
                          Add Random Files
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); handleDeleteAllFiles(project.id); }}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete All Files
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); handleDeleteProject(project.id); }}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete Project
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="pt-0">
                <div className="flex items-center justify-between mb-3">
                  <Badge className={getLanguageColor(project.language)}>
                    {project.language}
                  </Badge>
                  
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Code className="w-3 h-3" />
                      {project.fileCount}
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {project.collaborators}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {project.lastModified}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredProjects.length === 0 && (
          <div className="text-center py-12">
            <Code className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">
              No projects found
            </h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery ? 'Try adjusting your search query.' : 'Create your first project to get started.'}
            </p>
            {!searchQuery && (
              <Button onClick={() => setIsCreateModalOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Create Project
              </Button>
            )}
          </div>
        )}

        {/* Add File Modal */}
        <Dialog open={isAddFileOpen} onOpenChange={setIsAddFileOpen}>
          <DialogContent className="max-w-md" onPointerDownOutside={(e) => { /* keep default closing */ }}>
            <DialogHeader>
              <DialogTitle>Add File to Project</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Input
                placeholder="filename.js"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAddFileOpen(false)}>Cancel</Button>
                <Button onClick={handleAddFile} disabled={!newFileName}>Add File</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}