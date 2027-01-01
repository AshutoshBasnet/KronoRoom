import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import api from '../utils/api';
import socket from '../utils/socket';
import { useAuth } from '../context/AuthContext';
import RoomCard from '../components/RoomCard';
import FilterBar from '../components/FilterBar';
import BookingModal from '../components/BookingModal';
import SeatLayoutModal from '../components/SeatLayoutModal';

export const Dashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [liveRoomsData, setLiveRoomsData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [toastMessage, setToastMessage] = useState(null);

  // Filters State
  const [search, setSearch] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [minCapacity, setMinCapacity] = useState(0);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Modal State
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState(null);
  const [initialSeatForBooking, setInitialSeatForBooking] = useState(null);
  const [selectedRoomForSeatMap, setSelectedRoomForSeatMap] = useState(null);
  const [highlightedSeat, setHighlightedSeat] = useState(null);

  const showNotification = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchLiveStatus = useCallback(async (toastText = null) => {
    try {
      const { data } = await api.get('/rooms/live-status');
      if (data.success) {
        const nextRooms = data.data || [];
        setLiveRoomsData(nextRooms);
        setLastUpdated(new Date());
        // Keep an open SeatLayoutModal synced with live data after auto-refresh
        setSelectedRoomForSeatMap((prev) => {
          if (!prev) return null;
          const prevKey = prev.room?._id || prev.room?.roomNumber;
          return (
            nextRooms.find((r) => (r.room?._id || r.room?.roomNumber) === prevKey) || prev
          );
        });
        if (toastText) showNotification(toastText);
      }
    } catch (error) {
      console.error('Error fetching live room status:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveStatus();

    const handleBookingCreated = (data) =>
      fetchLiveStatus(`Session scheduled for ${data.roomNumber || 'venue'}.`);
    const handleBookingCancelled = (data) =>
      fetchLiveStatus(`${data.roomNumber || 'Venue'} session ended.`);
    const handleBookingCheckedIn = (data) =>
      fetchLiveStatus(`Check-in recorded for ${data.roomNumber || 'venue'}.`);
    const handleAutoReleased = (data) =>
      fetchLiveStatus(`${data.roomNumber} released after check-in timeout.`);
    const handleRoomModified = () => fetchLiveStatus('Venue configuration updated.');
    const handleExamUpdated = () => fetchLiveStatus('Examination attendance updated.');

    socket.on('booking:created', handleBookingCreated);
    socket.on('booking:cancelled', handleBookingCancelled);
    socket.on('booking:checkedIn', handleBookingCheckedIn);
    socket.on('booking:autoReleased', handleAutoReleased);
    socket.on('room:created', handleRoomModified);
    socket.on('room:updated', handleRoomModified);
    socket.on('room:deleted', handleRoomModified);
    socket.on('exam:updated', handleExamUpdated);
    socket.on('exam:attendanceUpdated', handleExamUpdated);

    return () => {
      socket.off('booking:created', handleBookingCreated);
      socket.off('booking:cancelled', handleBookingCancelled);
      socket.off('booking:checkedIn', handleBookingCheckedIn);
      socket.off('booking:autoReleased', handleAutoReleased);
      socket.off('room:created', handleRoomModified);
      socket.off('room:updated', handleRoomModified);
      socket.off('room:deleted', handleRoomModified);
      socket.off('exam:updated', handleExamUpdated);
      socket.off('exam:attendanceUpdated', handleExamUpdated);
    };
  }, [fetchLiveStatus]);

  // Auto-refresh immediately when any active exam/booking ends or an upcoming session starts
  useEffect(() => {
    if (liveRoomsData.length === 0) return;
    const nowMs = Date.now();
    let nextTransitionMs = Infinity;

    liveRoomsData.forEach((item) => {
      const candidates = [
        item.currentBooking?.endTime,
        item.activeExamSession?.endTime,
        item.nextBooking?.startTime
      ];
      candidates.forEach((iso) => {
        if (!iso) return;
        const t = new Date(iso).getTime();
        if (t > nowMs - 1000 && t < nextTransitionMs) {
          nextTransitionMs = t;
        }
      });
    });

    if (!Number.isFinite(nextTransitionMs)) return;
    // Schedule refresh 500ms after the boundary (minimum 1s delay to avoid tight loops)
    const delayMs = Math.max(1000, Math.min(nextTransitionMs - nowMs + 500, 60 * 60 * 1000));
    const timer = setTimeout(() => {
      fetchLiveStatus('Session time ended — venue status updated.');
    }, delayMs);

    return () => clearTimeout(timer);
  }, [liveRoomsData, fetchLiveStatus]);

  // Deep-link from Attendance Roster (?room=HALL-01&seat=S-01) -> open Seat Layout & highlight assigned seat
  useEffect(() => {
    const roomParam = searchParams.get('room');
    const seatParam = searchParams.get('seat');
    if (!roomParam || liveRoomsData.length === 0) return;

    const targetRoom = liveRoomsData.find(
      (item) => item.room?.roomNumber?.toUpperCase() === roomParam.trim().toUpperCase()
    );
    if (targetRoom) {
      setSelectedRoomForSeatMap(targetRoom);
      setHighlightedSeat(seatParam ? seatParam.trim().toUpperCase() : null);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, liveRoomsData, setSearchParams]);

  const buildings = Array.from(
    new Set(liveRoomsData.map((item) => item.room?.building).filter(Boolean))
  );

  const filteredRooms = liveRoomsData.filter((item) => {
    const { room, isOccupied } = item;
    if (!room) return false;

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      const matchNumber = room.roomNumber?.toLowerCase().includes(q);
      const matchBuilding = room.building?.toLowerCase().includes(q);
      const matchAmenities = room.amenities?.some((a) => a.toLowerCase().includes(q));
      if (!matchNumber && !matchBuilding && !matchAmenities) return false;
    }

    if (selectedBuilding !== 'all' && room.building !== selectedBuilding) return false;
    if (selectedType !== 'all' && room.type !== selectedType) return false;
    if (minCapacity > 0 && room.capacity < minCapacity) return false;
    if (onlyAvailable && isOccupied) return false;

    return true;
  });

  const totalRooms = liveRoomsData.length;
  const activeRooms = liveRoomsData.filter((r) => r.isOccupied).length;
  const totalCapacity = liveRoomsData.reduce((acc, r) => acc + (r.room?.capacity || 0), 0);
  const totalAssigned = liveRoomsData.reduce(
    (acc, r) => acc + (r.examAttendance?.assigned || 0),
    0
  );
  const totalCheckedIn = liveRoomsData.reduce(
    (acc, r) => acc + (r.examAttendance?.present || 0) + (r.examAttendance?.late || 0),
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Subtle Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-slate-900 text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Exam Venue Live Monitoring
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-mono font-medium text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Live Status
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Real-time room occupancy and candidate check-in progress across Alumni Block halls and Computer Practical Labs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs text-slate-500 font-mono">
            Updated {lastUpdated.toLocaleTimeString()}
          </span>
          <button
            onClick={() => fetchLiveStatus('Venue status refreshed.')}
            className="krono-btn krono-btn-ghost py-1.5 px-2.5 text-xs"
            title="Refresh venue status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <Link to="/exams" className="krono-btn krono-btn-primary py-1.5 px-3 text-xs">
            Attendance Roster
          </Link>
        </div>
      </div>

      {/* Unified Institutional Metric Ledger */}
      <div className="krono-card rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Configured Venues</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">{totalRooms}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {buildings.length || 2} Campus Blocks
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Total Exam Seats</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {totalCapacity}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            3 &times; 30 desks + 3 &times; 20 PCs
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Active Venues</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">{activeRooms}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {Math.max(0, totalRooms - activeRooms)} unoccupied right now
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 font-medium">Candidates Checked In</div>
          <div className="text-2xl font-semibold font-mono text-slate-900 mt-1">
            {totalCheckedIn}
            <span className="text-sm font-normal text-slate-400"> / {totalAssigned}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Present &amp; late across venues</div>
        </div>
      </div>

      {/* Filters */}
      <FilterBar
        search={search}
        setSearch={setSearch}
        selectedBuilding={selectedBuilding}
        setSelectedBuilding={setSelectedBuilding}
        selectedType={selectedType}
        setSelectedType={setSelectedType}
        minCapacity={minCapacity}
        setMinCapacity={setMinCapacity}
        onlyAvailable={onlyAvailable}
        setOnlyAvailable={setOnlyAvailable}
        buildings={buildings}
        totalRooms={totalRooms}
        filteredCount={filteredRooms.length}
      />

      {/* Venues Grid */}
      {isLoading ? (
        <div className="py-16 text-center text-xs text-slate-500">
          Loading examination venue status...
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="krono-card rounded-lg p-10 text-center space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">No venues match the active filters</h3>
          <p className="text-xs text-slate-500">
            Clear your search query or block selection to display all 6 examination venues.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedBuilding('all');
              setSelectedType('all');
              setMinCapacity(0);
              setOnlyAvailable(false);
            }}
            className="krono-btn krono-btn-ghost text-xs"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((roomData) => (
            <RoomCard
              key={roomData.room?._id || roomData.room?.roomNumber}
              roomData={roomData}
              onSessionCancelled={(roomNumber) =>
                fetchLiveStatus(`Session in ${roomNumber} ended.`)
              }
              onViewSeatsClick={(data) => setSelectedRoomForSeatMap(data)}
              onBookClick={(data) => {
                if (!user) {
                  window.location.href = '/login/faculty';
                } else {
                  setInitialSeatForBooking(null);
                  setSelectedRoomForBooking(data);
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Architectural Seat Map Modal */}
      <SeatLayoutModal
        isOpen={!!selectedRoomForSeatMap}
        onClose={() => {
          setSelectedRoomForSeatMap(null);
          setHighlightedSeat(null);
        }}
        roomData={selectedRoomForSeatMap}
        highlightedSeat={highlightedSeat}
        onBookRoom={(data, selectedSeats) => {
          if (!user) {
            window.location.href = '/login/faculty';
          } else {
            setInitialSeatForBooking(selectedSeats);
            setSelectedRoomForBooking(data);
          }
        }}
      />

      {/* Schedule Session Modal */}
      <BookingModal
        isOpen={!!selectedRoomForBooking}
        onClose={() => {
          setSelectedRoomForBooking(null);
          setInitialSeatForBooking(null);
        }}
        room={selectedRoomForBooking?.room || selectedRoomForBooking}
        isOccupied={selectedRoomForBooking?.isOccupied || false}
        isFullRoomOccupied={selectedRoomForBooking?.isFullRoomOccupied || false}
        occupiedSeats={selectedRoomForBooking?.occupiedSeats || []}
        seatOccupants={selectedRoomForBooking?.seatOccupants || {}}
        reservedSeats={selectedRoomForBooking?.reservedSeats || []}
        currentBooking={selectedRoomForBooking?.currentBooking || null}
        initialSeat={initialSeatForBooking}
        onBookingSuccess={() => {
          fetchLiveStatus('Examination session scheduled.');
        }}
      />
    </div>
  );
};

export default Dashboard;
