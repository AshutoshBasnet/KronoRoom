import xlsx from 'xlsx';
import Room from '../models/Room.js';
import ExamCandidate, {
  EXCEL_SCHEMA_COLUMNS,
  ATTENDANCE_STATUSES
} from '../models/ExamCandidate.js';
import { emitEvent } from '../socket.js';

/**
 * Validates a single candidate record against the fixed schema and active rooms.
 */
async function validateCandidateFields(data, roomMap) {
  const errors = [];

  const lmuId = String(data.LMU_ID ?? data.lmuId ?? '').trim().toUpperCase();
  const fullName = String(data.Full_Name ?? data.fullName ?? '').trim();
  const email = String(data.Email ?? data.email ?? '').trim().toLowerCase();
  const moduleCode = String(data.Module_Code ?? data.moduleCode ?? '').trim().toUpperCase();
  const examRoom = String(data.Exam_Room ?? data.examRoom ?? '').trim().toUpperCase();
  const seatNumber = String(data.Seat_Number ?? data.seatNumber ?? '').trim().toUpperCase();
  const attendanceStatus = String(
    data.Attendance_Status ?? data.attendanceStatus ?? 'Pending'
  ).trim();

  if (!lmuId) errors.push('LMU_ID is required');
  if (!fullName) errors.push('Full_Name is required');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('Valid Email is required');
  }
  if (!moduleCode) errors.push('Module_Code is required');

  const room = roomMap.get(examRoom);
  if (!room) {
    errors.push(`Exam_Room '${examRoom}' does not match any active exam venue`);
  } else {
    // Validate seat number prefix & numeric range against room capacity
    const seatMatch = seatNumber.match(/^(S|PC)-?(\d+)$/i);
    if (!seatMatch) {
      errors.push(
        `Seat_Number '${seatNumber}' must follow format S-01..S-${room.capacity} (Alumni Block) or PC-01..PC-${room.capacity} (Computer Labs)`
      );
    } else {
      const seatIdx = Number(seatMatch[2]);
      if (seatIdx < 1 || seatIdx > room.capacity) {
        errors.push(
          `Seat_Number '${seatNumber}' exceeds capacity (${room.capacity}) for room ${room.roomNumber}`
        );
      }
    }
  }

  if (!ATTENDANCE_STATUSES.includes(attendanceStatus)) {
    errors.push(
      `Attendance_Status '${attendanceStatus}' must be one of: ${ATTENDANCE_STATUSES.join(', ')}`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      lmuId,
      fullName,
      email,
      moduleCode,
      examRoom,
      seatNumber,
      attendanceStatus
    }
  };
}

