import { Header } from '@/components/Header';
import { DocumentationViewer } from '@/components/docs/DocumentationViewer';

export default function Documentation() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 print:pt-0">
        <DocumentationViewer />
      </main>
      
      {/* Print-specific styles */}
      <style>{`
        @media print {
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .print\\:block {
            display: block !important;
          }
          
          .print\\:break-before-page {
            break-before: page;
          }
          
          .print\\:break-inside-avoid {
            break-inside: avoid;
          }
          
          header, nav, footer, aside {
            display: none !important;
          }
          
          main {
            padding: 0 !important;
          }
          
          @page {
            size: letter;
            margin: 0.75in;
          }
          
          @page :first {
            margin-top: 0.5in;
          }
        }
      `}</style>
    </div>
  );
}
