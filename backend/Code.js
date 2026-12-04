/**
 * WVUSD Math History & Placement Portal - Backend API (Hybrid Admin Mode)
 * Tabs: ROSTER, CURRENT_SCHEDULE, SBAC, GRADES, TEACHER COMMENTS, PLACEMENT_TESTS
 */

const ALLOWED_DOMAIN = 'wvusd.org';
const MAX_SEARCH_RESULTS = 50;

// ==========================================
// 1. AUTHENTICATION & HELPERS
// ==========================================
function verifyRequest_(idToken, secretToken) {
  const expectedSecret = PropertiesService.getScriptProperties().getProperty('APP_SECRET_TOKEN');
  if (!expectedSecret || secretToken !== expectedSecret) {
    throw new Error('401: Invalid application token.');
  }
  if (!idToken) {
    throw new Error('401: Missing Google ID token.');
  }

  const res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) {
    throw new Error('401: Invalid or expired Google session.');
  }

  const payload = JSON.parse(res.getContentText());
  const email = (payload.email || '').toLowerCase().trim();
  if (!email.endsWith('@' + ALLOWED_DOMAIN) || payload.email_verified !== 'true') {
    throw new Error('403: Unauthorized domain.');
  }

  return { email: email, name: payload.name || email };
}

function getCurrentSchoolYear_() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 7 = Aug
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Joins all 6 tabs for a specific Set of allowedStudentIds
function buildStudentPayload_(ss, rosterRows, scheduleRows, allowedStudentIds, filterTeacherEmail) {
  if (allowedStudentIds.size === 0) return [];

  const scheduleByStudent = {};
  scheduleRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    const tEmail = String(r[4] || '').toLowerCase().trim();
    if (filterTeacherEmail && tEmail !== filterTeacherEmail) return;

    if (!scheduleByStudent[id]) scheduleByStudent[id] = [];
    scheduleByStudent[id].push({
      period: String(r[1] || '').trim(),
      courseTitle: String(r[2] || '').trim(),
      teacherName: String(r[3] || '').trim(),
      teacherEmail: tEmail,
      grade: String(r[5] || '').trim(),
      schoolNumber: String(r[6] || '').trim(),
      schoolName: String(r[7] || '').trim()
    });
  });

function readSheetRows_(ss, names) {
  for (let i = 0; i < names.length; i++) {
    const sh = ss.getSheetByName(names[i]);
    if (sh) {
      const lastRow = sh.getLastRow();
      const lastCol = sh.getLastColumn();
      if (lastRow < 2 || lastCol < 1) return [];
      return sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
    }
  }
  return [];
}

  const sbacByStudent = {};
  readSheetRows_(ss, ['SBAC']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    if (!sbacByStudent[id]) sbacByStudent[id] = [];
    sbacByStudent[id].push({
      gradeTaken: String(r[1] || '').trim(),
      dateTaken: r[2] instanceof Date ? Utilities.formatDate(r[2], 'America/Los_Angeles', 'yyyy-MM-dd') : String(r[2] || '').trim(),
      scaledScore: r[3] !== '' ? Number(r[3]) : null,
      performanceLevel: String(r[4] || '').trim()
    });
  });

  const gradesByStudent = {};
  readSheetRows_(ss, ['GRADES']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    if (!gradesByStudent[id]) gradesByStudent[id] = [];
    gradesByStudent[id].push({
      year: String(r[1] || '').trim(),
      term: String(r[2] || '').trim(),
      courseTitle: String(r[3] || '').trim(),
      mark: String(r[4] || '').trim(),
      semester: String(r[5] || '').trim()
    });
  });

  const placementByStudent = {};
  readSheetRows_(ss, ['PLACEMENT_TESTS', 'PLACEMENT TESTS']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    if (!placementByStudent[id]) placementByStudent[id] = [];
    placementByStudent[id].push({
      testDate: r[1] instanceof Date ? Utilities.formatDate(r[1], 'America/Los_Angeles', 'yyyy-MM-dd') : String(r[1] || '').trim(),
      testName: String(r[2] || '').trim(),
      score: String(r[3] || '').trim(),
      recommendation: String(r[4] || '').trim()
    });
  });

  const commentsByStudent = {};
  readSheetRows_(ss, ['TEACHER COMMENTS', 'TEACHER_COMMENTS']).forEach(r => {
    const id = String(r[1] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    if (!commentsByStudent[id]) commentsByStudent[id] = [];
    commentsByStudent[id].push({
      commentId: String(r[0] || '').trim(),
      studentId: id,
      timestamp: r[2] instanceof Date ? r[2].toISOString() : String(r[2] || '').trim(),
      schoolYear: String(r[3] || '').trim(),
      teacherEmail: String(r[4] || '').trim(),
      teacherName: String(r[5] || '').trim(),
      context: String(r[6] || '').trim(),
      tags: String(r[7] || '').split(',').map(t => t.trim()).filter(Boolean),
      commentText: String(r[8] || '').trim()
    });
  });

  const students = [];
  rosterRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id || !allowedStudentIds.has(id)) return;

    const comments = (commentsByStudent[id] || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    students.push({
      studentId: id,
      studentName: String(r[1] || '').trim(),
      grade: String(r[2] || '').trim(),
      gender: String(r[3] || '').trim(),
      ethnicity: String(r[4] || '').trim(),
      race: String(r[5] || '').trim(),
      schoolNumber: String(r[6] || '').trim(),
      schoolName: String(r[7] || '').trim(),
      elStatus: String(r[8] || '').trim(),
      homelessFoster: String(r[9] || '').trim(),
      combinedPlan: String(r[10] || '').trim(),
      schedules: scheduleByStudent[id] || [],
      sbac: sbacByStudent[id] || [],
      grades: gradesByStudent[id] || [],
      placementTests: placementByStudent[id] || [],
      comments: comments
    });
  });

  return students;
}

