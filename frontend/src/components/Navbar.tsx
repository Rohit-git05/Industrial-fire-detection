import React, { useState, useEffect } from 'react';
import { Bell, Heart, Terminal, Wifi } from 'lucide-react';
import { getAlertsWsUrl } from '../services/api';

// Web Audio API Synthesizer to play alarm buzzers natively in browser
const playEmergencyBuzzer = () => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // 880Hz alert pitch
    oscillator.frequency.linearRampToValueAtTime(440, audioCtx.currentTime + 0.5); // siren pitch drop

    gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.6);
  } catch (e) {
    console.error('Audio Context not enabled by browser user action', e);
  }
};

interface AlertEvent {
  camera_id: number;
  camera_name: string;
  risk_level: string;
  risk_score: number;
  timestamp: string;
}

export const Navbar: React.FC = () => {
  const [time, setTime] = useState<string>('');
  const [wsStatus, setWsStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [showDropdown, setShowDropdown] = useState<boolean>(false);

  // Digital running clock
  useEffect(() => {
    const interval = setInterval(() => {
      const date = new Date();
      setTime(date.toLocaleDateString() + ' | ' + date.toLocaleTimeString());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Alert WebSocket Connection
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: any = null;

    const connectWs = () => {
      try {
        ws = new WebSocket(getAlertsWsUrl());

        ws.onopen = () => {
          setWsStatus('connected');
          console.log('Global Alerts WebSocket Connected');
        };

        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.event === 'new_alert') {
            const newAlert: AlertEvent = {
              camera_id: data.camera_id,
              camera_name: data.camera_name,
              risk_level: data.risk_level,
              risk_score: data.risk_score,
              timestamp: data.timestamp,
            };
            
            // Prepend new alert
            setAlerts((prev) => [newAlert, ...prev.slice(0, 10)]);
            
            // Play alarm sound for high-hazard levels
            if (['WARNING', 'DANGER', 'CRITICAL'].includes(newAlert.risk_level)) {
              playEmergencyBuzzer();
              // Trigger desktop notification
              if (Notification.permission === 'granted') {
                new Notification(`PYRO-SHIELD ALERT: ${newAlert.risk_level}`, {
                  body: `${newAlert.camera_name} reports a danger level of ${newAlert.risk_score}%.`,
                  icon: '/favicon.ico'
                });
              }
            }
          }
        };

        ws.onclose = () => {
          setWsStatus('disconnected');
          reconnectTimeout = setTimeout(connectWs, 5000);
        };

        ws.onerror = (e) => {
          console.error('Alerts WebSocket Error:', e);
        };
      } catch (err) {
        console.error('Alerts WS connection failed:', err);
      }
    };

    connectWs();

    // Request permissions for Desktop Notifications
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  const clearNotifications = () => {
    setAlerts([]);
    setShowDropdown(false);
  };

  return (
    <header className="h-16 border-b border-cyan-500/10 bg-slate-950/70 backdrop-blur-xl flex items-center justify-between px-8 fixed right-0 left-64 top-0 z-10">
      {/* Title */}
      <div className="flex items-center gap-2">
        <Terminal className="w-5 h-5 text-cyan-400" />
        <h2 className="text-sm font-bold text-white tracking-widest uppercase font-mono">
          Surveillance Safety Center
        </h2>
      </div>

      {/* Stats and Controls */}
      <div className="flex items-center gap-6">
        {/* Heartbeat / Server Status */}
        <div className="flex items-center gap-2 text-slate-400 font-mono text-xs">
          <Wifi className={`w-4 h-4 ${wsStatus === 'connected' ? 'text-green-400' : 'text-red-400'}`} />
          <span className="uppercase tracking-wider">
            {wsStatus === 'connected' ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>

        {/* Date Clock */}
        <div className="text-xs font-mono font-bold text-cyan-500 tracking-wider bg-cyan-950/20 border border-cyan-500/10 rounded px-3 py-1">
          {time}
        </div>

        {/* Notification center */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="p-2 rounded bg-slate-900 border border-cyan-500/10 hover:border-cyan-400/40 text-slate-400 hover:text-white transition-all duration-300 relative"
          >
            <Bell className="w-4 h-4" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />
            )}
          </button>

          {/* Alerts Dropdown Overlay */}
          {showDropdown && (
            <div className="absolute right-0 mt-3 w-80 bg-slate-950 border border-cyan-500/20 rounded-lg shadow-[0_10px_30px_rgba(0,0,0,0.8)] p-4 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-cyan-500/10">
                <span className="text-xs font-bold font-mono text-cyan-400 uppercase tracking-widest">
                  Live Notifications ({alerts.length})
                </span>
                {alerts.length > 0 && (
                  <button
                    onClick={clearNotifications}
                    className="text-[10px] text-red-400 font-mono hover:underline uppercase"
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="max-h-60 overflow-y-auto space-y-2 py-3">
                {alerts.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500 font-mono">
                    NO ACTIVE THREATS REPORTED
                  </div>
                ) : (
                  alerts.map((alt, index) => (
                    <div
                      key={index}
                      className={`p-2.5 rounded border text-xs font-mono flex flex-col gap-1 ${
                        ['DANGER', 'CRITICAL'].includes(alt.risk_level)
                          ? 'bg-red-950/30 border-red-800/40 text-red-200'
                          : 'bg-amber-950/30 border-amber-800/40 text-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase tracking-wider">{alt.risk_level}</span>
                        <span className="text-[10px] opacity-75">{new Date(alt.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div>
                        Camera: <span className="font-bold text-white">{alt.camera_name}</span>
                      </div>
                      <div>Risk Score: {alt.risk_score}%</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
