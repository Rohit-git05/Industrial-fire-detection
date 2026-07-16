import React, { useEffect, useState } from 'react';
import { Sliders, Bell, Cpu, Save, Key, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { GlassCard } from '../../components/GlassCard';
import { useAuth } from '../../context/AuthContext';

export const SettingsPanel: React.FC = () => {
  const [confThreshold, setConfThreshold] = useState(0.5);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const [fpsLimit, setFpsLimit] = useState(30);
  const [resWidth, setResWidth] = useState(640);
  const [resHeight, setResHeight] = useState(640);
  const [useGpu, setUseGpu] = useState(true);
  const [enableRec, setEnableRec] = useState(true);
  const [enableSnap, setEnableSnap] = useState(true);
  
  // Alert channels
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const { isAdmin } = useAuth();

  const fetchSettings = async () => {
    try {
      const res = await api.get('/api/settings');
      const data = res.data;
      setConfThreshold(data.confidence_threshold);
      setIouThreshold(data.iou_threshold);
      setFpsLimit(data.fps_limit);
      setResWidth(data.resolution_width);
      setResHeight(data.resolution_height);
      setUseGpu(data.use_gpu);
      setEnableRec(data.enable_recording);
      setEnableSnap(data.enable_screenshots);
      setTelegramToken(data.telegram_token || '');
      setTelegramChatId(data.telegram_chat_id || '');
      setWebhookUrl(data.webhook_url || '');
      setRecipientEmail(data.email_recipient || '');
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  useEffect(() => {
    fetchSettings().finally(() => {
      setLoading(false);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await api.put('/api/settings', {
        confidence_threshold: confThreshold,
        iou_threshold: iouThreshold,
        fps_limit: fpsLimit,
        resolution_width: resWidth,
        resolution_height: resHeight,
        use_gpu: useGpu,
        enable_recording: enableRec,
        enable_screenshots: enableSnap,
        telegram_token: telegramToken || null,
        telegram_chat_id: telegramChatId || null,
        webhook_url: webhookUrl || null,
        email_recipient: recipientEmail || null,
      });
      alert('System calibration settings successfully saved.');
    } catch (err) {
      console.error('Failed to save settings:', err);
      alert('Error saving system calibration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
        <span className="font-mono text-xs text-cyan-500 uppercase tracking-widest">LOADING CALIBRATION PANEL...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-cyan-500/10 pb-4">
        <h1 className="text-xl font-bold text-white uppercase tracking-widest font-mono flex items-center gap-2">
          <Sliders className="w-5 h-5 text-cyan-400" />
          System Settings & Calibration
        </h1>
        <p className="text-xs text-slate-500 font-mono tracking-wider">
          CALIBRATE MODEL CONFIDENCE BOUNDS AND NOTIFICATIONS ENDPOINTS
        </p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CV Pipeline Column */}
        <div className="space-y-6">
          <GlassCard className="border-cyan-500/10">
            <h3 className="text-xs font-bold text-white uppercase tracking-widest font-mono mb-6 flex items-center gap-2 border-b border-cyan-500/5 pb-3">
              <Cpu className="w-4.5 h-4.5 text-cyan-400" />
              AI Inference Settings
            </h3>

            <div className="space-y-4 font-mono text-xs text-slate-300">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Confidence Threshold</span>
                  <span className="font-bold text-cyan-400">{confThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="0.9"
                  step="0.05"
                  disabled={!isAdmin}
                  value={confThreshold}
                  onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">IOU NMS Threshold</span>
                  <span className="font-bold text-cyan-400">{iouThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="0.9"
                  step="0.05"
                  disabled={!isAdmin}
                  value={iouThreshold}
                  onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Inference Width</label>
                  <input
                    type="number"
                    disabled={!isAdmin}
                    value={resWidth}
                    onChange={(e) => setResWidth(parseInt(e.target.value))}
                    className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Inference Height</label>
                  <input
                    type="number"
                    disabled={!isAdmin}
                    value={resHeight}
                    onChange={(e) => setResHeight(parseInt(e.target.value))}
                    className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="pt-4 space-y-3.5 border-t border-cyan-500/5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 uppercase">Hardware GPU (CUDA) Processing</span>
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={useGpu}
                    onChange={(e) => setUseGpu(e.target.checked)}
                    className="w-4 h-4 rounded border-cyan-500/20 bg-slate-900 outline-none text-cyan-500 cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400 uppercase">Enable Video Recording (CCTV Logs)</span>
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={enableRec}
                    onChange={(e) => setEnableRec(e.target.checked)}
                    className="w-4 h-4 rounded border-cyan-500/20 bg-slate-900 outline-none text-cyan-500 cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400 uppercase">Save JPEG snapshots of emergencies</span>
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={enableSnap}
                    onChange={(e) => setEnableSnap(e.target.checked)}
                    className="w-4 h-4 rounded border-cyan-500/20 bg-slate-900 outline-none text-cyan-500 cursor-pointer disabled:opacity-50"
                  />
                </div>
              </div>

            </div>
          </GlassCard>
        </div>

        {/* Notifications Column */}
        <div className="space-y-6">
          <GlassCard className="border-cyan-500/10">
            <h3 className="text-xs font-bold text-white uppercase tracking-widest font-mono mb-6 flex items-center gap-2 border-b border-cyan-500/5 pb-3">
              <Bell className="w-4.5 h-4.5 text-cyan-400" />
              Emergency Broadcast Endpoints
            </h3>

            <div className="space-y-4 font-mono text-xs text-slate-300">
              <div>
                <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Telegram Bot Token</label>
                <input
                  type="password"
                  disabled={!isAdmin}
                  value={telegramToken}
                  onChange={(e) => setTelegramToken(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none placeholder-slate-800 disabled:opacity-50"
                  placeholder="e.g. 123456789:ABCdefGhI..."
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Telegram Chat ID</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none placeholder-slate-800 disabled:opacity-50"
                  placeholder="e.g. -100123456789"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Active JSON Webhook URL</label>
                <input
                  type="url"
                  disabled={!isAdmin}
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none placeholder-slate-800 disabled:opacity-50"
                  placeholder="e.g. https://api.corp.com/v1/alerts"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Safety Officer Email</label>
                <input
                  type="email"
                  disabled={!isAdmin}
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 rounded-lg py-2 px-3 text-white outline-none placeholder-slate-800 disabled:opacity-50"
                  placeholder="officer@corp-safety.com"
                />
              </div>
            </div>
          </GlassCard>

          {/* Action button (Only displayed/enabled for Admins) */}
          {isAdmin ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full btn-cyber btn-cyber-cyan text-sm py-2.5 flex items-center justify-center gap-2"
            >
              <Save className="w-4.5 h-4.5" />
              {saving ? 'SYNCHRONIZING CALIBRATIONS...' : 'SAVE SYSTEM CALIBRATION'}
            </button>
          ) : (
            <div className="p-3 bg-red-950/20 border border-red-900/30 rounded text-center font-mono text-[10px] text-red-400 uppercase tracking-widest">
              Security Notice: System configuration modifications restricted to Administrators.
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
