import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Download,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  AlertCircle,
  X,
  RefreshCw,
  MapPin,
  MessageSquareText
} from 'lucide-react';
import api from '../utils/api';
import socket from '../utils/socket';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGES = {
  Present: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Late: 'bg-amber-50 text-amber-800 border-amber-200',
  Absent: 'bg-rose-50 text-rose-800 border-rose-200',
  Pending: 'bg-slate-100 text-slate-700 border-slate-200'
};

const QUICK_INCIDENT_TAGS = [
  'Suspected cheating',
  'Unauthorized device / phone',
  'Talking / disturbance',
  'Late arrival warning',
  'Washroom break'
];

const EXAM_DURATIONS_MIN = {
  'Class Test': 60,
  'Written Exam': 120,
  'Test (1 Min)': 1
};

const getTodayDateStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const getNowTimeStr = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const addMinutesToTime = (timeStr, mins) => {
  if (!timeStr) return '11:00';
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + mins;
  const eh = Math.floor(total / 60) % 24;
  const em = total % 60;
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
};

const getExamSlotMeta = (startIso, endIso) => {
  if (!startIso || !endIso) return null;
  const start = new Date(startIso);
  const end = new Date(endIso);
  const now = new Date();
  const dateLabel = start.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const timeLabel = `${start.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  })} – ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  let state = 'Live';
  let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (now < start) {
    state = 'Upcoming';
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (now >= end) {
    state = 'Ended';
    badgeClass = 'bg-slate-100 text-slate-500 border-slate-200';
  }
  return { dateLabel, timeLabel, state, badgeClass };
};

export const ExamMonitoring = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isInvigilator = user?.role === 'teacher' || isAdmin;

  const [candidates, setCandidates] = useState([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, late: 0, absent: 0, pending: 0 });
  const [venueTotals, setVenueTotals] = useState({ totalRooms: 0, totalCapacity: 0 });
  const [roomOptions, setRoomOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [toast, setToast] = useState(null);
  const [importErrors, setImportErrors] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeletingImported, setIsDeletingImported] = useState(false);

  // Import Excel with Exam Date & Time Slot Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importExamType, setImportExamType] = useState('Test (1 Min)');
  const [importDate, setImportDate] = useState(() => getTodayDateStr());
  const [importStartTime, setImportStartTime] = useState(() => getNowTimeStr());
  const [importEndTime, setImportEndTime] = useState(() => addMinutesToTime(getNowTimeStr(), 1));
  const [importFile, setImportFile] = useState(null);

  // Manual Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [formData, setFormData] = useState({
    lmuId: '',
    fullName: '',
    email: '',
    moduleCode: 'CS6P05NI',
    examRoom: 'AB-101',
    seatNumber: 'S-01',
    attendanceStatus: 'Pending'
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Invigilator Incident Note Modal
  const [noteCandidate, setNoteCandidate] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  const fileInputRef = useRef(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchExamData = useCallback(async () => {
    try {
      const [candRes, sumRes] = await Promise.all([
        api.get('/exams/candidates', {
          params: {
            room: roomFilter !== 'all' ? roomFilter : undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            search: search.trim() || undefined
          }
        }),
        api.get('/exams/summary')
      ]);

      if (candRes.data.success) {
        setCandidates(candRes.data.candidates || []);
        setSummary(candRes.data.summary || { total: 0, present: 0, late: 0, absent: 0, pending: 0 });
      }
      if (sumRes.data.success) {
        setVenueTotals(sumRes.data.totals || { totalRooms: 0, totalCapacity: 0 });
        setRoomOptions(
          (sumRes.data.byRoom || []).map((r) => ({
            code: r.roomNumber,
            label: `${r.roomNumber} — ${r.building} (${r.capacity} seats)`
          }))
        );
      }
    } catch (err) {
      console.error('Error loading exam data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [roomFilter, statusFilter, search]);

  useEffect(() => {
    fetchExamData();
  }, [fetchExamData]);

  useEffect(() => {
    const onExamUpdate = () => fetchExamData();
    const onAttendanceUpdate = (payload) => {
      fetchExamData();
      if (payload?.fullName) {
        showToast(
          `${payload.fullName} (${payload.examRoom} ${payload.seatNumber}) marked ${payload.attendanceStatus}`
        );
      }
    };

    socket.on('exam:updated', onExamUpdate);
    socket.on('exam:attendanceUpdated', onAttendanceUpdate);
    return () => {
      socket.off('exam:updated', onExamUpdate);
      socket.off('exam:attendanceUpdated', onAttendanceUpdate);
    };
  }, [fetchExamData]);

  const handleDownloadTemplate = async () => {
    try {
      const response = await api.get('/exams/template', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'KronoRoom_Exam_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Standardized Excel template downloaded.', 'success');
    } catch {
      showToast('Failed to download Excel template.', 'error');
    }
  };

  const handleExportAttendance = async () => {
    try {
      const response = await api.get('/exams/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'KronoRoom_Exam_Attendance_Export.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Attendance register exported (.xlsx).', 'success');
    } catch {
      showToast('Failed to export attendance sheet.', 'error');
    }
  };

  const openImportModal = () => {
    const nowTime = getNowTimeStr();
    setImportExamType('Test (1 Min)');
    setImportDate(getTodayDateStr());
    setImportStartTime(nowTime);
    setImportEndTime(addMinutesToTime(nowTime, 1));
    setImportFile(null);
    setImportErrors(null);
    setIsImportModalOpen(true);
  };

  const handleImportTypeChange = (nextType) => {
    setImportExamType(nextType);
    const fixedMins = EXAM_DURATIONS_MIN[nextType];
    if (fixedMins && importStartTime) {
      setImportEndTime(addMinutesToTime(importStartTime, fixedMins));
    }
  };

  const handleImportStartTimeChange = (nextStart) => {
    setImportStartTime(nextStart);
    const fixedMins = EXAM_DURATIONS_MIN[importExamType];
    if (fixedMins && nextStart) {
      setImportEndTime(addMinutesToTime(nextStart, fixedMins));
    }
  };

  const handleExcelUpload = async (e) => {
    e.preventDefault();
    if (!importFile) {
      showToast('Please select an Excel (.xlsx or .xls) file.', 'error');
      return;
    }

    const isOneMinTest = importExamType === 'Test (1 Min)';
    const startDt = isOneMinTest ? new Date() : new Date(`${importDate}T${importStartTime}:00`);
    const fixedMins = EXAM_DURATIONS_MIN[importExamType];
    const endDt = fixedMins
      ? new Date(startDt.getTime() + fixedMins * 60 * 1000)
      : new Date(`${importDate}T${importEndTime}:00`);

    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime()) || endDt <= startDt) {
      showToast('End time must be after start time.', 'error');
      return;
    }

    setIsUploading(true);
    setImportErrors(null);

    const fd = new FormData();
    fd.append('file', importFile);
    fd.append('examType', isOneMinTest ? 'Custom' : importExamType);
    fd.append('examStartTime', startDt.toISOString());
    fd.append('examEndTime', endDt.toISOString());

    try {
      const { data } = await api.post('/exams/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (data.success) {
        setIsImportModalOpen(false);
        setImportFile(null);
        setSearch('');
        setRoomFilter('all');
        setStatusFilter('all');
        showToast(data.message, 'success');
        fetchExamData();
      }
    } catch (err) {
      const resp = err.response?.data;
      setImportErrors(resp || { message: 'Failed to import Excel file.' });
      setIsImportModalOpen(false);
      showToast(resp?.message || 'Excel schema validation failed.', 'error');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMarkAttendance = async (candidateId, attendanceStatus) => {
    try {
      const { data } = await api.patch(`/exams/candidates/${candidateId}/attendance`, {
        attendanceStatus
      });
      if (data.success) {
        fetchExamData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update attendance.', 'error');
    }
  };

  const openAddModal = () => {
    setEditingCandidate(null);
    setFormError('');
    setFormData({
      lmuId: '',
      fullName: '',
      email: '',
      moduleCode: 'CS6P05NI',
      examRoom: roomOptions[0]?.code || '',
      seatNumber: 'S-01',
      attendanceStatus: 'Pending'
    });
    setIsModalOpen(true);
  };

  const openEditModal = (cand) => {
    setEditingCandidate(cand);
    setFormError('');
    setFormData({
      lmuId: cand.lmuId,
      fullName: cand.fullName,
      email: cand.email,
      moduleCode: cand.moduleCode,
      examRoom: cand.examRoom,
      seatNumber: cand.seatNumber,
      attendanceStatus: cand.attendanceStatus
    });
    setIsModalOpen(true);
  };

  const handleSaveCandidate = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFormError('');

    try {
      if (editingCandidate) {
        const { data } = await api.put(`/exams/candidates/${editingCandidate._id}`, formData);
        if (data.success) {
          showToast(data.message, 'success');
          setIsModalOpen(false);
          fetchExamData();
        }
      } else {
        const { data } = await api.post('/exams/candidates', formData);
        if (data.success) {
          showToast(data.message, 'success');
          setIsModalOpen(false);
          fetchExamData();
        }
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Validation error while saving record.');
    } finally {
      setIsSaving(false);
    }
  };

  const openNoteModal = (cand) => {
    setNoteCandidate(cand);
    setNoteText(cand.notes || '');
  };

  const handleAppendTag = (tag) => {
    setNoteText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return tag;
      if (trimmed.toLowerCase().includes(tag.toLowerCase())) return trimmed;
      return `${trimmed}; ${tag}`;
    });
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!noteCandidate) return;
    setIsSavingNote(true);
    try {
      const { data } = await api.patch(`/exams/candidates/${noteCandidate._id}/attendance`, {
        notes: noteText.trim()
      });
      if (data.success) {
        showToast(data.message, 'success');
        setNoteCandidate(null);
        setNoteText('');
        fetchExamData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save invigilator note.', 'error');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteImported = async () => {
    if (
      !window.confirm(
        'Delete all candidate records added through Excel import? Manually added records will be kept.'
      )
    ) {
      return;
    }

    setIsDeletingImported(true);
    try {
      const { data } = await api.delete('/exams/candidates/imported');
      if (data.success) {
        setSearch('');
        setRoomFilter('all');
        setStatusFilter('all');
        showToast(data.message, 'success');
        fetchExamData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete imported records.', 'error');
    } finally {
      setIsDeletingImported(false);
    }
  };

  const handleDeleteCandidate = async (cand) => {
    if (!window.confirm(`Remove ${cand.fullName} (${cand.lmuId}) from the exam roster?`)) return;
    try {
      const { data } = await api.delete(`/exams/candidates/${cand._id}`);
      if (data.success) {
        setSearch('');
        setRoomFilter('all');
        setStatusFilter('all');
        showToast(data.message, 'success');
        fetchExamData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete candidate.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Subtle Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md text-xs font-medium shadow-lg flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              toast.type === 'error' ? 'bg-rose-400' : 'bg-emerald-400'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Examination Attendance Roster
            </h1>
            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-mono font-medium text-slate-700">
              {user?.role === 'admin'
                ? 'Student Services'
                : user?.role === 'teacher'
                ? 'Invigilator'
                : 'Candidate View'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Fixed-schema roster management and real-time attendance register across {venueTotals.totalRooms} venues ({venueTotals.totalCapacity} seats).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isInvigilator && (
            <>
              <button
                onClick={handleDownloadTemplate}
                className="krono-btn krono-btn-ghost text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template (.xlsx)</span>
              </button>

              <button
                onClick={openImportModal}
                disabled={isUploading}
                className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? 'Importing...' : 'Import Excel'}</span>
              </button>
            </>
          )}

          {isAdmin && (
            <button
              onClick={openAddModal}
              className="krono-btn krono-btn-ghost text-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Candidate</span>
            </button>
          )}

          {isInvigilator && (
            <button
              onClick={handleExportAttendance}
              className="krono-btn krono-btn-ghost text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Register</span>
            </button>
          )}

          {isInvigilator && (
            <button
              onClick={handleDeleteImported}
              disabled={isDeletingImported || summary.total === 0}
              className="krono-btn text-xs border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Delete all records imported from Excel"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isDeletingImported ? 'Deleting...' : 'Delete Imported'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Attendance Ledger */}
      <div className="krono-card rounded-lg grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Assigned</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {summary.total}
            <span className="text-xs font-normal text-slate-400"> / {venueTotals.totalCapacity}</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Present</div>
          <div className="text-2xl font-semibold font-mono text-emerald-700 mt-1">
            {summary.present}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Late</div>
          <div className="text-2xl font-semibold font-mono text-amber-700 mt-1">
            {summary.late}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Absent</div>
          <div className="text-2xl font-semibold font-mono text-rose-700 mt-1">
            {summary.absent}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Pending</div>
          <div className="text-2xl font-semibold font-mono text-slate-700 mt-1">
            {summary.pending}
          </div>
        </div>
      </div>

      {/* Schema Validation Error Alert */}
      {importErrors && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-900 font-semibold text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{importErrors.message}</span>
            </div>
            <button
              onClick={() => setImportErrors(null)}
              className="text-rose-600 hover:text-rose-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {importErrors.expectedColumns && (
            <p className="text-xs text-rose-800 font-mono">
              Required Columns: {importErrors.expectedColumns.join(', ')}
            </p>
          )}
          {Array.isArray(importErrors.validationErrors) &&
            importErrors.validationErrors.length > 0 && (
              <ul className="text-xs text-rose-800 list-disc pl-5 space-y-1 max-h-40 overflow-y-auto">
                {importErrors.validationErrors.map((errItem, idx) => (
                  <li key={idx}>
                    Row {errItem.row}: {errItem.errors.join(' | ')}
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}

      {/* Filters + Table Container */}
      <div className="krono-card rounded-lg overflow-hidden">
        {isInvigilator && (
          <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search LMU ID, candidate name, module code, or seat..."
                className="w-full pl-9 pr-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              />
            </div>

            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-xs text-slate-700 focus:outline-none focus:border-blue-700"
            >
              <option value="all">
                All {venueTotals.totalRooms} Venues
              </option>
              {roomOptions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-xs text-slate-700 focus:outline-none focus:border-blue-700"
            >
              <option value="all">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Absent">Absent</option>
              <option value="Pending">Pending</option>
            </select>

            <button
              onClick={fetchExamData}
              className="krono-btn krono-btn-ghost py-1.5 px-2.5 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 font-semibold">LMU ID</th>
                <th className="py-2.5 px-4 font-semibold">Candidate</th>
                <th className="py-2.5 px-4 font-semibold">Module</th>
                <th className="py-2.5 px-4 font-semibold">Venue &amp; Seat</th>
                <th className="py-2.5 px-4 font-semibold">Exam Slot</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                {isInvigilator && <th className="py-2.5 px-4 font-semibold">Mark Attendance</th>}
                {isInvigilator && (
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Loading examination roster...
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No candidate records match the current filter.
                  </td>
                </tr>
              ) : (
                candidates.map((cand) => (
                  <tr key={cand._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {cand.lmuId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{cand.fullName}</div>
                      <div className="text-[11px] text-slate-500">{cand.email}</div>
                      {isInvigilator && cand.notes && (
                        <button
                          type="button"
                          onClick={() => openNoteModal(cand)}
                          className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900 hover:bg-amber-100 cursor-pointer max-w-xs truncate"
                          title={cand.notes}
                        >
                          <MessageSquareText className="w-3 h-3 text-amber-700 shrink-0" />
                          <span className="truncate">{cand.notes}</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{cand.moduleCode}</td>
                    <td className="py-3 px-4">
                      <Link
                        to={`/dashboard?room=${encodeURIComponent(cand.examRoom)}&seat=${encodeURIComponent(cand.seatNumber)}`}
                        title={`View ${cand.examRoom} · ${cand.seatNumber} on venue seat map`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-medium text-slate-800 hover:bg-blue-50 hover:border-blue-300 hover:text-[#1E3A8A] transition-colors"
                      >
                        <MapPin className="w-3 h-3 text-[#1E3A8A]" />
                        <span>
                          {cand.examRoom} &middot; {cand.seatNumber}
                        </span>
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      {(() => {
                        const slot = getExamSlotMeta(cand.examStartTime, cand.examEndTime);
                        if (!slot) {
                          return <span className="text-[11px] text-slate-400">No slot set</span>;
                        }
                        return (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-800 font-medium">
                                {slot.dateLabel} &middot; {slot.timeLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.2 rounded border text-[10px] font-medium ${slot.badgeClass}`}
                              >
                                {slot.state}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {cand.examType || 'Written Exam'}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${
                          STATUS_BADGES[cand.attendanceStatus] || STATUS_BADGES.Pending
                        }`}
                      >
                        {cand.attendanceStatus}
                      </span>
                    </td>
                    {isInvigilator && (
                      <td className="py-3 px-4">
                        <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
                          {['Present', 'Late', 'Absent', 'Pending'].map((st) => (
                            <button
                              key={st}
                              onClick={() => handleMarkAttendance(cand._id, st)}
                              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                                cand.attendanceStatus === st
                                  ? 'bg-[#1E3A8A] text-white'
                                  : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                    {isInvigilator && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openNoteModal(cand)}
                            className={`p-1.5 rounded cursor-pointer transition-colors ${
                              cand.notes
                                ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                                : 'text-slate-500 hover:text-[#1E3A8A] hover:bg-blue-50'
                            }`}
                            title={cand.notes ? `Edit note: ${cand.notes}` : 'Add invigilator note'}
                          >
                            <MessageSquareText className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => openEditModal(cand)}
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                              title="Edit candidate"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteCandidate(cand)}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                            title="Remove candidate"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Import Exam Roster Modal (with Date & Time Slot) */}
      {isImportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsImportModalOpen(false);
          }}
        >
          <div className="krono-modal max-w-md w-full rounded-lg p-6 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Import Exam Roster (.xlsx)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seats stay occupied only during this exam slot and auto-release when it ends.
                </p>
              </div>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExcelUpload} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 mb-1 font-medium">Exam Type &amp; Duration</label>
                <select
                  value={importExamType}
                  onChange={(e) => handleImportTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-700"
                >
                  <option value="Class Test">Class Test (1 Hour)</option>
                  <option value="Written Exam">Written Exam (2 Hours)</option>
                  <option value="Custom">Custom (Set End Time)</option>
                  <option value="Test (1 Min)">Test (1 Minute)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Exam Date</label>
                  <input
                    type="date"
                    required
                    value={importDate}
                    onChange={(e) => setImportDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Start Time</label>
                  <input
                    type="time"
                    required
                    value={importStartTime}
                    onChange={(e) => handleImportStartTimeChange(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-700 font-medium">End Time</label>
                    <span className="font-mono text-[10px] text-[#1E3A8A] font-semibold">
                      {importExamType === 'Custom'
                        ? 'Custom'
                        : importExamType === 'Test (1 Min)'
                        ? 'Fixed 1m'
                        : `Fixed ${importExamType === 'Class Test' ? '1h' : '2h'}`}
                    </span>
                  </div>
                  <input
                    type="time"
                    required
                    readOnly={importExamType !== 'Custom'}
                    value={importEndTime}
                    onChange={(e) => {
                      if (importExamType === 'Custom') setImportEndTime(e.target.value);
                    }}
                    className={`w-full px-2.5 py-2 rounded-md border font-mono focus:outline-none ${
                      importExamType === 'Custom'
                        ? 'bg-white border-slate-300 text-slate-900 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-medium">
                  Standardized Excel File (.xlsx / .xls)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  required
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100 cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="krono-btn krono-btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !importFile}
                  className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
                >
                  {isUploading ? 'Importing...' : 'Import & Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invigilator Incident Note Modal */}
      {noteCandidate && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoteCandidate(null);
          }}
        >
          <div className="krono-modal max-w-md w-full rounded-lg p-6 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Invigilator Incident Note</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {noteCandidate.fullName} &middot;{' '}
                  <span className="font-mono">
                    {noteCandidate.lmuId} ({noteCandidate.examRoom} · {noteCandidate.seatNumber})
                  </span>
                </p>
              </div>
              <button
                onClick={() => setNoteCandidate(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="space-y-3 text-xs">
              <div>
                <span className="block text-slate-600 font-medium mb-1.5">Quick incident tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_INCIDENT_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleAppendTag(tag)}
                      className="px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] font-medium cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-medium">
                  Notes (confidential to Invigilators &amp; Student Services)
                </label>
                <textarea
                  rows={4}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Describe any incident, warning, suspected misconduct, or special observation..."
                  className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 resize-none"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                {noteText.trim() ? (
                  <button
                    type="button"
                    onClick={() => setNoteText('')}
                    className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                  >
                    Clear Note
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNoteCandidate(null)}
                    className="krono-btn krono-btn-ghost text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingNote}
                    className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
                  >
                    {isSavingNote ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Candidate Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="krono-modal w-full max-w-lg rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                {editingCandidate ? 'Edit Candidate Record' : 'Add Candidate Record'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCandidate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-medium">LMU ID</label>
                  <input
                    required
                    value={formData.lmuId}
                    onChange={(e) => setFormData({ ...formData, lmuId: e.target.value })}
                    placeholder="e.g. 23049036"
                    className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Module Code</label>
                  <input
                    required
                    value={formData.moduleCode}
                    onChange={(e) => setFormData({ ...formData, moduleCode: e.target.value })}
                    placeholder="e.g. CS6P05NI"
                    className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-medium">Full Name</label>
                <input
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="Candidate full name"
                  className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-medium">University Email</label>
                <input
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="student@islingtoncollege.edu.np"
                  className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Exam Room</label>
                  <select
                    value={formData.examRoom}
                    onChange={(e) => setFormData({ ...formData, examRoom: e.target.value })}
                    className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  >
                    {roomOptions.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Seat Number</label>
                  <input
                    required
                    value={formData.seatNumber}
                    onChange={(e) => setFormData({ ...formData, seatNumber: e.target.value })}
                    placeholder="S-01 or PC-01"
                    className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-medium">Attendance</label>
                  <select
                    value={formData.attendanceStatus}
                    onChange={(e) =>
                      setFormData({ ...formData, attendanceStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-700"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Absent">Absent</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="krono-btn krono-btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamMonitoring;
