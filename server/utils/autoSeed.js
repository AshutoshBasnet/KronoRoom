import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import ExamCandidate from '../models/ExamCandidate.js';

export async function autoSeedIfEmpty() {
  try {
    // Security Enforcement: Sanitize any unauthorized admin accounts
    // Only the master Student Services admin (admin@londonmet.ac.uk) is permitted to hold the 'admin' role.
    const unauthorizedAdmins = await User.updateMany(
      { role: 'admin', email: { $ne: 'admin@londonmet.ac.uk' } },
      { $set: { role: 'student' } }
    );
    if (unauthorizedAdmins.modifiedCount > 0) {
      console.log(
        `[Security Policy]: Downgraded ${unauthorizedAdmins.modifiedCount} unauthorized admin account(s) to student role.`
      );
    }

    const userCount = await User.countDocuments();
    const roomCount = await Room.countDocuments();

    if (userCount > 0 && roomCount > 0) {
      console.log('[AutoSeed]: Database already contains data, skipping initial seeding.');
      return;
    }

    console.log('[AutoSeed]: Seeding KronoRoom Examination Attendance & Monitoring data (10 rooms, 260 seats)...');

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('Password123', salt);

    // 1. Create Users (RBAC: Student Services Admin, Invigilator/Faculty, Student)
    const users = await User.insertMany([
      {
        name: 'Student Services Admin',
        email: 'admin@londonmet.ac.uk',
        passwordHash,
        idCardNumber: 'SS-ADM-001',
        role: 'admin',
        department: 'Student Services — Examination Office'
      },
      {
        name: 'Subigyan Adhikari (Invigilator)',
        email: 's.adhikari@londonmet.ac.uk',
        passwordHash,
        idCardNumber: 'LM-INV-101',
        role: 'teacher',
        department: 'Computing & Engineering'
      },
      {
        name: 'Ashutosh Basnet',
        email: 'np01cp4a230190@islingtoncollege.edu.np',
        passwordHash,
        idCardNumber: '23049036',
        role: 'student',
        department: 'BSc (Hons) Computing'
      },
      {
        name: 'Anmol Poudel',
        email: 'a.poudel@londonmet.ac.uk',
        passwordHash,
        idCardNumber: '24046712',
        role: 'student',
        department: 'BSc (Hons) Computing'
      },
      {
        name: 'Parjun Rai',
        email: 'p.rai@londonmet.ac.uk',
        passwordHash,
        idCardNumber: '23049041',
        role: 'student',
        department: 'BSc (Hons) Computing'
      }
    ]);

    const [adminUser, invigilatorUser] = users;

    // 2. Create 10 Examination Venues (6 Alumni Block x 30 seats = 180, 4 Computer Labs x 20 seats = 80; Total = 260 seats)
    const rooms = await Room.insertMany([
      // Alumni Block — 6 Written Exam Halls (30 seats each)
      {
        roomNumber: 'AB-101',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      {
        roomNumber: 'AB-102',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      {
        roomNumber: 'AB-103',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      {
        roomNumber: 'AB-104',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      {
        roomNumber: 'AB-105',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      {
        roomNumber: 'AB-106',
        building: 'Alumni Block',
        capacity: 30,
        type: 'written_exam_hall',
        amenities: ['30 Exam Desks', 'CCTV Monitoring', 'Digital Wall Clock', 'AC'],
        isActive: true
      },
      // Computer Practical Labs — 4 Lab Rooms (20 seats each)
      {
        roomNumber: 'LAB-01',
        building: 'Computer Labs',
        capacity: 20,
        type: 'computer_lab',
        amenities: ['20 Practical Workstations', 'Exam Lockdown Network', 'AC', 'CCTV Monitoring'],
        isActive: true
      },
      {
        roomNumber: 'LAB-02',
        building: 'Computer Labs',
        capacity: 20,
        type: 'computer_lab',
        amenities: ['20 Practical Workstations', 'Exam Lockdown Network', 'AC', 'CCTV Monitoring'],
        isActive: true
      },
      {
        roomNumber: 'LAB-03',
        building: 'Computer Labs',
        capacity: 20,
        type: 'computer_lab',
        amenities: ['20 Practical Workstations', 'Exam Lockdown Network', 'AC', 'CCTV Monitoring'],
        isActive: true
      },
      {
        roomNumber: 'LAB-04',
        building: 'Computer Labs',
        capacity: 20,
        type: 'computer_lab',
        amenities: ['20 Practical Workstations', 'Exam Lockdown Network', 'AC', 'CCTV Monitoring'],
        isActive: true
      }
    ]);

    const now = new Date();
    const examStart = new Date(now.getTime() - 25 * 60 * 1000);
    const examEnd = new Date(now.getTime() + 95 * 60 * 1000);

    // 3. Seed Sample Exam Candidates following the standardized Excel schema
    const candidateCount = await ExamCandidate.countDocuments();
    if (candidateCount === 0) {
      await ExamCandidate.insertMany([
        {
          lmuId: '23049036',
          fullName: 'Ashutosh Basnet',
          email: 'np01cp4a230190@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-101',
          seatNumber: 'S-01',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 20 * 60 * 1000),
          markedBy: invigilatorUser._id
        },
        {
          lmuId: '24046712',
          fullName: 'Anmol Poudel',
          email: 'np01cp4a240270@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-101',
          seatNumber: 'S-02',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 18 * 60 * 1000),
          markedBy: invigilatorUser._id
        },
        {
          lmuId: '23049041',
          fullName: 'Parjun Rai',
          email: 'p.rai@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-101',
          seatNumber: 'S-03',
          attendanceStatus: 'Late',
          checkedInAt: new Date(now.getTime() - 5 * 60 * 1000),
          markedBy: invigilatorUser._id
        },
        {
          lmuId: '23049052',
          fullName: 'Sita Gurung',
          email: 's.gurung@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-101',
          seatNumber: 'S-04',
          attendanceStatus: 'Absent',
          checkedInAt: null,
          markedBy: invigilatorUser._id
        },
        {
          lmuId: '23049063',
          fullName: 'Bikash Thapa',
          email: 'b.thapa@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-102',
          seatNumber: 'S-01',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 22 * 60 * 1000),
          markedBy: invigilatorUser._id
        },
        {
          lmuId: '23049074',
          fullName: 'Nisha Shrestha',
          email: 'n.shrestha@islingtoncollege.edu.np',
          moduleCode: 'CS6P05NI',
          examRoom: 'AB-102',
          seatNumber: 'S-02',
          attendanceStatus: 'Pending',
          checkedInAt: null
        },
        {
          lmuId: '23049085',
          fullName: 'Rohan Karki',
          email: 'r.karki@islingtoncollege.edu.np',
          moduleCode: 'CS5053NI',
          examRoom: 'LAB-01',
          seatNumber: 'PC-01',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 15 * 60 * 1000),
          markedBy: adminUser._id
        },
        {
          lmuId: '23049096',
          fullName: 'Prakash Adhikari',
          email: 'p.adhikari@islingtoncollege.edu.np',
          moduleCode: 'CS5053NI',
          examRoom: 'LAB-01',
          seatNumber: 'PC-02',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 14 * 60 * 1000),
          markedBy: adminUser._id
        },
        {
          lmuId: '23049107',
          fullName: 'Kritika Lama',
          email: 'k.lama@islingtoncollege.edu.np',
          moduleCode: 'CS5053NI',
          examRoom: 'LAB-02',
          seatNumber: 'PC-01',
          attendanceStatus: 'Pending',
          checkedInAt: null
        },
        {
          lmuId: '23049118',
          fullName: 'Dipesh Maharjan',
          email: 'd.maharjan@islingtoncollege.edu.np',
          moduleCode: 'CC5051NI',
          examRoom: 'LAB-03',
          seatNumber: 'PC-01',
          attendanceStatus: 'Present',
          checkedInAt: new Date(now.getTime() - 10 * 60 * 1000),
          markedBy: invigilatorUser._id
        }
      ]);
    }

    // 4. Create active exam session bookings for AB-101 and LAB-01 so live session timers work seamlessly
    const roomAB101 = rooms.find((r) => r.roomNumber === 'AB-101');
    const roomLAB01 = rooms.find((r) => r.roomNumber === 'LAB-01');

    if (roomAB101 && roomLAB01) {
      await Booking.insertMany([
        {
          room: roomAB101._id,
          user: invigilatorUser._id,
          startTime: examStart,
          endTime: examEnd,
          purpose: 'CS6P05NI Written Examination — Morning Session',
          bookingType: 'Regular Class',
          status: 'confirmed',
          checkedIn: true,
          seatNumber: 'S-01,S-02,S-03',
          selectedSeats: ['S-01', 'S-02', 'S-03'],
          createdAt: new Date(now.getTime() - 40 * 60 * 1000)
        },
        {
          room: roomLAB01._id,
          user: adminUser._id,
          startTime: examStart,
          endTime: examEnd,
          purpose: 'CS5053NI Practical Lab Examination',
          bookingType: 'Regular Class',
          status: 'confirmed',
          checkedIn: true,
          seatNumber: 'PC-01,PC-02',
          selectedSeats: ['PC-01', 'PC-02'],
          createdAt: new Date(now.getTime() - 35 * 60 * 1000)
        }
      ]);
    }

    console.log('[AutoSeed]: ✅ Initial KronoRoom Examination data seeded (10 rooms, 260 seats)!');
  } catch (err) {
    console.error('[AutoSeed Error]:', err.message);
  }
}
