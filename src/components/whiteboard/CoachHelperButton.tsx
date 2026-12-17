import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Send, HelpCircle, Book, Users, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePlayers } from '@/hooks/usePlayers';
import { ALL_RULE_SECTIONS, searchRules } from '@/data/rulesReference';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { MARIN_HEAT_SLUG } from '@/lib/contentVisibility/registry';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// Quick answers database
const QUICK_ANSWERS: Record<string, string> = {
  'rush line': 'The rusher must start 7 yards from the line of scrimmage.',
  'no run zone': 'No running plays allowed within 5 yards of either end zone.',
  'first down': 'First down is achieved by crossing midfield or the goal line.',
  'flag pull': 'A legal flag pull ends the play. Must pull the flag, not push/tackle the player.',
  'snap': 'The ball must be snapped between the center\'s legs.',
  'motion': 'Only one player may be in motion at the snap, and must be moving parallel or backward.',
  'overtime': 'Each team gets one possession from the 5-yard line. No running plays.',
  'timeout': 'Each team gets 1 timeout per half (30 seconds each).',
  'penalty': 'Most penalties are 5 yards. Pass interference is a spot foul.',
  'substitution': 'Free substitution is allowed between plays.',
};

export function CoachHelperButton() {
  const { isVisible } = useContentVisibility();
  const marinRulesShown = isVisible('league_rules', MARIN_HEAT_SLUG);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [showQuickTopics, setShowQuickTopics] = useState(true);
  const { players } = usePlayers();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Process user question
  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setShowQuickTopics(false);

    // Generate response
    const response = generateResponse(input.toLowerCase());
    
    setTimeout(() => {
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    }, 300);

    setInput('');
  };

  // Generate response based on query
  const generateResponse = (query: string): string => {
    // Check quick answers first
    for (const [key, answer] of Object.entries(QUICK_ANSWERS)) {
      if (query.includes(key)) {
        return answer;
      }
    }

    // Player lookups
    if (query.includes('who') && (query.includes('fastest') || query.includes('speed'))) {
      const fastest = players.reduce((best, p) => {
        const speed = p.attributes?.speed || 0;
        return speed > (best?.attributes?.speed || 0) ? p : best;
      }, players[0]);
      return fastest ? `${fastest.name} (#${fastest.jersey_number}) has the highest speed rating.` : 'No player data available.';
    }

    if (query.includes('who') && query.includes('catch')) {
      const best = players.reduce((prev, p) => {
        const catching = p.attributes?.catching || 0;
        return catching > (prev?.attributes?.catching || 0) ? p : prev;
      }, players[0]);
      return best ? `${best.name} (#${best.jersey_number}) has the best catching rating.` : 'No player data available.';
    }

    // Player by name or number
    const numberMatch = query.match(/#?(\d+)/);
    if (numberMatch) {
      const num = parseInt(numberMatch[1]);
      const player = players.find(p => p.jersey_number === num);
      if (player) {
        return `#${player.jersey_number} ${player.name} - Speed: ${player.attributes?.speed || '?'}, Catching: ${player.attributes?.catching || '?'}, Defense: ${player.attributes?.defense || '?'}`;
      }
    }

    // Check rules reference
    const matchedRules = marinRulesShown ? searchRules(query) : [];
    if (matchedRules.length > 0) {
      const top3 = matchedRules.slice(0, 3);
      return top3.map(r => `• ${r.term}: ${r.definition}`).join('\n');
    }

    return "I'm not sure about that. Try asking about rules, player stats, or specific player numbers.";
  };

  // Quick topic buttons
  const quickTopics = [
    { label: 'Rush Line', query: 'rush line' },
    { label: 'No Run Zone', query: 'no run zone' },
    { label: 'First Down', query: 'first down' },
    { label: 'Fastest Player', query: 'who is fastest' },
    { label: 'Best Catcher', query: 'who can catch' },
    { label: 'Penalties', query: 'penalty' },
  ];

  return (
    <div data-hide-when-maximized className="fixed bottom-4 right-4 z-50">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            size="lg"
            className="h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary/90"
          >
            <HelpCircle className="w-7 h-7" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-full sm:w-96 p-0 flex flex-col">
          <SheetHeader className="p-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5" />
              Coach Helper
            </SheetTitle>
          </SheetHeader>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="space-y-4">
              {showQuickTopics && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Quick topics:</p>
                  <div className="flex flex-wrap gap-2">
                    {quickTopics.map(topic => (
                      <Button
                        key={topic.label}
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setInput(topic.query);
                          handleSend();
                        }}
                      >
                        {topic.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={cn(
                    "p-3 rounded-lg max-w-[85%]",
                    msg.role === 'user'
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))}
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-4 border-t flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask about rules, players..."
              className="flex-1"
            />
            <Button size="icon" onClick={handleSend}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
