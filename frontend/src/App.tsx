import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';

type Message = {
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ id: string; page: number; snippet: string }>;
};

const MAX_QUESTION_LENGTH = 1000;

export default function App() {
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ownerIdRef = useRef<string>('');

  if (!ownerIdRef.current) {
    const existingOwner = window.localStorage.getItem('pdf-chat-owner-id');
    if (existingOwner) {
      ownerIdRef.current = existingOwner;
    } else {
      ownerIdRef.current = crypto.randomUUID();
      window.localStorage.setItem('pdf-chat-owner-id', ownerIdRef.current);
    }
  }

  const suggestedQuestions = useMemo(
    () => ['Summarize this document', 'What are the key findings?', 'Give me the main takeaways'],
    []
  );

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setError('File is too large. Please use a PDF smaller than 20MB.');
      return;
    }

    setError(null);
    setUploading(true);
    setIsProcessing(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'x-user-id': ownerIdRef.current },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setDocumentId(data.documentId);
      setMessages([{ role: 'assistant', content: 'Document uploaded. Ask me anything about it.' }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      setIsProcessing(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || !documentId) return;

    if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      setError('Question is too long. Please keep it under 1000 characters.');
      return;
    }

    const userMessage: Message = { role: 'user', content: trimmedQuestion };
    setMessages((prev) => [...prev, userMessage]);
    setStreaming(true);
    setQuestion('');
    setError(null);

    const assistantMessage: Message = { role: 'assistant', content: '' };
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': ownerIdRef.current },
        body: JSON.stringify({ documentId, question: trimmedQuestion, history: messages.slice(-6) })
      });

      if (!res.ok) throw new Error('Chat request failed');
      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming not supported');

      let text = '';
      let sources: Array<{ id: string; page: number; snippet: string }> = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = new TextDecoder().decode(value);
        const lines = chunk.split('\n').filter(Boolean);
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.replace('data:', '').trim());
          if (payload.delta) {
            text += payload.delta;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { ...next[next.length - 1], content: text };
              return next;
            });
          }
          if (payload.sources) {
            sources = payload.sources;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { ...next[next.length - 1], sources };
              return next;
            });
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat failed');
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 lg:flex-row">
        <section className="flex-1 rounded-3xl border border-slate-800 bg-slate-900/90 p-4 shadow-2xl shadow-slate-950/40">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-400">PDF Workspace</p>
              <h1 className="text-2xl font-semibold">Chat with your document</h1>
            </div>
            <button
              className="rounded-full border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium hover:bg-slate-700"
              onClick={() => fileInputRef.current?.click()}
            >
              {documentId ? 'Replace PDF' : 'Upload PDF'}
            </button>
          </div>

          <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden" onChange={handleFileSelect} />

          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-6">
            {isProcessing ? (
              <div className="space-y-3">
                <div className="h-2 w-full rounded-full bg-slate-800">
                  <div className="h-2 w-3/4 animate-pulse rounded-full bg-sky-500" />
                </div>
                <p className="text-sm text-slate-400">Processing document and building the index…</p>
              </div>
            ) : documentId ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-400">Document ready. Use the chat panel to ask questions.</p>
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">Preview</span>
                    <span className="text-slate-500">Page {activePage}</span>
                  </div>
                  <div className="h-56 rounded-xl bg-gradient-to-br from-slate-800 to-slate-700 p-4">
                    <p className="text-sm text-slate-300">PDF preview placeholder. Clicking citations will jump to the relevant page.</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <p className="mb-2 text-lg font-medium">Drop a PDF here or browse your files.</p>
                <p className="text-sm text-slate-400">The app will parse, chunk, embed, and index it for retrieval.</p>
              </div>
            )}
          </div>
        </section>

        <section className="flex min-h-[640px] flex-1 flex-col rounded-3xl border border-slate-800 bg-slate-900/90 p-4 shadow-2xl shadow-slate-950/40">
          <div className="mb-4">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-fuchsia-400">Chat</p>
            <h2 className="text-xl font-semibold">Grounded answers from your PDF</h2>
          </div>

          {documentId && (
            <div className="mb-4 flex flex-wrap gap-2">
              {suggestedQuestions.map((suggestion) => (
                <button
                  key={suggestion}
                  className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700"
                  onClick={() => setQuestion(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
            {messages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-sm text-slate-400">
                Upload a PDF to start the conversation.
              </div>
            ) : (
              messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.role === 'user' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-100'}`}>
                    <p className="whitespace-pre-wrap text-sm leading-6">{message.content || (streaming ? 'Thinking…' : '')}</p>
                    {message.sources?.length ? (
                      <div className="mt-3 space-y-2">
                        {message.sources.map((source) => (
                          <button
                            key={source.id}
                            className="block w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-left text-xs text-slate-300"
                            onClick={() => setActivePage(source.page)}
                          >
                            <span className="font-semibold text-sky-400">Page {source.page}</span> — {source.snippet}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={documentId ? 'Ask about the document…' : 'Upload a PDF to begin'}
              className="flex-1 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none ring-0"
            />
            <button
              type="submit"
              disabled={!documentId || streaming}
              className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {streaming ? 'Streaming…' : 'Send'}
            </button>
          </form>

          {error ? <p className="mt-3 text-sm text-rose-400">{error}</p> : null}
        </section>
      </div>
    </div>
  );
}
