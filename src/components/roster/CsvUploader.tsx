import { useState, useRef, useMemo } from 'react';
import Papa from 'papaparse';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Download, Trash2, Info } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useCurrentTeam } from '@/hooks/useTeams';

interface CsvRow {
  first_name?: string;
  last_name?: string;
  jersey_number?: string;
  birthday?: string;
  grade?: string;
  school?: string;
  speed?: string;
  catching?: string;
  listening?: string;
  leadership?: string;
  defense?: string;
  athleticism?: string;
  attitude?: string;
  [key: string]: string | undefined;
}

interface CsvUploaderProps {
  onUploadComplete: () => void;
}

const SKILL_FIELDS = ['speed', 'catching', 'listening', 'leadership', 'defense', 'athleticism', 'attitude'] as const;

const COLUMNS: { key: keyof CsvRow & string; label: string; width: string }[] = [
  { key: 'first_name', label: 'First Name', width: 'w-32' },
  { key: 'last_name', label: 'Last Name', width: 'w-32' },
  { key: 'jersey_number', label: 'Jersey #', width: 'w-20' },
  { key: 'birthday', label: 'Birthday', width: 'w-32' },
  { key: 'grade', label: 'Grade', width: 'w-24' },
  { key: 'school', label: 'School', width: 'w-40' },
  { key: 'speed', label: 'SPD', width: 'w-16' },
  { key: 'catching', label: 'CTH', width: 'w-16' },
  { key: 'listening', label: 'LSN', width: 'w-16' },
  { key: 'leadership', label: 'LDR', width: 'w-16' },
  { key: 'defense', label: 'DEF', width: 'w-16' },
  { key: 'athleticism', label: 'ATH', width: 'w-16' },
  { key: 'attitude', label: 'ATT', width: 'w-16' },
];

type RowErrors = Partial<Record<string, string>>;

function validateRow(row: CsvRow): RowErrors {
  const errors: RowErrors = {};

  if (!row.first_name?.trim()) {
    errors.first_name = 'First name is required';
  } else if (row.first_name.trim().length > 100) {
    errors.first_name = 'Must be 100 characters or fewer';
  }

  if (!row.jersey_number || !/^\d{1,3}$/.test(row.jersey_number.trim())) {
    errors.jersey_number = 'Enter a number from 0 to 999';
  }

  SKILL_FIELDS.forEach((field) => {
    const rawValue = row[field]?.trim();
    if (!rawValue) return;
    const value = Number(rawValue);
    if (!Number.isInteger(value) || value < 1 || value > 10) {
      errors[field] = 'Rate this 1 to 10';
    }
  });

  if (row.birthday?.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(row.birthday.trim())) {
    errors.birthday = 'Use the format YYYY-MM-DD';
  }
  if ((row.grade?.trim().length ?? 0) > 30) errors.grade = 'Must be 30 characters or fewer';
  if ((row.school?.trim().length ?? 0) > 150) errors.school = 'Must be 150 characters or fewer';

  return errors;
}

