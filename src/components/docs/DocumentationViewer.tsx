import { FlowDiagram } from '@/components/flow/FlowDiagram';
import { SEASON_FLOW } from '@/data/journeyFlows';
import { WatchHow } from '@/components/landing/AppFilms';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { 
  Book, 
  FileText, 
  History, 
  Printer, 
  Download,
  ChevronRight,
  ChevronDown,
  Rocket,
  Bug,
  Sparkles,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  USER_MANUAL, 
  RELEASE_NOTES, 
  getCurrentVersion,
  getTableOfContents,
  type DocSection,
  type ReleaseNote 
} from '@/data/documentation';

export function DocumentationViewer() {
  // /docs?section=<id> opens that manual section (the film cards link here); unknown ids fall back to the start.
  const [params] = useSearchParams();
  const wanted = params.get('section');
  const start = USER_MANUAL.some((s) => s.id === wanted) ? (wanted as string) : 'getting-started';
  const [activeSection, setActiveSection] = useState<string>(start);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set([start]));
  const currentVersion = getCurrentVersion();
  const toc = getTableOfContents();

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportMarkdown = () => {
    const markdown = generateFullMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `CoachCompass_UserManual_v${currentVersion.version}.md`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const generateFullMarkdown = (): string => {
    let md = `# CoachCompass User Manual\n\n`;
    md += `**Version ${currentVersion.version}** | ${format(new Date(currentVersion.date), 'MMMM d, yyyy')}\n\n`;
    md += `*powered by engineware.ai*\n\n`;
    md += `---\n\n`;
    md += `## Table of Contents\n\n`;
    
    toc.forEach((section, i) => {
      md += `${i + 1}. [${section.title}](#${section.id})\n`;
      section.subsections?.forEach((sub, j) => {
        md += `   ${i + 1}.${j + 1}. [${sub.title}](#${sub.id})\n`;
      });
    });
    
    md += `\n---\n\n`;
    
    USER_MANUAL.forEach(section => {
      md += section.content.trim() + '\n\n';
      section.subsections?.forEach(sub => {
        md += sub.content.trim() + '\n\n';
      });
      md += `---\n\n`;
    });
    
    md += `## Version History\n\n`;
    RELEASE_NOTES.forEach(release => {
      md += `### v${release.version} - ${release.title}\n`;
      md += `*Released: ${format(new Date(release.date), 'MMMM d, yyyy')}*\n\n`;
      release.features.forEach(cat => {
        md += `**${cat.category}:**\n`;
        cat.items.forEach(item => {
          md += `- ${item}\n`;
        });
        md += '\n';
      });
    });
    
    md += `\n---\n\n`;
    md += `© ${new Date().getFullYear()} CoachCompass | powered by engineware.ai\n`;
    
    return md;
  };

  return (
    <div className="h-full min-w-0 flex flex-col">
      {/* Header - Hidden in print */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 p-4 border-b bg-card">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
            <Book className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Documentation</h1>
            <p className="text-sm text-muted-foreground">
              Version {currentVersion.version} • {format(new Date(currentVersion.date), 'MMM d, yyyy')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="max-md:min-h-[44px]" onClick={handleExportMarkdown}>
            <Download className="w-4 h-4 mr-2" />
            Export MD
          </Button>
          <Button variant="outline" size="sm" className="max-md:min-h-[44px]" onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />
            Print PDF
          </Button>
        </div>
      </div>

      <WatchHow />

      <section aria-label="Season journey" className="print:hidden border-b bg-card/40 p-4 md:p-6">
        <p className="mb-4 text-sm font-bold uppercase tracking-widest text-primary">How a season flows</p>
        <FlowDiagram label="CoachCompass season journey" steps={SEASON_FLOW} />
      </section>


      {/* Print Header - Only visible in print */}
      <div className="hidden print:block p-8 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <BrandLogo size={64} />
            <div>
              <h1 className="text-3xl font-bold">CoachCompass</h1>
              <p className="text-lg text-muted-foreground">User Manual & Documentation</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold">Version {currentVersion.version}</p>
            <p className="text-muted-foreground">{format(new Date(currentVersion.date), 'MMMM d, yyyy')}</p>
          </div>
        </div>
        <p className="mt-4 text-sm italic text-muted-foreground text-center">
          powered by engineware.ai
        </p>
      </div>

      <Tabs defaultValue="manual" className="flex-1 flex flex-col print:block">
        <TabsList className="mx-4 mt-2 print:hidden">
          <TabsTrigger value="manual" className="gap-2 max-md:min-h-[44px]">
            <FileText className="w-4 h-4" />
            User Manual
          </TabsTrigger>
          <TabsTrigger value="changelog" className="gap-2 max-md:min-h-[44px]">
            <History className="w-4 h-4" />
            Release Notes
          </TabsTrigger>
        </TabsList>

        {/* User Manual Tab */}
        <TabsContent value="manual" className="flex-1 flex print:block mt-0">
          <div className="flex flex-1 min-w-0 flex-col md:flex-row print:block">
            {/* Sidebar TOC - Hidden in print */}
            <aside className="w-full md:w-64 md:shrink-0 border-r p-4 print:hidden">
              <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wide">
                Contents
              </h3>
              <ScrollArea className="h-[calc(100vh-220px)]">
                <nav className="space-y-1">
                  {toc.map(section => (
                    <Collapsible 
                      key={section.id}
                      open={expandedSections.has(section.id)}
                      onOpenChange={() => toggleSection(section.id)}
                    >
                      <CollapsibleTrigger className="w-full">
                        <div 
                          className={`flex items-center gap-2 px-3 py-2 max-md:min-h-[44px] rounded-lg text-sm transition-colors w-full text-left ${
                            activeSection === section.id 
                              ? 'bg-primary/10 text-primary font-medium' 
                              : 'hover:bg-muted'
                          }`}
                          onClick={() => setActiveSection(section.id)}
                        >
                          {section.subsections?.length ? (
                            expandedSections.has(section.id) 
                              ? <ChevronDown className="w-4 h-4" /> 
                              : <ChevronRight className="w-4 h-4" />
                          ) : (
                            <div className="w-4" />
                          )}
                          {section.title}
                        </div>
                      </CollapsibleTrigger>
                      {section.subsections && (
                        <CollapsibleContent>
                          <div className="ml-6 mt-1 space-y-1">
                            {section.subsections.map(sub => (
                              <button
                                key={sub.id}
                                className={`block w-full text-left px-3 py-1.5 max-md:min-h-[44px] max-md:py-2.5 text-sm rounded-lg transition-colors ${
                                  activeSection === sub.id 
                                    ? 'text-primary font-medium' 
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                                onClick={() => setActiveSection(sub.id)}
                              >
                                {sub.title}
                              </button>
                            ))}
                          </div>
                        </CollapsibleContent>
                      )}
                    </Collapsible>
                  ))}
                </nav>
              </ScrollArea>
            </aside>

            {/* Main Content */}
            <main className="flex-1 min-w-0 p-4 md:p-6 print:p-0">
              <ScrollArea className="h-[calc(100vh-220px)] print:h-auto">
                <div className="max-w-3xl mx-auto prose prose-sm dark:prose-invert print:max-w-none">
                  {/* Print TOC */}
                  <div className="hidden print:block mb-8 p-6 bg-muted/30 rounded-lg">
                    <h2 className="text-xl font-bold mb-4">Table of Contents</h2>
                    <div className="columns-2 gap-8">
                      {toc.map((section, i) => (
                        <div key={section.id} className="break-inside-avoid mb-2">
                          <p className="font-medium">{i + 1}. {section.title}</p>
                          {section.subsections?.map((sub, j) => (
                            <p key={sub.id} className="text-sm text-muted-foreground ml-4">
                              {i + 1}.{j + 1} {sub.title}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* All sections for print, active section for screen */}
                  {USER_MANUAL.map(section => (
                    <div 
                      key={section.id}
                      className={`print:block print:break-before-page ${
                        activeSection === section.id || 
                        section.subsections?.some(s => s.id === activeSection)
                          ? 'block' 
                          : 'hidden print:block'
                      }`}
                    >
                      <div 
                        className="markdown-content"
                        dangerouslySetInnerHTML={{ 
                          __html: markdownToHtml(section.content) 
                        }}
                      />
                      {section.subsections?.map(sub => (
                        <div 
                          key={sub.id}
                          className={`mt-6 ${
                            activeSection === sub.id ? 'block' : 'hidden print:block'
                          }`}
                        >
                          <div 
                            className="markdown-content"
                            dangerouslySetInnerHTML={{ 
                              __html: markdownToHtml(sub.content) 
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </main>
          </div>
        </TabsContent>

        {/* Release Notes Tab */}
        <TabsContent value="changelog" className="flex-1 p-4 print:block mt-0">
          <ScrollArea className="h-[calc(100vh-220px)] print:h-auto">
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="hidden print:block mb-8">
                <h2 className="text-2xl font-bold">Version History</h2>
                <p className="text-muted-foreground">Complete changelog of all releases</p>
              </div>
              
              {RELEASE_NOTES.map((release, index) => (
                <ReleaseCard key={release.version} release={release} isLatest={index === 0} />
              ))}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Print Footer */}
      <div className="hidden print:block fixed bottom-4 left-0 right-0 text-center text-sm text-muted-foreground">
        <p>CoachCompass v{currentVersion.version} • powered by engineware.ai</p>
      </div>
    </div>
  );
}

function ReleaseCard({ release, isLatest }: { release: ReleaseNote; isLatest: boolean }) {
  return (
    <Card className={`print:break-inside-avoid print:mb-4 ${isLatest ? 'border-primary' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Badge variant={isLatest ? "default" : "secondary"}>
              v{release.version}
            </Badge>
            <CardTitle className="text-lg">{release.title}</CardTitle>
          </div>
          <span className="text-sm text-muted-foreground">
            {format(new Date(release.date), 'MMM d, yyyy')}
          </span>
        </div>
        {isLatest && (
          <Badge variant="outline" className="w-fit mt-2">
            <Sparkles className="w-3 h-3 mr-1" />
            Latest Release
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Highlights */}
        <div className="bg-muted/50 rounded-lg p-3">
          <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
            <Rocket className="w-4 h-4 text-primary" />
            Highlights
          </h4>
          <ul className="text-sm space-y-1">
            {release.highlights.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Features by Category */}
        <div className="grid gap-3 md:grid-cols-2 print:grid-cols-2">
          {release.features.map(category => (
            <div key={category.category} className="space-y-2">
              <h4 className="text-sm font-medium text-muted-foreground">
                {category.category}
              </h4>
              <ul className="text-sm space-y-1">
                {category.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-primary">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bug Fixes */}
        {release.bugFixes && release.bugFixes.length > 0 && (
          <div className="pt-3 border-t">
            <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
              <Bug className="w-4 h-4 text-orange-500" />
              Bug Fixes
            </h4>
            <ul className="text-sm space-y-1">
              {release.bugFixes.map((fix, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-orange-500">•</span>
                  {fix}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Breaking Changes */}
        {release.breakingChanges && release.breakingChanges.length > 0 && (
          <div className="pt-3 border-t">
            <h4 className="text-sm font-medium mb-2 flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-4 h-4" />
              Breaking Changes
            </h4>
            <ul className="text-sm space-y-1">
              {release.breakingChanges.map((change, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-destructive">•</span>
                  {change}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Simple markdown to HTML converter for basic formatting
function markdownToHtml(markdown: string): string {
  return markdown
    // Headers
    .replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-6 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-xl font-bold mt-8 mb-4">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mb-4">$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Lists
    .replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal">$2</li>')
    // Code
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1 py-0.5 rounded text-sm">$1</code>')
    // Tables (basic support)
    .replace(/\|(.+)\|/g, (match) => {
      const cells = match.split('|').filter(Boolean).map(c => c.trim());
      if (cells.every(c => c.match(/^-+$/))) {
        return '';
      }
      const cellHtml = cells.map(c => `<td class="border px-3 py-2">${c}</td>`).join('');
      return `<tr>${cellHtml}</tr>`;
    })
    // Line breaks
    .replace(/\n\n/g, '</p><p class="mb-4">')
    .replace(/\n/g, '<br/>');
}
