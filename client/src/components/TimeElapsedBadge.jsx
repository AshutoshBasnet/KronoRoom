import React, { useState, useEffect } from 'react';
import { formatDistanceToNow, isValid } from 'date-fns';

export const TimeElapsedBadge = ({ timestamp, prefix = 'Created', className = '' }) => {
  const [elapsedText, setElapsedText] = useState('');

  useEffect(() => {
    const updateTime = () => {
      if (!timestamp) return;
      const date = new Date(timestamp);
      if (isValid(date)) {
        setElapsedText(`${prefix} ${formatDistanceToNow(date, { addSuffix: true })}`);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, [timestamp, prefix]);

  if (!timestamp || !elapsedText) return null;

  return (
    <span
      className={`text-[11px] text-slate-500 ${className}`}
      title={new Date(timestamp).toLocaleString()}
    >
      {elapsedText}
    </span>
  );
};

export default TimeElapsedBadge;