export function CsvUploader({ onUploadComplete }: CsvUploaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { currentTeam } = useCurrentTeam();
  const [previewData, setPreviewData] = useState<CsvRow[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rowErrors = useMemo(() => previewData.map(validateRow), [previewData]);
  const invalidRowCount = rowErrors.filter((errors) => Object.keys(errors).length > 0).length;
  const totalIssues = rowErrors.reduce((sum, errors) => sum + Object.keys(errors).length, 0);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setPreviewData(results.data);
        setUploadError(null);
        setIsOpen(true);
      },
      error: (error) => {
        toast.error('Failed to read that file: ' + error.message);
      },
    });
    e.target.value = '';
  };

  const updateCell = (rowIndex: number, key: string, value: string) => {
    setPreviewData((rows) => rows.map((row, i) => (i === rowIndex ? { ...row, [key]: value } : row)));
  };

  const removeRow = (rowIndex: number) => {
    setPreviewData((rows) => rows.filter((_, i) => i !== rowIndex));
  };

  const handleUpload = async () => {
    if (invalidRowCount > 0) return;
    setIsUploading(true);
    setUploadError(null);

    try {
      for (const row of previewData) {
        const { data: player, error: playerError } = await supabase
          .from('players')
          .insert({
            name: row.first_name?.trim() || '',
            last_name: row.last_name?.trim() || null,
            jersey_number: parseInt(row.jersey_number || '0'),
            birthday: row.birthday?.trim() || null,
            grade: row.grade?.trim() || null,
            school: row.school?.trim() || null,
            // Without the team the row is invisible to everyone (team-scoped RLS), so imports looked lost.
            team_id: currentTeam?.id ?? null,
          })
          .select()
          .single();

        if (playerError) {
          throw new Error(`Could not add ${row.first_name}: ${playerError.message}`);
        }

        const hasSkills = SKILL_FIELDS.some((field) => row[field]?.trim());

        if (hasSkills && player) {
          const { error: attrError } = await supabase
            .from('player_attributes')
            .insert({
              player_id: player.id,
              speed: parseInt(row.speed || '5'),
              catching: parseInt(row.catching || '5'),
              listening: parseInt(row.listening || '5'),
              leadership: parseInt(row.leadership || '5'),
              defense: parseInt(row.defense || '5'),
              athleticism: parseInt(row.athleticism || '5'),
              attitude: parseInt(row.attitude || '5'),
            });

          if (attrError) {
            console.warn('Failed to add attributes for', row.first_name, attrError);
          }
        }
      }

      toast.success(`Added ${previewData.length} players to the roster`);
      setIsOpen(false);
      setPreviewData([]);
      onUploadComplete();
    } catch (error: any) {
      setUploadError(error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const downloadTemplate = () => {
    const template = 'first_name,last_name,jersey_number,birthday,grade,school,speed,catching,listening,leadership,defense,athleticism,attitude\nJohn,Doe,7,2017-05-15,3rd,Lincoln Elementary,5,4,8,3,4,9,7\nJane,Smith,12,2016-08-22,4th,Washington Elementary,4,10,5,4,3,6,8';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'player_roster_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="flex gap-2">
        <Button variant="outline" onClick={downloadTemplate} className="gap-2">
          <Download className="w-4 h-4" />
          Template
        </Button>
        <Button onClick={() => fileInputRef.current?.click()} className="gap-2">
          <Upload className="w-4 h-4" />
          Import CSV
        </Button>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-6xl max-h-[92vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-primary" />
              Review import ({previewData.length} players)
            </DialogTitle>
            <DialogDescription>
              Edit anything directly in the table below. Skill ratings use a 1 to 10 scale, where 10 is
              strongest. Leave a rating blank if you have not assessed it yet.
            </DialogDescription>
          </DialogHeader>

          {invalidRowCount > 0 ? (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription>
                {totalIssues} {totalIssues === 1 ? 'entry needs' : 'entries need'} attention across{' '}
                {invalidRowCount} {invalidRowCount === 1 ? 'player' : 'players'}. Highlighted boxes show what to
                fix, or remove that player from this import.
              </AlertDescription>
            </Alert>
          ) : (
            <Alert>
              <Info className="w-4 h-4" />
              <AlertDescription>
                Everything looks good. {previewData.length}{' '}
                {previewData.length === 1 ? 'player is' : 'players are'} ready to import.
              </AlertDescription>
            </Alert>
          )}

          {uploadError && (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription>{uploadError}</AlertDescription>
            </Alert>
          )}

          <div className="flex-1 overflow-auto border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  {COLUMNS.map((column) => (
                    <TableHead key={column.key} className={column.width}>
                      {column.label}
                    </TableHead>
                  ))}
                  <TableHead className="w-12 sr-only">Remove</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewData.map((row, rowIndex) => {
                  const errors = rowErrors[rowIndex] ?? {};
                  const hasError = Object.keys(errors).length > 0;
                  return (
                    <TableRow key={rowIndex} className={cn(hasError && 'bg-destructive/5')}>
                      {COLUMNS.map((column) => {
                        const error = errors[column.key];
                        return (
                          <TableCell key={column.key} className="align-top p-2">
                            <Input
                              value={row[column.key] ?? ''}
                              onChange={(e) => updateCell(rowIndex, column.key, e.target.value)}
                              aria-label={`${column.label}, row ${rowIndex + 1}`}
                              aria-invalid={Boolean(error)}
                              className={cn('h-8 text-sm', error && 'border-destructive focus-visible:ring-destructive')}
                            />
                            {error && (
                              <p className="mt-1 text-xs text-destructive leading-tight">{error}</p>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell className="align-top p-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => removeRow(rowIndex)}
                          aria-label={`Remove row ${rowIndex + 1} from this import`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={isUploading || invalidRowCount > 0 || previewData.length === 0}
              className="gap-2"
            >
              {isUploading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Import {previewData.length} Players
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
