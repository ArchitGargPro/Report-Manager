import React from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import './MDViewer.css';

interface MDViewerProps {
  content: string;
  className?: string;
}

export function MDViewer({ content, className = '' }: MDViewerProps) {
  return (
    <div className={`md-viewer ${className}`}>
      <ReactMarkdown rehypePlugins={[rehypeSanitize]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

