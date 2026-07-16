import React, { useState, useEffect } from 'react';
import { CameraStreamCard } from '../../components/CameraStreamCard';
import { GlassCard } from '../../components/GlassCard';
import api from '../../services/api';
import { 
  Activity, 
  Cpu, 
  Database, 
  Sliders, 
  Volume2, 
  X, 
  ShieldAlert, 
  TrendingUp,
  RefreshCw
} from 'lucide-react';

interface CameraItem {
  id: number;
  name: string;
  source_type: string;
  source_url: string;
}

interface Detection {
  class: 'fire' | 'smoke' | 'person';
  bbox: number[];
  confidence: number;
  temperature_c?: number;
  density?: number;
}

interface TelemetryMeta {
  fps: number;
  inference_time_ms: number;
  detections: Detection[];
  risk_score: number;
  risk_level: 'SAFE' | 'CAUTION' | 'WARNING' | 'DANGER' | 'CRITICAL';
}

interface DashboardStats {
  live_cameras: number;
  today_alerts: number;
  danger_count: number;
  warning_count: number;
  safe_count: number;
  avg_risk: number;
  gpu_status: string;
  cpu_usage: number;
  ram_usage: number;
  fps: number;
  inference_time: number;
}

export const Dashboard: React.FC = () => {
  const [cameras, setCameras] = useState<CameraItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activeCam, setActiveCam] = useState<CameraItem | null>(null);
  const [maximizedFrame, setMaximizedFrame] = useState<string | null>(null);
  const [maximizedMeta, setMaximizedMeta] = useState<TelemetryMeta | null>(null);
  
  // Settings values for slider configuration
  const [confThreshold, setConfThreshold] = useState<number>(0.5);
  const [iouThreshold, setIouThreshold] = useState<number>(0.45);
  const [loading, setLoading] = useState(true);

  const fetchCameras = async () => {
    try {
      const res = await api.get('/api/cameras');
      setCameras(res.data);
    } catch (err) {
      console.error('Failed to load cameras:', err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get('/api/analytics/dashboard-stats');
      setStats(res.data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await api.get('/api/settings');
      setConfThreshold(res.data.confidence_threshold);
      setIouThreshold(res.data.iou_threshold);
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  useEffect(() => {
    Promise.all([fetchCameras(), fetchStats(), fetchSettings()]).finally(() => {
      setLoading(false);
    });

    // Poll stats every 5 seconds
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleMaximize = (cam: CameraItem, frame: string | null, meta: TelemetryMeta | null) => {
    setActiveCam(cam);
    setMaximizedFrame(frame);
    setMaximizedMeta(meta);
  };

  const updateThresholds = async () => {
    try {
      await api.put('/api/settings', {
        confidence_threshold: confThreshold,
        iou_threshold: iouThreshold,
      });
      alert('Inference thresholds successfully synchronized with running models.');
    } catch (err) {
      console.error('Failed to update thresholds:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
        <span className="font-mono text-xs text-cyan-500 uppercase tracking-widest">LOADING TELEMETRY CONSOLE...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* HUD Telemetry Stats Counters Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <GlassCard className="border-cyan-500/10 flex items-center justify-between p-4">
          <div>
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Live Ingestions</div>
            <div className="text-2xl font-bold font-mono text-white mt-1">{stats?.live_cameras || 0} Feeds</div>
          </div>
          <Activity className="w-8 h-8 text-cyan-400 opacity-60" />
        </GlassCard>

        <GlassCard className="border-amber-500/15 flex items-center justify-between p-4 bg-amber-950/5">
          <div>
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Warning Counters</div>
            <div className="text-2xl font-bold font-mono text-amber-500 mt-1">{stats?.warning_count || 0} Zones</div>
          </div>
          <ShieldAlert className="w-8 h-8 text-amber-500 opacity-60" />
        </GlassCard>

        <GlassCard className="border-red-500/15 flex items-center justify-between p-4 bg-red-950/5">
          <div>
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Danger Counter</div>
            <div className="text-2xl font-bold font-mono text-red-500 mt-1">{stats?.danger_count || 0} Zones</div>
          </div>
          <ShieldAlert className="w-8 h-8 text-red-500 opacity-70 animate-pulse" />
        </GlassCard>

        <GlassCard className="border-cyan-500/10 flex items-center justify-between p-4">
          <div>
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Avg Hazard Index</div>
            <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">{stats?.avg_risk ? stats.avg_risk.toFixed(1) : '0.0'}%</div>
          </div>
          <TrendingUp className="w-8 h-8 text-cyan-400 opacity-60" />
        </GlassCard>
      </div>

      {/* Hardware / Engine telemetry widget */}
      <GlassCard className="p-4 border-cyan-500/10 grid grid-cols-1 md:grid-cols-4 gap-6 text-xs font-mono text-slate-400 bg-slate-950/40">
        <div className="flex items-center gap-3">
          <Cpu className="w-5 h-5 text-cyan-400" />
          <div>
            <div className="font-bold text-white uppercase tracking-wider">Engine Device</div>
            <div className="text-[10px] text-cyan-500 truncate max-w-[200px]">{stats?.gpu_status || 'Offline'}</div>
          </div>
        </div>
        <div>
          <span className="block text-slate-500 uppercase">CPU load index</span>
          <div className="flex items-center gap-2 mt-1">
            <div className="w-full bg-slate-900 h-2 rounded border border-cyan-500/10 overflow-hidden">
              <div className="bg-cyan-500 h-full transition-all duration-500" style={{ width: `${stats?.cpu_usage || 0}%` }} />
            </div>
            <span className="font-bold text-white">{stats?.cpu_usage || 0}%</span>
          </div>
        </div>
        <div>
          <span className="block text-slate-500 uppercase">RAM allocation</span>
          <div className="flex items-center gap-2 mt-1">
            <div className="w-full bg-slate-900 h-2 rounded border border-cyan-500/10 overflow-hidden">
              <div className="bg-cyan-500 h-full transition-all duration-500" style={{ width: `${stats?.ram_usage || 0}%` }} />
            </div>
            <span className="font-bold text-white">{stats?.ram_usage || 0}%</span>
          </div>
        </div>
        <div className="flex items-center justify-between border-l border-cyan-500/10 pl-6">
          <div>
            <span className="block text-slate-500 uppercase">Inference Time</span>
            <span className="text-sm font-bold text-white mt-1 block">{stats?.inference_time ? `${stats.inference_time.toFixed(1)}ms` : '0.0ms'}</span>
          </div>
          <div>
            <span className="block text-slate-500 uppercase">Overall FPS</span>
            <span className="text-sm font-bold text-white mt-1 block">{stats?.fps ? `${stats.fps.toFixed(1)}` : '0.0'}</span>
          </div>
        </div>
      </GlassCard>

      {/* Grid displaying Live Camera Feeds */}
      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-4 font-mono">Camera Streams</h3>
        {cameras.length === 0 ? (
          <GlassCard className="p-8 text-center border-slate-900 text-slate-500 font-mono uppercase text-sm">
            No active cameras configured. Configure a camera in <span className="text-cyan-400">Cameras Configuration</span>.
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cameras.map((cam) => (
              <CameraStreamCard 
                key={cam.id} 
                camera={cam} 
                onMaximize={handleMaximize}
              />
            ))}
          </div>
        )}
      </div>

      {/* Maximized Stream Modal */}
      {activeCam && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-6 z-50 overflow-y-auto">
          <GlassCard className="w-full max-w-4xl border-cyan-500/20 relative shadow-[0_0_50px_rgba(0,0,0,0.9)]">
            {/* Modal Exit Button */}
            <button
              onClick={() => setActiveCam(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-900 hover:bg-red-500/20 border border-slate-800 hover:border-red-500/30 text-slate-400 hover:text-red-400 transition-all duration-300"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="mb-4 pr-12">
              <h2 className="text-lg font-bold text-white uppercase tracking-widest font-mono">
                {activeCam.name}
              </h2>
              <p className="text-xs text-cyan-500 font-mono tracking-wider">
                SURVEILLANCE STREAM DETAILS | SOURCE URL: {activeCam.source_url}
              </p>
            </div>

            {/* Content Layout */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Image Frame Column */}
              <div className="md:col-span-2 aspect-video bg-black rounded border border-slate-900 overflow-hidden flex items-center justify-center relative">
                {maximizedFrame ? (
                  <>
                    <img src={maximizedFrame} alt={activeCam.name} className="w-full h-full object-contain" />
                    <div className="absolute inset-0 scanline opacity-10 pointer-events-none" />
                  </>
                ) : (
                  <span className="text-slate-600 font-mono text-xs">FEED LINKING IN PROGRESS...</span>
                )}
              </div>

              {/* Slider Settings Sidebar Column */}
              <div className="space-y-6 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4 border-b border-cyan-500/10 pb-2 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    Pipeline Sensitivity
                  </h4>
                  
                  {/* Slider: Confidence */}
                  <div className="space-y-2 mb-4 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500 uppercase">Confidence Trigger</span>
                      <span className="font-bold text-cyan-400">{confThreshold.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="0.9"
                      step="0.05"
                      value={confThreshold}
                      onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                      className="w-full h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Slider: IOU */}
                  <div className="space-y-2 mb-6 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500 uppercase">IOU NMS Threshold</span>
                      <span className="font-bold text-cyan-400">{iouThreshold.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="0.9"
                      step="0.05"
                      value={iouThreshold}
                      onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                      className="w-full h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  <button
                    onClick={updateThresholds}
                    className="w-full btn-cyber btn-cyber-cyan text-[10px] py-2"
                  >
                    Sync Model Thresholds
                  </button>
                </div>

                {/* Threat Readout */}
                <div className="p-4 bg-slate-950/60 rounded border border-cyan-500/10 font-mono text-xs text-slate-400">
                  <div className="font-bold text-white uppercase tracking-widest mb-2">Zone Analysis</div>
                  <div>Risk Score: <span className="font-bold text-cyan-400">{maximizedMeta?.risk_score || 0}%</span></div>
                  <div>Hazard Level: <span className="font-bold uppercase text-amber-500">{maximizedMeta?.risk_level || 'SAFE'}</span></div>
                  <div className="mt-2 border-t border-cyan-500/5 pt-2 text-[10px]">
                    Active Targets: {maximizedMeta?.detections.map(d => `${d.class} (${Math.round(d.confidence*100)}%)`).join(', ') || 'None'}
                  </div>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
