'use client';

import { Check, AlertCircle, X, AlertTriangle } from 'lucide-react';

export interface ConfidenceBadgeProps {
  confidence: number; // 0-1
  reason?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Confidence badge component
 * 
 * Displays a color-coded confidence score (0-1) with icon
 * Red: <50%, Yellow: 50-75%, Green: >75%
 */
export function ConfidenceBadge({
  confidence,
  reason,
  size = 'md',
}: ConfidenceBadgeProps) {
  const percent = Math.round(confidence * 100);
  
  // Determine color and icon based on confidence level
  const isLow = confidence < 0.5;
  const isMedium = confidence >= 0.5 && confidence < 0.75;
  const isHigh = confidence >= 0.75;

  const bgColor = isLow ? 'bg-red-100' : isMedium ? 'bg-yellow-100' : 'bg-green-100';
  const textColor = isLow ? 'text-red-700' : isMedium ? 'text-yellow-700' : 'text-green-700';
  const borderColor = isLow ? 'border-red-300' : isMedium ? 'border-yellow-300' : 'border-green-300';
  
  const sizeClasses = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-base gap-2',
  };

  const iconSize = {
    sm: 14,
    md: 16,
    lg: 18,
  };

  const Icon = isLow ? X : isMedium ? AlertCircle : Check;

  return (
    <div
      className={`inline-flex items-center rounded-full border ${bgColor} ${borderColor} ${sizeClasses[size]} ${textColor}`}
      title={reason || `${percent}% confident`}
    >
      <Icon size={iconSize[size]} className="flex-shrink-0" />
      <span className="font-medium">{percent}%</span>
    </div>
  );
}

/**
 * Confidence badge with tooltip (hover shows reason)
 */
export function ConfidenceBadgeWithTooltip({
  confidence,
  reason,
  size = 'md',
}: ConfidenceBadgeProps) {
  return (
    <div className="relative group inline-block">
      <ConfidenceBadge confidence={confidence} size={size} />
      {reason && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-900 text-white text-xs px-3 py-2 rounded-md whitespace-nowrap z-50">
          {reason}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  );
}

export interface DisputeBadgeProps {
  count: number;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Dispute warning badge
 * 
 * Shows when a price has been disputed by other users
 * Red badge with warning icon
 */
export function DisputeBadge({
  count,
  size = 'md',
}: DisputeBadgeProps) {
  const sizeClasses = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-base gap-2',
  };

  const iconSize = {
    sm: 14,
    md: 16,
    lg: 18,
  };

  return (
    <div
      className={`inline-flex items-center rounded-full border bg-red-100 border-red-300 ${sizeClasses[size]} text-red-700`}
      title={`${count} dispute${count !== 1 ? 's' : ''} reported`}
    >
      <AlertTriangle size={iconSize[size]} className="flex-shrink-0" />
      <span className="font-medium">{count}</span>
    </div>
  );
}
