export interface Project {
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

export type FileKind = 'file' | 'folder';

export interface FileItem {
  id: string;
  name: string;
  type: FileKind;
  language?: string;
  size?: string;
  modified?: string;
  children?: FileItem[];
  content?: string;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  avatar?: string; // URL to avatar image
  color: string;
  cursor?: number;
  status?: 'active' | 'idle' | 'away' | 'offline';
  lastSeen?: string;
}

export interface CollaboratorPresence {
  user: User;
  joinedAt: string;
  lastActivity: string;
}

export interface ProjectData {
  project: Project;
  files: FileItem[];
}