import { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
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

interface User {
  id: string;
  name: string;
  color: string;
  cursor?: number;
}

interface CodeEditorProps {
  fileName: string;
  language: string;
  defaultValue: string;
  users: User[];
}

export default function CodeEditor({ fileName, language, defaultValue, users }: CodeEditorProps) {
  const [code, setCode] = useState(defaultValue);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState('');
  const editorRef = useRef<any>(null);

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;
    
    // Configure Monaco Editor theme
    editor.updateOptions({
      theme: 'vs-dark',
      fontSize: 14,
      fontFamily: 'JetBrains Mono, Consolas, Monaco, monospace',
      lineHeight: 20,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      automaticLayout: true,
    });
  };

  const handleCodeChange = (value: string | undefined) => {
    if (value !== undefined) {
      setCode(value);
      // In real implementation, this would sync with other users via Supabase
    }
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running code...\n');
    
    // Simulate code execution
    setTimeout(() => {
      setOutput(prev => prev + `Code executed successfully!\nLanguage: ${language}\nOutput: Hello, World!\n`);
      setIsRunning(false);
    }, 2000);
  };

  const stopExecution = () => {
    setIsRunning(false);
    setOutput(prev => prev + '\nExecution stopped by user.\n');
  };

  const saveFile = () => {
    // In real implementation, this would save to Supabase
    console.log('Saving file:', fileName, code);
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
          
          {/* Connected Users */}
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <div className="flex -space-x-2">
              {users.map((user, index) => (
                <div
                  key={user.id}
                  className="w-8 h-8 rounded-full border-2 border-background flex items-center justify-center text-xs font-medium"
                  style={{ backgroundColor: user.color }}
                  title={user.name}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              {users.length} online
            </span>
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
            theme="vs-dark"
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

        {/* Console Output */}
        <Card className="w-80 m-4 flex flex-col bg-editor-panel border-editor-border">
          <div className="p-3 border-b border-editor-border">
            <h3 className="font-medium text-foreground">Console Output</h3>
          </div>
          <div className="flex-1 p-3 overflow-auto">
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