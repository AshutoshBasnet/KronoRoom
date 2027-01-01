import React, { useState } from 'react';
import { X } from 'lucide-react';
import SeatMap from './SeatMap';
import { formatRoomType } from './RoomCard';

export const SeatLayoutModal = ({
  isOpen,
  onClose,
  roomData,
  highlightedSeat = null,
  onBookRoom
}) => {
  const [selectedSeats, setSelectedSeats] = useState([]);

  if (!isOpen || !roomData) return null;

  const { room, isOccupied, currentBooking, activeExamSession } = roomData;
  const activeStatusLabel = activeExamSession?.examType
    ? `${activeExamSession.examType === 'Custom' ? 'Custom Exam' : activeExamSession.examType} in Progress`
    : currentBooking?.bookingType
    ? `${currentBooking.bookingType} in Progress`
    : 'Active';

  const handleBook = () => {
    onClose();
    if (onBookRoom) {
      onBookRoom(roomData, selectedSeats);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="krono-modal max-w-4xl w-full max-h-[90vh] rounded-lg p-5 sm:p-6 text-slate-900 relative flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-200 shrink-0">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-lg font-bold font-mono text-slate-900">{room.roomNumber}</h3>
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
                {formatRoomType(room.type)}
              </span>
              {isOccupied && (
                <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {activeStatusLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {room.building} &middot; Capacity: {room.capacity} seats
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 pr-1 min-h-0">
          <SeatMap
            room={room}
            isOccupied={isOccupied}
            isFullRoomOccupied={roomData?.isFullRoomOccupied || false}
            occupiedSeats={roomData?.occupiedSeats || []}
            seatOccupants={roomData?.seatOccupants || {}}
            reservedSeats={roomData?.reservedSeats || []}
            currentBooking={currentBooking}
            activeExamSession={activeExamSession}
            selectedSeats={selectedSeats}
            highlightedSeat={highlightedSeat}
            onSelectSeat={setSelectedSeats}
            interactive={true}
            allowMultiple={true}
          />
        </div>

        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600">
            {selectedSeats.length > 0 ? (
              <span>
                Selected <strong className="text-slate-900">{selectedSeats.length}</strong>:{' '}
                <span className="font-mono font-semibold text-[#1E3A8A]">
                  {selectedSeats.join(', ')}
                </span>
              </span>
            ) : (
              <span>Select desks to pre-fill a session reservation, or inspect room occupancy.</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button onClick={onClose} className="krono-btn krono-btn-ghost text-xs">
              Close
            </button>
            <button onClick={handleBook} className="krono-btn krono-btn-primary text-xs">
              {selectedSeats.length > 0
                ? `Schedule (${selectedSeats.length} selected)`
                : 'Schedule Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatLayoutModal;
