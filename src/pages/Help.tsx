import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageCircleQuestion } from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useHelp } from '@/components/feedback/FeedbackProvider';
import { GuidesPanel } from '@/components/support/WayfinderLauncher';
import { SupportMarkdown } from '@/components/support/SupportMarkdown';
import { feedbackQaActive } from '@/lib/feedbackApi';
import { getArticle, type Article } from '@/lib/supportApi';
import { featureGuide } from '@/lib/whatsNewGuides';
import { FeatureGuidesList } from '@/components/whatsnew/FeatureGuidesList';

/** Pilot help pages are for signed-in members and are kept out of search engines until the owner approves a public help center. */
function useNoIndex(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => { document.title = prev; meta.remove(); };
  }, [title]);
}

/** /help (all guides) and /help/:slug (one guide), from the same approved articles the assistant answers from. */
export default function Help() {
  const { slug } = useParams();
  const { user, isLoading } = useAuth();
  const openHelp = useHelp();
  const signedIn = Boolean(user) || feedbackQaActive();
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState<string | null>(null);
  useNoIndex(article ? `${article.title} · CoachCompass Help` : 'Help · CoachCompass');

  useEffect(() => {
    setArticle(null); setError(null);
    if (!slug || !signedIn) return;
    // Guides for new features ship with the app, so they open even before the help service has them (or offline).
    const bundled = featureGuide(slug);
    if (bundled) setArticle(bundled);
    getArticle(slug).then((r) => setArticle(r.article)).catch((e) => { if (!bundled) setError(e.status === 404 ? 'That guide does not exist.' : e.message); });
  }, [slug, signedIn]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto w-full max-w-2xl px-4 py-6" data-testid="help-page">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Help</h1>
          {signedIn ? (
            <Button type="button" className="min-h-11" onClick={() => openHelp('ask')} data-testid="help-ask"><MessageCircleQuestion className="mr-2 h-4 w-4" aria-hidden />Ask a question</Button>
          ) : null}
        </div>
        {isLoading && !signedIn ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p>
        ) : !signedIn ? (
          <p className="rounded-md border p-3 text-sm" data-testid="help-signin">
            <Link to="/auth" className="font-medium text-primary underline">Sign in</Link> to read the CoachCompass guides and ask questions.
          </p>
        ) : slug ? (
          <article className="space-y-3" data-testid="help-article">
            <Link to="/help" className="inline-flex min-h-11 items-center text-sm font-medium text-primary"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />All guides</Link>
            {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : !article ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p>
            ) : (
              <>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{article.category}</p>
                <h2 className="text-xl font-semibold">{article.title}</h2>
                <SupportMarkdown text={article.body_md} className="text-base" />
                <p className="pt-2 text-xs text-muted-foreground">Updated {article.updated}. Still stuck? Tap <strong>Ask a question</strong>.</p>
              </>
            )}
          </article>
        ) : (
          <>
            <FeatureGuidesList />
            <GuidesPanel />
          </>
        )}
      </main>
    </div>
  );
}
