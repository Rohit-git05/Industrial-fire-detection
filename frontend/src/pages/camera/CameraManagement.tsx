import React, { useEffect, useState } from 'react';
import { Plus, Trash, Edit, Save, Video, Terminal, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { GlassCard } from '../../components/GlassCard';
import { useAuth } from '../../context/AuthContext';

interface CameraItem {
  id: number;
  name: string;
  source_type: string;
  source_url: string;
  fps_limit: number;
  is_active: boolean;
}

export const CameraManagement: React.FC = () => {
  const [cameras, setCameras] = useState<CameraItem[]>([]);
  const [name, setName] = useState('');
  const [sourceType, setSourceType] = useState('webcam');
  const [sourceUrl, setSourceUrl] = useState('');
  const [fpsLimit, setFpsLimit] = useState(30);
  const [loading, setLoading] = useState(true);

  const { isAdmin } = useAuth();

  const fetchCameras = async () => {
    try {
      const res = await api.get('/api/cameras');
      setCameras(res.data);
    } catch (err) {
      console.error('Failed to load cameras:', err);
    }
  };

  useEffect(() => {
    fetchCameras().finally(() => {
      setLoading(false);
    });
  }, []);

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/cameras', {
        name,
        source_type: sourceType,
        source_url: sourceUrl,
        fps_limit: fpsLimit,
        is_active: true,
      });
      setName('');
      setSourceUrl('');
      setFpsLimit(30);
      fetchCameras();
    } catch (err) {
      console.error('Failed to create camera:', err);
      alert('Error: Could not save camera parameters.');
    }
  };

  const handleDeleteCamera = async (id: number) => {
    if (!window.confirm('Confirm deletion of this surveillance stream?')) return;
    try {
      await api.delete(`/api/cameras/${id}`);
      fetchCameras();
    } catch (err) {
      console.error('Failed to delete camera:', err);
      alert('Error: Deletion failed. Security clearance insufficient.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
        <span className="font-mono text-xs text-cyan-500 uppercase tracking-widest">LOADING CAMERA DATABASE...</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Add Camera Form Layout */}
      <div className="lg:col-span-1">
        <GlassCard className="border-cyan-500/10">
          <h2 className="text-sm font-bold text-white uppercase tracking-widest mb-6 font-mono flex items-center gap-2">
            <Plus className="w-4 h-4 text-cyan-400" />
            Ingest New Camera
          </h2>

          <form onSubmit={handleAddCamera} className="space-y-4">
            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                Camera Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_8px_rgba(6,182,212,0.15)] rounded-lg py-2 px-3 text-sm font-mono text-white placeholder-slate-600 outline-none transition-all duration-300"
                placeholder="Warehouse Area 4"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                Source Type
              </label>
              <select
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value);
                  if (e.target.value === 'webcam') setSourceUrl('0');
                  else if (e.target.value === 'video') setSourceUrl('mock');
                  else setSourceUrl('');
                }}
                className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_8px_rgba(6,182,212,0.15)] rounded-lg py-2 px-3 text-sm font-mono text-white outline-none transition-all duration-300"
              >
                <option value="webcam">USB Webcam</option>
                <option value="ip">IP Camera (HTTP)</option>
                <option value="rtsp">RTSP Stream</option>
                <option value="video">MP4 Loop File / Simulated</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                Source URL / Index
              </label>
              <input
                type="text"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_8px_rgba(6,182,212,0.15)] rounded-lg py-2 px-3 text-sm font-mono text-white placeholder-slate-600 outline-none transition-all duration-300"
                placeholder="e.g. 0, mock, or rtsp://..."
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                Framerate limit (FPS)
              </label>
              <input
                type="number"
                min="5"
                max="60"
                required
                value={fpsLimit}
                onChange={(e) => setFpsLimit(parseInt(e.target.value))}
                className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_8px_rgba(6,182,212,0.15)] rounded-lg py-2 px-3 text-sm font-mono text-white outline-none transition-all duration-300"
              />
            </div>

            <button
              type="submit"
              className="w-full btn-cyber btn-cyber-cyan text-[10px] py-2 mt-4"
            >
              INITIALIZE INGESTION
            </button>
          </form>
        </GlassCard>
      </div>

      {/* Cameras Grid Table */}
      <div className="lg:col-span-2">
        <GlassCard className="border-cyan-500/10">
          <h2 className="text-sm font-bold text-white uppercase tracking-widest mb-6 font-mono flex items-center gap-2">
            <Video className="w-4 h-4 text-cyan-400" />
            Configured Cameras ({cameras.length})
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-cyan-500/10 text-slate-500 uppercase tracking-wider">
                  <th className="pb-3 font-semibold">ID</th>
                  <th className="pb-3 font-semibold">Name</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">Source URL</th>
                  <th className="pb-3 font-semibold">FPS</th>
                  {isAdmin && <th className="pb-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-cyan-500/5 text-slate-300">
                {cameras.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500 uppercase">
                      No cameras configured
                    </td>
                  </tr>
                ) : (
                  cameras.map((cam) => (
                    <tr key={cam.id} className="hover:bg-slate-900/20 transition-all">
                      <td className="py-3.5">{cam.id}</td>
                      <td className="py-3.5 font-bold text-white">{cam.name}</td>
                      <td className="py-3.5">
                        <span className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                          {cam.source_type}
                        </span>
                      </td>
                      <td className="py-3.5 max-w-[200px] truncate" title={cam.source_url}>
                        {cam.source_url}
                      </td>
                      <td className="py-3.5">{cam.fps_limit}</td>
                      {isAdmin && (
                        <td className="py-3.5 text-right">
                          <button
                            onClick={() => handleDeleteCamera(cam.id)}
                            className="p-1.5 rounded bg-red-950/20 hover:bg-red-500/20 border border-red-900/30 hover:border-red-500/40 text-red-400 hover:text-red-300 transition-all duration-300"
                            title="Delete stream"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
