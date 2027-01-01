import mongoose from 'mongoose';

export const EXCEL_SCHEMA_COLUMNS = [
  'LMU_ID',
  'Full_Name',
  'Email',
  'Module_Code',
  'Exam_Room',
  'Seat_Number',
  'Attendance_Status'
];

export const ATTENDANCE_STATUSES = ['Pending', 'Present', 'Absent', 'Late'];

const examCandidateSchema = new mongoose.Schema(
  {
    lmuId: {
      type: String,
      required: [true, 'LMU ID is required'],
      unique: true,
      trim: true,
      uppercase: true
    },
    fullName: {
      type: String,
      required: [true, 'Full Name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true
    },
    moduleCode: {
      type: String,
      required: [true, 'Module Code is required'],
      trim: true,
      uppercase: true
    },
    examRoom: {
      type: String,
      required: [true, 'Exam Room is required'],
      trim: true,
      uppercase: true
    },
    seatNumber: {
      type: String,
      required: [true, 'Seat Number is required'],
      trim: true,
      uppercase: true
    },
    attendanceStatus: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      default: 'Pending'
    },
    checkedInAt: {
      type: Date,
      default: null
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    notes: {
      type: String,
      default: '',
      trim: true
    },
    source: {
      type: String,
      enum: ['excel', 'manual', 'seed'],
      default: 'manual'
    },
    examType: {
      type: String,
      enum: ['Class Test', 'Written Exam', 'Custom'],
      default: 'Written Exam'
    },
    examStartTime: {
      type: Date,
      default: null
    },
    examEndTime: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

examCandidateSchema.index({ examRoom: 1, seatNumber: 1 }, { unique: true });
examCandidateSchema.index({ examRoom: 1, attendanceStatus: 1 });

const ExamCandidate = mongoose.model('ExamCandidate', examCandidateSchema);

export default ExamCandidate;
