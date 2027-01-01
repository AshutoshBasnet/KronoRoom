import express from 'express';
import multer from 'multer';
import {
  getCandidates,
  getExamSummary,
  downloadExcelTemplate,
  exportAttendanceExcel,
  importCandidatesExcel,
  createCandidate,
  updateCandidate,
  markAttendance,
  deleteImportedCandidates,
  deleteCandidate
} from '../controllers/examController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max Excel file
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    const lowerName = file.originalname.toLowerCase();
    if (allowed.includes(file.mimetype) || lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx or .xls Excel files are accepted.'));
    }
  }
});

// Public live summary for dashboard overview
router.get('/summary', getExamSummary);

// RBAC-protected routes
router.get('/candidates', protect, requireRole(['student', 'teacher', 'admin']), getCandidates);
router.get('/template', protect, requireRole(['admin', 'teacher']), downloadExcelTemplate);
router.get('/export', protect, requireRole(['admin', 'teacher']), exportAttendanceExcel);
router.post('/import', protect, requireRole(['admin', 'teacher']), upload.single('file'), importCandidatesExcel);
router.post('/candidates', protect, requireRole('admin'), createCandidate);
router.put('/candidates/:id', protect, requireRole('admin'), updateCandidate);
router.delete(
  '/candidates/imported',
  protect,
  requireRole(['admin', 'teacher']),
  deleteImportedCandidates
);
router.delete('/candidates/:id', protect, requireRole(['admin', 'teacher']), deleteCandidate);
router.patch(
  '/candidates/:id/attendance',
  protect,
  requireRole(['admin', 'teacher']),
  markAttendance
);

export default router;