// @desc    Get exam candidates (RBAC: admin/teacher see all; student sees own record)
// @route   GET /api/exams/candidates
// @access  Private (student, teacher, admin)
export const getCandidates = async (req, res, next) => {
  try {
    const { room, status, search } = req.query;
    const query = {};

    // RBAC: Students can only view their own exam seat & attendance record
    if (req.user.role === 'student') {
      query.$or = [
        { email: req.user.email.toLowerCase() },
        { lmuId: String(req.user.idCardNumber || '').toUpperCase() }
      ];
    } else {
      if (room && room !== 'all') {
        query.examRoom = room.toUpperCase();
      }
      if (status && status !== 'all') {
        query.attendanceStatus = status;
      }
      if (search && search.trim()) {
        const q = search.trim();
        query.$or = [
          { lmuId: { $regex: q, $options: 'i' } },
          { fullName: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } },
          { moduleCode: { $regex: q, $options: 'i' } },
          { examRoom: { $regex: q, $options: 'i' } },
          { seatNumber: { $regex: q, $options: 'i' } }
        ];
      }
    }

    const candidateQuery = ExamCandidate.find(query)
      .populate('markedBy', 'name role')
      .sort({ examRoom: 1, seatNumber: 1 });

    if (req.user.role === 'student') {
      candidateQuery.select('-notes');
    }

    const candidates = await candidateQuery;

    const summary = {
      total: candidates.length,
      present: candidates.filter((c) => c.attendanceStatus === 'Present').length,
      absent: candidates.filter((c) => c.attendanceStatus === 'Absent').length,
      late: candidates.filter((c) => c.attendanceStatus === 'Late').length,
      pending: candidates.filter((c) => c.attendanceStatus === 'Pending').length
    };

    return res.status(200).json({
      success: true,
      schemaColumns: EXCEL_SCHEMA_COLUMNS,
      summary,
      candidates
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get aggregated exam attendance summary across all 6 venues
// @route   GET /api/exams/summary
// @access  Public
export const getExamSummary = async (req, res, next) => {
  try {
    const [rooms, candidates] = await Promise.all([
      Room.find({ isActive: true }).sort({ building: 1, roomNumber: 1 }),
      ExamCandidate.find({})
    ]);

    const totalCapacity = rooms.reduce((acc, r) => acc + r.capacity, 0);
    const totalCandidates = candidates.length;
    const present = candidates.filter((c) => c.attendanceStatus === 'Present').length;
    const late = candidates.filter((c) => c.attendanceStatus === 'Late').length;
    const absent = candidates.filter((c) => c.attendanceStatus === 'Absent').length;
    const pending = candidates.filter((c) => c.attendanceStatus === 'Pending').length;

    const byRoom = rooms.map((room) => {
      const roomCandidates = candidates.filter((c) => c.examRoom === room.roomNumber);
      return {
        roomNumber: room.roomNumber,
        building: room.building,
        type: room.type,
        capacity: room.capacity,
        assigned: roomCandidates.length,
        present: roomCandidates.filter((c) => c.attendanceStatus === 'Present').length,
        late: roomCandidates.filter((c) => c.attendanceStatus === 'Late').length,
        absent: roomCandidates.filter((c) => c.attendanceStatus === 'Absent').length,
        pending: roomCandidates.filter((c) => c.attendanceStatus === 'Pending').length
      };
    });

    return res.status(200).json({
      success: true,
      totals: {
        totalRooms: rooms.length,
        totalCapacity,
        totalCandidates,
        present,
        late,
        absent,
        pending
      },
      byRoom
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Download standardized Excel template (.xlsx)
// @route   GET /api/exams/template
// @access  Private (admin, teacher)
export const downloadExcelTemplate = async (req, res, next) => {
  try {
    const activeRooms = await Room.find({ isActive: true }).sort({ roomNumber: 1 });
    const hallRoom =
      activeRooms.find((r) => r.type !== 'computer_lab')?.roomNumber ||
      activeRooms[0]?.roomNumber ||
      'AB-101';
    const labRoom =
      activeRooms.find((r) => r.type === 'computer_lab')?.roomNumber ||
      activeRooms[1]?.roomNumber ||
      hallRoom;

    const sampleRows = [
      {
        LMU_ID: '23049036',
        Full_Name: 'Ashutosh Basnet',
        Email: 'np01cp4a230190@islingtoncollege.edu.np',
        Module_Code: 'CS6P05NI',
        Exam_Room: hallRoom,
        Seat_Number: 'S-01',
        Attendance_Status: 'Pending'
      },
      {
        LMU_ID: '23049200',
        Full_Name: 'Sample Lab Student',
        Email: 'sample.student@islingtoncollege.edu.np',
        Module_Code: 'CS5053NI',
        Exam_Room: labRoom,
        Seat_Number: labRoom.startsWith('LAB') ? 'PC-05' : 'S-02',
        Attendance_Status: 'Pending'
      }
    ];

    const worksheet = xlsx.utils.json_to_sheet(sampleRows, {
      header: EXCEL_SCHEMA_COLUMNS
    });
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Exam_Candidates');

    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Disposition',
      'attachment; filename="KronoRoom_Exam_Template.xlsx"'
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    return res.send(buffer);
  } catch (error) {
    next(error);
  }
};

// @desc    Export current exam attendance database as Excel (.xlsx)
// @route   GET /api/exams/export
// @access  Private (admin, teacher)
export const exportAttendanceExcel = async (req, res, next) => {
  try {
    const candidates = await ExamCandidate.find({}).sort({ examRoom: 1, seatNumber: 1 });
    const rows = candidates.map((c) => ({
      LMU_ID: c.lmuId,
      Full_Name: c.fullName,
      Email: c.email,
      Module_Code: c.moduleCode,
      Exam_Room: c.examRoom,
      Seat_Number: c.seatNumber,
      Attendance_Status: c.attendanceStatus
    }));

    const worksheet = xlsx.utils.json_to_sheet(rows, { header: EXCEL_SCHEMA_COLUMNS });
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Exam_Attendance');

    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Disposition',
      'attachment; filename="KronoRoom_Exam_Attendance_Export.xlsx"'
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    return res.send(buffer);
  } catch (error) {
    next(error);
  }
};

// @desc    Bulk import student records from standardized Excel (.xlsx)
// @route   POST /api/exams/import
// @access  Private (admin — Student Services)
export const importCandidatesExcel = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload an Excel (.xlsx) file'
      });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return res.status(400).json({
        success: false,
        message: 'Uploaded Excel workbook contains no sheets'
      });
    }

    const sheet = workbook.Sheets[firstSheetName];
    const headerRow = xlsx.utils.sheet_to_json(sheet, { header: 1 })[0] || [];
    const trimmedHeaders = headerRow.map((h) => String(h).trim());

    // Strict Fixed-Schema Header Validation
    const missingColumns = EXCEL_SCHEMA_COLUMNS.filter(
      (col) => !trimmedHeaders.includes(col)
    );
    const extraColumns = trimmedHeaders.filter(
      (col) => col && !EXCEL_SCHEMA_COLUMNS.includes(col)
    );

    if (missingColumns.length > 0 || extraColumns.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Excel file does not match the standardized fixed schema.',
        expectedColumns: EXCEL_SCHEMA_COLUMNS,
        missingColumns,
        extraColumns
      });
    }

    const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Excel sheet contains headers but no student rows.'
      });
    }

    const activeRooms = await Room.find({ isActive: true });
    const roomMap = new Map(activeRooms.map((r) => [r.roomNumber.toUpperCase(), r]));

    const validationErrors = [];
    const normalizedRows = [];
    const seenLmuIds = new Set();
    const seenRoomSeats = new Set();

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2; // Excel row number (1-indexed + header)
      const result = await validateCandidateFields(rows[i], roomMap);

      if (!result.valid) {
        validationErrors.push({ row: rowNum, errors: result.errors });
        continue;
      }

      const { lmuId, examRoom, seatNumber } = result.normalized;
      if (seenLmuIds.has(lmuId)) {
        validationErrors.push({
          row: rowNum,
          errors: [`Duplicate LMU_ID '${lmuId}' found within uploaded Excel file`]
        });
        continue;
      }
      const seatKey = `${examRoom}::${seatNumber}`;
      if (seenRoomSeats.has(seatKey)) {
        validationErrors.push({
          row: rowNum,
          errors: [`Duplicate seat assignment '${examRoom} ${seatNumber}' in uploaded file`]
        });
        continue;
      }

      seenLmuIds.add(lmuId);
      seenRoomSeats.add(seatKey);
      normalizedRows.push(result.normalized);
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Import rejected: ${validationErrors.length} row(s) failed strict schema validation.`,
        validationErrors
      });
    }

    // Perform atomic-style upsert per LMU_ID
    let inserted = 0;
    let updated = 0;

    for (const rec of normalizedRows) {
      const existing = await ExamCandidate.findOne({ lmuId: rec.lmuId });
      if (existing) {
        existing.fullName = rec.fullName;
        existing.email = rec.email;
        existing.moduleCode = rec.moduleCode;
        existing.examRoom = rec.examRoom;
        existing.seatNumber = rec.seatNumber;
        existing.attendanceStatus = rec.attendanceStatus;
        existing.source = 'excel';
        if (rec.attendanceStatus === 'Present' || rec.attendanceStatus === 'Late') {
          existing.checkedInAt = existing.checkedInAt || new Date();
          existing.markedBy = req.user._id;
        }
        await existing.save();
        updated++;
      } else {
        await ExamCandidate.create({
          ...rec,
          source: 'excel',
          checkedInAt:
            rec.attendanceStatus === 'Present' || rec.attendanceStatus === 'Late'
              ? new Date()
              : null,
          markedBy: req.user._id
        });
        inserted++;
      }
    }

    emitEvent('exam:updated', {
      action: 'bulk_import',
      inserted,
      updated
    });

    return res.status(200).json({
      success: true,
      message: `Bulk Excel import successful: ${inserted} added, ${updated} updated.`,
      inserted,
      updated,
      totalProcessed: normalizedRows.length
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Seat or LMU ID conflict detected during import. Ensure seats are unique per room.'
      });
    }
    next(error);
  }
};

// @desc    Manually create a single exam candidate within fixed schema
// @route   POST /api/exams/candidates
// @access  Private (admin)
export const createCandidate = async (req, res, next) => {
  try {
    const activeRooms = await Room.find({ isActive: true });
    const roomMap = new Map(activeRooms.map((r) => [r.roomNumber.toUpperCase(), r]));

    const result = await validateCandidateFields(req.body, roomMap);
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.errors.join('; '),
        errors: result.errors
      });
    }

    const candidate = await ExamCandidate.create({
      ...result.normalized,
      notes: req.body.notes || '',
      checkedInAt:
        result.normalized.attendanceStatus === 'Present' ||
        result.normalized.attendanceStatus === 'Late'
          ? new Date()
          : null,
      markedBy: req.user._id
    });

    emitEvent('exam:updated', { action: 'created', lmuId: candidate.lmuId });

    return res.status(201).json({
      success: true,
      message: `Candidate ${candidate.fullName} (${candidate.lmuId}) added.`,
      candidate
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A candidate with that LMU ID or Room + Seat assignment already exists.'
      });
    }
    next(error);
  }
};

// @desc    Manually update a candidate record within fixed schema
// @route   PUT /api/exams/candidates/:id
// @access  Private (admin)
export const updateCandidate = async (req, res, next) => {
  try {
    const candidate = await ExamCandidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    const activeRooms = await Room.find({ isActive: true });
    const roomMap = new Map(activeRooms.map((r) => [r.roomNumber.toUpperCase(), r]));

    const merged = {
      lmuId: req.body.lmuId ?? candidate.lmuId,
      fullName: req.body.fullName ?? candidate.fullName,
      email: req.body.email ?? candidate.email,
      moduleCode: req.body.moduleCode ?? candidate.moduleCode,
      examRoom: req.body.examRoom ?? candidate.examRoom,
      seatNumber: req.body.seatNumber ?? candidate.seatNumber,
      attendanceStatus: req.body.attendanceStatus ?? candidate.attendanceStatus
    };

    const result = await validateCandidateFields(merged, roomMap);
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.errors.join('; '),
        errors: result.errors
      });
    }

    Object.assign(candidate, result.normalized);
    if (typeof req.body.notes === 'string') {
      candidate.notes = req.body.notes;
    }
    if (
      result.normalized.attendanceStatus === 'Present' ||
      result.normalized.attendanceStatus === 'Late'
    ) {
      candidate.checkedInAt = candidate.checkedInAt || new Date();
      candidate.markedBy = req.user._id;
    } else if (result.normalized.attendanceStatus === 'Pending') {
      candidate.checkedInAt = null;
    }

    await candidate.save();
    emitEvent('exam:updated', { action: 'updated', lmuId: candidate.lmuId });

    return res.status(200).json({
      success: true,
      message: `Candidate ${candidate.lmuId} updated successfully.`,
      candidate
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Conflict: LMU ID or Room + Seat assignment is already taken.'
      });
    }
    next(error);
  }
};

// @desc    Mark or update candidate attendance status (Live Monitoring)
// @route   PATCH /api/exams/candidates/:id/attendance
// @access  Private (admin, teacher / invigilator)
export const markAttendance = async (req, res, next) => {
  try {
    const { attendanceStatus, notes } = req.body;
    const hasStatus = attendanceStatus !== undefined;
    const hasNotes = typeof notes === 'string';

    if (!hasStatus && !hasNotes) {
      return res.status(400).json({
        success: false,
        message: 'Provide attendanceStatus or notes to update.'
      });
    }

    if (hasStatus && !ATTENDANCE_STATUSES.includes(attendanceStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed: ${ATTENDANCE_STATUSES.join(', ')}`
      });
    }

    const candidate = await ExamCandidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    if (hasStatus) {
      candidate.attendanceStatus = attendanceStatus;
      candidate.checkedInAt =
        attendanceStatus === 'Present' || attendanceStatus === 'Late' ? new Date() : null;
    }
    candidate.markedBy = req.user._id;
    if (hasNotes) {
      candidate.notes = notes.trim();
    }

    await candidate.save();

    emitEvent('exam:attendanceUpdated', {
      candidateId: candidate._id,
      lmuId: candidate.lmuId,
      fullName: candidate.fullName,
      examRoom: candidate.examRoom,
      seatNumber: candidate.seatNumber,
      attendanceStatus: candidate.attendanceStatus,
      notes: candidate.notes
    });

    return res.status(200).json({
      success: true,
      message: hasStatus
        ? `${candidate.fullName} marked as ${attendanceStatus}.`
        : candidate.notes
        ? `Invigilator note saved for ${candidate.fullName}.`
        : `Invigilator note cleared for ${candidate.fullName}.`,
      candidate
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete all Excel-imported exam candidate records
// @route   DELETE /api/exams/candidates/imported
// @access  Private (admin, teacher)
export const deleteImportedCandidates = async (req, res, next) => {
  try {
    const result = await ExamCandidate.deleteMany({
      $or: [{ source: 'excel' }, { source: { $exists: false } }]
    });

    emitEvent('exam:updated', {
      action: 'deleted_imported',
      deletedCount: result.deletedCount
    });

    return res.status(200).json({
      success: true,
      deletedCount: result.deletedCount,
      message:
        result.deletedCount > 0
          ? `Deleted ${result.deletedCount} Excel-imported record(s).`
          : 'No Excel-imported records found to delete.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an exam candidate record
// @route   DELETE /api/exams/candidates/:id
// @access  Private (admin, teacher)
export const deleteCandidate = async (req, res, next) => {
  try {
    const candidate = await ExamCandidate.findByIdAndDelete(req.params.id);
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    emitEvent('exam:updated', { action: 'deleted', lmuId: candidate.lmuId });

    return res.status(200).json({
      success: true,
      message: `Candidate ${candidate.lmuId} removed.`
    });
  } catch (error) {
    next(error);
  }
};
