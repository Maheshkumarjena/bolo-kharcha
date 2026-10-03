import * as React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center rounded-xl font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]';
    
    const variants = {
      default: 'bg-brand-500 text-slate-950 hover:bg-brand-600 font-semibold shadow-lg shadow-brand-500/20',
      destructive: 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/20',
      outline: 'border border-slate-700 bg-slate-900/50 hover:bg-slate-800 text-slate-200',
      secondary: 'bg-slate-800 text-slate-100 hover:bg-slate-700',
      ghost: 'hover:bg-slate-800 hover:text-slate-100 text-slate-300',
      link: 'text-brand-500 underline-offset-4 hover:underline',
    };

    const sizes = {
      default: 'h-11 px-5 py-2.5 text-sm',
      sm: 'h-9 rounded-lg px-3 text-xs',
      lg: 'h-13 rounded-2xl px-8 text-base',
      icon: 'h-11 w-11',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
