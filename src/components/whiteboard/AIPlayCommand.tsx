import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Send, Sparkles, Loader2, X, Wand2, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { cn } from '@/lib/utils';

interface Player {
  id: string;
  name: string;
  jersey_number: number;
  last_name?: string;
}

interface PlayDesignResult {
  rulesAnswer?: string;
  playName?: string;
  playType?: 'offense' | 'defense';
  description?: string;
  positions?: {
    position: string;
    x: number;
    y: number;
    playerId?: string;
    playerName?: string;
    jerseyNumber?: number;
  }[];
  routes?: {
    player: string;
    routeType: string;
    flipX?: boolean;
  }[];
  formationName?: string;
  notes?: string;
}

interface AIPlayCommandProps {
  availablePlayers: Player[];
  onPlayDesigned: (result: PlayDesignResult) => void;
  isExpanded?: boolean;
  onExpandChange?: (expanded: boolean) => void;
}

const EXAMPLE_COMMANDS = [
  "Can we run a wishbone with 4 RBs?",
  "Double reverse with Bia at QB",
  "What formations are legal?",
  "Design an I-formation goal line play",
  "Trips right, all go routes",
];

export function AIPlayCommand({ 
  availablePlayers, 
  onPlayDesigned,
  isExpanded = false,
  onExpandChange,
}: AIPlayCommandProps) {
  const [command, setCommand] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expanded, setExpanded] = useState(isExpanded);
  const [rulesAnswer, setRulesAnswer] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setExpanded(isExpanded);
  }, [isExpanded]);

  const handleExpand = (exp: boolean) => {
    setExpanded(exp);
    onExpandChange?.(exp);
  };

  const handleSubmit = async () => {
    if (!command.trim()) {
      toast.error('Enter a play command');
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await invokeAi('design-play', 'AI play design', {
        body: {
          command: command.trim(),
          availablePlayers: availablePlayers.map(p => ({
            id: p.id,
            name: p.name,
            jersey_number: p.jersey_number,
            last_name: p.last_name,
          })),
        },
      });

      if (error) throw error;

      if (data.error) {
        toast.error(data.error);
        return;
      }

      // Handle rules answer
      if (data.rulesAnswer) {
        setRulesAnswer(data.rulesAnswer);
      } else {
        setRulesAnswer(null);
      }

      // Handle play design
      if (data.positions && data.positions.length > 0) {
        toast.success(data.playName ? `Play designed: ${data.playName}` : 'Play loaded!');
        onPlayDesigned(data);
      } else if (data.rulesAnswer) {
        toast.success('Rules answer ready!');
      }
      
      setCommand('');
      // Keep expanded if there's a rules answer to show
      if (!data.rulesAnswer) {
        handleExpand(false);
      }
    } catch (err) {
      if (notifyAiBlocked(err)) return;
      console.error('Play design error:', err);
      toast.error('Failed to process. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'Escape') {
      handleExpand(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setCommand(example);
    textareaRef.current?.focus();
  };

  if (!expanded) {
    return (
      <Button
        variant="outline"
        className="w-full gap-2 h-12 border-primary/30 hover:border-primary hover:bg-primary/5"
        onClick={() => handleExpand(true)}
      >
        <Wand2 className="w-5 h-5 text-primary" />
        <span className="font-medium">AI Play Designer</span>
        <Badge variant="secondary" className="ml-auto text-[10px]">
          Voice + Text
        </Badge>
      </Button>
    );
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="p-3 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="font-medium text-sm">AI Play Designer</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => handleExpand(false)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Input */}
        <div className="relative">
          <Textarea
            ref={textareaRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder='Try: "Using aggressive lineup, design a play with Bia at QB throwing a post route to Luna..."'
            className="min-h-[80px] pr-24 resize-none text-sm"
            disabled={isLoading}
            autoFocus
          />
          <div className="absolute right-2 bottom-2 flex gap-1">
            <Button
              size="icon"
              onClick={handleSubmit}
              disabled={isLoading || !command.trim()}
              className="h-8 w-8"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Rules Answer Display */}
        {rulesAnswer && (
          <div className="bg-muted/50 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                Rules Answer
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-5 px-1 text-[10px]"
                onClick={() => setRulesAnswer(null)}
              >
                Dismiss
              </Button>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{rulesAnswer}</p>
          </div>
        )}

        {/* Example commands */}
        <div className="space-y-1">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Ask rules or design plays:</p>
          <div className="flex flex-wrap gap-1">
            {EXAMPLE_COMMANDS.map((ex, i) => (
              <Badge
                key={i}
                variant="outline"
                className="text-[10px] cursor-pointer hover:bg-primary/10 transition-colors"
                onClick={() => handleExampleClick(ex)}
              >
                {ex}
              </Badge>
            ))}
          </div>
        </div>

        {/* Tip */}
        <p className="text-[10px] text-muted-foreground">
          ⌘+Enter to send • Ask rules questions OR design plays
        </p>
      </CardContent>
    </Card>
  );
}
