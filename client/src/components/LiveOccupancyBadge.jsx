import React from 'react';

export const LiveOccupancyBadge = ({ isOccupied, currentBooking, nextBooking, examAttendance }) => {
  const checkedInCount = (examAttendance?.present || 0) + (examAttendance?.late || 0);
  const assignedCount = examAttendance?.assigned || 0;

  if (currentBooking) {
    const formattedEndTime = new Date(currentBooking.endTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
        <span>Exam in progress &middot; ends {formattedEndTime}</span>
      </span>
    );
  }

  if (checkedInCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
        <span>
          Attendance active &middot; {checkedInCount}/{assignedCount} checked in
        </span>
      </span>
    );
  }

  if (nextBooking) {
    const formattedNextStart = new Date(nextBooking.startTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
        <span>Available until {formattedNextStart}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
      <span>Available</span>
    </span>
  );
};

export default LiveOccupancyBadge;
