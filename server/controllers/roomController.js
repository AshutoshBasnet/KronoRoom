import mongoose from 'mongoose';
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import ExamCandidate from '../models/ExamCandidate.js';
import { emitEvent } from '../socket.js';

// @desc    Get all active rooms with optional query filters
// @route   GET /api/rooms
// @access  Public
export const getRooms = async (req, res, next) => {
  try {
    const { type, building, minCapacity, search } = req.query;

    const query = { isActive: true };

    if (type && type !== 'all') {
      query.type = type;
    }

    if (building && building !== 'all') {
      query.building = building;
    }

    if (minCapacity) {
      query.capacity = { $gte: Number(minCapacity) };
    }

    if (search) {
      query.$or = [
        { roomNumber: { $regex: search, $options: 'i' } },
        { building: { $regex: search, $options: 'i' } },
        { amenities: { $regex: search, $options: 'i' } }
      ];
    }

    const rooms = await Room.find(query).sort({ building: 1, roomNumber: 1 });

    return res.status(200).json({
      success: true,
      count: rooms.length,
      rooms
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get aggregated live occupancy status for all rooms
// @route   GET /api/rooms/live-status
// @access  Public
export const getLiveStatus = async (req, res, next) => {
  try {
    const now = new Date();
    const rooms = await Room.find({ isActive: true }).sort({ building: 1, roomNumber: 1 });

    // Fetch all active confirmed bookings for today/near future
    const liveStatusList = await Promise.all(
      rooms.map(async (room) => {
        // Find all ongoing active bookings in session right now
        const activeBookings = await Booking.find({
          room: room._id,
          status: 'confirmed',
          startTime: { $lte: now },
          endTime: { $gt: now }
        }).populate('user', 'name role department email idCardNumber');

        // Find upcoming confirmed bookings
        const upcomingBookings = await Booking.find({
          room: room._id,
          status: 'confirmed',
          startTime: { $gt: now }
        })
          .sort({ startTime: 1 })
          .populate('user', 'name role department email idCardNumber');

        const currentBooking = activeBookings[0] || null;
        const nextBooking = upcomingBookings[0] || null;

        // Collect all occupied seats and occupant info from active bookings
        const occupiedSeatsSet = new Set();
        const seatOccupants = {};
        let isFullRoomOccupied = false;

        activeBookings.forEach((b) => {
          const occupantInfo = {
            name: b.user?.name || 'Occupied',
            idCardNumber: b.user?.idCardNumber || null,
            email: b.user?.email || null,
            department: b.user?.department || null,
            purpose: b.purpose || null,
            bookingType: b.bookingType || null,
            endTime: b.endTime || null,
            source: 'booking'
          };

          if (Array.isArray(b.selectedSeats) && b.selectedSeats.length > 0) {
            b.selectedSeats.forEach((s) => {
              const code = String(s).trim().toUpperCase();
              if (code) {
                occupiedSeatsSet.add(code);
                seatOccupants[code] = occupantInfo;
              }
            });
          } else if (b.seatNumber) {
            b.seatNumber.split(',').forEach((s) => {
              const code = s.trim().toUpperCase();
              if (code) {
                occupiedSeatsSet.add(code);
                seatOccupants[code] = occupantInfo;
              }
            });
          } else {
            // Whole room booking (e.g., class lecture or maintenance)
            isFullRoomOccupied = true;
          }
        });

        // Collect all reserved seats from upcoming bookings
        const reservedSeatsSet = new Set();
        upcomingBookings.forEach((b) => {
          if (Array.isArray(b.selectedSeats) && b.selectedSeats.length > 0) {
            b.selectedSeats.forEach((s) => reservedSeatsSet.add(s));
          } else if (b.seatNumber) {
            b.seatNumber.split(',').forEach((s) => {
              const trimmed = s.trim();
              if (trimmed) reservedSeatsSet.add(trimmed);
            });
          }
        });

        // Fetch exam candidates assigned to this venue
        // Only candidates within their active exam time slot (or legacy records without a time slot) occupy seats live
        const roomCandidates = await ExamCandidate.find({ examRoom: room.roomNumber });
        const activeSlotCandidates = roomCandidates.filter((c) => {
          if (!c.examStartTime || !c.examEndTime) return true;
          const start = new Date(c.examStartTime);
          const end = new Date(c.examEndTime);
          return start <= now && end > now;
        });

        const presentCandidates = activeSlotCandidates.filter(
          (c) => c.attendanceStatus === 'Present' || c.attendanceStatus === 'Late'
        );
        const absentCount = activeSlotCandidates.filter((c) => c.attendanceStatus === 'Absent').length;
        const pendingCount = activeSlotCandidates.filter((c) => c.attendanceStatus === 'Pending').length;
        const lateCount = activeSlotCandidates.filter((c) => c.attendanceStatus === 'Late').length;

        // Add present/late exam candidate seats into occupiedSeatsSet and seatOccupants
        presentCandidates.forEach((c) => {
          if (c.seatNumber) {
            const code = String(c.seatNumber).trim().toUpperCase();
            occupiedSeatsSet.add(code);
            seatOccupants[code] = {
              name: c.fullName,
              lmuId: c.lmuId,
              email: c.email,
              moduleCode: c.moduleCode,
              status: c.attendanceStatus,
              notes: c.notes || '',
              examType: c.examType || 'Written Exam',
              examStartTime: c.examStartTime || null,
              examEndTime: c.examEndTime || null,
              checkedInAt: c.checkedInAt || null,
              source: 'exam'
            };
          }
        });

        const timedCandidate =
          activeSlotCandidates.find((c) => c.examStartTime && c.examEndTime) ||
          activeSlotCandidates[0] ||
          null;
        const activeExamSession =
          timedCandidate && (presentCandidates.length > 0 || (timedCandidate.examStartTime && timedCandidate.examEndTime))
            ? {
                examType: timedCandidate.examType || 'Written Exam',
                moduleCode: timedCandidate.moduleCode || null,
                startTime: timedCandidate.examStartTime || null,
                endTime: timedCandidate.examEndTime || null
              }
            : null;

        const occupiedSeats = Array.from(occupiedSeatsSet);
        const reservedSeats = Array.from(reservedSeatsSet);

        let occupancyData = {
          room,
          isOccupied: activeBookings.length > 0 || presentCandidates.length > 0,
          isFullRoomOccupied,
          occupiedSeats,
          seatOccupants,
          reservedSeats,
          occupiedCount: isFullRoomOccupied ? room.capacity : occupiedSeats.length,
          availableSeatsCount: isFullRoomOccupied
            ? 0
            : Math.max(0, room.capacity - occupiedSeats.length),
          activeExamSession,
          examAttendance: {
            assigned: activeSlotCandidates.length,
            present: activeSlotCandidates.filter((c) => c.attendanceStatus === 'Present').length,
            late: lateCount,
            absent: absentCount,
            pending: pendingCount
          },
          currentBooking: null,
          nextBooking: null
        };

        if (currentBooking) {
          const timeRemainingMs = new Date(currentBooking.endTime).getTime() - now.getTime();
          const timeRemainingMinutes = Math.max(0, Math.ceil(timeRemainingMs / (1000 * 60)));

          const elapsedCreatedMs = now.getTime() - new Date(currentBooking.createdAt).getTime();
          const elapsedCreatedMinutes = Math.max(0, Math.floor(elapsedCreatedMs / (1000 * 60)));

          occupancyData.currentBooking = {
            _id: currentBooking._id,
            startTime: currentBooking.startTime,
            endTime: currentBooking.endTime,
            purpose: currentBooking.purpose,
            bookingType: currentBooking.bookingType,
            checkedIn: currentBooking.checkedIn,
            seatNumber: currentBooking.seatNumber || null,
            selectedSeats: currentBooking.selectedSeats || [],
            createdAt: currentBooking.createdAt,
            timeRemainingMinutes,
            elapsedCreatedMinutes,
            user: {
              _id: currentBooking.user?._id,
              name: currentBooking.user?.name || 'Unknown',
              role: currentBooking.user?.role || 'user',
              department: currentBooking.user?.department || 'University Member',
              idCardNumber: currentBooking.user?.idCardNumber
            }
          };
        }

        if (nextBooking) {
          occupancyData.nextBooking = {
            _id: nextBooking._id,
            startTime: nextBooking.startTime,
            endTime: nextBooking.endTime,
            purpose: nextBooking.purpose,
            bookingType: nextBooking.bookingType,
            seatNumber: nextBooking.seatNumber || null,
            selectedSeats: nextBooking.selectedSeats || [],
            user: {
              name: nextBooking.user?.name || 'Unknown',
              role: nextBooking.user?.role || 'user'
            }
          };
        }

        return occupancyData;
      })
    );

    return res.status(200).json({
      success: true,
      timestamp: now,
      data: liveStatusList
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single room details
// @route   GET /api/rooms/:id
// @access  Public
export const getRoomById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid room ID format'
      });
    }

    const room = await Room.findById(req.params.id);
    if (!room || !room.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    return res.status(200).json({
      success: true,
      room
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new room (Admin only)
// @route   POST /api/rooms
// @access  Private (Admin)
export const createRoom = async (req, res, next) => {
  try {
    const { roomNumber, building, capacity, type, amenities } = req.body;

    if (!roomNumber || !building || !capacity || !type) {
      return res.status(400).json({
        success: false,
        message: 'Please provide roomNumber, building, capacity, and type'
      });
    }

    const existingRoom = await Room.findOne({
      roomNumber: roomNumber.toUpperCase().trim()
    });

    if (existingRoom) {
      return res.status(400).json({
        success: false,
        message: `Room with number '${roomNumber}' already exists`
      });
    }

    const room = await Room.create({
      roomNumber: roomNumber.toUpperCase().trim(),
      building: building.trim(),
      capacity: Number(capacity),
      type,
      amenities: Array.isArray(amenities)
        ? amenities
        : typeof amenities === 'string'
        ? amenities.split(',').map((a) => a.trim()).filter(Boolean)
        : []
    });

    emitEvent('room:created', room);

    return res.status(201).json({
      success: true,
      message: 'Room created successfully',
      room
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a room (Admin only)
// @route   PUT /api/rooms/:id
// @access  Private (Admin)
export const updateRoom = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid room ID format'
      });
    }

    const { roomNumber, building, capacity, type, amenities, isActive } = req.body;

    let room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    if (roomNumber && roomNumber.toUpperCase().trim() !== room.roomNumber) {
      const duplicate = await Room.findOne({
        roomNumber: roomNumber.toUpperCase().trim(),
        _id: { $ne: req.params.id }
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Room number '${roomNumber}' is already in use by another room`
        });
      }
      room.roomNumber = roomNumber.toUpperCase().trim();
    }

    if (building) room.building = building.trim();
    if (capacity) room.capacity = Number(capacity);
    if (type) room.type = type;
    if (amenities !== undefined) {
      room.amenities = Array.isArray(amenities)
        ? amenities
        : typeof amenities === 'string'
        ? amenities.split(',').map((a) => a.trim()).filter(Boolean)
        : room.amenities;
    }
    if (isActive !== undefined) room.isActive = isActive;

    await room.save();

    emitEvent('room:updated', room);

    return res.status(200).json({
      success: true,
      message: 'Room updated successfully',
      room
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Soft delete a room (Admin only)
// @route   DELETE /api/rooms/:id
// @access  Private (Admin)
export const deleteRoom = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid room ID format'
      });
    }

    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    room.isActive = false;
    await room.save();

    emitEvent('room:deleted', { id: room._id });

    return res.status(200).json({
      success: true,
      message: 'Room deactivated successfully'
    });
  } catch (error) {
    next(error);
  }
};
