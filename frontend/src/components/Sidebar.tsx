import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Camera, 
  AlertTriangle, 
  TrendingUp, 
  Settings, 
  Database, 
  LogOut, 
  ShieldAlert, 
  Users 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Sidebar: React.FC = () => {
  const { logout, user, isAdmin, isOperator } = useAuth();
  const navigate = useNavigate();

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, role: 'viewer' },
    { name: 'Cameras', path: '/cameras', icon: Camera, role: 'operator' },
    { name: 'Alerts Logs', path: '/alerts', icon: AlertTriangle, role: 'viewer' },
    { name: 'Analytics', path: '/analytics', icon: TrendingUp, role: 'viewer' },
    { name: 'Settings', path: '/settings', icon: Settings, role: 'admin' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="w-64 bg-slate-950/80 border-r border-cyan-500/10 flex flex-col h-screen fixed left-0 top-0 backdrop-blur-xl z-20">
      {/* Brand Logo Banner */}
      <div className="p-6 border-b border-cyan-500/10 flex items-center gap-3">
        <ShieldAlert className="w-8 h-8 text-cyan-400 animate-pulse" />
        <div>
          <h1 className="text-lg font-bold text-white tracking-widest uppercase">PYRO-SHIELD</h1>
          <p className="text-[10px] text-cyan-500 font-semibold tracking-wider font-mono">SAFETY OS V1.0</p>
        </div>
      </div>

      {/* Operator User Card */}
      <div className="p-4 mx-4 my-6 bg-slate-900/50 rounded-lg border border-cyan-500/5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-cyan-950/50 border border-cyan-500/30 flex items-center justify-center font-mono text-cyan-400 font-bold uppercase">
          {user?.username.slice(0, 2)}
        </div>
        <div>
          <div className="text-sm font-semibold text-white font-mono">{user?.username}</div>
          <span className="text-[10px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded px-1.5 py-0.5 font-bold uppercase tracking-wider">
            {user?.role}
          </span>
        </div>
      </div>

      {/* Nav Menu Links */}
      <nav className="flex-1 px-4 space-y-1">
        {menuItems.map((item) => {
          // Check role restrictions
          if (item.role === 'admin' && !isAdmin) return null;
          if (item.role === 'operator' && !isOperator) return null;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-4 px-4 py-3 rounded-lg text-sm font-semibold font-mono tracking-wider transition-all duration-300 ${
                  isActive
                    ? 'bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.name}
            </NavLink>
          );
        })}
      </nav>

      {/* Logout Action */}
      <div className="p-4 border-t border-cyan-500/10">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-4 px-4 py-3 rounded-lg text-sm font-semibold font-mono text-red-400 hover:text-red-300 hover:bg-red-950/20 border border-transparent hover:border-red-900/30 transition-all duration-300"
        >
          <LogOut className="w-5 h-5" />
          LOGOUT SYSTEM
        </button>
      </div>
    </aside>
  );
};
