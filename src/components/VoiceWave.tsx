import React from 'react';

interface VoiceWaveProps {
  isListening: boolean;
  className?: string;
}

export const VoiceWave: React.FC<VoiceWaveProps> = ({ isListening, className = '' }) => {
  const heights = Array.from({ length: 56 }, (_, i) => 18 + ((i * 37 + i * i * 11) % 75));

  return (
    <div className={`voice-wave ${isListening ? 'is-listening' : 'is-idle'} ${className}`} aria-hidden="true">
      {heights.map((height, i) => (
        <span
          key={i}
          className="voice-wave-bar"
          style={{
            height: `${height}%`,
            animationDelay: `${(i * 0.035).toFixed(3)}s`,
            animationDuration: `${0.8 + (i % 5) * 0.1}s`
          }}
        />
      ))}
    </div>
  );
};
