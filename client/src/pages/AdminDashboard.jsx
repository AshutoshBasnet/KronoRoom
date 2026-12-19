import React, { useState, useEffect } from 'react';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import socket from '../utils/socket';
import { formatRoomType } from '../components/RoomCard';

export const AdminDashboard = () => {
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    checkedIn: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [bookingSearch, setBookingSearch] = useState('');

  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomFormData, setRoomFormData] = useState({
    roomNumber: '',
    building: 'Alumni Block',
    capacity: 30,
    type: 'written_exam_hall',
    amenities: ''
  });

  const [toastMessage, setToastMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchData = async () => {
    try {
      const [roomsRes, bookingsRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/bookings/all')
      ]);

      if (roomsRes.data.success) {
        setRooms(roomsRes.data.rooms || []);
      }

      if (bookingsRes.data.success) {
        setBookings(bookingsRes.data.bookings || []);
        setStats(bookingsRes.data.stats || {});
      }
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleUpdate = () => fetchData();

    socket.on('booking:created', handleUpdate);
    socket.on('booking:cancelled', handleUpdate);
    socket.on('booking:checkedIn', handleUpdate);
    socket.on('booking:autoReleased', handleUpdate);
    socket.on('room:created', handleUpdate);
    socket.on('room:updated', handleUpdate);
    socket.on('room:deleted', handleUpdate);

    return () => {
      socket.off('booking:created', handleUpdate);
      socket.off('booking:cancelled', handleUpdate);
      socket.off('booking:checkedIn', handleUpdate);
      socket.off('booking:autoReleased', handleUpdate);
      socket.off('room:created', handleUpdate);
      socket.off('room:updated', handleUpdate);
      socket.off('room:deleted', handleUpdate);
    };
  }, []);

  const openCreateRoomModal = () => {
    setEditingRoom(null);
    setRoomFormData({
      roomNumber: '',
      building: 'Alumni Block',
      capacity: 30,
      type: 'written_exam_hall',
      amenities: '30 Exam Desks, CCTV Monitoring, Digital Wall Clock, AC'
    });
    setIsRoomModalOpen(true);
  };

  const openEditRoomModal = (room) => {
    setEditingRoom(room);
    setRoomFormData({
      roomNumber: room.roomNumber,
      building: room.building,
      capacity: room.capacity,
      type: room.type,
      amenities: room.amenities?.join(', ') || ''
    });
    setIsRoomModalOpen(true);
  };

  const handleRoomSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (editingRoom) {
        const { data } = await api.put(`/rooms/${editingRoom._id}`, roomFormData);
        if (data.success) {
          showToast(`Venue ${data.room.roomNumber} updated.`);
          setIsRoomModalOpen(false);
          fetchData();
        }
      } else {
        const { data } = await api.post('/rooms', roomFormData);
        if (data.success) {
          showToast(`Venue ${data.room.roomNumber} created.`);
          setIsRoomModalOpen(false);
          fetchData();
        }
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to save venue details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRoom = async (roomId, roomNumber) => {
    if (!window.confirm(`Deactivate venue ${roomNumber}?`)) return;

    try {
      const { data } = await api.delete(`/rooms/${roomId}`);
      if (data.success) {
        showToast(`Venue ${roomNumber} deactivated.`);
        fetchData();
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to deactivate venue.');
    }
  };

  const handleAdminCancelBooking = async (bookingId, roomNumber) => {
    if (!window.confirm(`Release scheduled session for ${roomNumber}?`)) return;

    try {
      const { data } = await api.patch(`/bookings/${bookingId}/cancel`);
      if (data.success) {
        showToast('Session released.');
        fetchData();
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to release session.');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (bookingSearch.trim()) {
      const q = bookingSearch.toLowerCase().trim();
      const matchUser =
        b.user?.name?.toLowerCase().includes(q) || b.user?.email?.toLowerCase().includes(q);
      const matchRoom = b.room?.roomNumber?.toLowerCase().includes(q);
      const matchPurpose = b.purpose?.toLowerCase().includes(q);
      if (!matchUser && !matchRoom && !matchPurpose) return false;
    }
    return true;
  });

  const totalCapacity = rooms.reduce((acc, r) => acc + (r.capacity || 0), 0);
  const liveInSessionCount = bookings.filter(
    (b) =>
      b.status === 'confirmed' &&
      new Date(b.startTime) <= new Date() &&
      new Date(b.endTime) >= new Date()
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-slate-900 text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Venue &amp; Session Administration
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Student Services administrative configuration for examination rooms and scheduled sittings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={fetchData} className="krono-btn krono-btn-ghost text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button onClick={openCreateRoomModal} className="krono-btn krono-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>Add Venue</span>
          </button>
        </div>
      </div>

      {/* Summary Ledger */}
      <div className="krono-card rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Active Venues</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">{rooms.length}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Total Seat Capacity</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {totalCapacity}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Sessions In Progress</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {liveInSessionCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Recorded Sessions</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {stats.total || bookings.length}
          </div>
        </div>
      </div>

      {/* Venue Inventory Table */}
      <section className="krono-card rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Examination Venue Inventory</h2>
            <p className="text-xs text-slate-500">
              Configured written halls and computer practical laboratories
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600">{rooms.length} rooms</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-5 font-semibold">Room</th>
                <th className="py-2.5 px-4 font-semibold">Block</th>
                <th className="py-2.5 px-4 font-semibold">Capacity</th>
                <th className="py-2.5 px-4 font-semibold">Format</th>
                <th className="py-2.5 px-4 font-semibold">Equipment</th>
                <th className="py-2.5 px-5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Loading venues...
                  </td>
                </tr>
              ) : (
                rooms.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5 font-mono font-semibold text-slate-900">
                      {r.roomNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{r.building}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{r.capacity} seats</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
                        {formatRoomType(r.type)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                      {r.amenities?.join(', ') || 'Standard Equipment'}
                    </td>
                    <td className="py-3 px-5 text-right space-x-3">
                      <button
                        onClick={() => openEditRoomModal(r)}
                        className="text-[#1E3A8A] hover:underline font-medium cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteRoom(r._id, r.roomNumber)}
                        className="text-rose-700 hover:underline font-medium cursor-pointer"
                      >
                        Deactivate
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sessions Audit Log */}
      <section className="krono-card rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Scheduled Sittings Audit</h2>
            <p className="text-xs text-slate-500">
              Active and historical venue reservations across blocks
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Filter by user, room, module..."
                className="bg-white border border-slate-300 rounded-md pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-blue-700"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-5 font-semibold">Ref</th>
                <th className="py-2.5 px-4 font-semibold">Venue &amp; Seats</th>
                <th className="py-2.5 px-4 font-semibold">Staff / Student</th>
                <th className="py-2.5 px-4 font-semibold">Session</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-5 font-semibold text-right">Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs bg-white">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No scheduled sessions found.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const isCurrentSession =
                    b.status === 'confirmed' &&
                    new Date(b.startTime) <= new Date() &&
                    new Date(b.endTime) >= new Date();

                  return (
                    <tr key={b._id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5 font-mono text-slate-500">
                        #{b._id.slice(-4).toUpperCase()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-900">
                          {b.room?.roomNumber || '—'}
                          {(b.selectedSeats?.length > 0 || b.seatNumber) && (
                            <span className="text-[#1E3A8A] ml-1.5 font-normal">
                              ({b.selectedSeats?.length > 0 ? b.selectedSeats.join(', ') : b.seatNumber})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{b.room?.building}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{b.user?.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {b.user?.idCardNumber || b.user?.role}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">{b.purpose}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {format(new Date(b.startTime), 'dd MMM')} &middot;{' '}
                          {format(new Date(b.startTime), 'HH:mm')}–{format(new Date(b.endTime), 'HH:mm')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {isCurrentSession ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                            In Progress
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-medium capitalize ${
                              b.status === 'confirmed'
                                ? 'bg-slate-100 border-slate-200 text-slate-700'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}
                          >
                            {b.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right">
                        {b.status === 'confirmed' && (
                          <button
                            onClick={() => handleAdminCancelBooking(b._id, b.room?.roomNumber)}
                            className="text-rose-700 hover:underline font-medium cursor-pointer"
                          >
                            Release
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create / Edit Venue Modal */}
      {isRoomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsRoomModalOpen(false);
          }}
        >
          <div className="krono-modal max-w-md w-full rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingRoom ? `Edit Venue ${editingRoom.roomNumber}` : 'Add Examination Venue'}
              </h3>
              <button
                onClick={() => setIsRoomModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRoomSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Room Code (e.g. AB-101)
                </label>
                <input
                  type="text"
                  value={roomFormData.roomNumber}
                  onChange={(e) =>
                    setRoomFormData({ ...roomFormData, roomNumber: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-900 uppercase font-mono focus:border-blue-700 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Campus Block</label>
                <input
                  type="text"
                  value={roomFormData.building}
                  onChange={(e) => setRoomFormData({ ...roomFormData, building: e.target.value })}
                  placeholder="Alumni Block or Computer Labs"
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-900 focus:border-blue-700 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Capacity</label>
                  <input
                    type="number"
                    min="1"
                    value={roomFormData.capacity}
                    onChange={(e) =>
                      setRoomFormData({ ...roomFormData, capacity: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-900 font-mono focus:border-blue-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Venue Format</label>
                  <select
                    value={roomFormData.type}
                    onChange={(e) => setRoomFormData({ ...roomFormData, type: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value="written_exam_hall">Written Exam Hall</option>
                    <option value="computer_lab">Computer Practical Lab</option>
                    <option value="lecture_hall">Lecture Hall</option>
                    <option value="seminar_room">Seminar Room</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Equipment (comma separated)
                </label>
                <textarea
                  rows="2"
                  value={roomFormData.amenities}
                  onChange={(e) =>
                    setRoomFormData({ ...roomFormData, amenities: e.target.value })
                  }
                  placeholder="30 Exam Desks, CCTV Monitoring, Digital Wall Clock, AC"
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRoomModalOpen(false)}
                  className="krono-btn krono-btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingRoom ? 'Save Changes' : 'Add Venue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
