// src/services/api.js
// Client API for WVUSD Math Portal using Google idToken + APP_SECRET_TOKEN

import { APPS_SCRIPT_URL, APP_SECRET_TOKEN } from '../config.js';

function assertConfigured() {
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_URL.startsWith('http')) {
    throw new Error('VITE_APPS_SCRIPT_URL is not configured.');
  }
  if (!APP_SECRET_TOKEN) {
    throw new Error('VITE_APP_SECRET_TOKEN is not configured.');
  }
}

function makeForbiddenError(message) {
  const err = new Error(message || 'Access Denied: Unauthorized account.');
  err.status = 'Forbidden';
  err.isForbidden = true;
  return err;
}

/**
 * GET: Fetch student roster / directory / search / impersonate data.
 * @param {string} idToken
 * @param {{ fallbackName?: string, search?: string, impersonate?: string }} options
 */
export async function fetchMathPortalData(idToken, { fallbackName = '', search = '', impersonate = '' } = {}) {
  assertConfigured();

  if (typeof idToken !== 'string' || idToken.trim().length <= 40 || idToken.includes('@')) {
    throw makeForbiddenError('Valid Google Sign-In idToken is required.');
  }

  let url = `${APPS_SCRIPT_URL}?idToken=${encodeURIComponent(idToken.trim())}&token=${encodeURIComponent(APP_SECRET_TOKEN)}`;
  if (search && search.trim()) {
    url += `&search=${encodeURIComponent(search.trim())}`;
  }
  if (impersonate && impersonate.trim()) {
    url += `&impersonate=${encodeURIComponent(impersonate.trim())}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out after 2 minutes. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 401 || response.status === 403) {
    throw makeForbiddenError(`Access Denied (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }

  const data = await response.json();

  const msgLower = String(data?.message || data?.error || '').toLowerCase();
  if (
    !data ||
    data.status === 'Forbidden' ||
    data.status === 403 ||
    data.success === false ||
    msgLower.includes('401:') ||
    msgLower.includes('403:') ||
    msgLower.includes('unauthorized')
  ) {
    throw makeForbiddenError(data?.message || data?.error || 'Access Denied: Unauthorized request.');
  }

  if (data.status !== 'ok') {
    throw new Error(data.message || data.error || 'Failed to load math portal data.');
  }

  const user = {
    email: data.user?.email || '',
    name: data.user?.name || fallbackName || (data.user?.email ? data.user.email.split('@')[0] : 'Staff'),
    isAdmin: Boolean(data.user?.isAdmin)
  };

  const fallbackMode = impersonate && impersonate.trim()
    ? 'impersonate'
    : search && search.trim()
      ? 'search'
      : (user.isAdmin ? 'directory' : 'teacher');

  return {
    user,
    mode: data.mode || fallbackMode,
    students: Array.isArray(data.students) ? data.students : [],
    directory: data.directory || null,
    totalMatches: typeof data.totalMatches === 'number' ? data.totalMatches : null,
    capped: Boolean(data.capped),
    impersonating: data.impersonating || null
  };
}

/**
 * POST: Add a new teacher comment for a student.
 * Uses text/plain;charset=utf-8 to prevent Apps Script CORS preflight.
 * @param {string} idToken
 * @param {{ studentId: string, context: string, tags: string[]|string, commentText: string }} payload
 * @returns {Promise<object>}
 */
export async function postTeacherComment(idToken, { studentId, context, tags, commentText }) {
  assertConfigured();

  if (typeof idToken !== 'string' || idToken.trim().length <= 40) {
    throw makeForbiddenError('Valid Google Sign-In session is required to post comments.');
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      idToken: idToken.trim(),
      token: APP_SECRET_TOKEN,
      studentId,
      context,
      tags,
      commentText
    })
  });

  if (response.status === 401 || response.status === 403) {
    throw makeForbiddenError(`Access Denied (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data || data.status === 'Forbidden' || data.status === 403) {
    throw makeForbiddenError(data?.message || data?.error || 'Access Denied: Unauthorized request.');
  }

  if (data.status !== 'ok' || !data.comment) {
    throw new Error(data.message || data.error || 'Failed to save teacher comment.');
  }

  return data.comment;
}
