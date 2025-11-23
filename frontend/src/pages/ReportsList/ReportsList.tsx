import React, { useState, useRef, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, ReportListItem, entriesAPI, adminAPI } from '@/services/api';
import { ShareButton } from '@/components/ShareButton/ShareButton';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { Modal } from '@/components/Modal/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog/ConfirmDialog';
import { useAuthStore } from '@/stores/authStore';
import { format } from 'date-fns';
import './ReportsList.css';

type ViewMode = 'grid' | 'list';

export function ReportsList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'admin';
  
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newReportName, setNewReportName] = useState('');
  const [newReportDesc, setNewReportDesc] = useState('');
  const [editingReport, setEditingReport] = useState<ReportListItem | null>(null);
  const [deletingReport, setDeletingReport] = useState<ReportListItem | null>(null);
  const [editReportName, setEditReportName] = useState('');
  const [editReportDesc, setEditReportDesc] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  React.useEffect(() => {
    if (editingReport) {
      setEditReportName(editingReport.name);
      setEditReportDesc(editingReport.description || '');
    }
  }, [editingReport]);
  
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', page, search],
    queryFn: () => reportsAPI.list({ page, per_page: 20, search }),
    enabled: !!localStorage.getItem('access_token'), // Only fetch if token exists
    retry: 1,
    keepPreviousData: true,
  });
  
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const input = e.target;
    const selectionStart = input.selectionStart || 0;
    const selectionEnd = input.selectionEnd || 0;
    
    setSearch(value);
    
    // Maintain focus and cursor position after state update
    requestAnimationFrame(() => {
      if (searchInputRef.current && document.activeElement === input) {
        searchInputRef.current.focus();
        searchInputRef.current.setSelectionRange(selectionStart, selectionEnd);
      }
    });
  }, []);
  
  const uploadMutation = useMutation({
    mutationFn: (file: File) => adminAPI.bulkUpload(file),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setUploadFile(null);
      alert(`Upload successful!\nReports created: ${data.reports_created}\nEntries created: ${data.entries_created}`);
    },
    onError: (error: any) => {
      const errors = error.response?.data?.errors || ['Upload failed'];
      alert(`Upload failed:\n${errors.join('\n')}`);
    },
  });
  
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFile(file);
      uploadMutation.mutate(file);
    }
  }, [uploadMutation]);
  
  const createMutation = useMutation({
    mutationFn: () => reportsAPI.create({
      name: newReportName,
      description: newReportDesc,
      public: true,
    }),
    onSuccess: (newReport) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setShowCreateModal(false);
      setNewReportName('');
      setNewReportDesc('');
      navigate(`/reports/${newReport.id}`);
    },
  });
  
  const updateReportMutation = useMutation({
    mutationFn: ({ reportId, name, description }: { reportId: number; name: string; description?: string }) =>
      reportsAPI.update(reportId, { name, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setEditingReport(null);
      setEditReportName('');
      setEditReportDesc('');
    },
  });
  
  const deleteReportMutation = useMutation({
    mutationFn: (reportId: number) => reportsAPI.delete(reportId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setDeletingReport(null);
    },
  });
  
  const handleReportClick = (reportId: number) => {
    navigate(`/reports/${reportId}`);
  };
  
  const handleCreateReport = () => {
    if (newReportName.trim()) {
      createMutation.mutate();
    }
  };
  
  if (isLoading) {
    return (
      <div className="reports-list-loading">
        <div className="spinner"></div>
        <p>Loading reports...</p>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="reports-list-error">
        <p>Error loading reports</p>
      </div>
    );
  }
  
  if (!data || data.data.length === 0) {
    return (
      <EmptyState
        title="No reports found"
        description="There are no reports available yet."
        icon="📊"
      />
    );
  }
  
  return (
    <div className="reports-list-container" ref={containerRef}>
      <div className="reports-list-header">
        <h2>Reports</h2>
        <div className="reports-list-controls">
          <div className="search-input-wrapper">
            <input
              ref={searchInputRef}
              type="text"
              className="input search-input"
              placeholder="Search reports..."
              value={search}
              onChange={handleSearchChange}
            />
            {search && (
              <button
                className="search-clear-btn"
                onClick={() => {
                  setSearch('');
                  searchInputRef.current?.focus();
                }}
                type="button"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            )}
          </div>
          
          <div className="view-toggle">
            <button
              className={`btn btn-icon ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid view"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
              </svg>
            </button>
            <button
              className={`btn btn-icon ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List view"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="8" y1="6" x2="21" y2="6"></line>
                <line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line>
                <line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line>
                <line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
            </button>
          </div>
          
          {isAdmin && (
            <>
              <button className="btn btn-primary btn-icon-text" onClick={() => setShowCreateModal(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Create Report
              </button>
              <label className="btn btn-primary btn-icon-text">
                <input
                  type="file"
                  accept=".jsonl,.json"
                  style={{ display: 'none' }}
                  onChange={handleFileSelect}
                  disabled={uploadMutation.isPending}
                />
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                {uploadMutation.isPending ? 'Uploading...' : 'Bulk Upload'}
              </label>
            </>
          )}
        </div>
      </div>
      
      <div className={viewMode === 'grid' ? 'reports-grid' : 'reports-list-view'}>
        {data.data.map((report: ReportListItem) => (
          <div 
            key={report.id} 
            className="report-card"
            onClick={() => handleReportClick(report.id)}
          >
            <div className="report-card-content">
              <h3 className="report-card-title">{report.name}</h3>
              {report.description && (
                <p className="report-card-description">{report.description}</p>
              )}
              <div className="report-card-meta">
                <span className="text-xs text-muted">
                  Created {format(new Date(report.created_at), 'MMM d, yyyy')}
                </span>
                <span className="text-xs text-muted">
                  {report.entry_count} {report.entry_count === 1 ? 'entry' : 'entries'}
                </span>
              </div>
            </div>
            <div className="report-card-actions" onClick={(e) => e.stopPropagation()}>
              <ShareButton url={`${window.location.origin}/reports/${report.id}`} />
              {isAdmin && (
                <>
                  <button
                    className="btn btn-sm btn-icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingReport(report);
                    }}
                    title="Edit report"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                  </button>
                  <button
                    className="btn btn-sm btn-icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingReport(report);
                    }}
                    title="Delete report"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                    </svg>
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      
      {data.meta.total > data.meta.per_page && (
        <div className="reports-list-pagination">
          <button
            className="btn"
            onClick={() => setPage(p => p - 1)}
            disabled={page === 1}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.ceil(data.meta.total / data.meta.per_page)}
          </span>
          <button
            className="btn"
            onClick={() => setPage(p => p + 1)}
            disabled={page * data.meta.per_page >= data.meta.total}
          >
            Next
          </button>
        </div>
      )}
      
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Report"
        size="md"
        footer={
          <>
            <button className="btn" onClick={() => setShowCreateModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleCreateReport}
              disabled={!newReportName.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Report'}
            </button>
          </>
        }
      >
        <div className="create-report-form">
          <div className="form-group">
            <label htmlFor="report-name">Report Name *</label>
            <input
              id="report-name"
              type="text"
              className="input"
              value={newReportName}
              onChange={(e) => setNewReportName(e.target.value)}
              placeholder="Enter report name..."
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="report-desc">Description</label>
            <textarea
              id="report-desc"
              className="input"
              value={newReportDesc}
              onChange={(e) => setNewReportDesc(e.target.value)}
              placeholder="Enter description (optional)..."
              rows={3}
            />
          </div>
        </div>
      </Modal>
      
      {editingReport && (
        <Modal
          isOpen={!!editingReport}
          onClose={() => {
            setEditingReport(null);
            setEditReportName('');
            setEditReportDesc('');
          }}
          title="Edit Report"
          size="md"
          footer={
            <>
              <button 
                className="btn" 
                onClick={() => {
                  setEditingReport(null);
                  setEditReportName('');
                  setEditReportDesc('');
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  updateReportMutation.mutate({
                    reportId: editingReport.id,
                    name: editReportName,
                    description: editReportDesc,
                  });
                }}
                disabled={!editReportName.trim() || updateReportMutation.isPending}
              >
                {updateReportMutation.isPending ? 'Updating...' : 'Update Report'}
              </button>
            </>
          }
        >
          <div className="create-report-form">
            <div className="form-group">
              <label htmlFor="edit-report-name">Report Name *</label>
              <input
                id="edit-report-name"
                type="text"
                className="input"
                value={editReportName}
                onChange={(e) => setEditReportName(e.target.value)}
                placeholder="Enter report name..."
                autoFocus
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="edit-report-desc">Description</label>
              <textarea
                id="edit-report-desc"
                className="input"
                value={editReportDesc}
                onChange={(e) => setEditReportDesc(e.target.value)}
                placeholder="Enter description (optional)..."
                rows={3}
              />
            </div>
          </div>
        </Modal>
      )}
      
      {deletingReport && (
        <ConfirmDialog
          isOpen={!!deletingReport}
          onClose={() => setDeletingReport(null)}
          onConfirm={() => {
            deleteReportMutation.mutate(deletingReport.id);
          }}
          title="Delete Report"
          message={`Are you sure you want to delete "${deletingReport.name}"? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          variant="danger"
          isPending={deleteReportMutation.isPending}
        />
      )}
    </div>
  );
}

