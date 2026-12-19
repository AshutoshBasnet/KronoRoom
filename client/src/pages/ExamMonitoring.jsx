import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Edit2,
  Trash2,
  Shield,
  Radio,
  Building2,
  X,
  RefreshCw
} from 'lucide-react';
import api from '../utils/api';
import socket from '../utils/socket';
import { useAuth } from '../context/AuthContext';

const ROOM_OPTIONS = [
  { code: 'AB-101', label: 'AB-101 — Alumni Block (30 seats)' },
  { code: 'AB-102', label: 'AB-102 — Alumni Block (30 seats)' },
  { code: 'AB-103', label: 'AB-103 — Alumni Block (30 seats)' },
  { code: 'AB-104', label: 'AB-104 — Alumni Block (30 seats)' },
  { code: 'AB-105', label: 'AB-105 — Alumni Block (30 seats)' },
  { code: 'AB-106', label: 'AB-106 — Alumni Block (30 seats)' },
  { code: 'LAB-01', label: 'LAB-01 — Computer Lab (20 seats)' },
  { code: 'LAB-02', label: 'LAB-02 — Computer Lab (20 seats)' },
  { code: 'LAB-03', label: 'LAB-03 — Computer Lab (20 seats)' },
  { code: 'LAB-04', label: 'LAB-04 — Computer Lab (20 seats)' }
];

const STATUS_BADGES = {
  Present: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  Late: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  Absent: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  Pending: 'bg-slate-700/50 text-slate-300 border-slate-600/60'
};

