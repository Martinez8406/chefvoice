
import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
}

const Logo: React.FC<LogoProps> = ({ className = '', size = 'md', showText = true }) => {
  const sizes = {
    sm: 'h-8',
    md: 'h-12',
    lg: 'h-24',
    xl: 'h-32'
  };

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <svg 
        viewBox="0 0 200 180" 
        className={`${sizes[size]} w-auto transition-all duration-500`}
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* WIDELEC - Lewa strona (V) */}
        <g transform="translate(65, 145) rotate(-20) translate(-25, -120)">
          {/* Uchwyt widelca */}
          <path d="M22 130 L28 130 L30 80 Q30 70 25 65 L20 80 Q20 70 22 130" opacity="0.8" />
          <rect x="23" y="125" width="4" height="40" rx="2" />
          
          {/* Głowica widelca */}
          <path d="M10 20 L13 20 L13 55 Q13 75 25 75 Q37 75 37 55 L37 20 L40 20 L40 55 Q40 85 25 85 Q10 85 10 55 Z" />
          {/* Zęby środkowe */}
          <rect x="19" y="20" width="3" height="35" rx="1.5" />
          <rect x="28" y="20" width="3" height="35" rx="1.5" />
        </g>
        
        {/* NÓŻ - Prawa strona (V) */}
        <g transform="translate(135, 145) rotate(20) translate(-20, -120)">
          {/* Ostrze noża szefa kuchni */}
          <path d="M15 15 Q45 15 45 95 L15 95 Z" />
          {/* Rękojeść noża */}
          <path d="M15 98 L40 98 L38 155 Q38 165 27 165 Q17 165 17 155 Z" className="text-slate-400" opacity="0.9" />
          {/* Nity na rękojeści */}
          <circle cx="27" cy="115" r="2" fill="white" />
          <circle cx="27" cy="135" r="2" fill="white" />
          <circle cx="27" cy="155" r="2" fill="white" />
        </g>
        
        {/* MIKROFON - Centrum */}
        <g transform="translate(100, 100)">
          {/* Korpus mikrofonu */}
          <rect x="-10" y="-25" width="20" height="35" rx="10" className="text-indigo-500" />
          {/* Siatka mikrofonu (linie) */}
          <line x1="-6" y1="-18" x2="6" y2="-18" stroke="white" strokeWidth="1.5" opacity="0.6" />
          <line x1="-6" y1="-10" x2="6" y2="-10" stroke="white" strokeWidth="1.5" opacity="0.6" />
          <line x1="-6" y1="-2" x2="6" y2="-2" stroke="white" strokeWidth="1.5" opacity="0.6" />
          
          {/* Uchwyt (pałąk) mikrofonu */}
          <path d="M-18 -5 Q-18 20 0 20 Q18 20 18 -5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="0" y1="20" x2="0" y2="35" stroke="currentColor" strokeWidth="4" />
          <line x1="-12" y1="35" x2="12" y2="35" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </g>
      </svg>
      
      {showText && (
        <span className={`
          font-black tracking-tighter italic mt-[-5px]
          ${size === 'sm' ? 'text-lg' : size === 'md' ? 'text-2xl' : 'text-5xl'}
        `}>
          <span className="text-white">Chef</span>
          <span className="text-indigo-500">Voice</span>
        </span>
      )}
    </div>
  );
};

export default Logo;
