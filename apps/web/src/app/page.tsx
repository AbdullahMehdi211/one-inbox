'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ApiError, apiRequest, apiUrl } from '@/lib/api';
import { AddMessageDialog } from './add-message-dialog';

type User = { id: string; name: string; email: string; status?: string };
type Workspace = { id: string; name: string; slug: string; members?: Array<{ role: 'OWNER' | 'ADMIN' | 'AGENT' }> };
type Department = { id: string; name: string; isActive: boolean; description?: string | null };
type Member = { id: string; role: 'OWNER' | 'ADMIN' | 'AGENT'; status: string; user: User };
type Processing = { status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'RETRY_PENDING'; attemptCount?: number; maxAttempts?: number; lastErrorCategory?: string | null; completedAt?: string | null };
type Message = {
  id: string; source: string; type: string; sender?: string | null; subject?: string | null; content?: string | null;
  externalId?: string | null; status: string; classificationConfidence?: number | null; classificationReason?: string | null;
  departmentId?: string | null; assignedToId?: string | null; receivedAt: string; createdAt: string;
  reviewedAt?: string | null; reviewedById?: string | null;
  department?: { id: string; name: string } | null; assignedTo?: User | null; processing?: Processing | null;
};
type Attachment = { id: string; originalFilename: string; mimeType: string; extension: string; sizeBytes: number; uploadedById?: string | null; createdAt: string };
type Activity = { id: string; action: string; description: string; metadata?: Record<string, unknown> | null; createdAt: string; performedBy?: User | null };
type PageResult<T> = { data: T[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean } };
type View = 'all' | 'my_assigned' | 'unassigned' | 'needs_review' | 'confirmed' | 'failed_processing';
type Section = 'inbox' | 'departments' | 'team' | 'settings';

const tokenKey = 'oneinbox.session';
const workspaceKey = 'oneinbox.workspace';
function subscribeSession(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener('oneinbox-session', onChange);
  return () => { window.removeEventListener('storage', onChange); window.removeEventListener('oneinbox-session', onChange); };
}
function readSessionToken() { return typeof window === 'undefined' ? null : sessionStorage.getItem(tokenKey); }
function writeSessionToken(value: string | null) {
  if (value) sessionStorage.setItem(tokenKey, value); else sessionStorage.removeItem(tokenKey);
  window.dispatchEvent(new Event('oneinbox-session'));
}
const viewItems: Array<{ id: View; label: string; icon: string }> = [
  { id: 'all', label: 'All messages', icon: '▤' },
  { id: 'my_assigned', label: 'My assigned', icon: '◉' },
  { id: 'unassigned', label: 'Unassigned', icon: '○' },
  { id: 'needs_review', label: 'Needs review', icon: '◷' },
  { id: 'confirmed', label: 'Confirmed', icon: '✓' },
  { id: 'failed_processing', label: 'Failed processing', icon: '!' },
];

function messageError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

function dateLabel(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function shortDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U';
}

function statusClass(status?: string | null): string {
  return `status-pill status-${(status || 'unknown').toLowerCase().replaceAll('_', '-')}`;
}

function isProcessing(message: Message | null | undefined): boolean {
  if (!message) return false;
  if (message.processing) return ['PENDING', 'PROCESSING', 'RETRY_PENDING'].includes(message.processing.status);
  return message.status === 'RECEIVED' && message.processing === undefined;
}

