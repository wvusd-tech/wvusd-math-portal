/**
 * WVUSD Math Longitudinal & Teacher Notes Portal - Backend API (Code.gs)
 *
 * SPREADSHEET ID: 1CsMbMNQhg9pyF1bB-bknZsZe-Oo6RlliDgW5VXooWsw
 *
 * TABS:
 * - ROSTER (A: Student ID, B: Student Name, C: Grade, D: Gender, E: Ethnicity, F: Race,
 *           G: School Number, H: School Name, I: EL Status, J: Homeless/Foster Youth,
 *           K: Combined Plan (504/IEP), L: Admin emails)
 * - CURRENT_SCHEDULE (A: Student ID, B: Period, C: Course Title, D: Teacher Name,
 *                     E: Teacher Email, F: Grade, G: School Number, H: School Name)
 * - SBAC (A: Student ID, B: Grade taken test, C: Date Taken, D: Scaled Score, E: Performance Level)
 * - GRADES (A: Student ID, B: Year, C: Term, D: Course Title, E: Mark, F: Semester)
 * - TEACHER COMMENTS (A: Comment ID, B: Student ID, C: Timestamp, D: School Year,
 *                     E: Teacher Email, F: Teacher Name, G: Course/Grade Context, H: Tags, I: Comment Text)
 * - PLACEMENT_TESTS (A: Student ID, B: Test Date, C: Test Name, D: Score, E: Placement Recommendation)
 */

