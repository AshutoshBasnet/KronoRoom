import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  Users,
  RefreshCw,
  Building,
  Radio,
  Layers,
  Armchair
} from 'lucide-react';
import api from '../utils/api';
import socket from '../utils/socket';
import { useAuth } from '../context/AuthContext';
import RoomCard from '../components/RoomCard';
import FilterBar from '../components/FilterBar';
import BookingModal from '../components/BookingModal';
import SeatLayoutModal from '../components/SeatLayoutModal';

export const Dashboard = () => {
  const { user } = useAuth();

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

  // Fetch Live Status Function
  const fetchLiveStatus = useCallback(async (showToast = null) => {
    try {
      const { data } = await api.get('/rooms/live-status');
      if (data.success) {
        setLiveRoomsData(data.data || []);
        setLastUpdated(new Date());
        if (showToast) {
          showNotification(showToast);
        }
      }
    } catch (error) {
      console.error('Error fetching live room status:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const showNotification = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  useEffect(() => {
    fetchLiveStatus();

    const handleBookingCreated = (data) => {
      fetchLiveStatus(`⚡ New booking made for Room ${data.roomNumber}! Grid updated live.`);
    };

    const handleBookingCancelled = (data) => {
      fetchLiveStatus(`Room ${data.roomNumber || ''} booking was cancelled and is now available.`);
    };

    const handleBookingCheckedIn = (data) => {
      fetchLiveStatus(`User checked in to Room ${data.roomNumber || ''}. Occupancy confirmed.`);
    };

    const handleAutoReleased = (data) => {
      fetchLiveStatus(`⏰ Auto-Release: Room ${data.roomNumber} reclaimed after 15m check-in timeout!`);
    };

    const handleRoomModified = () => {
      fetchLiveStatus('Examination venue database updated.');
    };

    const handleExamUpdated = () => {
      fetchLiveStatus('Examination attendance roster updated live.');
    };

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
  const occupiedRooms = liveRoomsData.filter((r) => r.isOccupied).length;
  const availableRooms = totalRooms - occupiedRooms;
  const totalCapacity = liveRoomsData.reduce((acc, r) => acc + (r.room?.capacity || 0), 0);

  return (
    <div className="min-h-screen bg-transparent text-slate-100 px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 shadow-2xl flex items-center gap-3 animate-bounce">
          <Radio className="w-5 h-5 text-blue-400 animate-pulse shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Header matching Stitch Institutional Precision */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Exam Venue Live Monitoring
            </h1>
            <div className="hidden sm:flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/40 px-3 py-1 rounded-full shadow-sm">
              <div className="w-2 h-2 rounded-full bg-[#10b981] pulse-dot" />
              <span className="font-mono text-[11px] text-emerald-400 uppercase tracking-wider font-bold">
                Live Status
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-300">
            Real-time examination hall &amp; practical lab monitoring across 10 venues (6 Alumni Block &times; 30 seats + 4 Computer Labs &times; 20 seats = 260 seats).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="sm:hidden flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-full shadow-sm">
            <div className="w-2 h-2 rounded-full bg-[#10b981] pulse-dot" />
            <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider font-bold">
              Live Active
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Synced: {lastUpdated.toLocaleTimeString()}
          </span>
          <button
            onClick={() => fetchLiveStatus('Data refreshed manually.')}
            className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-all shadow-sm cursor-pointer"
            title="Refresh Live Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards (Stitch Institutional Precision) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-4 border border-slate-800/90 bg-slate-900/80 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="font-medium">Total Facilities</span>
            <Building className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono text-white">{totalRooms}</p>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">3 Campus Buildings</p>
        </div>

        <div className="rounded-2xl p-4 border border-emerald-500/30 bg-slate-900/80 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between text-emerald-400 text-xs mb-1">
            <span className="font-medium">Available Now</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-400">{availableRooms}</p>
          <p className="text-[11px] text-emerald-400/80 mt-1 font-mono">Ready for walk-in / booking</p>
        </div>

        <div className="rounded-2xl p-4 border border-blue-500/30 bg-slate-900/80 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between text-blue-400 text-xs mb-1">
            <span className="font-medium">In Session</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold font-mono text-blue-300">{occupiedRooms}</p>
          <p className="text-[11px] text-blue-300/80 mt-1 font-mono">Active lectures & labs</p>
        </div>

        <div className="rounded-2xl p-4 border border-slate-800/90 bg-slate-900/80 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="font-medium">Total Workstations</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-200">{totalCapacity}</p>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">Synchronized capacity</p>
        </div>
      </div>

      {/* Filter Controls */}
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

      {/* Rooms Grid */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 border-4 border-slate-700 border-t-blue-500 rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400 font-medium">Aggregating live room statuses...</p>
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="krono-card rounded-2xl p-12 text-center my-6 space-y-3 border border-slate-800 bg-slate-900/70">
          <AlertCircle className="w-12 h-12 text-slate-500 mx-auto mb-2" />
          <h3 className="text-lg font-bold text-white font-heading">No matching rooms found</h3>
          <p className="text-xs text-slate-300 max-w-md mx-auto">
            Try adjusting your search criteria or resetting filters to see available facilities.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedBuilding('all');
              setSelectedType('all');
              setMinCapacity(0);
              setOnlyAvailable(false);
            }}
            className="krono-btn krono-btn-primary text-xs mt-2"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRooms.map((roomData) => (
            <RoomCard
              key={roomData.room?._id || Math.random()}
              roomData={roomData}
              onSessionCancelled={(roomNumber) =>
                fetchLiveStatus(`Room ${roomNumber} session ended and room released!`)
              }
              onViewSeatsClick={(data) => setSelectedRoomForSeatMap(data)}
              onBookClick={(data) => {
                if (!user) {
                  window.location.href = '/login/student';
                } else {
                  setInitialSeatForBooking(null);
                  setSelectedRoomForBooking(data);
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Cinema Seat Layout Modal */}
      <SeatLayoutModal
        isOpen={!!selectedRoomForSeatMap}
        onClose={() => setSelectedRoomForSeatMap(null)}
        roomData={selectedRoomForSeatMap}
        onBookRoom={(data, selectedSeats) => {
          if (!user) {
            window.location.href = '/login/student';
          } else {
            setInitialSeatForBooking(selectedSeats);
            setSelectedRoomForBooking(data);
          }
        }}
      />

      {/* Booking Modal */}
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
        reservedSeats={selectedRoomForBooking?.reservedSeats || []}
        currentBooking={selectedRoomForBooking?.currentBooking || null}
        initialSeat={initialSeatForBooking}
        onBookingSuccess={() => {
          fetchLiveStatus('Booking submitted and confirmed!');
        }}
      />
    </div>
  );
};

export default Dashboard;
