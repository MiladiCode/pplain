import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'default' | 'glow' | 'gradient';
  className?: string;
  animate?: boolean;
}

export function Card({
  children,
  variant = 'default',
  className = '',
  animate = false,
  ...props
}: CardProps) {
  const baseClasses = 'rounded-xl p-6 transition-all duration-300';

  const variantClasses = {
    default: 'bg-background-elevated border border-accent-blue/20 hover:border-accent-blue/40 hover:shadow-[0_0_20px_rgba(59,130,246,0.1)]',
    glow: 'bg-background-elevated border border-accent-blue/50 shadow-[0_0_15px_rgba(59,130,246,0.2)] hover:shadow-[0_0_25px_rgba(59,130,246,0.3)] hover:border-accent-blue/70',
    gradient: 'gradient-border hover:shadow-[0_0_30px_rgba(59,130,246,0.2)]',
  };

  const animateClasses = animate ? 'animate-slide-up opacity-0' : '';

  const classes = `${baseClasses} ${variantClasses[variant]} ${animateClasses} ${className}`;

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}

export default Card;
