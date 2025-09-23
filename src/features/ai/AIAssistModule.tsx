import { useRef, useState } from 'react';
import { AIAssistService } from './AIAssistService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function AIAssistModule({
  projectId,
  language,
  getEditor,
}: {
  projectId: string;
  language: string;
  getEditor: () => any;
}) {
  const [enabled, setEnabled] = useState(true);
  const [issues, setIssues] = useState<string[]>([]);
  const svcRef = useRef(new AIAssistService());

  const getCode = () => getEditor()?.getValue?.() ?? '';

  const runReview = async () => {
    if (!enabled) return;
    const { issues } = await svcRef.current.review(language, getCode());
    setIssues(issues);
  };

  const generateDocs = async () => {
    const editor = getEditor();
    const selection = editor?.getModel?.()?.getValueInRange(editor.getSelection());
    const { docs } = await svcRef.current.docs(language, getCode(), selection);
    if (docs) await navigator.clipboard.writeText(docs);
  };

  return (
    <div className="flex items-center gap-2">
      <Badge variant="outline">{enabled ? 'AI: On' : 'AI: Off'}</Badge>
      <Button size="sm" variant="outline" onClick={() => setEnabled(v => !v)}>Toggle AI</Button>
      <Button size="sm" onClick={runReview}>AI Review</Button>
      <Button size="sm" onClick={generateDocs}>AI Docs</Button>
      {issues.length > 0 && (
        <div className="ml-2 text-xs text-muted-foreground">{issues.length} issue(s) detected</div>
      )}
    </div>
  );
}
