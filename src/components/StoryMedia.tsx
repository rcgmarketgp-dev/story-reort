import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface StoryMediaProps {
  src?: string;
  alt: string;
  mediaType?: 'image' | 'video';
  className?: string;
  accentColor?: string;
}

export const StoryMedia: React.FC<StoryMediaProps> = ({
  src,
  alt,
  mediaType = 'image',
  className = '',
  accentColor = '#536DFF',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-4 text-center ${className}`}
        style={{
          background: `radial-gradient(circle at 25% 20%, ${accentColor}33, #141824 65%, #0B0D14 100%)`,
        }}
      >
        <ImageIcon className="w-6 h-6 text-[#9299AD] mb-2 opacity-80" strokeWidth={1.5} />
        <span className="text-xs text-[#9299AD] line-clamp-2 leading-relaxed">{alt}</span>
      </div>
    );
  }

  if (mediaType === 'video') {
    return (
      <video
        src={src}
        className={`w-full h-full object-cover ${className}`}
        muted
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
