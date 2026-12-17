import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { 
  Package, Printer, FileText, Users, Camera, PlayCircle, 
  BookOpen, ClipboardList, Award, Download, Settings, ChevronRight
} from 'lucide-react';

interface Player {
  id: string;
  name: string;
  lastName?: string;
  jerseyNumber: number;
  position?: string;
}

interface PackageBuilderProps {
  players: Player[];
  teamName?: string;
  onExport?: (packageData: PackageData) => void;
}

interface PackageData {
  type: string;
  title: string;
  sections: string[];
  players: string[];
  includePhotos: boolean;
  includePlaybook: boolean;
  customNotes: string;
}

const PACKAGE_TYPES = [
  { 
    id: 'practice', 
    name: 'Practice Package', 
    icon: ClipboardList,
    description: 'Attendance, drills, notes grid',
    sections: ['attendance', 'drills', 'notes', 'player_grid']
  },
  { 
    id: 'pregame', 
    name: 'Pre-Game Package', 
    icon: PlayCircle,
    description: 'Lineup, plays, opponent info',
    sections: ['lineup', 'plays', 'opponent', 'warmup']
  },
  { 
    id: 'postgame', 
    name: 'Post-Game Package', 
    icon: Award,
    description: 'Stats, highlights, MVP voting',
    sections: ['stats', 'highlights', 'mvp', 'notes']
  },
  { 
    id: 'postseason', 
    name: 'Post-Season Package', 
    icon: Award,
    description: 'Season stats, awards, memories',
    sections: ['season_stats', 'awards', 'photos', 'letter']
  },
  { 
    id: 'athlete', 
    name: 'Athlete Package', 
    icon: Users,
    description: 'Individual player packet',
    sections: ['profile', 'stats', 'skills', 'goals']
  },
  { 
    id: 'coach_head', 
    name: 'Head Coach Package', 
    icon: FileText,
    description: 'Full team management packet',
    sections: ['roster', 'playbook', 'schedule', 'contacts', 'budget']
  },
  { 
    id: 'coach_assistant', 
    name: 'Assistant Coach Package', 
    icon: FileText,
    description: 'Drills and lineup info',
    sections: ['roster', 'drills', 'lineup', 'notes']
  },
  { 
    id: 'coach_sub', 
    name: 'Substitute Coach Package', 
    icon: FileText,
    description: 'Essential info for subs',
    sections: ['roster_basic', 'rules', 'contacts', 'emergency']
  },
  { 
    id: 'photos', 
    name: 'Photos & Videos Only', 
    icon: Camera,
    description: 'Media collection',
    sections: ['team_photo', 'action_shots', 'videos']
  },
  { 
    id: 'playbook_full', 
    name: 'Full Playbook', 
    icon: BookOpen,
    description: 'Complete offense & defense',
    sections: ['formations', 'plays_offense', 'plays_defense', 'special']
  },
  { 
    id: 'playbook_offense', 
    name: 'Offense Playbook', 
    icon: BookOpen,
    description: 'Offensive plays only',
    sections: ['formations_offense', 'plays_offense']
  },
  { 
    id: 'playbook_defense', 
    name: 'Defense Playbook', 
    icon: BookOpen,
    description: 'Defensive schemes only',
    sections: ['formations_defense', 'plays_defense']
  },
  { 
    id: 'rules', 
    name: 'Rules Package', 
    icon: BookOpen,
    description: 'League rules & guidelines',
    sections: ['rules', 'field_diagram', 'penalties', 'faq']
  },
];

const SECTION_LABELS: Record<string, string> = {
  attendance: 'Attendance Sheet',
  drills: 'Drill Plan',
  notes: 'Coach Notes',
  player_grid: 'Player Grid (Name/Number/Position)',
  lineup: 'Starting Lineup',
  plays: 'Play Cards',
  opponent: 'Opponent Scouting',
  warmup: 'Warmup Routine',
  stats: 'Game Stats',
  highlights: 'Highlight Plays',
  mvp: 'MVP Voting',
  season_stats: 'Season Statistics',
  awards: 'Awards & Recognition',
  photos: 'Photo Gallery',
  letter: 'Coach Letter',
  profile: 'Player Profile',
  skills: 'Skills Assessment',
  goals: 'Goals & KPIs',
  roster: 'Full Roster',
  roster_basic: 'Basic Roster',
  playbook: 'Playbook Summary',
  schedule: 'Season Schedule',
  contacts: 'Contact List',
  budget: 'Budget & Expenses',
  emergency: 'Emergency Info',
  rules: 'League Rules',
  team_photo: 'Team Photo',
  action_shots: 'Action Shots',
  videos: 'Video Links',
  formations: 'All Formations',
  formations_offense: 'Offensive Formations',
  formations_defense: 'Defensive Formations',
  plays_offense: 'Offensive Plays',
  plays_defense: 'Defensive Plays',
  special: 'Special Teams',
  field_diagram: 'Field Diagram',
  penalties: 'Penalty Guide',
  faq: 'FAQ',
};

