import React, { useEffect, useState, useRef } from 'react';
import { Play, Pause, Camera, RefreshCw, Maximize2, AlertOctagon } from 'lucide-react';
import api, { getWsUrl } from '../services/api';
import { GlassCard } from './GlassCard';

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

interface CameraStreamCardProps {
  camera: CameraItem;
  onMaximize: (cam: CameraItem, frame: string | null, meta: TelemetryMeta | null) => void;
}

export const CameraStreamCard: React.FC<CameraStreamCardProps> = ({ camera, onMaximize }) => {
  const [frame, setFrame] = useState<string | null>(null);
  const [meta, setMeta] = useState<TelemetryMeta | null>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'paused'>('disconnected');
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);

  const connectWebSocket = () => {
    if (status === 'paused') return;
    setStatus('connecting');
    
    const ws = new WebSocket(getWsUrl(camera.id));
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      console.log(`WebSocket Stream Connected for Camera: ${camera.name}`);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.error) {
          console.error(data.error);
          setStatus('disconnected');
          return;
        }
        setFrame(data.frame);
        setMeta(data.metadata);
      } catch (err) {
        console.error('Error parsing stream message:', err);
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        setStatus('disconnected');
        // Reconnect after 5 seconds if not explicitly paused
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 5000);
      }
    };

    ws.onerror = (e) => {
      console.error(`WebSocket Stream Error for Camera ${camera.id}:`, e);
    };
  };

  useEffect(() => {
    connectWebSocket();
    return () => {
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [camera.id]);

  const togglePause = async () => {
    try {
      const action = status === 'connected' ? 'pause' : 'resume';
      await api.post(`/api/detection/control/${camera.id}/${action}`);
      if (action === 'pause') {
        setStatus('paused');
        if (wsRef.current) wsRef.current.close();
      } else {
        setStatus('connecting');
        connectWebSocket();
      }
    } catch (err) {
      console.error('Failed to control stream:', err);
    }
  };

  const handleSnapshot = async () => {
    try {
      const res = await api.post(`/api/detection/snapshot/${camera.id}`);
      alert(`Snapshot captured: ${res.data.screenshot_url}`);
    } catch (err) {
      console.error('Failed to capture snapshot:', err);
    }
  };

  // Color mappings
  const riskBorderColor = {
    SAFE: 'border-cyan-500/20',
    CAUTION: 'border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.15)]',
    WARNING: 'border-orange-500/50 shadow-[0_0_15px_rgba(234,88,12,0.25)] animate-pulse-glow-orange',
    DANGER: 'border-red-500/60 shadow-[0_0_20px_rgba(239,68,68,0.35)] animate-pulse-glow-red',
    CRITICAL: 'border-red-800/80 bg-red-950/5 shadow-[0_0_25px_rgba(153,27,27,0.45)] animate-pulse-glow-red',
  }[meta?.risk_level || 'SAFE'];

  const ledColorClass = {
    SAFE: 'led-safe',
    CAUTION: 'led-caution',
    WARNING: 'led-warning',
    DANGER: 'led-danger',
    CRITICAL: 'led-critical',
  }[meta?.risk_level || 'SAFE'];

  return (
    <GlassCard className={`p-4 border transition-all duration-300 ${riskBorderColor}`}>
      {/* Stream Meta HUD Header */}
      <div className="flex items-center justify-between mb-3 font-mono text-xs">
        <div>
          <span className="font-bold text-white uppercase tracking-wider">{camera.name}</span>
          <span className="text-[10px] text-slate-500 ml-2">ID: {camera.id}</span>
        </div>
        <div className="flex items-center gap-2">
          {/* LED Status Light */}
          <span className={`led-indicator ${ledColorClass}`} />
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {meta?.risk_level || 'DISCONNECTED'}
          </span>
        </div>
      </div>

      {/* Video Stream frame display */}
      <div className="relative aspect-video w-full bg-slate-950 rounded border border-slate-900 overflow-hidden group flex items-center justify-center">
        {status === 'connected' && frame ? (
          <>
            <img src={frame} alt={camera.name} className="w-full h-full object-cover" />
            {/* Scanline CRT overlay */}
            <div className="absolute inset-0 scanline opacity-10 pointer-events-none" />
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 text-slate-500 font-mono text-xs uppercase p-8 text-center select-none">
            {status === 'connecting' ? (
              <>
                <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                <span>LINKING CAMERA PROTOCOL...</span>
              </>
            ) : status === 'paused' ? (
              <>
                <Pause className="w-6 h-6 text-amber-500" />
                <span>MONITOR STANDBY (PAUSED)</span>
              </>
            ) : (
              <>
                <AlertOctagon className="w-6 h-6 text-red-500 animate-pulse" />
                <span className="text-red-400">CAMERA LINK DOWN</span>
                <span className="text-[10px] text-slate-600">RETRIES ACTIVE IN BACKGROUND</span>
              </>
            )}
          </div>
        )}

        {/* Telemetry metadata HUD */}
        {status === 'connected' && meta && (
          <div className="absolute bottom-2 left-2 bg-slate-950/70 border border-cyan-500/10 rounded px-2 py-1 font-mono text-[9px] text-cyan-400 flex gap-4 backdrop-blur-md">
            <span>FPS: {meta.fps}</span>
            <span>INF: {meta.inference_time_ms}ms</span>
            <span>RISK: {meta.risk_score}%</span>
          </div>
        )}

        {/* Floating control overlay on Hover */}
        {status === 'connected' && (
          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <button
              onClick={() => onMaximize(camera, frame, meta)}
              className="p-1.5 rounded bg-slate-950/80 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 border border-slate-900 transition-all duration-300"
              title="Expand Details"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Controller Buttons */}
      <div className="mt-3.5 flex items-center justify-between border-t border-cyan-500/5 pt-3">
        <div className="flex gap-2">
          <button
            onClick={togglePause}
            className={`btn-cyber px-2.5 py-1 text-[10px] flex items-center gap-1.5 ${
              status === 'connected' ? 'btn-cyber-red border-red-500/20' : 'btn-cyber-cyan border-cyan-500/20'
            }`}
          >
            {status === 'connected' ? (
              <>
                <Pause className="w-3 h-3" /> STANDBY
              </>
            ) : (
              <>
                <Play className="w-3 h-3" /> FEED
              </>
            )}
          </button>
          <button
            onClick={handleSnapshot}
            disabled={status !== 'connected'}
            className="btn-cyber btn-cyber-cyan px-2.5 py-1 text-[10px] flex items-center gap-1.5 disabled:opacity-30 disabled:pointer-events-none"
          >
            <Camera className="w-3 h-3" /> SNAPSHOT
          </button>
        </div>
        
        {meta && meta.risk_score > 0 && (
          <div className="text-[10px] font-mono font-bold text-red-400 uppercase tracking-widest animate-pulse">
            Detections: {meta.detections.map((d) => d.class).join(', ')}
          </div>
        )}
      </div>
    </GlassCard>
  );
};
