'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import { apiRequest } from '@/lib/api';

const sources = ['WHATSAPP', 'EMAIL', 'SMS', 'API', 'WEB_UPLOAD'] as const;
type Source = (typeof sources)[number];
const labels: Record<Source, string> = { WHATSAPP: 'WhatsApp', EMAIL: 'Email', SMS: 'SMS', API: 'API', WEB_UPLOAD: 'Web upload' };

function payloadFor(source: Source, fields: { sender: string; content: string; externalId: string; timestamp: string; recipient: string; mediaUrl: string }) {
  const { sender, content, externalId, timestamp, recipient, mediaUrl } = fields;
  const id = externalId || undefined;
  const date = timestamp ? new Date(timestamp).toISOString() : undefined;
  switch (source) {
    case 'WHATSAPP': return { from: sender, text: content, id, timestamp: date };
    case 'EMAIL': return { from: sender, to: recipient, body: content, id, receivedAt: date };
    case 'SMS': return { from: sender, text: content, id, timestamp: date };
    case 'API': return { sender, content, externalId: id, receivedAt: date };
    case 'WEB_UPLOAD': return { sender, content, mediaUrl, id, receivedAt: date };
  }
}

export function AddMessageDialog({ workspaceId, token, onClose, onCreated }: {
  workspaceId: string; token: string; onClose: () => void; onCreated: (id: string, notice: string) => void;
}) {
  const submitting = useRef(false);
  const [source, setSource] = useState<Source>('WHATSAPP');
  const [sender, setSender] = useState('');
  const [content, setContent] = useState('');
  const [externalId, setExternalId] = useState('');
  const [timestamp, setTimestamp] = useState('');
  const [recipient, setRecipient] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openDialog = useCallback((element: HTMLDialogElement | null) => {
    if (element && !element.open) element.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!sender.trim() || !content.trim() || (source === 'EMAIL' && !recipient.trim()) || (source === 'WEB_UPLOAD' && !mediaUrl.trim())) {
      setError('Complete all required fields.'); return;
    }
    submitting.current = true; setBusy(true); setError('');
    const base = `/workspaces/${workspaceId}/messages`;
    try {
      const body = payloadFor(source, { sender: sender.trim(), content: content.trim(), externalId: externalId.trim(), timestamp, recipient: recipient.trim(), mediaUrl: mediaUrl.trim() });
      const result = await apiRequest<{ data: { id: string } }>(`${base}/ingest/${source}`, token, { method: 'POST', body: JSON.stringify(body) });
      let notice = 'Message added successfully.';
      if (file) {
        const form = new FormData(); form.append('file', file);
        try {
          await apiRequest(`${base}/${result.data.id}/attachments`, token, { method: 'POST', body: form });
          notice = 'Message and attachment added successfully.';
        } catch {
          notice = 'Message added. Attachment upload failed. Retry from message details.';
        }
      }
      onCreated(result.data.id, notice);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add the message.');
    } finally { submitting.current = false; setBusy(false); }
  }

  return <dialog ref={openDialog} className="add-message-dialog" aria-labelledby="add-message-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <div className="add-message-header"><div><p className="eyebrow">WORKSPACE INBOX</p><h2 id="add-message-title">Add message</h2><p className="muted">Submit a conversation for classification and review.</p></div><button type="button" className="close-button" aria-label="Close add message" disabled={busy} onClick={onClose}>×</button></div>
      <fieldset className="add-message-fields" disabled={busy}>
        {error && <div className="alert error" role="alert">{error}</div>}
        <label className="field-label">Source<select value={source} disabled={busy} onChange={(event) => setSource(event.target.value as Source)}>{sources.map((item) => <option key={item} value={item}>{labels[item]}</option>)}</select></label>
        <label className="field-label">Sender<input autoFocus required maxLength={255} type={source === 'EMAIL' ? 'email' : 'text'} value={sender} onChange={(event) => setSender(event.target.value)} placeholder={source === 'EMAIL' ? 'sender@example.com' : 'Name or phone number'} /></label>
        {source === 'EMAIL' && <label className="field-label">Recipient email<input required type="email" maxLength={255} value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="team@example.com" /></label>}
        {source === 'WEB_UPLOAD' && <label className="field-label">Media reference<input required maxLength={2048} value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="Existing media URL or reference" /></label>}
        <label className="field-label">Message content<textarea required maxLength={20000} rows={5} value={content} onChange={(event) => setContent(event.target.value)} placeholder="Enter the original message…" /></label>
        <div className="add-message-grid"><label className="field-label">External ID <span className="optional">Optional</span><input maxLength={255} value={externalId} onChange={(event) => setExternalId(event.target.value)} placeholder="Source message ID" /></label>
          <label className="field-label">Received at <span className="optional">Optional · local time</span><input type="datetime-local" value={timestamp} onChange={(event) => setTimestamp(event.target.value)} /></label></div>
        <label className="field-label">Attachment <span className="optional">Optional</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><span className="optional">PDF, PNG, JPEG or text. Server size limits apply.</span></label>
      </fieldset>
      <div className="add-message-footer"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Adding message…' : 'Add message'}</button></div>
    </form>
  </dialog>;
}
