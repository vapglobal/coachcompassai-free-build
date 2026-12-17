import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ContentShareAction } from '@/components/share/ContentShareAction';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Printer, Download, Share2, FileText, FileSpreadsheet, 
  MessageCircle, Mail, Copy, Check
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ExportShareToolbarProps {
  onPrint?: () => void;
  onExportCSV?: () => void;
  onExportPDF?: () => void;
  shareText?: string;
  shareUrl?: string;
  title?: string;
  className?: string;
  variant?: 'default' | 'compact';
}

export function ExportShareToolbar({
  onPrint,
  onExportCSV,
  onExportPDF,
  shareText,
  shareUrl,
  title = 'Data',
  className,
  variant = 'default',
}: ExportShareToolbarProps) {
  const [copied, setCopied] = useState(false);

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  const handleCopyToClipboard = async () => {
    const textToCopy = shareText || shareUrl || '';
    if (!textToCopy) {
      toast.error('Nothing to copy');
      return;
    }
    
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Failed to copy');
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(shareText || `Check out ${title}`);
    const url = shareUrl ? `%0A${encodeURIComponent(shareUrl)}` : '';
    window.open(`https://wa.me/?text=${text}${url}`, '_blank');
  };

  const handleShareSMS = () => {
    const text = encodeURIComponent(shareText || `Check out ${title}`);
    const url = shareUrl ? ` ${shareUrl}` : '';
    window.open(`sms:?body=${text}${encodeURIComponent(url)}`, '_blank');
  };

  const handleShareEmail = () => {
    const subject = encodeURIComponent(title);
    const body = encodeURIComponent(shareText || '') + (shareUrl ? `%0A%0A${encodeURIComponent(shareUrl)}` : '');
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: shareText,
          url: shareUrl,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          toast.error('Failed to share');
        }
      }
    } else {
      handleCopyToClipboard();
    }
  };

  if (variant === 'compact') {
    return (
      <div className={cn("flex items-center gap-1", className)}>
        <Button variant="ghost" size="icon" onClick={handlePrint} title="Print">
          <Printer className="w-4 h-4" />
        </Button>
        {onExportCSV && (
          <Button variant="ghost" size="icon" onClick={onExportCSV} title="Export CSV">
            <FileSpreadsheet className="w-4 h-4" />
          </Button>
        )}
        {onExportPDF && (
          <Button variant="ghost" size="icon" onClick={onExportPDF} title="Export PDF">
            <FileText className="w-4 h-4" />
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <ContentShareAction iconOnly variant="ghost" size="icon" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleCopyToClipboard}>
              {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
              Copy to clipboard
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleShareWhatsApp}>
              <MessageCircle className="w-4 h-4 mr-2" />
              WhatsApp
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleShareSMS}>
              <MessageCircle className="w-4 h-4 mr-2" />
              Text Message
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleShareEmail}>
              <Mail className="w-4 h-4 mr-2" />
              Email
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {/* Print Button */}
      <Button variant="outline" size="sm" onClick={handlePrint} className="gap-2">
        <Printer className="w-4 h-4" />
        Print
      </Button>

      {/* Export Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Download className="w-4 h-4" />
            Export
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onExportCSV && (
            <DropdownMenuItem onClick={onExportCSV}>
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Export as CSV
            </DropdownMenuItem>
          )}
          {onExportPDF && (
            <DropdownMenuItem onClick={onExportPDF}>
              <FileText className="w-4 h-4 mr-2" />
              Export as PDF
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Share Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Share2 className="w-4 h-4" />
            Share
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {navigator.share && (
            <>
              <DropdownMenuItem onClick={handleNativeShare}>
                <Share2 className="w-4 h-4 mr-2" />
                Share...
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onClick={handleCopyToClipboard}>
            {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
            Copy to clipboard
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleShareWhatsApp}>
            <MessageCircle className="w-4 h-4 mr-2" />
            WhatsApp
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleShareSMS}>
            <MessageCircle className="w-4 h-4 mr-2" />
            Text Message
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleShareEmail}>
            <Mail className="w-4 h-4 mr-2" />
            Email
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
