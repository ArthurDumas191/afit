import React from 'react';

type ButtonVariant = 'outfit' | 'hair' | 'ink' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'outline',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    outfit: 'btn-outfit hover:opacity-90',
    hair: 'btn-hair hover:opacity-90',
    ink: 'bg-[#111111] text-white border-2 border-[#111111] hover:opacity-90',
    outline: 'bg-white text-[#111111] border border-[#E5E5E5] hover:border-[#111111]',
    ghost: 'bg-white text-[#525252] border border-transparent hover:text-[#111111] hover:border-[#E5E5E5]',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-xl',
    md: 'px-4 py-2.5 text-sm rounded-2xl',
    lg: 'px-5 py-3.5 text-base rounded-2xl',
  };

  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  );
}
