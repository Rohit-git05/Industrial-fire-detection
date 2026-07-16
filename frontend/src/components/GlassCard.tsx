import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: 'red' | 'orange' | 'cyan' | 'none';
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  glowColor = 'none',
  onClick,
}) => {
  const glowClasses = {
    red: 'border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.05)] hover:border-red-500/40 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] animate-pulse-glow-red',
    orange: 'border-orange-500/20 shadow-[0_0_15px_rgba(234,88,12,0.05)] hover:border-orange-500/40 hover:shadow-[0_0_20px_rgba(234,88,12,0.2)] animate-pulse-glow-orange',
    cyan: 'border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.05)] hover:border-cyan-500/40 hover:shadow-[0_0_20px_rgba(6,182,212,0.15)]',
    none: 'border-industrial-border shadow-[0_4px_30px_rgba(0,0,0,0.3)]',
  };

  const cursorClass = onClick ? 'cursor-pointer' : '';

  return (
    <div
      onClick={onClick}
      className={`glass-panel rounded-xl p-6 border transition-all duration-300 ${glowClasses[glowColor]} ${cursorClass} ${className}`}
    >
      {children}
    </div>
  );
};
