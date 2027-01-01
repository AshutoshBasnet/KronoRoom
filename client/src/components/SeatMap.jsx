import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Check, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const SeatMap = ({
  room,
  isOccupied = false,
  isFullRoomOccupied = false,
  occupiedSeats = [],
  seatOccupants = {},
  reservedSeats = [],
  currentBooking = null,
  activeExamSession = null,
  selectedSeats: selectedSeatsProp = [],
  selectedSeat = null,
  highlightedSeat = null,
  onSelectSeat,
  interactive = true,
  allowMultiple = true
}) => {
  const { user } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';
  const capacity = room?.capacity || 30;
  const roomType = room?.type || 'written_exam_hall';
  const [now, setNow] = useState(() => new Date());
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const highlightedSeatRef = useRef(null);
  const highlightedUpper = highlightedSeat ? String(highlightedSeat).trim().toUpperCase() : null;

  useEffect(() => {
    if (highlightedUpper && highlightedSeatRef.current) {
      highlightedSeatRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center'
      });
    }
  }, [highlightedUpper, room?.roomNumber]);

  const activeEndTime = currentBooking?.endTime || activeExamSession?.endTime || null;

  useEffect(() => {
    if (!activeEndTime) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [activeEndTime]);

  const timeRemainingInfo = useMemo(() => {
    if (!activeEndTime) return null;
    const end = new Date(activeEndTime).getTime();
    const diffMs = Math.max(0, end - now.getTime());
    if (diffMs <= 0) return null;

    const totalSec = Math.floor(diffMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    let formatted = '';
    if (hrs > 0) formatted = `${hrs}h ${mins}m`;
    else if (mins > 0) formatted = `${mins}m ${String(secs).padStart(2, '0')}s`;
    else formatted = `${secs}s`;

    const endsAt = new Date(activeEndTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    return { formatted, endsAt };
  }, [activeEndTime, now]);

  const rawSelectedSeats = useMemo(() => {
    if (Array.isArray(selectedSeatsProp) && selectedSeatsProp.length > 0) {
      return selectedSeatsProp;
    }
    if (selectedSeat) {
      return Array.isArray(selectedSeat) ? selectedSeat : [selectedSeat];
    }
    return [];
  }, [selectedSeatsProp, selectedSeat]);

  // Build deterministic floorplan matching room capacity & standardized Excel seat codes (S-01..S-30 / PC-01..PC-20)
  const seatGrid = useMemo(() => {
    const prefix = roomType === 'computer_lab' ? 'PC' : 'S';
    const seatsPerRow = capacity <= 20 ? 5 : 6;
    const totalRows = Math.ceil(capacity / seatsPerRow);
    const rowLetters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const rows = [];

    const occupiedUpper = new Set((occupiedSeats || []).map((s) => String(s).toUpperCase()));
    const reservedUpper = new Set((reservedSeats || []).map((s) => String(s).toUpperCase()));
    const occupantsUpper = {};
    Object.entries(seatOccupants || {}).forEach(([k, v]) => {
      occupantsUpper[String(k).trim().toUpperCase()] = v;
    });

    let seatCounter = 1;
    for (let r = 0; r < totalRows; r++) {
      const rowLetter = rowLetters[r] || `R${r + 1}`;
      const seatsInRow = [];

      for (let s = 1; s <= seatsPerRow; s++) {
        if (seatCounter > capacity) break;
        const padded = String(seatCounter).padStart(2, '0');
        const seatId = `${prefix}-${padded}`;
        const legacyAlias = `${rowLetter}${s}`;

        let isSeatOccupied = false;
        if (isFullRoomOccupied) {
          isSeatOccupied = true;
        } else if (occupiedUpper.has(seatId) || occupiedUpper.has(legacyAlias)) {
          isSeatOccupied = true;
        }

        let isSeatReserved = false;
        if (!isSeatOccupied && (reservedUpper.has(seatId) || reservedUpper.has(legacyAlias))) {
          isSeatReserved = true;
        }

        const occupant = isSeatOccupied
          ? occupantsUpper[seatId] ||
            occupantsUpper[legacyAlias] ||
            (isFullRoomOccupied && currentBooking?.user?.name
              ? {
                  name: currentBooking.user.name,
                  idCardNumber: currentBooking.user.idCardNumber || null,
                  department: currentBooking.user.department || null,
                  purpose: currentBooking.purpose || null,
                  source: 'booking'
                }
              : null)
          : null;

        seatsInRow.push({
          id: seatId,
          row: rowLetter,
          status: isSeatOccupied ? 'occupied' : isSeatReserved ? 'reserved' : 'available',
          occupant
        });

        seatCounter++;
      }

      rows.push({ rowLetter, seats: seatsInRow });
    }

    return rows;
  }, [capacity, roomType, isFullRoomOccupied, occupiedSeats, seatOccupants, reservedSeats, currentBooking]);

  const activeSelectedSeats = useMemo(() => {
    const availableSet = new Set();
    seatGrid.forEach((r) =>
      r.seats.forEach((s) => {
        if (s.status === 'available') availableSet.add(s.id);
      })
    );
    return rawSelectedSeats.filter((id) => availableSet.has(id));
  }, [seatGrid, rawSelectedSeats]);

  const stats = useMemo(() => {
    let availableCount = 0;
    let occupiedCount = 0;
    let reservedCount = 0;
    seatGrid.forEach((r) =>
      r.seats.forEach((s) => {
        if (s.status === 'occupied') occupiedCount++;
        else if (s.status === 'reserved') reservedCount++;
        else availableCount++;
      })
    );
    return { availableCount, occupiedCount, reservedCount };
  }, [seatGrid]);

  const handleSeatClick = (seat) => {
    if (!interactive || !onSelectSeat || seat.status !== 'available') return;

    const isAlreadySelected = activeSelectedSeats.includes(seat.id);
    if (allowMultiple) {
      const updated = isAlreadySelected
        ? activeSelectedSeats.filter((id) => id !== seat.id)
        : [...activeSelectedSeats, seat.id];
      onSelectSeat(updated);
    } else {
      onSelectSeat(isAlreadySelected ? null : seat.id);
    }
  };

  const handleClearAll = () => {
    if (!onSelectSeat) return;
    onSelectSeat(allowMultiple ? [] : null);
  };

  return (
    <div className="space-y-4 select-none">
      {/* Assigned Seat Spotlight Banner */}
      {highlightedUpper && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-blue-50 border border-blue-200 text-xs text-[#1E3A8A]">
          <div className="inline-flex items-center gap-2 font-medium">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>
              Assigned Examination Seat:{' '}
              <strong className="font-mono font-bold">
                {room?.roomNumber} &middot; {highlightedUpper}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-blue-700 font-medium">Highlighted below</span>
        </div>
      )}

      {/* Active Session Banner */}
      {isOccupied && (currentBooking || activeExamSession) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-900">
          <div>
            {currentBooking ? (
              <>
                <span className="font-semibold">{currentBooking.purpose}</span>
                {currentBooking.bookingType && (
                  <span className="text-rose-700"> &middot; {currentBooking.bookingType} in Progress</span>
                )}
                {currentBooking.user?.name && (
                  <span className="text-rose-700"> &middot; {currentBooking.user.name}</span>
                )}
              </>
            ) : (
              <>
                <span className="font-semibold">
                  {activeExamSession.examType === 'Custom'
                    ? 'Custom Exam'
                    : activeExamSession.examType || 'Written Exam'}{' '}
                  in Progress
                </span>
                {activeExamSession.moduleCode && (
                  <span className="font-mono text-rose-700">
                    {' '}
                    &middot; {activeExamSession.moduleCode}
                  </span>
                )}
              </>
            )}
          </div>
          {timeRemainingInfo && (
            <span className="font-mono font-semibold text-rose-800 shrink-0">
              Ends {timeRemainingInfo.endsAt} &middot; Remaining: {timeRemainingInfo.formatted}
            </span>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-white border border-emerald-500" />
            <span>Available ({stats.availableCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-amber-50 border border-amber-400" />
            <span>Reserved ({stats.reservedCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-rose-50 border border-rose-400" />
            <span>Occupied / Checked In ({stats.occupiedCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#1E3A8A]" />
            <span className="font-medium text-slate-900">
              Selected ({activeSelectedSeats.length})
            </span>
          </span>
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          {roomType === 'computer_lab' ? 'Practical Workstations' : 'Examination Desks'}
        </span>
      </div>

      {/* Architectural Floorplan */}
      <div className="floorplan-grid rounded-lg border border-slate-200 p-5 sm:p-6 overflow-x-auto">
        {/* Front Whiteboard / Invigilator Desk */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-44 sm:w-52 h-2 rounded-xs bg-slate-800" />
          <span className="mt-1.5 px-2.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-mono font-semibold uppercase tracking-widest text-slate-700">
            Board
          </span>
        </div>

        <div className="min-w-[480px] space-y-2.5 flex flex-col items-center">
          {seatGrid.map(({ rowLetter, seats }) => {
            const midPoint = Math.ceil(seats.length / 2);
            const leftSeats = seats.slice(0, midPoint);
            const rightSeats = seats.slice(midPoint);

            const renderDesk = (seat) => {
              const isSeatOccupied = seat.status === 'occupied';
              const isSeatReserved = seat.status === 'reserved';
              const isSelected =
                !isSeatOccupied && !isSeatReserved && activeSelectedSeats.includes(seat.id);

              let deskClass =
                'bg-white text-slate-800 border-emerald-500 hover:bg-emerald-50 cursor-pointer';
              if (isSeatOccupied) {
                deskClass = 'bg-rose-50 text-rose-800 border-rose-300 cursor-not-allowed';
              } else if (isSeatReserved) {
                deskClass = 'bg-amber-50 text-amber-800 border-amber-300 cursor-not-allowed';
              } else if (isSelected) {
                deskClass = 'bg-[#1E3A8A] text-white border-[#1E3A8A] cursor-pointer';
              }

              const occupantName = seat.occupant?.name?.trim() || '';
              const shortOccupantLabel = occupantName ? occupantName.split(/\s+/)[0] : seat.id;

              const handleMouseEnter = (e) => {
                if (!isSeatOccupied || !occupantName) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const showBelow = rect.top < 150;
                setHoveredSeat({
                  seat,
                  x: rect.left + rect.width / 2,
                  y: showBelow ? rect.bottom + 8 : rect.top - 8,
                  showBelow
                });
              };

              const handleMouseLeave = () => {
                if (hoveredSeat?.seat?.id === seat.id) {
                  setHoveredSeat(null);
                }
              };

              const isHighlighted = highlightedUpper && seat.id === highlightedUpper;

              return (
                <div
                  key={seat.id}
                  ref={isHighlighted ? highlightedSeatRef : null}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  className="relative inline-flex"
                >
                  <button
                    type="button"
                    disabled={!interactive || isSeatOccupied || isSeatReserved}
                    onClick={() => handleSeatClick(seat)}
                    className={`w-16 h-9 px-1 rounded border text-[11px] font-mono font-medium flex items-center justify-center transition-colors ${deskClass} ${
                      isHighlighted ? 'ring-2 ring-[#1E3A8A] ring-offset-2 shadow-md' : ''
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : isSeatOccupied && occupantName ? (
                      <span className="truncate font-sans text-[10px] font-semibold">
                        {shortOccupantLabel}
                      </span>
                    ) : (
                      seat.id
                    )}
                  </button>
                </div>
              );
            };

            return (
              <div key={rowLetter} className="flex items-center gap-3">
                <span className="w-5 text-center font-mono text-[11px] text-slate-400">
                  {rowLetter}
                </span>
                <div className="flex items-center gap-2">{leftSeats.map(renderDesk)}</div>
                <div className="px-2 text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  Aisle
                </div>
                <div className="flex items-center gap-2">{rightSeats.map(renderDesk)}</div>
                <span className="w-5 text-center font-mono text-[11px] text-slate-400">
                  {rowLetter}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hover Occupant Popup Card */}
      {hoveredSeat?.seat?.occupant && (
        <div
          style={{
            left: `${hoveredSeat.x}px`,
            top: `${hoveredSeat.y}px`,
            transform: hoveredSeat.showBelow
              ? 'translate(-50%, 0)'
              : 'translate(-50%, -100%)'
          }}
          className="fixed z-[70] pointer-events-none w-56 rounded-lg bg-white border border-slate-200 shadow-lg p-3 text-left"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100">
            <span className="font-mono text-[11px] font-bold text-slate-900">
              {hoveredSeat.seat.id}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                hoveredSeat.seat.occupant.status === 'Late'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : hoveredSeat.seat.occupant.status === 'Present'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {hoveredSeat.seat.occupant.status || 'Occupied'}
            </span>
          </div>

          <div className="text-xs font-semibold text-slate-900 leading-snug">
            {hoveredSeat.seat.occupant.name}
          </div>

          {(hoveredSeat.seat.occupant.lmuId || hoveredSeat.seat.occupant.idCardNumber) && (
            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
              ID: {hoveredSeat.seat.occupant.lmuId || hoveredSeat.seat.occupant.idCardNumber}
            </div>
          )}

          {hoveredSeat.seat.occupant.email && (
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {hoveredSeat.seat.occupant.email}
            </div>
          )}

          {(hoveredSeat.seat.occupant.moduleCode || hoveredSeat.seat.occupant.purpose) && (
            <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600 truncate">
              {hoveredSeat.seat.occupant.moduleCode ? (
                <span>
                  Module:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {hoveredSeat.seat.occupant.moduleCode}
                  </span>
                </span>
              ) : (
                hoveredSeat.seat.occupant.purpose
              )}
            </div>
          )}

          {hoveredSeat.seat.occupant.examStartTime && hoveredSeat.seat.occupant.examEndTime && (
            <div className="text-[10px] font-mono text-slate-500 mt-1">
              {hoveredSeat.seat.occupant.examType || 'Exam'} &middot;{' '}
              {new Date(hoveredSeat.seat.occupant.examStartTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}{' '}
              –{' '}
              {new Date(hoveredSeat.seat.occupant.examEndTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </div>
          )}

          {isStaff && hoveredSeat.seat.occupant.notes && (
            <div className="mt-1.5 px-2 py-1 rounded bg-amber-50 border border-amber-200 text-[10px] text-amber-900 leading-snug">
              <span className="font-semibold">Note:</span> {hoveredSeat.seat.occupant.notes}
            </div>
          )}
        </div>
      )}

      {/* Selection Bar */}
      {interactive && (
        <div className="px-3.5 py-2.5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-slate-600">Selected:</span>
            {activeSelectedSeats.length > 0 ? (
              activeSelectedSeats.map((seatId) => (
                <span
                  key={seatId}
                  className="px-2 py-0.5 rounded bg-[#1E3A8A] text-white font-mono text-[11px] font-medium"
                >
                  {seatId}
                </span>
              ))
            ) : (
              <span className="text-slate-500">Click any available desk above to select</span>
            )}
          </div>

          {activeSelectedSeats.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs font-medium text-rose-700 hover:underline cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default SeatMap;