export const ExamMonitoring = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isInvigilator = user?.role === 'teacher' || isAdmin;

  const [candidates, setCandidates] = useState([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, late: 0, absent: 0, pending: 0 });
  const [venueTotals, setVenueTotals] = useState({ totalRooms: 10, totalCapacity: 260 });
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [toast, setToast] = useState(null);
  const [importErrors, setImportErrors] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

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

  const fileInputRef = useRef(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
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
        setVenueTotals(sumRes.data.totals || { totalRooms: 10, totalCapacity: 260 });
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
          `Live Update: ${payload.fullName} (${payload.examRoom} ${payload.seatNumber}) → ${payload.attendanceStatus}`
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
    } catch (err) {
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
      showToast('Attendance sheet exported to Excel.', 'success');
    } catch (err) {
      showToast('Failed to export attendance sheet.', 'error');
    }
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setImportErrors(null);

    const fd = new FormData();
    fd.append('file', file);

    try {
      const { data } = await api.post('/exams/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (data.success) {
        showToast(data.message, 'success');
        fetchExamData();
      }
    } catch (err) {
      const resp = err.response?.data;
      setImportErrors(resp || { message: 'Failed to import Excel file.' });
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
      examRoom: 'AB-101',
      seatNumber: 'S-05',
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

  const handleDeleteCandidate = async (cand) => {
    if (!window.confirm(`Remove ${cand.fullName} (${cand.lmuId}) from the exam roster?`)) return;
    try {
      const { data } = await api.delete(`/exams/candidates/${cand._id}`);
      if (data.success) {
        showToast(data.message, 'success');
        fetchExamData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete candidate.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-100 px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 max-w-7xl mx-auto space-y-6">
      {/* Live Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-3 ${
            toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : 'bg-slate-900/95 border-emerald-500/40 text-slate-100'
          }`}
        >
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Examination Attendance &amp; Monitoring
            </h1>
            <span className="inline-flex items-center gap-1.5 bg-blue-500/15 border border-blue-500/40 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase text-blue-300 font-bold">
              <Shield className="w-3 h-3" />
              {user?.role === 'admin'
                ? 'Student Services'
                : user?.role === 'teacher'
                ? 'Invigilator'
                : 'Student View'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Student Services examination control across {venueTotals.totalRooms} venues (6 Alumni Block halls &times; 30 seats + 4 Computer Labs &times; 20 seats = {venueTotals.totalCapacity} total seats).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-blue-500 text-xs font-semibold text-slate-200 flex items-center gap-2 transition"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                Excel Template
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2 transition disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {isUploading ? 'Validating...' : 'Bulk Excel Import'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                onChange={handleExcelUpload}
                className="hidden"
              />

              <button
                onClick={openAddModal}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-2 transition"
              >
                <UserPlus className="w-4 h-4" />
                Add Candidate
              </button>
            </>
          )}

          {isInvigilator && (
            <button
              onClick={handleExportAttendance}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4 text-cyan-400" />
              Export .xlsx
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-400" /> Assigned
          </div>
          <div className="text-2xl font-extrabold text-white mt-1">{summary.total}</div>
          <div className="text-[11px] text-slate-400">of {venueTotals.totalCapacity} seats</div>
        </div>

        <div className="rounded-2xl bg-slate-900/80 border border-emerald-500/30 p-4">
          <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Present
          </div>
          <div className="text-2xl font-extrabold text-emerald-300 mt-1">{summary.present}</div>
        </div>

        <div className="rounded-2xl bg-slate-900/80 border border-amber-500/30 p-4">
          <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Late
          </div>
          <div className="text-2xl font-extrabold text-amber-300 mt-1">{summary.late}</div>
        </div>

        <div className="rounded-2xl bg-slate-900/80 border border-rose-500/30 p-4">
          <div className="text-[11px] uppercase tracking-wider text-rose-400 font-semibold flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> Absent
          </div>
          <div className="text-2xl font-extrabold text-rose-300 mt-1">{summary.absent}</div>
        </div>

        <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" /> Pending
          </div>
          <div className="text-2xl font-extrabold text-slate-200 mt-1">{summary.pending}</div>
        </div>
      </div>

      {/* Schema Validation Error Alert */}
      {importErrors && (
        <div className="rounded-2xl bg-rose-950/60 border border-rose-500/50 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-200 font-semibold text-sm">
              <AlertCircle className="w-4 h-4 text-rose-400" />
              {importErrors.message}
            </div>
            <button onClick={() => setImportErrors(null)} className="text-rose-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          {importErrors.expectedColumns && (
            <p className="text-xs text-rose-200/90 font-mono">
              Required Columns: {importErrors.expectedColumns.join(', ')}
            </p>
          )}
          {Array.isArray(importErrors.validationErrors) && importErrors.validationErrors.length > 0 && (
            <ul className="text-xs text-rose-200 list-disc pl-5 space-y-1 max-h-40 overflow-y-auto">
              {importErrors.validationErrors.map((errItem, idx) => (
                <li key={idx}>
                  Row {errItem.row}: {errItem.errors.join(' | ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Filters (Invigilator / Admin only) */}
      {isInvigilator && (
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by LMU ID, Student Name, Module, or Seat..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All 10 Exam Venues</option>
            {ROOM_OPTIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Attendance Statuses</option>
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Absent">Absent</option>
            <option value="Pending">Pending</option>
          </select>

          <button
            onClick={fetchExamData}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      )}

      {/* Candidate Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">LMU ID</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Venue &amp; Seat</th>
                <th className="py-3 px-4">Status</th>
                {isInvigilator && <th className="py-3 px-4">Live Attendance Control</th>}
                {isAdmin && <th className="py-3 px-4 text-right">Manage</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading examination roster...
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No examination candidate records found.
                  </td>
                </tr>
              ) : (
                candidates.map((cand) => (
                  <tr key={cand._id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-blue-300">{cand.lmuId}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{cand.fullName}</div>
                      <div className="text-[11px] text-slate-400">{cand.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-200">{cand.moduleCode}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 font-mono text-[11px] text-slate-100">
                        {cand.examRoom} &bull; {cand.seatNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                          STATUS_BADGES[cand.attendanceStatus] || STATUS_BADGES.Pending
                        }`}
                      >
                        {cand.attendanceStatus}
                      </span>
                    </td>
                    {isInvigilator && (
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {['Present', 'Late', 'Absent', 'Pending'].map((st) => (
                            <button
                              key={st}
                              onClick={() => handleMarkAttendance(cand._id, st)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                cand.attendanceStatus === st
                                  ? 'bg-blue-600 border-blue-500 text-white'
                                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditModal(cand)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-blue-600/30 text-slate-300 hover:text-blue-300 transition"
                            title="Edit Record"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCandidate(cand)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-slate-300 hover:text-rose-300 transition"
                            title="Delete Record"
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

      {/* Add / Edit Candidate Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingCandidate ? 'Edit Exam Candidate Record' : 'Add Exam Candidate Record'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCandidate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">LMU ID</label>
                  <input
                    required
                    value={formData.lmuId}
                    onChange={(e) => setFormData({ ...formData, lmuId: e.target.value })}
                    placeholder="e.g. 23049036"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Module Code</label>
                  <input
                    required
                    value={formData.moduleCode}
                    onChange={(e) => setFormData({ ...formData, moduleCode: e.target.value })}
                    placeholder="e.g. CS6P05NI"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Full Name</label>
                <input
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="Student Full Name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Email</label>
                <input
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="student@islingtoncollege.edu.np"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Exam Room</label>
                  <select
                    value={formData.examRoom}
                    onChange={(e) => setFormData({ ...formData, examRoom: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {ROOM_OPTIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Seat Number</label>
                  <input
                    required
                    value={formData.seatNumber}
                    onChange={(e) => setFormData({ ...formData, seatNumber: e.target.value })}
                    placeholder="S-01 or PC-01"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Attendance</label>
                  <select
                    value={formData.attendanceStatus}
                    onChange={(e) => setFormData({ ...formData, attendanceStatus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Absent">Absent</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-50"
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
