import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import api from '../utils/api';
import socket from '../utils/socket';

export const Landing = () => {
  const [liveRooms, setLiveRooms] = useState([]);
  const [examSummary, setExamSummary] = useState(null);

  const fetchOverview = async () => {
    try {
      const [roomsRes, summaryRes] = await Promise.all([
        api.get('/rooms/live-status'),
        api.get('/exams/summary')
      ]);
      if (roomsRes.data.success) {
        setLiveRooms(roomsRes.data.data || []);
      }
      if (summaryRes.data.success) {
        setExamSummary(summaryRes.data.totals || null);
      }
    } catch (err) {
      console.error('Error fetching overview:', err);
    }
  };

  useEffect(() => {
    fetchOverview();
    const handleUpdate = () => fetchOverview();

    socket.on('booking:created', handleUpdate);
    socket.on('booking:cancelled', handleUpdate);
    socket.on('booking:checkedIn', handleUpdate);
    socket.on('room:created', handleUpdate);
    socket.on('room:updated', handleUpdate);
    socket.on('room:deleted', handleUpdate);
    socket.on('exam:updated', handleUpdate);
    socket.on('exam:attendanceUpdated', handleUpdate);

    return () => {
      socket.off('booking:created', handleUpdate);
      socket.off('booking:cancelled', handleUpdate);
      socket.off('booking:checkedIn', handleUpdate);
      socket.off('room:created', handleUpdate);
      socket.off('room:updated', handleUpdate);
      socket.off('room:deleted', handleUpdate);
      socket.off('exam:updated', handleUpdate);
      socket.off('exam:attendanceUpdated', handleUpdate);
    };
  }, []);

  const totalRooms = examSummary?.totalRooms ?? (liveRooms.length || 6);
  const totalCapacity = examSummary?.totalCapacity ?? 150;
  const activeVenues = liveRooms.filter((r) => r.isOccupied).length;
  const checkedIn = (examSummary?.present || 0) + (examSummary?.late || 0);
  const assigned = examSummary?.totalCandidates || 0;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col">
      {/* Editorial Split Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-500">
                London Metropolitan University &middot; Student Services Examination Office
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
                Examination Attendance &amp; Venue Monitoring System
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Centralised seat allocation, standardized Excel candidate imports, and live invigilator attendance tracking across Alumni Block written halls and Computer Practical Labs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/exams"
                  className="krono-btn krono-btn-primary px-4 py-2.5 text-sm"
                >
                  <span>Open Attendance Roster</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="krono-btn krono-btn-ghost px-4 py-2.5 text-sm"
                >
                  <span>View Live Venues</span>
                </Link>
              </div>
            </div>

            {/* Right: Live Operational Ledger */}
            <div className="lg:col-span-5">
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Current Examination Estate
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Live Status
                  </span>
                </div>
                <dl className="grid grid-cols-2 divide-x divide-y divide-slate-200 text-sm bg-white">
                  <div className="p-4">
                    <dt className="text-xs text-slate-500">Configured Venues</dt>
                    <dd className="text-2xl font-semibold font-mono text-slate-900 mt-1">
                      {totalRooms}
                    </dd>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      3 Alumni Block &middot; 3 Labs
                    </div>
                  </div>
                  <div className="p-4">
                    <dt className="text-xs text-slate-500">Total Exam Capacity</dt>
                    <dd className="text-2xl font-semibold font-mono text-slate-900 mt-1">
                      {totalCapacity}
                    </dd>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      90 desks &middot; 60 workstations
                    </div>
                  </div>
                  <div className="p-4">
                    <dt className="text-xs text-slate-500">Active Venues</dt>
                    <dd className="text-2xl font-semibold font-mono text-slate-900 mt-1">
                      {activeVenues}
                    </dd>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Rooms with active sessions
                    </div>
                  </div>
                  <div className="p-4">
                    <dt className="text-xs text-slate-500">Roster Check-ins</dt>
                    <dd className="text-2xl font-semibold font-mono text-slate-900 mt-1">
                      {checkedIn}
                      <span className="text-sm text-slate-400 font-normal">/{assigned}</span>
                    </dd>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Present &amp; late candidates
                    </div>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Venue Architecture & Role Access */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Student Services */}
          <div className="krono-card rounded-lg p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-slate-500">Role 01</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200">
                  Admin Access
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Student Services Administration
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Download the locked 7-column Excel template, bulk import examination rosters with strict schema validation, manage the 6 venues, and export final attendance sheets.
              </p>
            </div>
            <Link
              to="/login/faculty"
              className="text-xs font-semibold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
            >
              <span>Sign in to Student Services</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Invigilators */}
          <div className="krono-card rounded-lg p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-slate-500">Role 02</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                  Invigilator
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Examination Invigilators &amp; Faculty
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Filter assigned candidates by hall or practical lab, mark Present, Late, or Absent in real time during active sittings, and export verified room registers.
              </p>
            </div>
            <Link
              to="/login/faculty"
              className="text-xs font-semibold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
            >
              <span>Sign in as Invigilator</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Students */}
          <div className="krono-card rounded-lg p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-slate-500">Role 03</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                  Candidate
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Student Candidate Portal
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Check individual examination room assignments (`AB-101`–`AB-103` or `LAB-01`–`LAB-03`), assigned desk or workstation numbers, and recorded attendance status.
              </p>
            </div>
            <Link
              to="/login/student"
              className="text-xs font-semibold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
            >
              <span>Sign in to Student Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Venue Specification Summary Table */}
        <div className="krono-card rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Standardized Venue Allocation (150 Total Seats)
            </h3>
            <span className="text-xs text-slate-500 font-mono">AY 2026/27 Configuration</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-white">
                  <th className="py-2.5 px-5 font-medium">Campus Block</th>
                  <th className="py-2.5 px-4 font-medium">Room Codes</th>
                  <th className="py-2.5 px-4 font-medium">Examination Format</th>
                  <th className="py-2.5 px-4 font-medium">Seat Numbering</th>
                  <th className="py-2.5 px-5 font-medium text-right">Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700 bg-white">
                <tr>
                  <td className="py-3 px-5 font-semibold text-slate-900">Alumni Block</td>
                  <td className="py-3 px-4 font-mono">AB-101 – AB-103 (3 rooms)</td>
                  <td className="py-3 px-4">Written Examination Hall</td>
                  <td className="py-3 px-4 font-mono">S-01 – S-30</td>
                  <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900">
                    3 &times; 30 = 90 seats
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-semibold text-slate-900">Computer Labs</td>
                  <td className="py-3 px-4 font-mono">LAB-01 – LAB-03 (3 rooms)</td>
                  <td className="py-3 px-4">Computer Practical Lab</td>
                  <td className="py-3 px-4 font-mono">PC-01 – PC-20</td>
                  <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900">
                    3 &times; 20 = 60 seats
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-white py-5 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">
            <img src="/kronoroom-icon.png" alt="KronoRoom" className="w-4 h-4 object-contain" />
            <span>KronoRoom &middot; Examination Attendance &amp; Monitoring System</span>
          </span>
          <span>London Metropolitan University (Islington College) &middot; Student Services</span>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
