import React, { useEffect, useState } from 'react';
import { 
  AlertTriangle, 
  Search, 
  Filter, 
  FileText, 
  Image as ImageIcon, 
  CheckCircle, 
  ExternalLink,
  Download,
  RefreshCw
} from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { GlassCard } from '../../components/GlassCard';
import { useAuth } from '../../context/AuthContext';

interface AlertItem {
  id: number;
  camera_id: number;
  camera_name: string;
  timestamp: string;
  fire_confidence: number;
  smoke_confidence: number;
  risk_level: string;
  risk_score: number;
  screenshot_path: string | null;
  video_path: string | null;
  duration: number;
  is_acknowledged: boolean;
  acknowledged_by: number | null;
}

export const AlertsTimeline: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [ackFilter, setAckFilter] = useState('all');
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [loading, setLoading] = useState(true);

  const { isOperator } = useAuth();

  const fetchAlerts = async () => {
    try {
      let url = '/api/alerts?limit=100';
      if (riskFilter) url += `&risk_level=${riskFilter}`;
      if (ackFilter !== 'all') url += `&acknowledged=${ackFilter === 'true'}`;
      
      const res = await api.get(url);
      setAlerts(res.data);
    } catch (err) {
      console.error('Failed to load alerts:', err);
    }
  };

  useEffect(() => {
    fetchAlerts().finally(() => {
      setLoading(false);
    });
  }, [riskFilter, ackFilter]);

  const handleAcknowledge = async (id: number) => {
    try {
      await api.post(`/api/alerts/acknowledge/${id}`);
      fetchAlerts();
      if (selectedAlert?.id === id) {
        setSelectedAlert((prev) => prev ? { ...prev, is_acknowledged: true } : null);
      }
    } catch (err) {
      console.error('Failed to acknowledge alert:', err);
    }
  };

  const filteredAlerts = alerts.filter((alt) => 
    alt.camera_name.toLowerCase().includes(search.toLowerCase())
  );

  const handleExport = (format: string) => {
    const token = localStorage.getItem('token');
    let exportUrl = `http://localhost:8000/api/reports/export?format=${format}`;
    if (riskFilter) exportUrl += `&risk_level=${riskFilter}`;
    if (token) exportUrl += `&token=${token}`; // if using query params auth on raw download
    
    // We open in new window
    window.open(exportUrl, '_blank');
  };

  // Styles based on risk level
  const badgeStyles: Record<string, string> = {
    SAFE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    CAUTION: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    WARNING: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    DANGER: 'bg-red-500/10 text-red-400 border-red-500/20',
    CRITICAL: 'bg-red-950/20 text-red-500 border-red-900/40 font-bold animate-pulse',
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
        <span className="font-mono text-xs text-cyan-500 uppercase tracking-widest">LOADING AUDIT RECORDS...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title & Exports Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-cyan-500/10 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white uppercase tracking-widest font-mono flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-cyan-400" />
            Safety Audit Logs
          </h1>
          <p className="text-xs text-slate-500 font-mono tracking-wider">
            HISTORICAL RECORD OF THERMAL & MOTION HAZARD ANOMALIES
          </p>
        </div>

        {/* Exports Buttons */}
        <div className="flex gap-2 font-mono text-[10px]">
          <button
            onClick={() => handleExport('csv')}
            className="btn-cyber btn-cyber-cyan py-1.5 px-3 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV Export
          </button>
          <button
            onClick={() => handleExport('excel')}
            className="btn-cyber btn-cyber-cyan py-1.5 px-3 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Excel Sheet
          </button>
          <button
            onClick={() => handleExport('html')}
            className="btn-cyber btn-cyber-cyan py-1.5 px-3 flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" /> Print PDF
          </button>
        </div>
      </div>

      {/* Filters HUD */}
      <GlassCard className="p-4 border-cyan-500/10 grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs text-slate-400">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900/60 border border-cyan-500/10 focus:border-cyan-400 rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-slate-600 outline-none transition-all duration-300"
            placeholder="Search by Camera Name"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-cyan-500" />
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="w-full bg-slate-900/60 border border-cyan-500/10 focus:border-cyan-400 rounded-lg py-2 px-3 text-sm text-white outline-none transition-all duration-300"
          >
            <option value="">All Risk Levels</option>
            <option value="SAFE">SAFE</option>
            <option value="CAUTION">CAUTION</option>
            <option value="WARNING">WARNING</option>
            <option value="DANGER">DANGER</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-cyan-500" />
          <select
            value={ackFilter}
            onChange={(e) => setAckFilter(e.target.value)}
            className="w-full bg-slate-900/60 border border-cyan-500/10 focus:border-cyan-400 rounded-lg py-2 px-3 text-sm text-white outline-none transition-all duration-300"
          >
            <option value="all">All Logs Status</option>
            <option value="false">UNACKNOWLEDGED</option>
            <option value="true">ACKNOWLEDGED</option>
          </select>
        </div>

        <div className="flex items-center justify-end">
          <button
            onClick={() => {
              setSearch('');
              setRiskFilter('');
              setAckFilter('all');
            }}
            className="text-[10px] text-cyan-500 hover:text-cyan-400 hover:underline uppercase"
          >
            Reset Filters
          </button>
        </div>
      </GlassCard>

      {/* Main Grid: Logs Table & Snapshot view */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table column */}
        <div className="lg:col-span-2">
          <GlassCard className="border-cyan-500/10">
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-cyan-500/10 text-slate-500 uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Timestamp</th>
                    <th className="pb-3 font-semibold">Camera</th>
                    <th className="pb-3 font-semibold">Risk Level</th>
                    <th className="pb-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/5 text-slate-300">
                  {filteredAlerts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500 uppercase">
                        No alert records match search criteria
                      </td>
                    </tr>
                  ) : (
                    filteredAlerts.map((alt) => (
                      <tr 
                        key={alt.id} 
                        onClick={() => setSelectedAlert(alt)}
                        className={`hover:bg-slate-900/40 cursor-pointer transition-all ${
                          selectedAlert?.id === alt.id ? 'bg-slate-900/40' : ''
                        }`}
                      >
                        <td className="py-3">
                          {new Date(alt.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3 font-bold text-white">{alt.camera_name}</td>
                        <td className="py-3">
                          <span className={`border rounded px-2 py-0.5 text-[9px] font-bold uppercase ${badgeStyles[alt.risk_level]}`}>
                            {alt.risk_level} ({alt.risk_score}%)
                          </span>
                        </td>
                        <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-2 justify-end">
                            {isOperator && !alt.is_acknowledged && (
                              <button
                                onClick={() => handleAcknowledge(alt.id)}
                                className="px-2 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded text-[9px] font-bold uppercase transition-all duration-300"
                              >
                                Verify / Acknowledge
                              </button>
                            )}
                            {alt.is_acknowledged && (
                              <span className="text-[9px] text-slate-500 font-bold uppercase">
                                Verified
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>

        {/* Snapshot Panel Detail column */}
        <div className="lg:col-span-1">
          {selectedAlert ? (
            <GlassCard className="border-cyan-500/10 flex flex-col gap-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-widest border-b border-cyan-500/10 pb-2 flex items-center justify-between">
                <span>Alert Detail #{selectedAlert.id}</span>
                <span className={`text-[9px] border rounded px-1.5 py-0.5 ${badgeStyles[selectedAlert.risk_level]}`}>
                  {selectedAlert.risk_level}
                </span>
              </h3>

              {/* Screenshot frame */}
              <div className="aspect-video w-full bg-black rounded border border-slate-900 overflow-hidden flex items-center justify-center relative">
                {selectedAlert.screenshot_path ? (
                  <img 
                    src={getAssetUrl(selectedAlert.screenshot_path) || ''} 
                    alt="Alert Snapshot" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-600 font-mono text-[10px] uppercase">
                    <ImageIcon className="w-5 h-5" />
                    <span>No Snapshot Saved</span>
                  </div>
                )}
              </div>

              {/* Data readouts */}
              <div className="font-mono text-xs text-slate-400 space-y-2.5">
                <div className="flex justify-between border-b border-cyan-500/5 pb-1.5">
                  <span className="text-slate-500">Origin Source</span>
                  <span className="font-bold text-white uppercase">{selectedAlert.camera_name}</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/5 pb-1.5">
                  <span className="text-slate-500">Trigger Timestamp</span>
                  <span className="text-white">{new Date(selectedAlert.timestamp).toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/5 pb-1.5">
                  <span className="text-slate-500">Flame Confidence</span>
                  <span className="font-bold text-red-400">{Math.round(selectedAlert.fire_confidence*100)}%</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/5 pb-1.5">
                  <span className="text-slate-500">Smoke Confidence</span>
                  <span className="font-bold text-slate-300">{Math.round(selectedAlert.smoke_confidence*100)}%</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/5 pb-1.5">
                  <span className="text-slate-500">Hazard Duration</span>
                  <span className="text-white">{selectedAlert.duration} seconds</span>
                </div>
                <div className="flex justify-between pb-1.5">
                  <span className="text-slate-500">Verification status</span>
                  <span className={`font-bold ${selectedAlert.is_acknowledged ? 'text-green-400' : 'text-red-400 animate-pulse'}`}>
                    {selectedAlert.is_acknowledged ? 'VERIFIED (SAFE)' : 'UNACKNOWLEDGED THREAT'}
                  </span>
                </div>
              </div>

              {/* Action buttons inside panel */}
              {isOperator && !selectedAlert.is_acknowledged && (
                <button
                  onClick={() => handleAcknowledge(selectedAlert.id)}
                  className="w-full btn-cyber btn-cyber-cyan text-[10px] py-2 flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4.5 h-4.5" /> VERIFY SAFETY STATUS
                </button>
              )}
              {selectedAlert.video_path && (
                <a
                  href={getAssetUrl(selectedAlert.video_path) || ''}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full btn-cyber text-[10px] py-2 flex items-center justify-center gap-2 border-slate-700/50 hover:bg-slate-900 text-slate-300 hover:text-white"
                >
                  <ExternalLink className="w-4 h-4" /> Download CCTV Clip
                </a>
              )}
            </GlassCard>
          ) : (
            <GlassCard className="border-cyan-500/10 p-8 text-center text-slate-500 font-mono text-xs uppercase">
              Select an alert from the timeline table to inspect snapshot frames, durations, and verification metrics.
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
};
