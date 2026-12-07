import { useState } from 'react';
import { Layers } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
}

export function ProductImage({ src, alt, category, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#ECECE8] text-stone-500 p-6 text-center ${className}`}
      >
        <Layers className="w-7 h-7 stroke-[1.25] text-stone-400 mb-2" />
        <span className="text-xs tracking-wider uppercase text-stone-500">
          {category || 'Studio Object'}
        </span>
        <span className="text-sm font-medium text-stone-700 mt-1 line-clamp-2 max-w-[18ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
