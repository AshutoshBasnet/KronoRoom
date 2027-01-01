import React, { useState } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import LiveOccupancyBadge from './LiveOccupancyBadge';
import TimeElapsedBadge from './TimeElapsedBadge';

export const formatRoomType = (type) => {
  switch (type) {
    case 'written_exam_hall':
      return 'Written Exam Hall';
    case 'computer_lab':
      return 'Computer Practical Lab';
    case 'lecture_hall':
      return 'Lecture Hall';
    case 'seminar_room':
      return 'Seminar Room';
    default:
      return String(type || 'Venue').replace(/_/g, ' ');
  }
};

export const RoomCard = ({ roomData, onBookClick, onViewSeatsClick, onSessionCancelled }) => {
  const { user } = useAuth();
  const [isCancelling, setIsCancelling] = useState(false);
  const {
    room,
    isOccupied,
    currentBooking,
    nextBooking,
    activeExamSession,
    examAttendance
  } = roomData;

  const isMyActiveBooking =
    currentBooking &&
    user &&
    (String(currentBooking.user?._id) === String(user._id) || user.role === 'admin');

  const handleCancelMySession = async () => {
    if (
      !window.confirm(
        `End the active session in ${room.roomNumber}? This immediately releases the venue.`
      )
    ) {
      return;
    }
    setIsCancelling(true);
    try {
      const { data } = await api.patch(`/bookings/${currentBooking._id}/cancel`);
      if (data.success && onSessionCancelled) {
        onSessionCancelled(room.roomNumber);
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to end session.');
    } finally {
      setIsCancelling(false);
    }
  };

  const assigned = examAttendance?.assigned || 0;
  const present = examAttendance?.present || 0;
  const late = examAttendance?.late || 0;
  const absent = examAttendance?.absent || 0;
  const pending = examAttendance?.pending || 0;
  const checkedIn = present + late;
  const fillPct = room.capacity > 0 ? Math.min(100, Math.round((checkedIn / room.capacity) * 100)) : 0;

  return (
    <div className="krono-card-hover rounded-lg p-5 flex flex-col justify-between bg-white">
      <div className="space-y-4">
        {/* Top Row: Room Code, Type, Capacity */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold font-mono text-slate-900 tracking-tight">
                {room.roomNumber}
              </h3>
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
                {formatRoomType(room.type)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{room.building}</p>
          </div>

          <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded">
            {room.capacity} seats
          </span>
        </div>

        {/* Status Badge */}
        <div>
          <LiveOccupancyBadge
            isOccupied={isOccupied}
            currentBooking={currentBooking}
            nextBooking={nextBooking}
            examAttendance={examAttendance}
          />
        </div>

        {/* Exam Roster Summary Box */}
        <div className="rounded-md bg-slate-50 border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Examination Roster</span>
            <span className="font-mono text-slate-600">
              {assigned > 0 ? `${assigned} assigned / ${room.capacity}` : 'No candidates assigned'}
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#1E3A8A] transition-all"
              style={{ width: `${fillPct}%` }}
            />
          </div>

          {assigned > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-600">
              <span className="text-emerald-700 font-medium">Present: {present}</span>
              {late > 0 && <span className="text-amber-700 font-medium">Late: {late}</span>}
              {absent > 0 && <span className="text-rose-700 font-medium">Absent: {absent}</span>}
              {pending > 0 && <span className="text-slate-500">Pending: {pending}</span>}
            </div>
          )}
        </div>

        {/* Active Sitting / Session Details */}
        {currentBooking && (
          <div className="p-3 rounded-md bg-rose-50/60 border border-rose-200 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 truncate">
                {currentBooking.purpose}
              </span>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-rose-200 text-rose-800 shrink-0">
                {currentBooking.bookingType}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>{currentBooking.user?.name}</span>
              <TimeElapsedBadge timestamp={currentBooking.createdAt} prefix="Started" />
            </div>
          </div>
        )}

        {!currentBooking && activeExamSession && (
          <div className="p-3 rounded-md bg-rose-50/60 border border-rose-200 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-rose-900 truncate">
                {activeExamSession.examType === 'Custom'
                  ? 'Custom Exam'
                  : activeExamSession.examType || 'Written Exam'}{' '}
                in Progress
              </span>
              {activeExamSession.moduleCode && (
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-rose-200 text-rose-800 shrink-0">
                  {activeExamSession.moduleCode}
                </span>
              )}
            </div>
            {activeExamSession.endTime && (
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                <span>
                  {activeExamSession.startTime
                    ? `${new Date(activeExamSession.startTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })} – `
                    : ''}
                  {new Date(activeExamSession.endTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                <span className="text-rose-800 font-semibold">
                  Ends{' '}
                  {new Date(activeExamSession.endTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            )}
          </div>
        )}

        {!currentBooking && !activeExamSession && nextBooking && (
          <div className="p-2.5 rounded-md bg-amber-50/60 border border-amber-200 text-xs flex items-center justify-between">
            <span className="truncate text-slate-700 pr-2">
              Upcoming: <strong className="font-medium text-slate-900">{nextBooking.purpose}</strong>
            </span>
            <span className="font-mono font-semibold text-amber-800 shrink-0">
              {new Date(nextBooking.startTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        )}

        {/* Equipment List */}
        {room.amenities?.length > 0 && (
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {room.amenities.join(' · ')}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onViewSeatsClick(roomData)}
            className="krono-btn krono-btn-ghost text-xs py-2"
          >
            Seat Map
          </button>

          <button
            onClick={() => onBookClick(roomData)}
            className={`krono-btn text-xs py-2 ${
              currentBooking ? 'krono-btn-ghost' : 'krono-btn-primary'
            }`}
          >
            {currentBooking ? 'Schedule Slot' : 'Schedule Session'}
          </button>
        </div>

        {isMyActiveBooking && (
          <button
            onClick={handleCancelMySession}
            disabled={isCancelling}
            className="w-full py-1.5 px-3 rounded-md text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors cursor-pointer"
          >
            {isCancelling ? 'Ending session...' : 'End Active Session'}
          </button>
        )}
      </div>
    </div>
  );
};

export default RoomCard;
