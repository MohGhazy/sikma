import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  sizeClass?: string;
  shapeClass?: string;
  bgClass?: string;
  textClass?: string;
}

function getInitials(name: string): string {
  const clean = name.replace(/^(Dr\.|Ir\.|Prof\.)\s*/i, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  sizeClass = 'w-10 h-10',
  shapeClass = 'rounded-full',
  bgClass = 'bg-primary-container',
  textClass = 'text-primary',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`${sizeClass} ${shapeClass} ${bgClass} ${textClass} flex items-center justify-center font-label text-label-md shrink-0 border border-outline select-none`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Foto ${name}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${shapeClass} object-cover border border-outline shrink-0`}
    />
  );
};
