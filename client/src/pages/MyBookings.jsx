import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import socket from '../utils/socket';
import TimeElapsedBadge from '../components/TimeElapsedBadge';

export const MyBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('upcoming');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const fetchMyBookings = async () => {
    try {
      const { data } = await api.get('/bookings/my-bookings');
      if (data.success) {
        setBookings(data.bookings || []);
      }
    } catch (error) {
      console.error('Error fetching personal bookings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMyBookings();
    const handleUpdate = () => fetchMyBookings();

    socket.on('booking:created', handleUpdate);
    socket.on('booking:cancelled', handleUpdate);
    socket.on('booking:autoReleased', handleUpdate);

    return () => {
      socket.off('booking:created', handleUpdate);
      socket.off('booking:cancelled', handleUpdate);
      socket.off('booking:autoReleased', handleUpdate);
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCancel = async (bookingId, isLiveNow = false) => {
    const confirmMessage = isLiveNow
      ? 'End this active session and release the venue?'
      : 'Cancel this scheduled session?';

    if (!window.confirm(confirmMessage)) return;

    setActionLoadingId(bookingId);
    try {
      const { data } = await api.patch(`/bookings/${bookingId}/cancel`);
      if (data.success) {
        showToast(isLiveNow ? 'Active session ended.' : 'Scheduled session cancelled.');
        fetchMyBookings();
      }
    } catch (error) {
      showToast(error.response?.data?.message || 'Failed to cancel session.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const now = new Date();

  const filteredBookings = bookings.filter((b) => {
    const isUpcoming = new Date(b.endTime) >= now && b.status === 'confirmed';
    if (filterTab === 'upcoming') return isUpcoming;
    if (filterTab === 'past') return !isUpcoming;
    return true;
  });

  const upcomingCount = bookings.filter(
    (b) => new Date(b.endTime) >= now && b.status === 'confirmed'
  ).length;
  const pastCount = bookings.length - upcomingCount;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-slate-900 text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Schedule</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Review active or upcoming room allocations and past session history.
          </p>
        </div>

        <button onClick={fetchMyBookings} className="krono-btn krono-btn-ghost text-xs">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-4 text-xs">
        <button
          onClick={() => setFilterTab('upcoming')}
          className={`pb-2.5 font-medium border-b-2 transition-colors cursor-pointer ${
            filterTab === 'upcoming'
              ? 'border-[#1E3A8A] text-slate-900 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Active &amp; Upcoming ({upcomingCount})
        </button>
        <button
          onClick={() => setFilterTab('past')}
          className={`pb-2.5 font-medium border-b-2 transition-colors cursor-pointer ${
            filterTab === 'past'
              ? 'border-[#1E3A8A] text-slate-900 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          History &amp; Cancelled ({pastCount})
        </button>
        <button
          onClick={() => setFilterTab('all')}
          className={`pb-2.5 font-medium border-b-2 transition-colors cursor-pointer ${
            filterTab === 'all'
              ? 'border-[#1E3A8A] text-slate-900 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          All ({bookings.length})
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-xs text-slate-500">Loading schedule...</div>
      ) : filteredBookings.length === 0 ? (
        <div className="krono-card rounded-lg p-10 text-center space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">No sessions in this view</h3>
          <p className="text-xs text-slate-500">
            Check the Examination Attendance Roster for assigned exam seats or view live venues.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <Link to="/exams" className="krono-btn krono-btn-primary text-xs">
              Attendance Roster
            </Link>
            <Link to="/dashboard" className="krono-btn krono-btn-ghost text-xs">
              Browse Venues
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((booking) => {
            const start = new Date(booking.startTime);
            const end = new Date(booking.endTime);
            const isLiveNow = start <= now && end > now && booking.status === 'confirmed';

            return (
              <div
                key={booking._id}
                className="krono-card rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {booking.room?.roomNumber || 'Venue'}
                    </span>
                    <span className="text-xs text-slate-500">{booking.room?.building}</span>
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 border border-slate-200 text-slate-700">
                      {booking.bookingType}
                    </span>

                    {(booking.selectedSeats?.length > 0 || booking.seatNumber) && (
                      <span className="px-2 py-0.5 text-[11px] font-mono font-medium rounded bg-blue-50 text-blue-800 border border-blue-200">
                        {booking.selectedSeats?.length > 1
                          ? `Seats: ${booking.selectedSeats.join(', ')}`
                          : `Seat ${booking.seatNumber || booking.selectedSeats?.[0]}`}
                      </span>
                    )}

                    {isLiveNow ? (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                        In Progress
                      </span>
                    ) : booking.status === 'confirmed' ? (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 text-slate-700 border border-slate-200">
                        Confirmed
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-rose-50 text-rose-800 border border-rose-200 capitalize">
                        {booking.status}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-slate-900">{booking.purpose}</p>

                  <div className="flex items-center gap-3 text-xs text-slate-500 font-mono flex-wrap">
                    <span>{format(start, 'EEE, dd MMM yyyy')}</span>
                    <span>&middot;</span>
                    <span>
                      {format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                    </span>
                    <TimeElapsedBadge timestamp={booking.createdAt} prefix="Scheduled" />
                  </div>
                </div>

                {booking.status === 'confirmed' && (
                  <div className="pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    <button
                      onClick={() => handleCancel(booking._id, isLiveNow)}
                      disabled={actionLoadingId === booking._id}
                      className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-medium cursor-pointer"
                    >
                      {isLiveNow ? 'End Session' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyBookings;
