import { useState } from 'react';
import { Sprout } from 'lucide-react';

interface CropVisualProps {
  imageUrl: string | null;
  name: string;
  category: string;
  className?: string;
}

const CATEGORY_TINT: Record<string, string> = {
  'Cereal Grain': 'bg-[#e7efe7] text-[#1b5e3a]',
  'Coarse Cereal': 'bg-[#f0ece3] text-[#6f5a3e]',
  'Pulse / Legume': 'bg-[#e5eee8] text-[#225943]',
  'Pulse / Oilseed': 'bg-[#e7efe7] text-[#1d5837]',
  'Oilseed': 'bg-[#f2ede0] text-[#7a5d22]',
  'Oilseed / Legume': 'bg-[#edece2] text-[#555e2e]',
  'Fiber Crop': 'bg-[#ebf0ec] text-[#355444]',
  'Cash Crop': 'bg-[#e4efe9] text-[#1b5e3a]',
  'Vegetable / Tuber': 'bg-[#efeae2] text-[#6c5234]',
  'Horticulture / Vegetable': 'bg-[#eaf0e6] text-[#2c5c34]',
};

export function CropVisual({ imageUrl, name, category, className = 'h-44 w-full' }: CropVisualProps) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <div className={`relative overflow-hidden bg-surface-muted ${className}`}>
        <img
          src={imageUrl}
          alt={`${name} crop field`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const tone = CATEGORY_TINT[category] || 'bg-surface-muted text-brand';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden p-6 ${tone} ${className}`}
      role="img"
      aria-label={`${name} botanical card`}
    >
      <Sprout className="h-9 w-9 opacity-80" strokeWidth={1.6} />
      <p className="mt-3 text-center font-display text-base font-semibold tracking-tight opacity-95">
        {name}
      </p>
      <p className="mt-1 text-center text-xs opacity-75">{category}</p>
    </div>
  );
}
