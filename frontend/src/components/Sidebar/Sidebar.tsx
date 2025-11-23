import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { reportsAPI } from '@/services/api';
import { useUIStore } from '@/stores/uiStore';
import './Sidebar.css';

export function Sidebar() {
  const navigate = useNavigate();
  const { id } = useParams();
  const currentReportId = parseInt(id || '0', 10);
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  
  const { data } = useQuery({
    queryKey: ['reports'],
    queryFn: () => reportsAPI.list({ page: 1, per_page: 100 }),
  });
  
  if (sidebarCollapsed) {
    return (
      <div className="sidebar sidebar-collapsed">
        <button className="sidebar-toggle collapsed" onClick={toggleSidebar} title="Expand sidebar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    );
  }
  
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h3>Reports</h3>
        <button className="sidebar-toggle" onClick={toggleSidebar} title="Collapse sidebar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
      </div>
      
      <div className="sidebar-content">
        {data?.data.map((report) => (
          <div
            key={report.id}
            className={`sidebar-item ${report.id === currentReportId ? 'active' : ''}`}
            onClick={() => navigate(`/reports/${report.id}`)}
          >
            <span className="sidebar-item-name">{report.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

