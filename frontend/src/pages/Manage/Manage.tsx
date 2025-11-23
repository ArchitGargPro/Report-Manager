import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, adminAPI } from '@/services/api';
import { Modal } from '@/components/Modal/Modal';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { ManageReportDialog } from '@/pages/ManageReportDialog/ManageReportDialog';
import { format } from 'date-fns';
import './Manage.css';

export function Manage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [showColumnDialog, setShowColumnDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  
  const { data: reportsData, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: () => reportsAPI.list({ page: 1, per_page: 100 }),
  });
  
  const deleteMutation = useMutation({
    mutationFn: (id: number) => reportsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setSelectedReportId(null);
      setShowDeleteConfirm(false);
    },
  });
  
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
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFile(file);
      uploadMutation.mutate(file);
    }
  };
  
  const handleDelete = () => {
    if (selectedReportId) {
      deleteMutation.mutate(selectedReportId);
    }
  };
  
  const selectedReport = reportsData?.data.find(r => r.id === selectedReportId);
  
  if (isLoading) {
    return (
      <div className="manage-loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }
  
  return (
    <div className="manage-container">
      <div className="manage-header">
        <h2>Manage Reports</h2>
        <div className="manage-actions">
          <label className="btn btn-primary">
            <input
              type="file"
              accept=".jsonl,.json"
              style={{ display: 'none' }}
              onChange={handleFileSelect}
            />
            Bulk Upload
          </label>
        </div>
      </div>
      
      {!reportsData || reportsData.data.length === 0 ? (
        <EmptyState
          title="No reports yet"
          description="Upload a JSONL file to create your first report."
          icon="📁"
        />
      ) : (
        <div className="manage-content">
          <div className="reports-list">
            {reportsData.data.map((report) => (
              <div
                key={report.id}
                className={`report-list-item ${selectedReportId === report.id ? 'active' : ''}`}
                onClick={() => setSelectedReportId(report.id)}
              >
                <h3>{report.name}</h3>
                <p className="text-xs text-muted">
                  Created {format(new Date(report.created_at), 'MMM d, yyyy')}
                </p>
              </div>
            ))}
          </div>
          
          {selectedReport && (
            <div className="report-details">
              <h3>{selectedReport.name}</h3>
              {selectedReport.description && (
                <p className="text-muted">{selectedReport.description}</p>
              )}
              
              <div className="report-actions">
                <button
                  className="btn btn-primary"
                  onClick={() => navigate(`/reports/${selectedReportId}`)}
                >
                  View Report
                </button>
                <button
                  className="btn"
                  onClick={() => setShowColumnDialog(true)}
                >
                  Manage Columns
                </button>
                <button
                  className="btn"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  Delete Report
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      
      {showColumnDialog && selectedReportId && (
        <ManageReportDialog
          reportId={selectedReportId}
          onClose={() => setShowColumnDialog(false)}
        />
      )}
      
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Delete Report"
        footer={
          <>
            <button className="btn" onClick={() => setShowDeleteConfirm(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleDelete}
              style={{ background: 'var(--color-error)' }}
            >
              Delete
            </button>
          </>
        }
      >
        <p>Are you sure you want to delete this report? This action cannot be undone.</p>
      </Modal>
    </div>
  );
}

