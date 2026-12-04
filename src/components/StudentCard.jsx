// src/components/StudentCard.jsx
import React from 'react';
import { PERFORMANCE_LEVELS, getSiteLogo } from '../config.js';
import {
  hasElStatus,
  getPlanBadges,
  hasHomelessFoster,
  parsePerfLevel,
  getLatestSbac,
  getLatestGrade
} from '../utils/mathHelpers.js';
import {
  BookOpen,
  ShieldAlert,
  FileText,
  Languages,
  Home,
  MessageSquare,
  ExternalLink
} from 'lucide-react';

export default function StudentCard({ student, onClick }) {
  if (!student) return null;

  const {
    studentId = '—',
    studentName = 'Unknown Student',
    grade = '—',
    schoolName = '',
    elStatus = '',
    homelessFoster = '',
    schedules = [],
    sbac = [],
    grades = [],
    comments = []
  } = student;

  const siteLogo = getSiteLogo(schoolName || schedules[0]?.schoolName);

  const primarySchedule = schedules[0] || null;
  const latestSbac = getLatestSbac(sbac);
  const latestLevel = parsePerfLevel(latestSbac?.performanceLevel);
  const latestGrade = getLatestGrade(grades);
  const noteCount = Array.isArray(comments) ? comments.length : 0;

  const showEl = hasElStatus(elStatus);
  const planBadges = getPlanBadges(student);
  const showHomelessFoster = hasHomelessFoster(homelessFoster);

  const getLevelBadge = (level) => {
    if (!level || !PERFORMANCE_LEVELS[level]) {
      return (
        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-500 rounded border border-slate-200">
          Untested
        </span>
      );
    }
    const conf = PERFORMANCE_LEVELS[level];
    return (
      <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${conf.badgeClass}`}>
        L{conf.level} · {conf.shortLabel}
      </span>
    );
  };

  return (
    <div
      onClick={onClick}
      className="group relative bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-blue-400 transition-all duration-200 cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Top row: Name, ID, Grade & Site Logo + Notes count */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
              {studentName}
            </h4>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 font-mono">
              <span>#{studentId}</span>
              <span>•</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold font-sans text-[11px]">
                Gr {grade}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                noteCount > 0
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
              title={`${noteCount} historical teacher ${noteCount === 1 ? 'note' : 'notes'}`}
            >
              <MessageSquare className="w-3 h-3" />
              <span>{noteCount}</span>
            </span>
            {siteLogo && (
              <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 p-1 flex items-center justify-center shrink-0">
                <img
                  src={siteLogo}
                  alt={schoolName || 'School Logo'}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </div>
        </div>

        {/* Current Period / Course Title */}
        {primarySchedule ? (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 mb-2.5">
            <BookOpen className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="font-bold text-slate-700 shrink-0">
              Per {primarySchedule.period || '—'}
            </span>
            <span className="text-slate-300">•</span>
            <span className="font-medium text-slate-700 truncate">
              {primarySchedule.courseTitle || 'Math Course'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 mb-2.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-300 shrink-0" />
            <span>No current math schedule</span>
          </div>
        )}

        {/* Demographic/Program Indicator Badges */}
        {(planBadges.length > 0 || showEl || showHomelessFoster) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {planBadges.map((badge, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-md border ${
                  badge.type === '504'
                    ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                    : 'bg-purple-100 text-purple-800 border-purple-200'
                }`}
              >
                {badge.type === 'sped' ? (
                  <ShieldAlert className="w-2.5 h-2.5 text-purple-600" />
                ) : (
                  <FileText className={`w-2.5 h-2.5 ${badge.type === '504' ? 'text-indigo-600' : 'text-purple-600'}`} />
                )}
                {badge.label}
              </span>
            ))}
            {showEl && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-teal-100 text-teal-800 border border-teal-200">
                <Languages className="w-2.5 h-2.5 text-teal-600" />
                {elStatus}
              </span>
            )}
            {showHomelessFoster && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-rose-100 text-rose-800 border border-rose-200">
                <Home className="w-2.5 h-2.5 text-rose-600" />
                Homeless/Foster
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Metrics: Latest SBAC Level & Latest Math Grade */}
      <div className="pt-2.5 mt-1 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
            Latest SBAC
          </span>
          <div className="flex items-center gap-1.5">
            {getLevelBadge(latestLevel)}
            {latestSbac?.scaledScore && (
              <span className="text-[11px] font-mono font-semibold text-slate-600">
                {latestSbac.scaledScore}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
            Latest Grade
          </span>
          <div className="flex items-center gap-1">
            {latestGrade?.mark ? (
              <span
                className="px-2 py-0.5 text-xs font-extrabold font-mono rounded-md bg-slate-100 text-slate-800 border border-slate-200"
                title={`${latestGrade.year || ''} ${latestGrade.term || ''} • ${latestGrade.courseTitle || ''}`}
              >
                {latestGrade.mark}
              </span>
            ) : (
              <span className="text-xs text-slate-400 font-mono">—</span>
            )}
            <ExternalLink className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500 transition-colors ml-1" />
          </div>
        </div>
      </div>
    </div>
  );
}
