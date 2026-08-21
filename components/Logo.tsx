import React from 'react';

type LogoVariant = 'full' | 'mark';

interface LogoProps {
  variant?: LogoVariant;
  className?: string;
  imgClassName?: string;
}

const Logo: React.FC<LogoProps> = ({
  variant = 'full',
  className = '',
  imgClassName = '',
}) => {
  const sizeClass =
    variant === 'mark'
      ? 'h-12 w-auto object-contain'
      : 'h-36 w-auto max-w-[320px] object-contain';

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <img
        src="/chefvoice-logo.png"
        alt="ChefVoice"
        className={`${sizeClass} ${imgClassName}`}
        draggable={false}
      />
    </div>
  );
};

export default Logo;