export default function Home() {
  const [addingMessage, setAddingMessage] = useState(false);
  const token = useSyncExternalStore(subscribeSession, readSessionToken, () => null);
  const [user, setUser] = useState<User | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerMode, setRegisterMode] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [section, setSection] = useState<Section>('inbox');
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('');
  const [processingStatus, setProcessingStatus] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minConfidence, setMinConfidence] = useState('');
  const [maxConfidence, setMaxConfidence] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<PageResult<Message> | null>(null);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [stats, setStats] = useState<Record<View, number>>({ all: 0, my_assigned: 0, unassigned: 0, needs_review: 0, confirmed: 0, failed_processing: 0 });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [detail, setDetail] = useState<Message | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [assignment, setAssignment] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewDepartment, setReviewDepartment] = useState('');
  const reviewSubmitting = useRef(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ messageId: string; kind: 'success' | 'error'; text: string } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  const selectedMessage = detail?.id === selected?.id ? detail : selected;
  const selectedProcessing = isProcessing(selectedMessage);
  const hasProcessing = !!list?.data.some(isProcessing) || isProcessing(selectedMessage);
  const latestList = useRef(list);
  useEffect(() => { latestList.current = list; }, [list]);
  const workspace = workspaces.find((item) => item.id === workspaceId) ?? null;
  const role = workspace?.members?.[0]?.role ?? 'AGENT';
  const isAdmin = role === 'OWNER' || role === 'ADMIN';
  const activeView = viewItems.find((item) => item.id === view) ?? viewItems[0];

  const signOut = useCallback(() => {
    writeSessionToken(null);
    sessionStorage.removeItem(workspaceKey);
    setUser(null); setWorkspaces([]); setWorkspaceId(''); setSelected(null); setDetail(null); setWorkspaceBusy(false);
  }, []);

  const handleError = useCallback((error: unknown) => {
    if ((error as ApiError)?.status === 401) {
      signOut();
      return 'Your session expired. Please sign in again.';
    }
    return messageError(error);
  }, [signOut]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    Promise.all([
      apiRequest<User>('/auth/me', token, { signal: controller.signal }),
      apiRequest<Workspace[]>('/workspaces', token, { signal: controller.signal }),
    ]).then(([profile, available]) => {
      setUser(profile); setWorkspaces(available); setWorkspaceError('');
      const savedId = sessionStorage.getItem(workspaceKey);
      const next = available.find((item) => item.id === savedId)?.id ?? available[0]?.id ?? '';
      setWorkspaceId(next);
      if (next) sessionStorage.setItem(workspaceKey, next);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setWorkspaceError(handleError(error));
    }).finally(() => { if (!controller.signal.aborted) setWorkspaceBusy(false); });
    return () => controller.abort();
  }, [token, handleError]);

  useEffect(() => {
    if (!token || !workspaceId) return;
    const controller = new AbortController();
    Promise.all([
      apiRequest<Department[]>(`/workspaces/${workspaceId}/departments`, token, { signal: controller.signal }),
      apiRequest<Member[]>(`/workspaces/${workspaceId}/members`, token, { signal: controller.signal }),
    ]).then(([departmentRows, memberRows]) => { setDepartments(departmentRows); setMembers(memberRows); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setNotice(handleError(error)); });
    return () => controller.abort();
  }, [token, workspaceId, refreshKey, handleError]);

  useEffect(() => {
    if (!token || !workspaceId) return;
    const controller = new AbortController();
    Promise.all(viewItems.map(async ({ id }) => {
      const result = await apiRequest<PageResult<Message>>(`/workspaces/${workspaceId}/messages?view=${id}&page=1&limit=1`, token, { signal: controller.signal });
      return [id, result.pagination.total] as const;
    })).then((entries) => setStats(Object.fromEntries(entries) as Record<View, number>))
      .catch((error: unknown) => { if (!controller.signal.aborted && (error as ApiError)?.status === 401) handleError(error); });
    return () => controller.abort();
  }, [token, workspaceId, refreshKey, handleError]);

  const listPath = useMemo(() => {
      const params = new URLSearchParams({ view, page: String(page), limit: '20', sortBy: 'createdAt', sortOrder: 'desc' });
      if (query.trim()) params.set('search', query.trim());
      if (departmentId) params.set('departmentId', departmentId);
      if (source) params.set('source', source);
      if (status) params.set('status', status);
      if (processingStatus) params.set('processingStatus', processingStatus);
      if (assignedToId) params.set('assignedToId', assignedToId);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (minConfidence) params.set('minConfidence', minConfidence);
      if (maxConfidence) params.set('maxConfidence', maxConfidence);
      return `/workspaces/${workspaceId}/messages?${params.toString()}`;
  }, [workspaceId, view, page, query, departmentId, source, status, processingStatus, assignedToId, dateFrom, dateTo, minConfidence, maxConfidence]);

  useEffect(() => {
    if (!token || !workspaceId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setListBusy(true); setListError('');
      apiRequest<PageResult<Message>>(listPath, token, { signal: controller.signal })
        .then(setList).catch((error: unknown) => { if (!controller.signal.aborted) setListError(handleError(error)); })
        .finally(() => { if (!controller.signal.aborted) setListBusy(false); });
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [token, workspaceId, listPath, refreshKey, handleError]);

  const selectedId = selected?.id;
  useEffect(() => {
    if (!token || !workspaceId || section !== 'inbox' || !hasProcessing) return;
    const controller = new AbortController();
    let timer: number;
    const poll = async () => {
      try {
        const result = await apiRequest<PageResult<Message>>(listPath, token, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const completed = latestList.current?.data.some((previous) =>
          isProcessing(previous) && !isProcessing(result.data.find((item) => item.id === previous.id)));
        setList(result); setListError('');
        if (completed) setRefreshKey((value) => value + 1);
        if (selectedId && selectedProcessing) {
          const base = `/workspaces/${workspaceId}/messages/${selectedId}`;
          const [message, processing] = await Promise.all([
            apiRequest<Message>(base, token, { signal: controller.signal }),
            apiRequest<Processing>(`${base}/processing`, token, { signal: controller.signal }).catch((error: unknown) => {
              if ((error as ApiError).status === 404) return null;
              throw error;
            }),
          ]);
          if (controller.signal.aborted) return;
          setDetail((current) => current?.id === selectedId ? { ...current, ...message, processing } : current);
          setDetailError('');
          if (!isProcessing({ ...message, processing })) setRefreshKey((value) => value + 1);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = handleError(error);
          setListError(message);
          if (selectedId && selectedProcessing) setDetailError(`${message} Automatic refresh will retry.`);
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), 5000);
      }
    };
    timer = window.setTimeout(() => void poll(), 5000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [token, workspaceId, section, hasProcessing, selectedId, selectedProcessing, listPath, handleError]);

  const refreshDetail = useCallback(async (messageId: string, fallbackProcessing?: Processing | null, currentToken = token, currentWorkspace = workspaceId) => {
    if (!currentToken || !currentWorkspace) return;
    setDetailBusy(true); setDetailError('');
    const base = `/workspaces/${currentWorkspace}/messages/${messageId}`;
    try {
      const [messageResult, activityResult, attachmentResult, processingResult] = await Promise.allSettled([
        apiRequest<Message>(base, currentToken),
        apiRequest<PageResult<Activity>>(`${base}/activities?page=1&limit=30`, currentToken),
        apiRequest<Attachment[]>(`${base}/attachments`, currentToken),
        apiRequest<Processing>(`${base}/processing`, currentToken),
      ]);
      if (messageResult.status === 'rejected') throw messageResult.reason;
      const full = { ...messageResult.value, processing: processingResult.status === 'fulfilled' ? processingResult.value : fallbackProcessing ?? null };
      setDetail((current) => current?.id === messageId ? full : current);
      setActivities(activityResult.status === 'fulfilled' ? activityResult.value.data : []);
      setAttachments(attachmentResult.status === 'fulfilled' ? attachmentResult.value : []);
      const optionalErrors = [activityResult, attachmentResult, processingResult].filter((result) => result.status === 'rejected');
      if (optionalErrors.length) setDetailError('Some message history or attachment information could not be loaded.');
    } catch (error) {
      setDetailError(handleError(error));
    } finally { setDetailBusy(false); }
  }, [token, workspaceId, handleError]);

  const clearFilters = () => {
    setDepartmentId(''); setSource(''); setStatus(''); setProcessingStatus(''); setAssignedToId('');
    setDateFrom(''); setDateTo(''); setMinConfidence(''); setMaxConfidence(''); setQuery(''); setPage(1);
  };

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginBusy(true); setLoginError(''); setLoginSuccess(false);
    try {
      const response = await fetch(apiUrl('/auth/login'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email: loginEmail, password: loginPassword }), credentials: 'omit', cache: 'no-store' });
      const body = await response.json();
      if (!response.ok || typeof body.accessToken !== 'string') throw new Error(response.status >= 500 ? 'Sign in is temporarily unavailable.' : body.message || 'Unable to sign in.');
      setWorkspaceBusy(true); writeSessionToken(body.accessToken);
      setUser(body.user); setLoginPassword('');
    } catch (error) { setLoginError(messageError(error)); } finally { setLoginBusy(false); }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginBusy(true); setLoginError(''); setLoginSuccess(false);
    try {
      const response = await fetch(apiUrl('/auth/register'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ name: loginName, email: loginEmail, password: loginPassword }), credentials: 'omit', cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(response.status >= 500 ? 'Registration is temporarily unavailable.' : body.message || 'Unable to create account.');
      setRegisterMode(false); setLoginPassword(''); setLoginSuccess(true); setLoginError('Registration complete. Sign in with your new account.');
    } catch (error) { setLoginError(messageError(error)); } finally { setLoginBusy(false); }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!token || !newWorkspaceName.trim()) return;
    setWorkspaceBusy(true); setWorkspaceError('');
    try {
      await apiRequest('/workspaces', token, { method: 'POST', body: JSON.stringify({ name: newWorkspaceName.trim(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }) });
      const next = await apiRequest<Workspace[]>('/workspaces', token);
      setWorkspaces(next); setWorkspaceId(next[0]?.id ?? '');
      if (next[0]) sessionStorage.setItem(workspaceKey, next[0].id);
      setCreatingWorkspace(false); setNewWorkspaceName('');
    } catch (error) { setWorkspaceError(handleError(error)); } finally { setWorkspaceBusy(false); }
  }

  async function performAction(action: () => Promise<unknown>, success: string) {
    if (!token) return;
    setActionBusy(true); setNotice('');
    try {
      await action(); setNotice(success); setRefreshKey((value) => value + 1);
      if (selected) await refreshDetail(selected.id, selected.processing);
    } catch (error) { setNotice(handleError(error)); } finally { setActionBusy(false); }
  }

  function openMessage(message: Message) {
    setReviewNote(''); setReviewDepartment(''); setReviewFeedback(null);
    setSelected(message); setDetail(message); setAssignment(message.assignedToId ?? '');
    void refreshDetail(message.id, message.processing);
  }

  function messageCreated(id: string, notification: string) {
    setAddingMessage(false); setNotice(notification); setRefreshKey((value) => value + 1);
    clearFilters(); setSection('inbox'); setView('all'); setSelected(null); setDetail(null);
    if (!token) return;
    void apiRequest<Message>(`/workspaces/${workspaceId}/messages/${id}`, token).then((message) => {
      openMessage(message);
    }).catch(() => setNotice(`${notification} Open it from the inbox to view details.`));
  }

  async function assignMessage() {
    if (!selected || !token) return;
    await performAction(() => apiRequest(`/workspaces/${workspaceId}/messages/${selected.id}/assignment`, token, { method: 'PATCH', body: JSON.stringify({ assignedToId: assignment || null }) }), assignment ? 'Message assignment updated.' : 'Message unassigned.');
  }

  async function reviewMessage(action: 'CONFIRM' | 'REJECT', correctDepartment = false) {
    if (!selectedMessage || !token || reviewSubmitting.current ||
        !['CLASSIFIED', 'NEEDS_REVIEW'].includes(selectedMessage.status)) return;
    const messageId = selectedMessage.id;
    if (correctDepartment && (!departments.some((item) => item.id === reviewDepartment && item.isActive) ||
        reviewDepartment === selectedMessage.departmentId)) return;
    const body: { action: 'CONFIRM' | 'REJECT'; reviewNote?: string; departmentId?: string } = { action };
    if (reviewNote.trim()) body.reviewNote = reviewNote.trim();
    if (action === 'CONFIRM' && correctDepartment) body.departmentId = reviewDepartment;
    reviewSubmitting.current = true;
    setActionBusy(true); setReviewFeedback(null);
    try {
      const updated = await apiRequest<Message>(`/workspaces/${workspaceId}/messages/${messageId}/review`, token, { method: 'PATCH', body: JSON.stringify(body) });
      const text = action === 'REJECT' ? 'Message rejected.' : correctDepartment ? 'Department corrected and message confirmed.' : 'Message confirmed.';
      setDetail((current) => current?.id === messageId ? { ...current, ...updated, processing: current.processing } : current);
      setReviewFeedback({ messageId, kind: 'success', text });
      setNotice(text); setRefreshKey((value) => value + 1);
      setReviewNote(''); setReviewDepartment('');
      await refreshDetail(messageId, selectedMessage.processing);
    } catch (error) {
      setReviewFeedback({ messageId, kind: 'error', text: handleError(error) });
      if ((error as ApiError).status === 409) {
        setRefreshKey((value) => value + 1);
        await refreshDetail(messageId, selectedMessage.processing);
      }
    } finally {
      reviewSubmitting.current = false;
      setActionBusy(false);
    }
  }

  async function uploadAttachment(file?: File) {
    if (!selected || !token || !file) return;
    setUploadBusy(true);
    const form = new FormData(); form.append('file', file);
    try {
      await apiRequest(`/workspaces/${workspaceId}/messages/${selected.id}/attachments`, token, { method: 'POST', body: form });
      await refreshDetail(selected.id, selected.processing); setNotice('Attachment uploaded.');
    } catch (error) { setNotice(handleError(error)); } finally { setUploadBusy(false); }
  }

  async function downloadAttachment(attachment: Attachment) {
    if (!selected || !token) return;
    try {
      const blob = await apiRequest<Blob>(`/workspaces/${workspaceId}/messages/${selected.id}/attachments/${attachment.id}/download`, token);
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = attachment.originalFilename; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    } catch (error) { setNotice(handleError(error)); }
  }

  async function deleteAttachment(attachment: Attachment) {
    if (!selected || !token) return;
    await performAction(() => apiRequest(`/workspaces/${workspaceId}/messages/${selected.id}/attachments/${attachment.id}`, token, { method: 'DELETE' }), 'Attachment deleted.');
  }

  async function changeDepartment(department: Department) {
    if (!token || !isAdmin) return;
    await performAction(() => apiRequest(`/workspaces/${workspaceId}/departments/${department.id}`, token, { method: 'PATCH', body: JSON.stringify({ isActive: !department.isActive }) }), `${department.name} ${department.isActive ? 'deactivated' : 'activated'}.`);
  }

  const counts = useMemo(() => ({ total: stats.all, unassigned: stats.unassigned, review: stats.needs_review, confirmed: stats.confirmed, failed: stats.failed_processing }), [stats]);

  if (!token) return (
    <main className="auth-screen">
      <section className="auth-intro"><div className="brand-lockup"><span className="brand-mark">O</span><span>one<span>inbox</span></span></div><div><p className="eyebrow light">CUSTOMER OPERATIONS, IN SYNC</p><h1>Every conversation,<br /><em>right where it belongs.</em></h1><p>One calm workspace for your team to read, route, and resolve customer messages.</p></div><div className="auth-footnote"><span className="online-dot" /> Built for focused teams</div></section>
      <section className="auth-form-wrap"><form className="auth-card" onSubmit={registerMode ? register : login}><div className="mobile-brand brand-lockup"><span className="brand-mark">O</span><span>one<span>inbox</span></span></div><p className="eyebrow">{registerMode ? 'GET STARTED' : 'WELCOME BACK'}</p><h2>{registerMode ? 'Create your account' : 'Sign in to your workspace'}</h2><p className="muted">{registerMode ? 'Set up an account to start a private workspace.' : 'Use your One Inbox account to continue.'}</p>
        {loginError && <div className={`alert ${loginSuccess ? 'success' : 'error'}`} role={loginSuccess ? 'status' : 'alert'}>{loginError}</div>}
        {registerMode && <label className="field-label">Your name<input autoComplete="name" type="text" required minLength={2} maxLength={80} value={loginName} onChange={(event) => setLoginName(event.target.value)} placeholder="Your name" /></label>}
        <label className="field-label">Email address<input autoComplete="email" type="email" required value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="you@company.com" /></label>
        <label className="field-label">Password<input autoComplete={registerMode ? 'new-password' : 'current-password'} type="password" required minLength={registerMode ? 8 : undefined} maxLength={registerMode ? 72 : undefined} pattern={registerMode ? '^(?=.*[A-Za-z])(?=.*[0-9]).+$' : undefined} title={registerMode ? 'Use at least 8 characters, including a letter and a number.' : undefined} value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder={registerMode ? 'At least 8 characters' : 'Enter your password'} /></label>
        <button className="button primary full" disabled={loginBusy}>{loginBusy ? <><span className="spinner" /> {registerMode ? 'Creating account…' : 'Signing in…'}</> : registerMode ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
        <p className="auth-note">{registerMode ? 'Password must contain a letter and a number.' : 'Your session stays in this browser tab and is cleared when you sign out.'}</p>
        <button type="button" className="text-button auth-mode-toggle" onClick={() => { setRegisterMode(!registerMode); setLoginError(''); setLoginSuccess(false); setLoginPassword(''); }}>{registerMode ? 'Already have an account? Sign in' : 'New to One Inbox? Create an account'}</button>
      </form><div className="auth-copyright">© One Inbox · Private workspace messaging</div></section>
    </main>
  );

  if (workspaceBusy && workspaces.length === 0) return <main className="boot-screen"><div className="spinner large" /><span>Connecting to your workspaces…</span></main>;

  if (!workspace && !workspaceBusy) return (
    <main className="empty-workspaces"><div className="brand-lockup"><span className="brand-mark">O</span><span>one<span>inbox</span></span></div><div className="empty-workspace-card"><span className="empty-icon">⌂</span><p className="eyebrow">GET STARTED</p><h1>Your workspace starts here.</h1><p className="muted">Create a workspace to bring your team’s customer conversations together.</p>
      {workspaceError && <div className="alert error">{workspaceError}</div>}
      {creatingWorkspace ? <form onSubmit={createWorkspace}><label className="field-label">Workspace name<input required maxLength={100} value={newWorkspaceName} onChange={(event) => setNewWorkspaceName(event.target.value)} placeholder="e.g. Northstar Realty" /></label><div className="button-row"><button className="button primary" disabled={workspaceBusy}>Create workspace</button><button type="button" className="button subtle" onClick={() => setCreatingWorkspace(false)}>Cancel</button></div></form> : <button className="button primary" onClick={() => setCreatingWorkspace(true)}>Create a workspace <span>→</span></button>}
      <button className="text-button signout-link" onClick={signOut}>Sign out</button></div></main>
  );

  const navToView = (next: View) => { setSection('inbox'); setView(next); setPage(1); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup sidebar-brand"><span className="brand-mark">O</span><span>one<span>inbox</span></span></div>
        <label className="workspace-select-label"><span>WORKSPACE</span><select aria-label="Select workspace" value={workspaceId} onChange={(event) => { const next = event.target.value; setWorkspaceId(next); sessionStorage.setItem(workspaceKey, next); setSelected(null); setDetail(null); setActivities([]); setAttachments([]); setList(null); setListError(''); setDepartments([]); setMembers([]); setStats({ all: 0, my_assigned: 0, unassigned: 0, needs_review: 0, confirmed: 0, failed_processing: 0 }); setPage(1); }}>
          {workspaces.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select><span className="select-chevron">⌄</span></label>
        <div className="sidebar-nav"><p className="nav-heading">WORKSPACE</p>
          <button className={`nav-item ${section === 'inbox' && view === 'all' ? 'active' : ''}`} onClick={() => navToView('all')}><span className="nav-icon">◫</span> Dashboard</button>
          {viewItems.map((item) => <button key={item.id} className={`nav-item ${section === 'inbox' && view === item.id && item.id !== 'all' ? 'active' : ''}`} onClick={() => navToView(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.id === 'needs_review' && stats.needs_review > 0 && <b className="nav-count">{stats.needs_review}</b>}</button>)}
          <p className="nav-heading management-heading">MANAGE</p>
          <button className={`nav-item ${section === 'departments' ? 'active' : ''}`} onClick={() => setSection('departments')}><span className="nav-icon">▦</span> Departments</button>
          <button className={`nav-item ${section === 'team' ? 'active' : ''}`} onClick={() => setSection('team')}><span className="nav-icon">♙</span> Team members</button>
          <button className={`nav-item ${section === 'settings' ? 'active' : ''}`} onClick={() => setSection('settings')}><span className="nav-icon">⚙</span> Settings</button>
        </div>
        <div className="sidebar-bottom"><div className="workspace-health"><span className="online-dot" /><span>Workspace connected</span><span className="health-check">✓</span></div><div className="profile-row"><div className="avatar">{initials(user?.name ?? 'User')}</div><div className="profile-info"><strong>{user?.name ?? 'Workspace member'}</strong><span>{role.toLowerCase()}</span></div><button className="logout-button" title="Sign out" aria-label="Sign out" onClick={signOut}>↗</button></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div className="breadcrumbs"><span>{workspace?.name}</span><i>/</i><strong>{section === 'inbox' ? activeView.label : section === 'team' ? 'Team members' : section === 'departments' ? 'Departments' : 'Settings'}</strong></div><div className="topbar-right"><span className="topbar-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span><div className="top-avatar">{initials(user?.name ?? 'User')}</div></div></header>
        <div className="page-content">
          {notice && <div className={`toast ${selectedMessage ? 'toast-over-detail' : ''}`} role="status"><span>✓</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}

          {section === 'inbox' && <>
            <div className="page-heading"><div><p className="eyebrow">YOUR TEAM’S COMMUNICATION HUB</p><h1>{view === 'all' ? 'Good work starts with a clear inbox.' : activeView.label}</h1><p className="muted">{view === 'all' ? 'Stay close to every conversation and keep things moving.' : `A focused view of ${activeView.label.toLowerCase()}.`}</p></div><div className="heading-actions"><span className="live-chip"><span className="online-dot" /> Live inbox</span><button className="button primary" onClick={() => setAddingMessage(true)}>+ Add Message</button></div></div>
            <section className="stats-grid" aria-label="Inbox summary">
              <button className="stat-card total-stat" onClick={() => navToView('all')}><span className="stat-top"><span>Total messages</span><span className="stat-symbol">▤</span></span><strong>{counts.total.toLocaleString()}</strong><small>Across this workspace</small></button>
              <button className="stat-card" onClick={() => navToView('unassigned')}><span className="stat-top"><span>Unassigned</span><span className="stat-symbol amber">○</span></span><strong>{counts.unassigned.toLocaleString()}</strong><small>Waiting for an owner</small></button>
              <button className="stat-card" onClick={() => navToView('needs_review')}><span className="stat-top"><span>Needs review</span><span className="stat-symbol violet">◷</span></span><strong>{counts.review.toLocaleString()}</strong><small>Human attention needed</small></button>
              <button className="stat-card" onClick={() => navToView('confirmed')}><span className="stat-top"><span>Confirmed</span><span className="stat-symbol green">✓</span></span><strong>{counts.confirmed.toLocaleString()}</strong><small>Reviewed and resolved</small></button>
              <button className="stat-card failed-stat" onClick={() => navToView('failed_processing')}><span className="stat-top"><span>Failed processing</span><span className="stat-symbol red">!</span></span><strong>{counts.failed.toLocaleString()}</strong><small>Admin retry available</small></button>
            </section>

            <section className="inbox-card">
              <div className="inbox-card-heading"><div><h2>{activeView.label}</h2><p>{list?.pagination.total.toLocaleString() ?? '—'} conversations <span className="heading-separator">·</span> Latest activity first</p></div><div className="heading-view"><span className="view-dot" /> Workspace inbox</div></div>
              <div className="toolbar"><div className="search-box"><span>⌕</span><input aria-label="Search messages" placeholder="Search messages, senders, subjects…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />{query && <button onClick={() => setQuery('')} aria-label="Clear search">×</button>}</div><button className="button subtle refresh-button" onClick={() => setRefreshKey((value) => value + 1)} disabled={listBusy}><span className={listBusy ? 'refresh spinning' : 'refresh'}>↻</span> Refresh</button></div>
              <div className="filters-grid">
                <label><span>View</span><select value={view} onChange={(event) => { setView(event.target.value as View); setPage(1); }}>{viewItems.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
                <label><span>Department</span><select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setPage(1); }}><option value="">All departments</option>{departments.filter((item) => item.isActive).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
                <label><span>Channel</span><select value={source} onChange={(event) => { setSource(event.target.value); setPage(1); }}><option value="">All channels</option>{['WHATSAPP', 'EMAIL', 'SMS', 'WEB_UPLOAD', 'API'].map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
                <label><span>Message status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{['RECEIVED', 'CLASSIFIED', 'NEEDS_REVIEW', 'CONFIRMED', 'REJECTED'].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>Processing</span><select value={processingStatus} onChange={(event) => { setProcessingStatus(event.target.value); setPage(1); }}><option value="">All processing</option>{['PENDING', 'PROCESSING', 'RETRY_PENDING', 'COMPLETED', 'FAILED'].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>Assigned to</span><select value={assignedToId} onChange={(event) => { setAssignedToId(event.target.value); setPage(1); }}><option value="">Any teammate</option>{members.map((member) => <option key={member.user.id} value={member.user.id}>{member.user.name}</option>)}</select></label>
                <label><span>Received after</span><input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} /></label>
                <label><span>Received before</span><input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} /></label>
                <label><span>Min confidence</span><input type="number" min="0" max="1" step="0.05" placeholder="0.00" value={minConfidence} onChange={(event) => { setMinConfidence(event.target.value); setPage(1); }} /></label>
                <label><span>Max confidence</span><input type="number" min="0" max="1" step="0.05" placeholder="1.00" value={maxConfidence} onChange={(event) => { setMaxConfidence(event.target.value); setPage(1); }} /></label>
                <button className="text-button clear-filters" onClick={clearFilters}>Clear filters <span>↗</span></button>
              </div>
              {listError && <div className="inline-error">{listError}</div>}
              <div className="table-wrap"><table><thead><tr><th>CONTACT</th><th>MESSAGE</th><th>CHANNEL</th><th>DEPARTMENT</th><th>CONFIDENCE</th><th>ASSIGNED TO</th><th>STATUS</th><th>PROCESSING</th><th>RECEIVED</th></tr></thead>
                <tbody>{listBusy && !list ? <tr><td colSpan={9}><div className="table-state"><span className="spinner" /> Loading conversations…</div></td></tr> : list?.data.length ? list.data.map((message) => <tr key={message.id} className={`message-row ${message.status === 'NEEDS_REVIEW' ? 'review-row' : ''} ${selected?.id === message.id ? 'selected-row' : ''}`} onClick={() => openMessage(message)}>
                  <td><div className="contact-cell"><div className={`contact-avatar ${message.source.toLowerCase()}`}>{initials(message.sender || 'Unknown')}</div><div><strong>{message.sender || 'Unknown sender'}</strong><small>{message.source === 'EMAIL' ? 'Email contact' : 'Customer'}</small></div></div></td>
                  <td><div className="message-cell"><strong>{message.subject || `${message.type.toLowerCase()} message`}</strong><span>{message.content || 'No text preview available'}</span></div></td>
                  <td><span className="channel"><span className={`channel-mark ${message.source.toLowerCase()}`}>{message.source === 'EMAIL' ? '✉' : message.source === 'WHATSAPP' ? '◉' : message.source === 'SMS' ? '▱' : '↗'}</span>{message.source.replace('_', ' ')}</span></td>
                  <td>{message.department ? <span className="department-label"><i />{message.department.name}</span> : <span className="empty-value">Uncategorized</span>}</td>
                  <td>{typeof message.classificationConfidence === 'number' ? <span className={`confidence ${message.classificationConfidence < 0.75 ? 'low-confidence' : ''}`}><span><i style={{ width: `${Math.round(message.classificationConfidence * 100)}%` }} /></span>{Math.round(message.classificationConfidence * 100)}%</span> : <span className="empty-value">—</span>}</td>
                  <td>{message.assignedTo ? <span className="assigned-person"><span className="mini-avatar">{initials(message.assignedTo.name)}</span>{message.assignedTo.name}</span> : <span className="unassigned-label">Unassigned</span>}</td>
                  <td><span className={statusClass(message.status)}>{message.status.replaceAll('_', ' ').toLowerCase()}</span></td>
                  <td><span className={statusClass(message.processing?.status)}>{message.processing?.status?.replaceAll('_', ' ').toLowerCase() ?? 'not queued'}</span></td>
                  <td className="received-cell">{shortDate(message.receivedAt)}</td>
                </tr>) : <tr><td colSpan={9}><div className="table-state empty-table"><div className="empty-table-icon">⌕</div><strong>{listError ? 'Inbox unavailable' : 'No conversations found'}</strong><span>{listError ? 'Check the API connection and try again.' : 'Try another view or adjust your filters.'}</span>{!listError && <button className="button subtle" onClick={clearFilters}>Clear filters</button>}</div></td></tr>}</tbody>
              </table></div>
              <div className="table-footer"><span>Showing {list?.data.length ? ((page - 1) * 20 + 1).toLocaleString() : '0'}–{Math.min(page * 20, list?.pagination.total ?? 0).toLocaleString()} of {(list?.pagination.total ?? 0).toLocaleString()} conversations</span><div className="pagination"><button className="button subtle" disabled={!list?.pagination.hasPreviousPage || listBusy} onClick={() => setPage((value) => Math.max(1, value - 1))}>← Previous</button><span>Page {list?.pagination.page ?? page} of {Math.max(list?.pagination.totalPages ?? 0, 1)}</span><button className="button subtle" disabled={!list?.pagination.hasNextPage || listBusy} onClick={() => setPage((value) => value + 1)}>Next →</button></div></div>
            </section>
          </>}

          {section === 'departments' && <section className="management-page"><div className="page-heading"><div><p className="eyebrow">ROUTING & OWNERSHIP</p><h1>Departments</h1><p className="muted">Organize conversations around the work your team does.</p></div></div><div className="management-card"><div className="management-card-head"><div><h2>Workspace departments</h2><p>{departments.length} configured departments</p></div><span className="count-chip">{departments.filter((item) => item.isActive).length} active</span></div>{departments.map((department) => <div className="department-row" key={department.id}><div className="department-icon">{department.name[0]}</div><div className="department-copy"><strong>{department.name}</strong><span>{department.description || 'Messages routed to this team.'}</span></div><span className={department.isActive ? 'active-label' : 'inactive-label'}><i />{department.isActive ? 'Active' : 'Inactive'}</span>{isAdmin && <button className="button subtle small-button" onClick={() => void changeDepartment(department)}>{department.isActive ? 'Deactivate' : 'Activate'}</button>}</div>)}</div></section>}

          {section === 'team' && <section className="management-page"><div className="page-heading"><div><p className="eyebrow">PEOPLE & PERMISSIONS</p><h1>Your team</h1><p className="muted">Workspace members and their current access levels.</p></div></div><div className="management-card"><div className="management-card-head"><div><h2>Team members</h2><p>{members.length} active members</p></div><span className="count-chip">{role.toLowerCase()} view</span></div><div className="team-table-head"><span>MEMBER</span><span>ROLE</span><span>WORKSPACE ACCESS</span></div>{members.map((member) => <div className="team-member-row" key={member.id}><div className="team-person"><div className="contact-avatar team-avatar">{initials(member.user.name)}</div><div><strong>{member.user.name}{member.user.id === user?.id && <small className="you-tag">YOU</small>}</strong><span>{member.user.email}</span></div></div><span className="role-chip">{member.role.toLowerCase()}</span><span className="active-label"><i />Active</span></div>)}</div></section>}

          {section === 'settings' && <section className="management-page"><div className="page-heading"><div><p className="eyebrow">WORKSPACE PREFERENCES</p><h1>Settings</h1><p className="muted">Workspace and account information.</p></div></div><div className="settings-grid"><div className="management-card settings-card"><div className="settings-icon">⌂</div><p className="eyebrow">CURRENT WORKSPACE</p><h2>{workspace?.name}</h2><p className="muted">Workspace ID is kept inside this session and used to scope API requests.</p><div className="settings-detail"><span>Workspace slug</span><strong>{workspace?.slug}</strong></div><div className="settings-detail"><span>Your role</span><strong>{role}</strong></div><div className="settings-detail"><span>Active teammates</span><strong>{members.length}</strong></div></div><div className="management-card settings-card"><div className="settings-icon violet-icon">✦</div><p className="eyebrow">MESSAGE PROCESSING</p><h2>Local classification</h2><p className="muted">New messages are processed in the background. Classification uses the workspace’s active departments.</p><div className="processing-note"><span className="online-dot" /> Processing status appears on each conversation.</div></div><div className="management-card settings-card"><div className="settings-icon">◎</div><p className="eyebrow">YOUR ACCOUNT</p><h2>{user?.name}</h2><p className="muted">{user?.email}</p><button className="button subtle" onClick={signOut}>Sign out of One Inbox <span>↗</span></button></div></div></section>}
        </div>
      </main>

      {addingMessage && token && workspaceId && <AddMessageDialog workspaceId={workspaceId} token={token} onClose={() => setAddingMessage(false)} onCreated={messageCreated} />}
      {selectedMessage && <div className="detail-backdrop" onClick={() => { setSelected(null); setDetail(null); }}><aside className="detail-panel" onClick={(event) => event.stopPropagation()}>
        <div className="detail-header"><div><p className="eyebrow">MESSAGE DETAILS</p><span className="detail-id">{selectedMessage.source} · {selectedMessage.type}</span></div><button className="close-button" aria-label="Close message details" onClick={() => { setSelected(null); setDetail(null); }}>×</button></div>
        {detailBusy && <div className="detail-loading"><span className="spinner" /> Loading details…</div>}
        {detailError && <div className="detail-warning">{detailError}</div>}
        <div className="detail-scroll"><div className="detail-contact"><div className="contact-avatar detail-avatar">{initials(selectedMessage.sender || 'Unknown')}</div><div><h2>{selectedMessage.sender || 'Unknown sender'}</h2><p>{selectedMessage.source === 'EMAIL' ? 'Email conversation' : 'Customer conversation'}</p></div></div>
          <div className="detail-status-line"><span className={statusClass(selectedMessage.status)}>{selectedMessage.status.replaceAll('_', ' ').toLowerCase()}</span><span className={statusClass(selectedMessage.processing?.status)}>{selectedMessage.processing?.status?.replaceAll('_', ' ').toLowerCase() ?? 'not queued'}</span></div>
          {selectedMessage.status === 'NEEDS_REVIEW' && <div className="review-notice" role="status">Awaiting staff review. Confirm the department or select a correction below.</div>}
          <section className="detail-section"><div className="section-title"><h3>Message</h3><span>{dateLabel(selectedMessage.receivedAt)}</span></div><h4>{selectedMessage.subject || 'No subject'}</h4><p className="message-body">{selectedMessage.content || 'This message has no text content.'}</p></section>
          <section className="detail-section"><div className="section-title"><h3>Classification</h3><span>{typeof selectedMessage.classificationConfidence === 'number' ? `${Math.round(selectedMessage.classificationConfidence * 100)}% confidence` : 'No confidence yet'}</span></div><div className="detail-meta"><div><span>Department</span><strong>{selectedMessage.department?.name ?? 'Uncategorized'}</strong></div><div><span>Channel</span><strong>{selectedMessage.source.replaceAll('_', ' ')}</strong></div><div><span>Message type</span><strong>{selectedMessage.type.toLowerCase()}</strong></div>{selectedMessage.classificationReason && <div className="reason-block"><span>AI explanation</span><p>{selectedMessage.classificationReason}</p></div>}</div>
            {selectedMessage.processing?.status === 'FAILED' && <div className="processing-failure"><strong>Processing needs attention</strong><span>{selectedMessage.processing.lastErrorCategory?.replaceAll('_', ' ') || 'Processing failed'} · {selectedMessage.processing.attemptCount ?? 0}/{selectedMessage.processing.maxAttempts ?? 0} attempts</span>{isAdmin && <button className="button primary small-button" disabled={actionBusy} onClick={() => void performAction(() => apiRequest(`/workspaces/${workspaceId}/messages/${selectedMessage.id}/processing/retry`, token!, { method: 'POST' }), 'Processing retry queued.')}>Retry processing</button>}</div>}
            {selectedMessage.processing?.status === 'PROCESSING' && <div className="processing-note"><span className="spinner" /> Classification is running in the background.</div>}
            {selectedMessage.status === 'RECEIVED' && (!selectedMessage.processing || selectedMessage.processing.status === 'COMPLETED') && <button className="button subtle full detail-action" disabled={actionBusy} onClick={() => void performAction(() => apiRequest(`/workspaces/${workspaceId}/messages/${selectedMessage.id}/classify`, token!, { method: 'POST' }), 'Classification requested.')}>Run classification</button>}
          </section>
          <section className="detail-section"><div className="section-title"><h3>Assignment</h3>{isAdmin && <span>Admin control</span>}</div>{selectedMessage.assignedTo ? <div className="assignment-current"><div className="mini-avatar">{initials(selectedMessage.assignedTo.name)}</div><div><strong>{selectedMessage.assignedTo.name}</strong><span>{selectedMessage.assignedTo.email}</span></div></div> : <p className="muted compact">No teammate assigned yet.</p>}{isAdmin && <div className="assignment-controls"><select value={assignment} onChange={(event) => setAssignment(event.target.value)}><option value="">Unassigned</option>{members.map((member) => <option key={member.user.id} value={member.user.id}>{member.user.name} · {member.role.toLowerCase()}</option>)}</select><button className="button primary small-button" disabled={actionBusy || assignment === (selectedMessage.assignedToId ?? '')} onClick={() => void assignMessage()}>Save</button></div>}</section>
          <section className="detail-section review-box">
            <div className="section-title"><h3>Staff review</h3><span className={statusClass(selectedMessage.status)}>{selectedMessage.status.replaceAll('_', ' ').toLowerCase()}</span></div>
            {reviewFeedback?.messageId === selectedMessage.id && <div className={reviewFeedback.kind === 'error' ? 'detail-warning' : 'review-notice'} role={reviewFeedback.kind === 'error' ? 'alert' : 'status'}>{reviewFeedback.text}</div>}
            {(selectedMessage.status === 'CLASSIFIED' || selectedMessage.status === 'NEEDS_REVIEW') ? <>
              <p className="muted compact">Suggested department: <strong>{selectedMessage.department?.name ?? 'None'}</strong>. Review the confidence and AI explanation above.</p>
              <label className="field-label">Department correction
                <select value={reviewDepartment} disabled={actionBusy} onChange={(event) => setReviewDepartment(event.target.value)}>
                  <option value="">Select another department</option>
                  {departments.filter((item) => item.isActive && item.id !== selectedMessage.departmentId).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className="field-label">Review note <span className="optional">Optional</span>
                <textarea maxLength={1000} rows={2} disabled={actionBusy} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Add a short note for the audit history" />
              </label>
              <div className="review-actions">
                <button className="button reject-button" disabled={actionBusy} onClick={() => void reviewMessage('REJECT')}>Reject</button>
                <button className="button subtle" disabled={actionBusy || !reviewDepartment} onClick={() => void reviewMessage('CONFIRM', true)}>Confirm correction</button>
                <button className="button primary" disabled={actionBusy || !selectedMessage.departmentId} onClick={() => void reviewMessage('CONFIRM')}>{actionBusy ? 'Saving…' : 'Confirm message'}</button>
              </div>
            </> : <p className="muted compact">{selectedMessage.status === 'CONFIRMED' || selectedMessage.status === 'REJECTED' ? `Reviewed${selectedMessage.reviewedAt ? ` on ${dateLabel(selectedMessage.reviewedAt)}` : ''}.` : 'Review is available after classification.'}</p>}
          </section>
          <section className="detail-section"><div className="section-title"><h3>Attachments</h3><label className={`button subtle small-button upload-button ${uploadBusy ? 'disabled' : ''}`}>{uploadBusy ? 'Uploading…' : 'Upload'}<input type="file" hidden disabled={uploadBusy} accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(event) => { void uploadAttachment(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label></div>{attachments.length ? <div className="attachment-list">{attachments.map((attachment) => <div className="attachment-row" key={attachment.id}><span className="file-icon">▤</span><div><strong>{attachment.originalFilename}</strong><span>{attachment.mimeType} · {(attachment.sizeBytes / 1024).toFixed(0)} KB</span></div><button className="icon-button" title="Download attachment" aria-label={`Download ${attachment.originalFilename}`} onClick={() => void downloadAttachment(attachment)}>↓</button>{(isAdmin || attachment.uploadedById === user?.id) && <button className="icon-button danger-icon" title="Delete attachment" aria-label={`Delete ${attachment.originalFilename}`} onClick={() => void deleteAttachment(attachment)}>×</button>}</div>)}</div> : <p className="muted compact">No attachments on this message.</p>}</section>
          <section className="detail-section activity-section"><div className="section-title"><h3>Activity history</h3><span>{activities.length} events</span></div>{activities.length ? <div className="activity-list">{activities.map((activity) => <div className="activity-item" key={activity.id}><span className="activity-dot" /><div><strong>{activity.description}</strong><span>{activity.performedBy?.name ?? 'System'} · {dateLabel(activity.createdAt)}</span>{typeof activity.metadata?.reviewNote === 'string' && <p className="activity-note">{activity.metadata.reviewNote}</p>}</div></div>)}</div> : <p className="muted compact">{detailBusy ? 'Loading activity…' : 'No activity has been recorded yet.'}</p>}</section>
        </div>
      </aside></div>}
    </div>
  );
}
