import React, { useState, useEffect, useMemo } from 'react';
import { X, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { format, addDays } from 'date-fns';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import SeatMap from './SeatMap';
import { SUBJECTS } from '../utils/subjects';

const getDeviceCurrentTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const EXAM_FIXED_DURATIONS = {
  'Class Test': 60,
  'Written Exam': 120
};

const getCalculatedEndTime = (startTimeStr, durationMinutes = 120) => {
  if (!startTimeStr) return '11:00';
  const [h, m] = startTimeStr.split(':').map(Number);
  const totalM = h * 60 + m + durationMinutes;
  const endH = Math.floor(totalM / 60) % 24;
  const endM = totalM % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
};

export const BookingModal = ({
  isOpen,
  onClose,
  room,
  isOccupied = false,
  isFullRoomOccupied = false,
  occupiedSeats = [],
  seatOccupants = {},
  reservedSeats = [],
  currentBooking = null,
  initialSeat = null,
  onBookingSuccess
}) => {
  const { user } = useAuth();

  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState(() => getDeviceCurrentTime());
  const [endTime, setEndTime] = useState(() => getCalculatedEndTime(getDeviceCurrentTime(), 120));
  const [purpose, setPurpose] = useState('');
  const [bookingType, setBookingType] = useState(
    user?.role === 'student' ? 'Study Session' : 'Written Exam'
  );
  const [bookingScope, setBookingScope] = useState('seats');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [showSeatMap, setShowSeatMap] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const totalOccupiedSeatsCount = (occupiedSeats?.length || 0) + (reservedSeats?.length || 0);
  const isRoomPartiallyOrFullyOccupied =
    isOccupied || isFullRoomOccupied || totalOccupiedSeatsCount > 0;

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSuccessMsg(null);
      const normalizedSeats = Array.isArray(initialSeat)
        ? initialSeat
        : initialSeat
        ? [initialSeat]
        : [];
      setSelectedSeats(normalizedSeats);
      setBookingScope('seats');
      setShowSeatMap(true);

      const defaultType = user?.role === 'student' ? 'Study Session' : 'Written Exam';
      const defaultDuration = EXAM_FIXED_DURATIONS[defaultType] || 120;
      const nowTime = getDeviceCurrentTime();
      setStartTime(nowTime);
      setEndTime(getCalculatedEndTime(nowTime, defaultDuration));
      setDate(format(new Date(), 'yyyy-MM-dd'));
      setBookingType(defaultType);
    }
  }, [isOpen, initialSeat, user]);

  const maxAllowedDays = user?.role === 'student' ? 1 : user?.role === 'teacher' ? 30 : 365;
  const maxDateStr = format(addDays(new Date(), maxAllowedDays), 'yyyy-MM-dd');
  const minDateStr = format(new Date(), 'yyyy-MM-dd');

  const durationInfo = useMemo(() => {
    if (!startTime || !endTime) return null;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const totalMin = eh * 60 + em - (sh * 60 + sm);
    if (totalMin <= 0) {
      return { isValid: false, message: 'End time must be after start time' };
    }
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const label = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
    const hours = totalMin / 60;
    const isExceeded = user?.role === 'student' && hours > 2;
    return { isValid: !isExceeded, totalMin, hours, label, isExceeded };
  }, [startTime, endTime, user?.role]);

  const fixedDurationMinutes = EXAM_FIXED_DURATIONS[bookingType] || null;

  const handleStartTimeChange = (newStartTime) => {
    setStartTime(newStartTime);
    if (newStartTime) {
      setEndTime(getCalculatedEndTime(newStartTime, fixedDurationMinutes || 120));
    }
  };

  const handleBookingTypeChange = (newType) => {
    setBookingType(newType);
    const fixedMins = EXAM_FIXED_DURATIONS[newType];
    if (fixedMins && startTime) {
      setEndTime(getCalculatedEndTime(startTime, fixedMins));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!purpose.trim()) {
      setErrorMsg('Please enter the module or examination session title.');
      return;
    }

    const startDateTime = new Date(`${date}T${startTime}:00`);
    const endDateTime = new Date(`${date}T${endTime}:00`);

    if (startDateTime >= endDateTime) {
      setErrorMsg('End time must be after start time.');
      return;
    }

    if (durationInfo && !durationInfo.isValid) {
      setErrorMsg(durationInfo.message || 'Duration exceeds role limit.');
      return;
    }

    if (bookingScope === 'full_room' && isRoomPartiallyOrFullyOccupied) {
      setErrorMsg('Full venue booking requires all seats in the room to be unoccupied.');
      setBookingScope('seats');
      setShowSeatMap(true);
      return;
    }

    if (bookingScope === 'seats' && selectedSeats.length === 0) {
      setErrorMsg('Select at least one seat below, or switch to Full Venue Session.');
      setShowSeatMap(true);
      return;
    }

    setIsSubmitting(true);

    try {
      const isFullRoom = bookingScope === 'full_room';
      const payload = {
        roomId: room._id,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        purpose: purpose.trim(),
        bookingType,
        seatNumber: !isFullRoom && selectedSeats.length > 0 ? selectedSeats.join(', ') : null,
        selectedSeats: !isFullRoom ? selectedSeats : []
      };

      const { data } = await api.post('/bookings', payload);

      if (data.success) {
        setSuccessMsg(
          !isFullRoom
            ? `Scheduled ${room.roomNumber} (${selectedSeats.join(', ')})`
            : `Scheduled full venue ${room.roomNumber} (${room.capacity} seats)`
        );
        if (onBookingSuccess) onBookingSuccess(data.booking);
        setTimeout(() => onClose(), 1200);
      }
    } catch (error) {
      setErrorMsg(error.response?.data?.message || 'Failed to schedule session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !room) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="krono-modal max-w-2xl w-full rounded-lg p-6 text-slate-900 relative my-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Schedule Session &middot; <span className="font-mono">{room.roomNumber}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {room.building} &middot; {room.capacity} seats
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={date}
                min={minDateStr}
                max={maxDateStr}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">End Time</label>
                {durationInfo && (
                  <span
                    className={`font-mono text-[11px] ${
                      !durationInfo.isValid
                        ? 'text-rose-700 font-semibold'
                        : fixedDurationMinutes
                        ? 'text-[#1E3A8A] font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {!durationInfo.isValid
                      ? 'Invalid'
                      : fixedDurationMinutes
                      ? `Fixed ${durationInfo.label}`
                      : durationInfo.label}
                  </span>
                )}
              </div>
              <input
                type="time"
                value={endTime}
                readOnly={!!fixedDurationMinutes}
                onChange={(e) => {
                  if (!fixedDurationMinutes) setEndTime(e.target.value);
                }}
                className={`w-full border rounded-md px-3 py-2 text-xs font-mono focus:outline-none ${
                  fixedDurationMinutes
                    ? 'bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-blue-700'
                }`}
                required
              />
            </div>
          </div>

          {/* Session Type & Scope */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Session Category</label>
              <select
                value={bookingType}
                onChange={(e) => handleBookingTypeChange(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-700"
              >
                <option value="Class Test">Class Test (1 Hour)</option>
                <option value="Written Exam">Written Exam (2 Hours)</option>
                <option value="Study Session">Supervised Study Session</option>
                <option value="Ad-hoc Booking">Ad-hoc Allocation</option>
                {user?.role === 'admin' && <option value="Maintenance">Venue Maintenance</option>}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Allocation Scope</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBookingScope('seats');
                    setShowSeatMap(true);
                  }}
                  className={`py-2 px-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                    bookingScope === 'seats'
                      ? 'bg-blue-50 border-blue-700 text-blue-900'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  Specific Seats
                </button>
                <button
                  type="button"
                  disabled={isRoomPartiallyOrFullyOccupied}
                  onClick={() => {
                    if (isRoomPartiallyOrFullyOccupied) return;
                    setBookingScope('full_room');
                    setSelectedSeats([]);
                    setShowSeatMap(false);
                  }}
                  className={`py-2 px-2.5 rounded-md border text-xs font-medium ${
                    isRoomPartiallyOrFullyOccupied
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : bookingScope === 'full_room'
                      ? 'bg-blue-50 border-blue-700 text-blue-900 cursor-pointer'
                      : 'bg-white border-slate-300 text-slate-700 cursor-pointer'
                  }`}
                >
                  Full Venue ({room.capacity})
                </button>
              </div>
            </div>
          </div>

          {/* Seat Picker */}
          {bookingScope === 'seats' && (
            <div className="rounded-md border border-slate-200 p-3 space-y-3 bg-white">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-800">
                  Desk Selection{' '}
                  {selectedSeats.length > 0 && (
                    <span className="font-mono text-[#1E3A8A] ml-1">
                      ({selectedSeats.join(', ')})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSeatMap(!showSeatMap)}
                  className="text-xs text-[#1E3A8A] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{showSeatMap ? 'Hide Map' : 'Show Map'}</span>
                  {showSeatMap ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {showSeatMap && (
                <SeatMap
                  room={room}
                  isOccupied={isOccupied}
                  isFullRoomOccupied={isFullRoomOccupied}
                  occupiedSeats={occupiedSeats}
                  seatOccupants={seatOccupants}
                  reservedSeats={reservedSeats}
                  currentBooking={currentBooking}
                  selectedSeats={selectedSeats}
                  onSelectSeat={(seats) => {
                    const nextSeats = Array.isArray(seats) ? seats : seats ? [seats] : [];
                    if (
                      !isRoomPartiallyOrFullyOccupied &&
                      room?.capacity > 0 &&
                      nextSeats.length >= room.capacity
                    ) {
                      setBookingScope('full_room');
                      setSelectedSeats([]);
                      setShowSeatMap(false);
                    } else {
                      setSelectedSeats(nextSeats);
                    }
                  }}
                  interactive={true}
                  allowMultiple={true}
                />
              )}
            </div>
          )}

          {/* Module / Purpose */}
          <div className="space-y-2">
            <label className="block font-medium text-slate-700">Module &amp; Session Title</label>
            <select
              value={
                SUBJECTS.some((s) => `${s.code}: ${s.name}` === purpose)
                  ? purpose
                  : purpose
                  ? 'custom'
                  : ''
              }
              onChange={(e) => {
                if (e.target.value !== 'custom' && e.target.value !== '') {
                  setPurpose(e.target.value);
                }
              }}
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-blue-700"
            >
              <option value="">Quick-select module (optional)</option>
              {SUBJECTS.map((sub) => (
                <option key={sub.code} value={`${sub.code}: ${sub.name}`}>
                  {sub.code} — {sub.name}
                </option>
              ))}
              <option value="custom">Custom title below</option>
            </select>

            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. CS6P05NI Written Examination — Morning Sitting"
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              required
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="krono-btn krono-btn-ghost text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (durationInfo && !durationInfo.isValid)}
              className="krono-btn krono-btn-primary text-xs disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Confirm Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BookingModal;