// ==========================================
// 2. READ ENDPOINT (doGet)
// ==========================================
function doGet(e) {
  try {
    const idToken = e.parameter.idToken || '';
    const secretToken = e.parameter.token || '';
    const searchQuery = String(e.parameter.search || '').trim().toLowerCase();
    const impersonateEmail = String(e.parameter.impersonate || '').trim().toLowerCase();

    const user = verifyRequest_(idToken, secretToken);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rosterRows = ss.getSheetByName('ROSTER').getDataRange().getValues().slice(1);
    const scheduleRows = ss.getSheetByName('CURRENT_SCHEDULE').getDataRange().getValues().slice(1);

    // Check Admin access (ROSTER!L2:L)
    const adminEmails = new Set(
      rosterRows.map(r => String(r[11] || '').toLowerCase().trim()).filter(Boolean)
    );
    const isAdmin = adminEmails.has(user.email);

    // --- ADMIN FLOW (Hybrid: Directory / Impersonate / Server-Side Search) ---
    if (isAdmin) {
      // 1. Admin Search Mode (?search=...)
      if (searchQuery) {
        if (searchQuery.length < 2) {
          return jsonResponse_({ status: 'error', message: 'Enter at least 2 characters to search.' });
        }
        const matchedIds = new Set();
        let totalMatches = 0;

        rosterRows.forEach(r => {
          const id = String(r[0] || '').trim();
          const name = String(r[1] || '').toLowerCase();
          if (!id) return;
          if (id.toLowerCase().includes(searchQuery) || name.includes(searchQuery)) {
            totalMatches++;
            if (matchedIds.size < MAX_SEARCH_RESULTS) matchedIds.add(id);
          }
        });

        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, matchedIds, null);
        return jsonResponse_({
          status: 'ok',
          mode: 'search',
          user: { email: user.email, name: user.name, isAdmin: true },
          query: searchQuery,
          totalMatches: totalMatches,
          capped: totalMatches > MAX_SEARCH_RESULTS,
          students: students
        });
      }

      // 2. Admin View-as-Teacher Mode (?impersonate=teacher@wvusd.org)
      if (impersonateEmail) {
        const teacherStudentIds = new Set();
        scheduleRows.forEach(r => {
          const id = String(r[0] || '').trim();
          const tEmail = String(r[4] || '').toLowerCase().trim();
          if (id && tEmail === impersonateEmail) teacherStudentIds.add(id);
        });

        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, teacherStudentIds, impersonateEmail);
        return jsonResponse_({
          status: 'ok',
          mode: 'impersonate',
          user: { email: user.email, name: user.name, isAdmin: true },
          impersonating: impersonateEmail,
          students: students
        });
      }

      // 3. Default Admin Load: Lightweight School & Teacher Directory (Fast!)
      const schoolMap = {};
      const teacherMap = {};

      scheduleRows.forEach(r => {
        const tName = String(r[3] || '').trim();
        const tEmail = String(r[4] || '').toLowerCase().trim();
        const sNum = String(r[6] || '').trim();
        const sName = String(r[7] || '').trim();
        if (sName) schoolMap[sName] = sNum;
        if (tEmail) {
          const key = `${tEmail}|${sName}`;
          if (!teacherMap[key]) {
            teacherMap[key] = { teacherName: tName || tEmail, teacherEmail: tEmail, schoolNumber: sNum, schoolName: sName };
          }
        }
      });

      const schools = Object.keys(schoolMap).sort();
      const teachers = Object.values(teacherMap).sort((a, b) => a.teacherName.localeCompare(b.teacherName));

      return jsonResponse_({
        status: 'ok',
        mode: 'directory',
        user: { email: user.email, name: user.name, isAdmin: true },
        directory: { schools: schools, teachers: teachers },
        students: []
      });
    }

    // --- STANDARD TEACHER FLOW ---
    const teacherStudentIds = new Set();
    scheduleRows.forEach(r => {
      const id = String(r[0] || '').trim();
      const tEmail = String(r[4] || '').toLowerCase().trim();
      if (id && tEmail === user.email) teacherStudentIds.add(id);
    });

    if (teacherStudentIds.size === 0) {
      return jsonResponse_({ status: 'error', code: 403, message: 'Access denied. No math roster found for ' + user.email });
    }

    const students = buildStudentPayload_(ss, rosterRows, scheduleRows, teacherStudentIds, user.email);
    return jsonResponse_({
      status: 'ok',
      mode: 'teacher',
      user: { email: user.email, name: user.name, isAdmin: false },
      students: students
    });

  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message });
  }
}

