import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

function PdfPage({ document, number, title }: { document: PDFDocumentProxy; number: number; title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "600px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = canvas.current;
    if (!visible || !element) return;
    let cancelled = false;
    let task: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined;
    void document.getPage(number).then(async (page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 1.7 });
      element.width = Math.ceil(viewport.width);
      element.height = Math.ceil(viewport.height);
      task = page.render({ canvas: element, viewport });
      await task.promise;
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; task?.cancel(); };
  }, [document, number, visible]);
  return <div ref={holder} className="pdf-page border-t bg-card">
    {error ? <p role="alert" className="p-4 text-destructive">Cette page n’a pas pu être affichée.</p>
      : <canvas ref={canvas} role="img" aria-label={`${title}, page ${number}`} className="block h-auto w-full" />}
  </div>;
}

export function PdfPages({ url, title }: { url: string; title: string }) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let task: { destroy: () => Promise<void> } | undefined;
    setDocument(null); setError(false);
    void Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(async ([pdfjs, worker]) => {
      if (cancelled) return;
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const loading = pdfjs.getDocument({ url, isEvalSupported: false, enableXfa: false });
      task = loading;
      const pdf = await loading.promise;
      if (!cancelled) setDocument(pdf);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; void task?.destroy(); };
  }, [url]);
  if (error) return <p role="alert" className="p-4 text-destructive">Impossible d’afficher ce PDF. Tu peux toujours le télécharger.</p>;
  if (!document) return <p role="status" className="p-4 text-muted-foreground">Chargement du PDF…</p>;
  return <div>{Array.from({ length: document.numPages }, (_, index) => <PdfPage key={`${url}-${index}`} document={document} number={index + 1} title={title} />)}</div>;
}
