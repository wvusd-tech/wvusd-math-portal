// src/utils/mathHelpers.js

/**
 * Parse boolean-like or status strings from ROSTER demographic columns
 */
export function hasElStatus(elStatus) {
  if (!elStatus) return false;
  const clean = String(elStatus).trim().toUpperCase();
  return clean.length > 0 && clean !== 'EO' && clean !== 'NONE' && clean !== 'NO' && clean !== 'N';
}

export function hasCombinedPlan(combinedPlan) {
  if (!combinedPlan) return false;
  const clean = String(combinedPlan).trim().toUpperCase();
  return clean.length > 0 && clean !== 'NONE' && clean !== 'NO' && clean !== 'N';
}

export function hasHomelessFoster(val) {
  if (!val) return false;
  const clean = String(val).trim().toUpperCase();
  return clean.length > 0 && clean !== 'NONE' && clean !== 'NO' && clean !== 'N' && clean !== 'FALSE';
}

/**
 * Parse SBAC performance level (1-4) from string or number
 */
export function parsePerfLevel(val) {
  if (val === null || val === undefined || val === '') return null;
  const match = String(val).match(/[1-4]/);
  return match ? Number(match[0]) : null;
}

/**
 * Sort SBAC records chronologically (oldest to newest for history table)
 */
export function sortSbacChronological(sbacList = []) {
  return [...(sbacList || [])].sort((a, b) => {
    const tA = a.dateTaken ? new Date(a.dateTaken).getTime() : 0;
    const tB = b.dateTaken ? new Date(b.dateTaken).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tA - tB;
    return String(a.gradeTaken || '').localeCompare(String(b.gradeTaken || ''), undefined, { numeric: true });
  });
}

/**
 * Most recent SBAC record
 */
export function getLatestSbac(sbacList = []) {
  const sorted = sortSbacChronological(sbacList);
  return sorted.length > 0 ? sorted[sorted.length - 1] : null;
}

/**
 * Sort Math Grades by year, semester, term (newest first for quick scan, or chronological)
 */
export function sortGradesNewestFirst(gradesList = []) {
  return [...(gradesList || [])].sort((a, b) => {
    const yCmp = String(b.year || '').localeCompare(String(a.year || ''), undefined, { numeric: true });
    if (yCmp !== 0) return yCmp;
    const sCmp = String(b.semester || '').localeCompare(String(a.semester || ''), undefined, { numeric: true });
    if (sCmp !== 0) return sCmp;
    return String(b.term || '').localeCompare(String(a.term || ''), undefined, { numeric: true });
  });
}

export function getLatestGrade(gradesList = []) {
  const sorted = sortGradesNewestFirst(gradesList);
  return sorted.length > 0 ? sorted[0] : null;
}

/**
 * Sort placement tests newest first
 */
export function sortPlacementsNewestFirst(list = []) {
  return [...(list || [])].sort((a, b) => {
    const tA = a.testDate ? new Date(a.testDate).getTime() : 0;
    const tB = b.testDate ? new Date(b.testDate).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tB - tA;
    return String(b.testDate || '').localeCompare(String(a.testDate || ''));
  });
}

/**
 * Sort teacher comments newest first
 */
export function sortCommentsNewestFirst(commentsList = []) {
  return [...(commentsList || [])].sort((a, b) => {
    const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tB - tA;
    return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
  });
}

/**
 * Normalize tags field (array or comma-separated string) into string[]
 */
export function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map(t => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags.split(',').map(t => t.trim()).filter(Boolean);
  }
  return [];
}

/**
 * Format schedule context string: "Period X - Course Title"
 */
export function formatScheduleContext(schedule) {
  if (!schedule) return '';
  const period = schedule.period ? `Period ${String(schedule.period).replace(/^Period\s*/i, '').trim()}` : '';
  const course = schedule.courseTitle || '';
  if (period && course) return `${period} - ${course}`;
  return period || course || '';
}

/**
 * Format ISO or date string nicely
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
