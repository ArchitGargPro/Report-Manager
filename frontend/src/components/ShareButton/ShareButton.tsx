import React, { useState } from 'react';
import { copyToClipboard } from '@/utils/urlState';
import './ShareButton.css';

interface ShareButtonProps {
  url?: string;
  className?: string;
}

export function ShareButton({ url, className = '' }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  
  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareURL = url || window.location.href;
    const success = await copyToClipboard(shareURL);
    
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  return (
    <button
      className={`btn btn-sm share-button ${className}`}
      onClick={handleShare}
      title="Share this view"
    >
      {copied ? (
        <>
          <span>✓</span>
          <span>Copied!</span>
        </>
      ) : (
        <>
          <span>🔗</span>
          <span>Share</span>
        </>
      )}
    </button>
  );
}

