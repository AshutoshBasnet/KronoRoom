import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const StudentLogin = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [idCardNumber, setIdCardNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const result = await login(email, password, 'student');

    if (result.success) {
      navigate(from, { replace: true });
    } else {
      setError(result.message);
    }
    setIsLoading(false);
  };

  const handleDemoFill = (demoEmail, demoId = '') => {
    setEmail(demoEmail);
    setPassword('Password123');
    if (demoId) setIdCardNumber(demoId);
    setError(null);
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-4 py-12">
      <div className="max-w-md w-full space-y-4">
        <div className="krono-card rounded-lg overflow-hidden">
          {/* Role Switcher Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs">
            <span className="py-2.5 text-center font-semibold text-slate-900 bg-white border-r border-slate-200">
              Student Candidate
            </span>
            <Link
              to="/login/faculty"
              className="py-2.5 text-center font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              Staff &amp; Invigilator
            </Link>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <div>
              <h1 className="text-lg font-bold text-slate-900">Student Portal Sign In</h1>
              <p className="text-xs text-slate-500 mt-1">
                View your assigned examination room, seat number, and attendance record.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1" htmlFor="email">
                  University Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@islingtoncollege.edu.np"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1" htmlFor="idCard">
                  London Met ID <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="idCard"
                  type="text"
                  value={idCardNumber}
                  onChange={(e) => setIdCardNumber(e.target.value)}
                  placeholder="e.g. 23049036"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-3 pr-9 py-2 bg-white border border-slate-300 rounded-md text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  <span>Remember session</span>
                </label>
                <Link to="/register" className="text-[#1E3A8A] hover:underline font-medium">
                  Create account
                </Link>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="krono-btn krono-btn-primary w-full py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                {isLoading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {/* Quick-Fill Demo Accounts */}
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <div className="text-[11px] text-slate-500 flex items-center justify-between">
                <span>Demo accounts</span>
                <span className="font-mono">PW: Password123</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    handleDemoFill('np01cp4a230190@islingtoncollege.edu.np', '23049036')
                  }
                  className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer truncate"
                >
                  Ashutosh B.
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoFill('a.poudel@londonmet.ac.uk', '24046712')}
                  className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer truncate"
                >
                  Anmol P.
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoFill('p.rai@londonmet.ac.uk', '23049041')}
                  className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer truncate"
                >
                  Parjun R.
                </button>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-500">
          London Metropolitan University &middot; 6 Exam Venues (150 Seats)
        </p>
      </div>
    </div>
  );
};

export default StudentLogin;
