import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  strongBorder?: boolean;
}

export function Card({ className = '', strongBorder = false, children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl bg-white p-5 ${
        strongBorder ? 'border-2 border-[#111111]' : 'border border-[#E5E5E5]'
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