// ==========================================
// 3. WRITE ENDPOINT (doPost - Add Comment)
// ==========================================
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const user = verifyRequest_(body.idToken, body.token);

    const studentId = String(body.studentId || '').trim();
    const commentText = String(body.commentText || '').trim();
    const tags = Array.isArray(body.tags) ? body.tags.join(', ') : String(body.tags || '').trim();
    const context = String(body.context || '').trim();

    if (!studentId || !commentText) {
      throw new Error('400: studentId and commentText are required.');
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rosterRows = ss.getSheetByName('ROSTER').getDataRange().getValues().slice(1);
    const isAdmin = rosterRows.some(r => String(r[11] || '').toLowerCase().trim() === user.email);

    let isAssignedTeacher = false;
    if (!isAdmin) {
      const scheduleRows = ss.getSheetByName('CURRENT_SCHEDULE').getDataRange().getValues().slice(1);
      isAssignedTeacher = scheduleRows.some(
        r => String(r[0] || '').trim() === studentId && String(r[4] || '').toLowerCase().trim() === user.email
      );
    }

    if (!isAdmin && !isAssignedTeacher) {
      return jsonResponse_({ status: 'error', code: 403, message: 'Unauthorized to comment on this student.' });
    }

    lock.waitLock(10000);
    const commentSheet = ss.getSheetByName('TEACHER COMMENTS');
    const commentId = Utilities.getUuid();
    const timestamp = new Date().toISOString();
    const schoolYear = getCurrentSchoolYear_();

    // Always logs the authenticated user's own email/name (even if Admin is viewing as a teacher)
    commentSheet.appendRow([
      commentId,
      studentId,
      timestamp,
      schoolYear,
      user.email,
      user.name,
      context,
      tags,
      commentText
    ]);

    return jsonResponse_({
      status: 'ok',
      comment: {
        commentId: commentId,
        studentId: studentId,
        timestamp: timestamp,
        schoolYear: schoolYear,
        teacherEmail: user.email,
        teacherName: user.name,
        context: context,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        commentText: commentText
      }
    });

  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}