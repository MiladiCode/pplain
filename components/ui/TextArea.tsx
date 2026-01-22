import React, { useEffect, useRef } from 'react';

interface TextAreaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  showCharCount?: boolean;
  autoResize?: boolean;
  rows?: number;
  disabled?: boolean;
  label?: string;
}

export function TextArea({
  value,
  onChange,
  placeholder,
  maxLength = 5000,
  showCharCount = true,
  autoResize = true,
  rows = 4,
  disabled = false,
  label,
  className = '',
  id,
  ...props
}: TextAreaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const generatedId = id || `textarea-${Math.random().toString(36).substr(2, 9)}`;

  useEffect(() => {
    if (autoResize && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight + 2}px`;
    }
  }, [value, autoResize]);

  const currentLength = value.length;
  const isApproachingLimit = currentLength > maxLength * 0.9;
  const isAtLimit = currentLength >= maxLength;

  const charCountColor = isAtLimit
    ? 'text-red-500'
    : isApproachingLimit
    ? 'text-accent-blue'
    : 'text-foreground-muted';

  const baseClasses = `
    bg-background-elevated text-foreground
    placeholder:text-foreground-muted
    border border-accent-blue/30
    p-4 rounded-lg font-mono w-full
    transition-all duration-200
    focus:outline-none focus:border-accent-blue
    focus:ring-2 focus:ring-accent-blue/30 focus:ring-offset-0
    focus:shadow-[0_0_15px_rgba(59,130,246,0.3)]
    disabled:opacity-50 disabled:cursor-not-allowed
  `.replace(/\s+/g, ' ').trim();

  const resizeClass = autoResize ? 'resize-none' : 'resize-y';

  return (
    <div className="relative">
      {label && (
        <label
          htmlFor={generatedId}
          className="sr-only"
        >
          {label}
        </label>
      )}
      <textarea
        ref={textareaRef}
        id={generatedId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={rows}
        disabled={disabled}
        aria-describedby={showCharCount ? `${generatedId}-char-count` : undefined}
        className={`${baseClasses} ${resizeClass} ${className}`}
        {...props}
      />
      {showCharCount && (
        <div
          id={`${generatedId}-char-count`}
          className={`absolute bottom-2 right-2 bg-background/80 backdrop-blur-sm px-2 py-1 rounded text-sm transition-colors duration-200 ${charCountColor}`}
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="sr-only">Character count: </span>
          {currentLength} / {maxLength}
        </div>
      )}
    </div>
  );
}

export default TextArea;
