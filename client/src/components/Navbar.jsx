import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import socket from '../utils/socket';

export const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const roleLabel =
    user?.role === 'admin'
      ? 'Student Services'
      : user?.role === 'teacher'
      ? 'Invigilator'
      : 'Student';

  const navLinks = [
    { label: 'Overview', path: '/' },
    { label: 'Exam Venues', path: '/dashboard' },
    { label: 'Attendance Roster', path: '/exams' },
    ...(isAuthenticated ? [{ label: 'My Schedule', path: '/my-bookings' }] : []),
    ...(user?.role === 'admin' ? [{ label: 'Administration', path: '/admin' }] : [])
  ];

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Left: Institutional Wordmark + Primary Nav */}
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded bg-[#1E3A8A] text-white flex items-center justify-center font-mono text-xs font-bold tracking-tight">
              KR
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-sm text-slate-900 tracking-tight">
                KronoRoom
              </span>
              <span className="hidden sm:inline text-[11px] text-slate-500 border-l border-slate-200 pl-2">
                London Met &middot; Student Services
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  isActive(item.path)
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right: Sync Status + Auth Controls */}
        <div className="hidden md:flex items-center gap-3">
          <div
            className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono pr-2 border-r border-slate-200"
            title={isConnected ? 'Real-time socket connected' : 'Socket reconnecting'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isConnected ? 'bg-emerald-600' : 'bg-slate-400'
              }`}
            />
            <span>{isConnected ? 'Live' : 'Offline'}</span>
          </div>

          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <div className="text-right leading-tight">
                <div className="text-xs font-semibold text-slate-900">{user.name}</div>
                <div className="text-[11px] text-slate-500">
                  {roleLabel}
                  {user.idCardNumber ? ` · ${user.idCardNumber}` : ''}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login/student"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  location.pathname === '/login/student'
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Student Sign In
              </Link>
              <Link
                to="/login/faculty"
                className="px-3 py-1.5 rounded-md bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-medium transition-colors"
              >
                Staff &amp; Invigilator
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-2 rounded-md text-xs font-medium ${
                  isActive(item.path)
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            {isAuthenticated && user ? (
              <>
                <div className="text-xs">
                  <span className="font-semibold text-slate-900">{user.name}</span>
                  <span className="text-slate-500 ml-1.5">({roleLabel})</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-2 w-full">
                <Link
                  to="/login/student"
                  className="flex-1 text-center py-2 rounded-md border border-slate-300 text-xs font-medium text-slate-700"
                >
                  Student Sign In
                </Link>
                <Link
                  to="/login/faculty"
                  className="flex-1 text-center py-2 rounded-md bg-[#1E3A8A] text-xs font-medium text-white"
                >
                  Staff Sign In
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
