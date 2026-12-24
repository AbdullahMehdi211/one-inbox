import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const apiBaseUrl = process.env.API_BASE_URL ?? 'http://localhost:4000';
const runId = randomUUID().slice(0, 8);
const password = `InboxE2e${randomUUID().slice(0, 8)}9!`;
const email = `oneinbox.e2e.${runId}@example.test`;
const uniqueText = `Integration search ${runId} customer asks about a sales quotation`;
let api: APIRequestContext;
let token: string;
let ownerId: string;
let workspaceId: string;
let secondWorkspaceId: string;
let foreignWorkspaceId: string;
let foreignMessageId: string;
let financeId: string;
let primaryMessageId: string;
let agentToken: string;
let agentId: string;
let foreignToken: string;

async function jsonRequest<T>(path: string, options: { method?: string; token?: string; data?: unknown } = {}): Promise<T> {
  const response = await api.fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: options.token ? { Authorization: `Bearer ${options.token}` } : undefined,
    data: options.data,
  });
  const body = await response.json().catch(() => undefined);
  if (!response.ok()) throw new Error(`API ${options.method ?? 'GET'} ${path} returned ${response.status()}`);
  return body as T;
}

async function classifyWithRetry(messageId: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await api.post(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${messageId}/classify`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok()) return response.json() as Promise<{ status: string; department: { id: string } | null; classificationConfidence: number | null }>;
    if (response.status() !== 502 && response.status() !== 503) throw new Error(`Classification returned ${response.status()}`);
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  throw new Error('Local Ollama classification remained unavailable after bounded retries');
}

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Good work starts with a clear inbox.' })).toBeVisible();
  await page.getByLabel('Select workspace').selectOption(workspaceId);
  await expect(page.getByRole('main').getByText(`E2E Workspace ${runId}`)).toBeVisible();
}

test.describe('One Inbox local integration', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({ extraHTTPHeaders: { Accept: 'application/json' } });
    const register = await api.post(`${apiBaseUrl}/auth/register`, { data: { name: 'One Inbox E2E Owner', email, password } });
    expect(register.status()).toBe(201);
    const login = await api.post(`${apiBaseUrl}/auth/login`, { data: { email, password } });
    expect(login.ok()).toBeTruthy();
    token = (await login.json()).accessToken as string;
    ownerId = (await jsonRequest<{ id: string }>('/auth/me', { token })).id;

    const first = await jsonRequest<{ workspace: { id: string } }>('/workspaces', { method: 'POST', token, data: { name: `E2E Workspace ${runId}` } });
    workspaceId = first.workspace.id;
    const second = await jsonRequest<{ workspace: { id: string } }>('/workspaces', { method: 'POST', token, data: { name: `E2E Workspace B ${runId}` } });
    secondWorkspaceId = second.workspace.id;
    const departments = await jsonRequest<Array<{ id: string; name: string }>>(`/workspaces/${workspaceId}/departments`, { token });
    financeId = departments.find((department) => department.name === 'Finance')!.id;
    const agentEmail = `oneinbox.agent.${runId}@example.test`;
    await jsonRequest('/auth/register', { method: 'POST', data: { name: 'Integration Agent', email: agentEmail, password } });
    const agentLogin = await api.post(`${apiBaseUrl}/auth/login`, { data: { email: agentEmail, password } });
    agentToken = (await agentLogin.json()).accessToken as string;
    await jsonRequest(`/workspaces/${workspaceId}/members`, { method: 'POST', token, data: { email: agentEmail } });
    const members = await jsonRequest<Array<{ user: { id: string; name: string } }>>(`/workspaces/${workspaceId}/members`, { token });
    agentId = members.find((member) => member.user.name === 'Integration Agent')!.user.id;
    const created = await jsonRequest<{ data: { id: string } }>(`/workspaces/${workspaceId}/messages`, {
      method: 'POST', token,
      data: { source: 'EMAIL', type: 'TEXT', departmentId: financeId, sender: 'e2e-customer@example.test', subject: `E2E quotation ${runId}`, content: uniqueText, externalId: `e2e-${runId}` },
    });
    primaryMessageId = created.data.id;
    const foreignEmail = `oneinbox.foreign.${runId}@example.test`;
    await jsonRequest('/auth/register', { method: 'POST', data: { name: 'Foreign Workspace User', email: foreignEmail, password } });
    const foreignLogin = await api.post(`${apiBaseUrl}/auth/login`, { data: { email: foreignEmail, password } });
    foreignToken = (await foreignLogin.json()).accessToken as string;
    const foreignWorkspace = await jsonRequest<{ workspace: { id: string } }>('/workspaces', { method: 'POST', token: foreignToken, data: { name: `Foreign E2E Workspace ${runId}` } });
    foreignWorkspaceId = foreignWorkspace.workspace.id;
    const foreignMessage = await jsonRequest<{ data: { id: string } }>(`/workspaces/${foreignWorkspaceId}/messages`, {
      method: 'POST', token: foreignToken,
      data: { source: 'SMS', type: 'TEXT', sender: '+15550000000', content: `Foreign workspace ${runId}`, externalId: `foreign-${runId}` },
    });
    foreignMessageId = foreignMessage.data.id;
  });

  test.afterAll(async () => { await api?.dispose(); });

  test('serves safe liveness/readiness, security headers, and exact-origin CORS', async () => {
    const live = await api.get(`${apiBaseUrl}/health/live`);
    expect(live.status()).toBe(200);
    expect(live.headers()['x-content-type-options']).toBe('nosniff');
    expect(live.headers()['x-frame-options']).toBe('DENY');
    expect(live.headers()['content-security-policy']).toContain("default-src 'none'");
    const ready = await api.get(`${apiBaseUrl}/health/ready`);
    expect(ready.status()).toBe(200);
    expect((await ready.json()).dependencies.database).toBe('ok');
    const preflight = await api.fetch(`${apiBaseUrl}/health/live`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:3000', 'Access-Control-Request-Method': 'GET' } });
    expect(preflight.status()).toBe(204);
    expect(preflight.headers()['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  test('registers through the frontend, rejects invalid data, and signs in', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New to One Inbox? Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByLabel('Your name').fill('Browser Registration Test');
    const browserEmail = `oneinbox.browser.${randomUUID().slice(0, 8)}@example.test`;
    const browserPassword = `BrowserPass${randomUUID().slice(0, 8)}9!`;
    await page.getByLabel('Email address').fill(browserEmail);
    await page.getByLabel('Password').fill('Invalid');
    expect(await page.getByLabel('Password').evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(false);
    await page.getByLabel('Password').fill(browserPassword);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Registration complete. Sign in with your new account.')).toBeVisible();
    await page.getByLabel('Email address').fill(browserEmail);
    await page.getByLabel('Password').fill(browserPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Your workspace starts here.')).toBeVisible();
  });

  test('loads inbox records, searches, filters, opens details, and preserves session on refresh', async ({ page }) => {
    await signIn(page);
    await expect(page.getByText(`E2E quotation ${runId}`)).toBeVisible();
    await page.getByPlaceholder('Search messages').fill(uniqueText.slice(0, 20));
    await expect(page.getByText(`E2E quotation ${runId}`)).toBeVisible();
    await page.getByLabel('Channel').selectOption('EMAIL');
    await expect(page.getByText(`E2E quotation ${runId}`)).toBeVisible();
    const message = await jsonRequest<{ departmentId: string | null }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}`, { token });
    expect(message.departmentId).toBeTruthy();
    await page.getByLabel('Department').selectOption(message.departmentId!);
    await expect(page.getByText(`E2E quotation ${runId}`)).toBeVisible();
    await page.getByText(`E2E quotation ${runId}`).click();
    await expect(page.locator('.message-body')).toHaveText(uniqueText);
    const detail = await jsonRequest<Record<string, unknown>>(`/workspaces/${workspaceId}/messages/${primaryMessageId}`, { token });
    expect(detail).not.toHaveProperty('rawPayload');
    expect(detail).not.toHaveProperty('mediaUrl');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Good work starts with a clear inbox.' })).toBeVisible();
    await expect(page.getByText(`E2E quotation ${runId}`)).toBeVisible();
  });

  test('automatically shows classification after adding a message', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: /add message/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Add message' });
    await dialog.getByLabel('Sender').fill(`Customer ${runId}`);
    await dialog.getByLabel('Message content').fill('Please send the invoice and receipt for my payment.');
    await dialog.getByRole('button', { name: 'Add message' }).click();
    const details = page.locator('.detail-panel');
    await expect(details.getByRole('heading', { name: 'Classification' })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Confirm message' })).toBeVisible({ timeout: 110_000 });
    await expect(details.getByText(/\d+% confidence/)).toBeVisible();
    await expect(details.getByText('AI explanation')).toBeVisible();
    const confirmRequest = page.waitForRequest((request) => request.method() === 'PATCH' && request.url().endsWith('/review'));
    await details.getByRole('button', { name: 'Confirm message' }).click();
    expect((await confirmRequest).postDataJSON()).toEqual({ action: 'CONFIRM' });
    await expect(details.getByText('Message confirmed.')).toBeVisible();
    await expect(details.getByRole('button', { name: 'Confirm message' })).toHaveCount(0);
  });

  test('switches between authorized workspaces and denies another workspace user’s records', async ({ page }) => {
    await signIn(page);
    await page.getByLabel('Select workspace').selectOption(secondWorkspaceId);
    await expect(page.getByRole('main').getByText(`E2E Workspace B ${runId}`)).toBeVisible();
    await page.getByLabel('Select workspace').selectOption(workspaceId);
    await expect(page.getByRole('main').getByText(`E2E Workspace ${runId}`)).toBeVisible();
    const denied = await api.get(`${apiBaseUrl}/workspaces/${foreignWorkspaceId}/messages/${foreignMessageId}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(denied.status()).toBe(404);
    const deniedAttachments = await api.get(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${primaryMessageId}/attachments`, { headers: { Authorization: `Bearer ${foreignToken}` } });
    expect(deniedAttachments.status()).toBe(404);
    const deniedHistory = await api.get(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${primaryMessageId}/activities`, { headers: { Authorization: `Bearer ${foreignToken}` } });
    expect(deniedHistory.status()).toBe(404);
    const deniedProcessing = await api.get(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${primaryMessageId}/processing`, { headers: { Authorization: `Bearer ${foreignToken}` } });
    expect(deniedProcessing.status()).toBe(404);
  });

  test('assigns the message to an active member and records activity', async ({ page }) => {
    await signIn(page);
    await page.getByText(`E2E quotation ${runId}`).click();
    await page.locator('.assignment-controls select').selectOption({ label: 'One Inbox E2E Owner · owner' });
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Message assignment updated.')).toBeVisible();
    await page.locator('.assignment-controls select').selectOption(agentId);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Message assignment updated.')).toBeVisible();
    const agentForbidden = await api.patch(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${primaryMessageId}/assignment`, { headers: { Authorization: `Bearer ${agentToken}` }, data: { assignedToId: agentId } });
    expect(agentForbidden.status()).toBe(403);
    const retryForbidden = await api.post(`${apiBaseUrl}/workspaces/${workspaceId}/messages/${primaryMessageId}/processing/retry`, { headers: { Authorization: `Bearer ${agentToken}` } });
    expect(retryForbidden.status()).toBe(403);
    await page.locator('.assignment-controls select').selectOption('');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Message unassigned.')).toBeVisible();
    const history = await jsonRequest<{ data: Array<{ action: string }> }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}/activities`, { token });
    expect(history.data.some((activity) => activity.action === 'ASSIGNED')).toBeTruthy();
    expect(history.data.some((activity) => activity.action === 'REASSIGNED')).toBeTruthy();
    expect(history.data.some((activity) => activity.action === 'UNASSIGNED')).toBeTruthy();
  });

  test('uploads, downloads, and deletes a safe text attachment', async ({ page }) => {
    await signIn(page);
    await page.getByText(`E2E quotation ${runId}`).click();
    await page.locator('input[type="file"]').setInputFiles({ name: `safe-${runId}.txt`, mimeType: 'text/plain', buffer: Buffer.from('One Inbox local E2E attachment.') });
    await expect(page.getByText(`safe-${runId}.txt`)).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download safe-${runId}.txt` }).click();
    expect((await download).suggestedFilename()).toBe(`safe-${runId}.txt`);
    await page.getByRole('button', { name: `Delete safe-${runId}.txt` }).click();
    await expect(page.getByText(`safe-${runId}.txt`)).toHaveCount(0);
  });

  test('rejects a classified message through the UI and records the reviewer note', async ({ page }) => {
    const rejectionText = `Integration rejection ${randomUUID().slice(0, 8)} please review this customer request`;
    const created = await jsonRequest<{ data: { id: string } }>(`/workspaces/${workspaceId}/messages`, {
      method: 'POST', token,
      data: { source: 'SMS', type: 'TEXT', sender: '+15550000001', subject: 'E2E rejection case', content: rejectionText, externalId: `reject-${randomUUID()}` },
    });
    const messageId = created.data.id;
    const classified = await classifyWithRetry(messageId);
    expect(['CLASSIFIED', 'NEEDS_REVIEW']).toContain(classified.status);

    await signIn(page);
    await page.getByPlaceholder('Search messages').fill('E2E rejection case');
    await page.getByText('E2E rejection case').click();
    await page.locator('textarea').fill('Rejected during the local E2E integration run.');
    await page.getByRole('button', { name: 'Reject' }).click();
    await expect(page.getByText('Message rejected.')).toBeVisible();
    const result = await jsonRequest<{ status: string; reviewedById: string; reviewedAt: string | null }>(`/workspaces/${workspaceId}/messages/${messageId}`, { token });
    expect(result).toMatchObject({ status: 'REJECTED', reviewedById: ownerId });
    expect(result.reviewedAt).toBeTruthy();
    await expect(page.getByText('Rejected during the local E2E integration run.')).toBeVisible();
    const history = await jsonRequest<{ data: Array<{ action: string; metadata?: Record<string, unknown> }> }>(`/workspaces/${workspaceId}/messages/${messageId}/activities`, { token });
    expect(history.data.find((activity) => activity.action === 'REJECTED')?.metadata?.reviewNote).toBe('Rejected during the local E2E integration run.');
  });

  test('runs real Ollama classification, shows processing and activity, and rejects invalid login', async ({ page }) => {
    const classified = await classifyWithRetry(primaryMessageId);
    expect(['CLASSIFIED', 'NEEDS_REVIEW']).toContain(classified.status);
    expect(classified.department?.id).toBeTruthy();
    expect(classified.classificationConfidence).toBeGreaterThanOrEqual(0);
    let processing = await jsonRequest<{ status: string }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}/processing`, { token });
    expect(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RETRY_PENDING']).toContain(processing.status);
    if (processing.status === 'FAILED') {
      await jsonRequest(`/workspaces/${workspaceId}/messages/${primaryMessageId}/processing/retry`, { method: 'POST', token });
    }
    await expect.poll(async () => {
      processing = await jsonRequest<{ status: string }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}/processing`, { token });
      return processing.status;
    }, { timeout: 60_000, intervals: [500, 1000, 2000, 5000] }).toBe('COMPLETED');
    const history = await jsonRequest<{ data: Array<{ action: string }> }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}/activities?page=1&limit=20`, { token });
    expect(history.data.some((activity) => activity.action === 'CLASSIFIED')).toBeTruthy();

    await signIn(page);
    await page.getByText(`E2E quotation ${runId}`).click();
    await page.locator('textarea').fill('Confirmed during the local E2E integration run.');
    const current = await jsonRequest<{ departmentId: string | null }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}`, { token });
    const departments = await jsonRequest<Array<{ id: string }>>(`/workspaces/${workspaceId}/departments`, { token });
    const correction = departments.find((department) => department.id !== current.departmentId)!;
    await page.locator('.review-box select').selectOption(correction.id);
    const correctionRequest = page.waitForRequest((request) => request.method() === 'PATCH' && request.url().endsWith('/review'));
    await page.getByRole('button', { name: 'Confirm correction' }).click();
    expect((await correctionRequest).postDataJSON()).toMatchObject({ action: 'CONFIRM', departmentId: correction.id });
    await expect(page.locator('.review-box').getByText('Department corrected and message confirmed.')).toBeVisible();
    const confirmed = await jsonRequest<{ status: string; departmentId: string }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}`, { token });
    expect(confirmed.status).toBe('CONFIRMED');
    expect(confirmed.departmentId).toBe(correction.id);
    const reviewedHistory = await jsonRequest<{ data: Array<{ action: string; metadata?: Record<string, unknown> }> }>(`/workspaces/${workspaceId}/messages/${primaryMessageId}/activities?page=1&limit=20`, { token });
    const confirmation = reviewedHistory.data.find((activity) => activity.action === 'CONFIRMED');
    expect(confirmation?.metadata?.reviewNote).toBe('Confirmed during the local E2E integration run.');
    expect(reviewedHistory.data.some((activity) => activity.action === 'DEPARTMENT_CHANGED')).toBeTruthy();
    await expect(page.getByText('Confirmed during the local E2E integration run.')).toBeVisible();
    await page.getByRole('button', { name: 'Close message details' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('DefinitelyWrong9!');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });

  test('rate limits registration and login with safe 429 responses', async () => {
    let response = await api.post(`${apiBaseUrl}/auth/register`, { data: { name: 'x', email: 'invalid', password: 'invalid' } });
    for (let attempt = 0; attempt < 10 && response.status() !== 429; attempt += 1) {
      response = await api.post(`${apiBaseUrl}/auth/register`, { data: { name: 'x', email: 'invalid', password: 'invalid' } });
    }
    expect(response.status()).toBe(429);
    expect(response.headers()['retry-after']).toBeTruthy();
    expect(await response.json()).toEqual({ statusCode: 429, message: 'Too many requests. Please try again shortly.' });

    let loginResponse = await api.post(`${apiBaseUrl}/auth/login`, { data: { email: `invalid-${runId}@example.test`, password: 'UnmatchedPassword9!' } });
    for (let attempt = 0; attempt < 30 && loginResponse.status() !== 429; attempt += 1) {
      loginResponse = await api.post(`${apiBaseUrl}/auth/login`, { data: { email: `invalid-${runId}@example.test`, password: 'UnmatchedPassword9!' } });
    }
    expect(loginResponse.status()).toBe(429);
    expect(loginResponse.headers()['retry-after']).toBeTruthy();
  });
});