var SPREADSHEET_ID = "1CsMbMNQhg9pyF1bB-bknZsZe-Oo6RlliDgW5VXooWsw";
var EXPECTED_CLIENT_ID = "243489966839-kcopbaj692oat1p2hoq5lrcddq9n4k17.apps.googleusercontent.com";
var ALLOWED_DOMAINS = ["wvusd.org", "sub.wvusd.org"];

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var token = (params.token || "").toString().trim();
    var idToken = (params.idToken || params.id_token || "").toString().trim();

    if (!verifyAppToken_(token)) {
      return jsonResponse({ status: "Forbidden", message: "Invalid application token." });
    }

    var authUser = verifyIdToken_(idToken);
    if (!isAllowedWvusdEmail_(authUser.email)) {
      return jsonResponse({
        status: "Forbidden",
        message: "Access restricted to @wvusd.org and @sub.wvusd.org staff accounts."
      });
    }

    var ss = getSpreadsheet_();
    var rosterSheet = ss.getSheetByName("ROSTER");
    var scheduleSheet = ss.getSheetByName("CURRENT_SCHEDULE");
    var sbacSheet = ss.getSheetByName("SBAC");
    var gradesSheet = ss.getSheetByName("GRADES");
    var commentsSheet = ss.getSheetByName("TEACHER COMMENTS") || ss.getSheetByName("TEACHER_COMMENTS");
    var placementSheet = ss.getSheetByName("PLACEMENT_TESTS");

    if (!rosterSheet || !scheduleSheet) {
      return jsonResponse({ status: "Error", message: "Missing ROSTER or CURRENT_SCHEDULE sheet." });
    }

    var rosterRows = rosterSheet.getDataRange().getValues();
    var scheduleRows = scheduleSheet.getDataRange().getValues();

    // Check Admin emails in ROSTER Col L (index 11)
    var adminEmails = {};
    for (var r = 1; r < rosterRows.length; r++) {
      var adminCell = (rosterRows[r][11] || "").toString().toLowerCase().trim();
      if (adminCell) {
        adminEmails[adminCell] = true;
      }
    }

    var userEmail = authUser.email.toLowerCase().trim();
    var isAdmin = Boolean(adminEmails[userEmail]);

    // Build schedule map by studentId and track teacher's assigned studentIds
    var schedulesByStudent = {};
    var allowedStudentIds = {};

    for (var s = 1; s < scheduleRows.length; s++) {
      var sRow = scheduleRows[s];
      var sid = cleanId_(sRow[0]);
      if (!sid) continue;

      var tEmail = (sRow[4] || "").toString().toLowerCase().trim();
      if (isAdmin || tEmail === userEmail) {
        allowedStudentIds[sid] = true;
      }

      if (!schedulesByStudent[sid]) {
        schedulesByStudent[sid] = [];
      }
      schedulesByStudent[sid].push({
        period: (sRow[1] || "").toString().trim(),
        courseTitle: (sRow[2] || "").toString().trim(),
        teacherName: (sRow[3] || "").toString().trim(),
        teacherEmail: tEmail,
        grade: (sRow[5] || "").toString().trim(),
        schoolNumber: (sRow[6] || "").toString().trim(),
        schoolName: (sRow[7] || "").toString().trim()
      });
    }

    // Build SBAC map
    var sbacByStudent = {};
    if (sbacSheet) {
      var sbacRows = sbacSheet.getDataRange().getValues();
      for (var i = 1; i < sbacRows.length; i++) {
        var row = sbacRows[i];
        var id = cleanId_(row[0]);
        if (!id || !allowedStudentIds[id]) continue;
        if (!sbacByStudent[id]) sbacByStudent[id] = [];
        sbacByStudent[id].push({
          gradeTaken: (row[1] || "").toString().trim(),
          dateTaken: formatDate_(row[2]),
          scaledScore: row[3] !== "" && row[3] !== null ? Number(row[3]) : null,
          performanceLevel: row[4] !== "" && row[4] !== null ? Number(row[4]) : null
        });
      }
    }

    // Build GRADES map
    var gradesByStudent = {};
    if (gradesSheet) {
      var gradeRows = gradesSheet.getDataRange().getValues();
      for (var g = 1; g < gradeRows.length; g++) {
        var gRow = gradeRows[g];
        var gid = cleanId_(gRow[0]);
        if (!gid || !allowedStudentIds[gid]) continue;
        if (!gradesByStudent[gid]) gradesByStudent[gid] = [];
        gradesByStudent[gid].push({
          year: (gRow[1] || "").toString().trim(),
          term: (gRow[2] || "").toString().trim(),
          courseTitle: (gRow[3] || "").toString().trim(),
          mark: (gRow[4] || "").toString().trim(),
          semester: (gRow[5] || "").toString().trim()
        });
      }
    }

    // Build PLACEMENT_TESTS map
    var placementsByStudent = {};
    if (placementSheet) {
      var pRows = placementSheet.getDataRange().getValues();
      for (var p = 1; p < pRows.length; p++) {
        var pRow = pRows[p];
        var pid = cleanId_(pRow[0]);
        if (!pid || !allowedStudentIds[pid]) continue;
        if (!placementsByStudent[pid]) placementsByStudent[pid] = [];
        placementsByStudent[pid].push({
          testDate: formatDate_(pRow[1]),
          testName: (pRow[2] || "").toString().trim(),
          score: (pRow[3] || "").toString().trim(),
          recommendation: (pRow[4] || "").toString().trim()
        });
      }
    }

    // Build TEACHER COMMENTS map
    var commentsByStudent = {};
    if (commentsSheet) {
      var cRows = commentsSheet.getDataRange().getValues();
      for (var c = 1; c < cRows.length; c++) {
        var cRow = cRows[c];
        var cid = cleanId_(cRow[1]);
        if (!cid || !allowedStudentIds[cid]) continue;
        if (!commentsByStudent[cid]) commentsByStudent[cid] = [];
        var rawTags = (cRow[7] || "").toString().trim();
        var parsedTags = rawTags
          ? rawTags.split(",").map(function(t) { return t.trim(); }).filter(Boolean)
          : [];
        commentsByStudent[cid].push({
          commentId: (cRow[0] || "").toString().trim(),
          studentId: cid,
          timestamp: cRow[2] instanceof Date ? cRow[2].toISOString() : (cRow[2] || "").toString().trim(),
          schoolYear: (cRow[3] || "").toString().trim(),
          teacherEmail: (cRow[4] || "").toString().trim(),
          teacherName: (cRow[5] || "").toString().trim(),
          context: (cRow[6] || "").toString().trim(),
          tags: parsedTags,
          commentText: (cRow[8] || "").toString().trim()
        });
      }
    }

    // Assemble students from ROSTER
    var students = [];
    var seenStudents = {};
    for (var rIdx = 1; rIdx < rosterRows.length; rIdx++) {
      var rRow = rosterRows[rIdx];
      var studentId = cleanId_(rRow[0]);
      if (!studentId || !allowedStudentIds[studentId] || seenStudents[studentId]) continue;
      seenStudents[studentId] = true;

      students.push({
        studentId: studentId,
        studentName: (rRow[1] || "").toString().trim(),
        grade: (rRow[2] || "").toString().trim(),
        gender: (rRow[3] || "").toString().trim(),
        ethnicity: (rRow[4] || "").toString().trim(),
        race: (rRow[5] || "").toString().trim(),
        schoolNumber: (rRow[6] || "").toString().trim(),
        schoolName: (rRow[7] || "").toString().trim(),
        elStatus: (rRow[8] || "").toString().trim(),
        homelessFoster: (rRow[9] || "").toString().trim(),
        combinedPlan: (rRow[10] || "").toString().trim(),
        schedules: schedulesByStudent[studentId] || [],
        sbac: sbacByStudent[studentId] || [],
        grades: gradesByStudent[studentId] || [],
        placementTests: placementsByStudent[studentId] || [],
        comments: commentsByStudent[studentId] || []
      });
    }

    return jsonResponse({
      status: "ok",
      user: {
        email: userEmail,
        name: authUser.name || userEmail.split("@")[0],
        isAdmin: isAdmin
      },
      students: students
    });
  } catch (err) {
    var msg = (err && err.message) ? err.message : "Server error";
    var isAuthErr = msg.toLowerCase().indexOf("token") !== -1 || msg.toLowerCase().indexOf("unauthorized") !== -1;
    return jsonResponse({
      status: isAuthErr ? "Forbidden" : "Error",
      message: msg
    });
  }
}