export function PackageBuilder({ players, teamName = 'Team', onExport }: PackageBuilderProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [selectedType, setSelectedType] = useState<string>('practice');
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [packageTitle, setPackageTitle] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [includePhotos, setIncludePhotos] = useState(false);
  const [includePlaybook, setIncludePlaybook] = useState(false);

  const currentPackage = PACKAGE_TYPES.find(p => p.id === selectedType);

  // Initialize sections when type changes
  const handleTypeChange = (typeId: string) => {
    setSelectedType(typeId);
    const pkg = PACKAGE_TYPES.find(p => p.id === typeId);
    setSelectedSections(pkg?.sections || []);
    setPackageTitle(`${teamName} - ${pkg?.name || 'Package'}`);
  };

  // Toggle section
  const toggleSection = (section: string) => {
    setSelectedSections(prev =>
      prev.includes(section)
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  // Toggle player
  const togglePlayer = (playerId: string) => {
    setSelectedPlayers(prev =>
      prev.includes(playerId)
        ? prev.filter(id => id !== playerId)
        : [...prev, playerId]
    );
  };

  // Generate printable content
  const generatePackage = useCallback(() => {
    const packageData: PackageData = {
      type: selectedType,
      title: packageTitle,
      sections: selectedSections,
      players: selectedPlayers.length > 0 ? selectedPlayers : players.map(p => p.id),
      includePhotos,
      includePlaybook,
      customNotes,
    };

    // Create print window
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Please allow popups to print');
      return;
    }

    const selectedPlayerData = players.filter(p => 
      selectedPlayers.length === 0 || selectedPlayers.includes(p.id)
    );

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${packageTitle}</title>
        <style>
          @page { size: letter; margin: 0.5in; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 1rem; margin-bottom: 1rem; }
          .header h1 { margin: 0; font-size: 1.5rem; }
          .header p { margin: 0.25rem 0 0; color: #666; font-size: 0.875rem; }
          .branding { font-size: 0.75rem; color: #999; margin-top: 0.5rem; }
          .section { margin-bottom: 1.5rem; page-break-inside: avoid; }
          .section-title { font-size: 1rem; font-weight: bold; border-bottom: 1px solid #ccc; padding-bottom: 0.25rem; margin-bottom: 0.5rem; }
          table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
          th, td { border: 1px solid #ddd; padding: 0.5rem; text-align: left; }
          th { background: #f5f5f5; font-weight: 600; }
          .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; }
          .grid-item { border: 1px solid #ddd; padding: 1rem; text-align: center; min-height: 60px; }
          .notes-area { border: 1px solid #ddd; min-height: 150px; padding: 0.5rem; }
          .checkbox { display: inline-block; width: 14px; height: 14px; border: 1px solid #333; margin-right: 0.5rem; vertical-align: middle; }
          .footer { margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #ccc; text-align: center; font-size: 0.75rem; color: #999; }
          @media print {
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${packageTitle}</h1>
          <p>${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          <div class="branding">CoachCompass powered by engineware.ai</div>
        </div>

        ${selectedSections.includes('attendance') || selectedSections.includes('player_grid') || selectedSections.includes('roster') || selectedSections.includes('roster_basic') ? `
        <div class="section">
          <div class="section-title">Roster / Attendance</div>
          <table>
            <thead>
              <tr>
                <th style="width: 30px;"><span class="checkbox"></span></th>
                <th>#</th>
                <th>Name</th>
                <th>Position</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${selectedPlayerData.map(p => `
                <tr>
                  <td><span class="checkbox"></span></td>
                  <td>${p.jerseyNumber}</td>
                  <td>${p.name} ${p.lastName || ''}</td>
                  <td>${p.position || ''}</td>
                  <td style="min-width: 150px;"></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ` : ''}

        ${selectedSections.includes('lineup') ? `
        <div class="section">
          <div class="section-title">Starting Lineup</div>
          <div class="grid">
            <div class="grid-item"><strong>QB</strong><br/>__________</div>
            <div class="grid-item"><strong>C</strong><br/>__________</div>
            <div class="grid-item"><strong>RB</strong><br/>__________</div>
            <div class="grid-item"><strong>WR1</strong><br/>__________</div>
            <div class="grid-item"><strong>WR2</strong><br/>__________</div>
          </div>
        </div>
        ` : ''}

        ${selectedSections.includes('drills') ? `
        <div class="section">
          <div class="section-title">Practice Drills</div>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Drill</th>
                <th>Duration</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${[1,2,3,4,5].map(i => `
                <tr>
                  <td style="width: 80px;"></td>
                  <td></td>
                  <td style="width: 80px;"></td>
                  <td></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ` : ''}

        ${selectedSections.includes('stats') ? `
        <div class="section">
          <div class="section-title">Game Statistics</div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>TD</th>
                <th>Catches</th>
                <th>Flag Pulls</th>
                <th>INTs</th>
                <th>Big Plays</th>
              </tr>
            </thead>
            <tbody>
              ${selectedPlayerData.map(p => `
                <tr>
                  <td>${p.jerseyNumber}</td>
                  <td>${p.name}</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ` : ''}

        ${selectedSections.includes('notes') ? `
        <div class="section">
          <div class="section-title">Notes</div>
          <div class="notes-area">${customNotes || ''}</div>
        </div>
        ` : ''}

        ${selectedSections.includes('mvp') ? `
        <div class="section">
          <div class="section-title">MVP Voting</div>
          <p><strong>Offensive MVP:</strong> _________________________</p>
          <p><strong>Defensive MVP:</strong> _________________________</p>
          <p><strong>Hustle Award:</strong> _________________________</p>
        </div>
        ` : ''}

        <div class="footer">
          <p>Generated by CoachCompass • ${new Date().toLocaleString()}</p>
          <p>powered by engineware.ai</p>
        </div>

        <script>window.print();</script>
      </body>
      </html>
    `);

    printWindow.document.close();
    toast.success('Package generated!');
    
    if (onExport) {
      onExport(packageData);
    }
  }, [selectedType, packageTitle, selectedSections, selectedPlayers, players, includePhotos, includePlaybook, customNotes, onExport]);

  return (
    <>
      <Button 
        variant="outline" 
        className="gap-2"
        onClick={() => {
          setShowDialog(true);
          handleTypeChange('practice');
        }}
      >
        <Package className="w-4 h-4" />
        Package Builder
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5" />
              Package Builder
            </DialogTitle>
            <DialogDescription>
              Create printable packages for practice, games, coaches, and more
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden grid grid-cols-[200px_1fr] gap-4">
            {/* Package Type List */}
            <ScrollArea className="h-[400px] border rounded-lg">
              <div className="p-2 space-y-1">
                {PACKAGE_TYPES.map(pkg => (
                  <button
                    key={pkg.id}
                    onClick={() => handleTypeChange(pkg.id)}
                    className={`w-full text-left p-2 rounded-lg transition-colors ${
                      selectedType === pkg.id 
                        ? 'bg-primary text-primary-foreground' 
                        : 'hover:bg-muted'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <pkg.icon className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{pkg.name}</p>
                        <p className={`text-[10px] truncate ${
                          selectedType === pkg.id ? 'text-primary-foreground/70' : 'text-muted-foreground'
                        }`}>
                          {pkg.description}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>

            {/* Configuration */}
            <div className="space-y-4 overflow-y-auto pr-2">
              {/* Title */}
              <div className="space-y-2">
                <Label>Package Title</Label>
                <Input 
                  value={packageTitle}
                  onChange={(e) => setPackageTitle(e.target.value)}
                  placeholder="Enter title..."
                />
              </div>

              {/* Sections */}
              <div className="space-y-2">
                <Label>Include Sections</Label>
                <div className="border rounded-lg p-3 space-y-2 max-h-[150px] overflow-y-auto">
                  {currentPackage?.sections.map(section => (
                    <label key={section} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={selectedSections.includes(section)}
                        onCheckedChange={() => toggleSection(section)}
                      />
                      <span className="text-sm">{SECTION_LABELS[section] || section}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Player Selection (for athlete package) */}
              {selectedType === 'athlete' && (
                <div className="space-y-2">
                  <Label>Select Player</Label>
                  <Select 
                    value={selectedPlayers[0] || ''} 
                    onValueChange={(v) => setSelectedPlayers([v])}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose player..." />
                    </SelectTrigger>
                    <SelectContent>
                      {players.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          #{p.jerseyNumber} {p.name} {p.lastName || ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Custom Notes */}
              <div className="space-y-2">
                <Label>Custom Notes (optional)</Label>
                <Textarea 
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Add any custom notes to include..."
                  rows={3}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="flex-row gap-2">
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
            <Button onClick={generatePackage} className="gap-2">
              <Printer className="w-4 h-4" />
              Generate & Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
