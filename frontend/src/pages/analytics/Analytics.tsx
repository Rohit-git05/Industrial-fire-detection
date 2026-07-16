import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, 
  BarChart as BarChartIcon, 
  PieChart as PieChartIcon, 
  Calendar,
  RefreshCw 
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import api from '../../services/api';
import { GlassCard } from '../../components/GlassCard';

interface TrendItem {
  time: string;
  risk_score: number;
}

interface DistributionItem {
  name: string;
  value: number;
}

interface WeeklyItem {
  day: string;
  "Fire Detections": number;
  "Smoke Detections": number;
}

export const Analytics: React.FC = () => {
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [distribution, setDistribution] = useState<DistributionItem[]>([]);
  const [weekly, setWeekly] = useState<WeeklyItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    try {
      const [trendRes, distRes, weekRes] = await Promise.all([
        api.get('/api/analytics/risk-trends'),
        api.get('/api/analytics/hazard-distribution'),
        api.get('/api/analytics/weekly-counts')
      ]);
      setTrends(trendRes.data);
      setDistribution(distRes.data);
      setWeekly(weekRes.data);
    } catch (err) {
      console.error('Failed to load analytics charts:', err);
    }
  };

  useEffect(() => {
    fetchAnalytics().finally(() => {
      setLoading(false);
    });
  }, []);

  // Pie chart coloring
  const PIE_COLORS = {
    SAFE: '#10b981',       // Green
    CAUTION: '#f59e0b',    // Amber
    WARNING: '#ea580c',    // Orange
    DANGER: '#ef4444',     // Red
    CRITICAL: '#991b1b'    // Dark Red
  };

  const getPieCellColor = (name: string) => {
    return (PIE_COLORS as any)[name] || '#64748b';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
        <span className="font-mono text-xs text-cyan-500 uppercase tracking-widest">LOADING HISTORICAL DATABASE ANALYTICS...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-cyan-500/10 pb-4">
        <h1 className="text-xl font-bold text-white uppercase tracking-widest font-mono flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-cyan-400" />
          Safety Analytics Dashboard
        </h1>
        <p className="text-xs text-slate-500 font-mono tracking-wider">
          SYSTEM TREND LINES AND CRITICAL HAZARD DISTRIBUTIONS
        </p>
      </div>

      {/* Grid: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Trend Area Chart */}
        <GlassCard className="border-cyan-500/10 h-[380px] flex flex-col justify-between p-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2 font-mono">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            Risk score hourly trend (Last 12h)
          </h3>
          <div className="flex-1 w-full mt-2 font-mono text-[10px]">
            <ResponsiveContainer width="100%" height="95%">
              <AreaChart data={trends}>
                <defs>
                  <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,182,212,0.05)" />
                <XAxis dataKey="time" stroke="#64748b" />
                <YAxis stroke="#64748b" domain={[0, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(6,182,212,0.2)', color: '#fff' }}
                  labelClassName="font-mono text-cyan-400 text-xs"
                />
                <Area type="monotone" dataKey="risk_score" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#colorRisk)" name="Risk Score (%)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Weekly Bar Chart */}
        <GlassCard className="border-cyan-500/10 h-[380px] flex flex-col justify-between p-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2 font-mono">
            <BarChartIcon className="w-4 h-4 text-cyan-400" />
            Fire vs Smoke Detections Frequency
          </h3>
          <div className="flex-1 w-full mt-2 font-mono text-[10px]">
            <ResponsiveContainer width="100%" height="95%">
              <BarChart data={weekly}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,182,212,0.05)" />
                <XAxis dataKey="day" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(6,182,212,0.2)', color: '#fff' }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '10px' }} />
                <Bar dataKey="Fire Detections" fill="#ef4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Smoke Detections" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Hazard Distribution Pie Chart */}
        <GlassCard className="border-cyan-500/10 h-[380px] flex flex-col justify-between p-4 lg:col-span-2 max-w-2xl mx-auto w-full">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2 font-mono">
            <PieChartIcon className="w-4 h-4 text-cyan-400" />
            Alerts Distribution by Risk Level
          </h3>
          <div className="flex-1 flex flex-col md:flex-row items-center justify-around gap-6 py-4 font-mono text-xs">
            <div className="w-[200px] h-[200px] text-[10px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {distribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getPieCellColor(entry.name)} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(6,182,212,0.2)', color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Labels and values indicators */}
            <div className="space-y-2.5 w-60">
              {distribution.map((entry, index) => {
                const count = entry.value;
                const total = distribution.reduce((sum, current) => sum + current.value, 0);
                const percent = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
                return (
                  <div key={index} className="flex items-center justify-between border-b border-cyan-500/5 pb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getPieCellColor(entry.name) }} />
                      <span className="font-bold text-white uppercase tracking-wider">{entry.name}</span>
                    </div>
                    <span className="text-slate-400">{count} logs ({percent}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        </GlassCard>

      </div>
    </div>
  );
};
