import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Small, safe Markdown for help articles and assistant answers: paragraphs, numbered and bulleted lists,
 * **bold**, `code` and links. Builds React elements only (no innerHTML). Links work only to in-app paths
 * (/help/...); anything else renders as plain text, so no model-made URL can reach a member.
 */
function inline(text: string, onNavigate?: () => void): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={k++}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k++} className="rounded bg-muted px-1 text-[0.9em]">{tok.slice(1, -1)}</code>);
    else {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      const href = lm[2].trim();
      out.push(/^\/[a-z0-9/_-]*$/i.test(href)
        ? <Link key={k++} to={href} onClick={onNavigate} className="font-medium text-primary underline underline-offset-2">{lm[1]}</Link>
        : <Fragment key={k++}>{lm[1]}</Fragment>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function SupportMarkdown({ text, onNavigate, className = '' }: { text: string; onNavigate?: () => void; className?: string }) {
  const blocks: ReactNode[] = [];
  const lines = (text || '').replace(/\r/g, '').split('\n');
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ''));
      blocks.push(<ol key={k++} className="ml-5 list-decimal space-y-1">{items.map((t, j) => <li key={j}>{inline(t, onNavigate)}</li>)}</ol>);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      blocks.push(<ul key={k++} className="ml-5 list-disc space-y-1">{items.map((t, j) => <li key={j}>{inline(t, onNavigate)}</li>)}</ul>);
      continue;
    }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) { blocks.push(<p key={k++} className="font-semibold">{inline(h[1], onNavigate)}</p>); i++; continue; }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(\d+\.|[-*])\s+/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) para.push(lines[i++]);
    blocks.push(<p key={k++}>{inline(para.join(' '), onNavigate)}</p>);
  }
  return <div className={`space-y-2 break-words text-sm leading-relaxed ${className}`}>{blocks}</div>;
}

export default SupportMarkdown;