function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }

    var token = (body.token || "").toString().trim();
    var idToken = (body.idToken || body.id_token || "").toString().trim();

    if (!verifyAppToken_(token)) {
      return jsonResponse({ status: "Forbidden", message: "Invalid application token." });
    }

    var authUser = verifyIdToken_(idToken);
    if (!isAllowedWvusdEmail_(authUser.email)) {
      return jsonResponse({
        status: "Forbidden",
        message: "Access restricted to @wvusd.org and @sub.wvusd.org staff accounts."
      });
    }

    var studentId = cleanId_(body.studentId);
    var context = (body.context || "").toString().trim();
    var commentText = (body.commentText || "").toString().trim();
    var tagsArr = Array.isArray(body.tags)
      ? body.tags.map(function(t) { return String(t).trim(); }).filter(Boolean)
      : (body.tags ? String(body.tags).split(",").map(function(t) { return t.trim(); }).filter(Boolean) : []);

    if (!studentId || !commentText) {
      return jsonResponse({ status: "Error", message: "studentId and commentText are required." });
    }

    var ss = getSpreadsheet_();
    var commentsSheet = ss.getSheetByName("TEACHER COMMENTS") || ss.getSheetByName("TEACHER_COMMENTS");
    if (!commentsSheet) {
      commentsSheet = ss.insertSheet("TEACHER COMMENTS");
      commentsSheet.appendRow([
        "Comment ID",
        "Student ID",
        "Timestamp",
        "School Year",
        "Teacher Email",
        "Teacher Name",
        "Course/Grade Context",
        "Tags",
        "Comment Text"
      ]);
    }

    var now = new Date();
    var commentId = Utilities.getUuid();
    var schoolYear = getCurrentSchoolYear_(now);
    var teacherEmail = authUser.email.toLowerCase().trim();
    var teacherName = authUser.name || teacherEmail.split("@")[0];
    var tagsString = tagsArr.join(", ");

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      commentsSheet.appendRow([
        commentId,
        studentId,
        now.toISOString(),
        schoolYear,
        teacherEmail,
        teacherName,
        context,
        tagsString,
        commentText
      ]);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({
      status: "ok",
      comment: {
        commentId: commentId,
        studentId: studentId,
        timestamp: now.toISOString(),
        schoolYear: schoolYear,
        teacherEmail: teacherEmail,
        teacherName: teacherName,
        context: context,
        tags: tagsArr,
        commentText: commentText
      }
    });
  } catch (err) {
    return jsonResponse({
      status: "Error",
      message: (err && err.message) ? err.message : "Failed to save comment."
    });
  }
}

function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getId() === SPREADSHEET_ID) {
    return active;
  }
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function verifyAppToken_(token) {
  var propToken = PropertiesService.getScriptProperties().getProperty("APP_SECRET_TOKEN")
    || "wvusd_mth_9K4xP2vL8nQ7rT3wZ6bM1cY5hJ0fD8sG4kV2pN9qR";
  return Boolean(token && propToken && token === propToken);
}

function verifyIdToken_(idToken) {
  if (!idToken) {
    throw new Error("Missing Google authentication token.");
  }
  var resp = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (resp.getResponseCode() !== 200) {
    throw new Error("Invalid or expired Google Sign-In token.");
  }
  var payload = JSON.parse(resp.getContentText());
  if (!payload || !payload.email || payload.email_verified === "false" || payload.email_verified === false) {
    throw new Error("Unverified Google account email.");
  }
  if (payload.aud && payload.aud !== EXPECTED_CLIENT_ID) {
    throw new Error("Google token audience mismatch.");
  }
  return {
    email: payload.email.toLowerCase().trim(),
    name: payload.name || payload.email.split("@")[0]
  };
}

function isAllowedWvusdEmail_(email) {
  if (!email) return false;
  var clean = email.toLowerCase().trim();
  var parts = clean.split("@");
  if (parts.length !== 2) return false;
  if (parts[1] === "stu.wvusd.org") return false;
  return ALLOWED_DOMAINS.indexOf(parts[1]) !== -1;
}

function cleanId_(val) {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function formatDate_(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val).trim();
}

function getCurrentSchoolYear_(dateObj) {
  var d = dateObj || new Date();
  var year = d.getFullYear();
  var month = d.getMonth() + 1;
  return month >= 7 ? year + "-" + (year + 1) : (year - 1) + "-" + year;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
