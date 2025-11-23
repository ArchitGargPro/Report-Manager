import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MDViewer } from '@/components/MDViewer/MDViewer';
import './About.css';

export function About() {
  const { data: aboutContent, isLoading } = useQuery({
    queryKey: ['about-content'],
    queryFn: async () => {
      const response = await fetch('/ABOUT.md');
      if (!response.ok) {
        // Fallback content if file not found
        return '# About\n\nContent not available.';
      }
      return response.text();
    },
    staleTime: Infinity, // Cache forever since it's a static file
  });
  
  if (isLoading) {
    return (
      <div className="about-container">
        <div className="about-loading">
          <div className="spinner"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="about-container">
      <div className="about-content">
        <MDViewer content={aboutContent || '# About\n\nContent not available.'} />
      </div>
    </div>
  );
}

