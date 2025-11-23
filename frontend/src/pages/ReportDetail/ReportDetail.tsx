import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { reportsAPI, entriesAPI, entriesAPI as entriesApi } from '@/services/api';
import { SmartTable } from '@/components/Table/SmartTable';
import { ShareButton } from '@/components/ShareButton/ShareButton';
import { Sidebar } from '@/components/Sidebar/Sidebar';
import { AddEntryModal } from '@/components/Table/AddEntryModal';
import { ManageReportDialog } from '@/pages/ManageReportDialog/ManageReportDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog/ConfirmDialog';
import { Modal } from '@/components/Modal/Modal';
import { useAuthStore } from '@/stores/authStore';
import { parseTableState, serializeTableState, TableURLState, generateShareURL } from '@/utils/urlState';
import './ReportDetail.css';

export function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const reportId = parseInt(id || '0', 10);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'admin';
  const [showAddEntryModal, setShowAddEntryModal] = useState(false);
  const [showManageColumnsModal, setShowManageColumnsModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<{ id: number; entry: any } | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<number | null>(null);
  const [editingReport, setEditingReport] = useState(false);
  const [deletingReport, setDeletingReport] = useState(false);
  const [editReportName, setEditReportName] = useState('');
  const [editReportDesc, setEditReportDesc] = useState('');
  
  // Parse initial state from URL
  const [tableState, setTableState] = useState<TableURLState>(() => {
    const parsed = parseTableState(searchParams);
    return {
      page: parsed.page || 1,
      per_page: parsed.per_page || 25,
      sort: parsed.sort,
      filters: parsed.filters || [],
      columns_order: parsed.columns_order,
      columns_widths: parsed.columns_widths,
      hidden_columns: parsed.hidden_columns,
      pinned_columns: parsed.pinned_columns,
      pinned_rows: parsed.pinned_rows,
    };
  });
  
  // Fetch report details
  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ['report', reportId],
    queryFn: () => reportsAPI.get(reportId),
    enabled: reportId > 0,
  });
  
  // Fetch entries
  const { data: entriesData, isLoading: entriesLoading } = useQuery({
    queryKey: ['entries', reportId, tableState.page, tableState.per_page, tableState.sort, tableState.filters],
    queryFn: () => entriesAPI.list(reportId, {
      page: tableState.page,
      per_page: tableState.per_page,
      sort: tableState.sort,
      filters: tableState.filters,
    }),
    enabled: reportId > 0,
  });
  
  const createEntryMutation = useMutation({
    mutationFn: ({ sourceId, entryJson }: { sourceId: string; entryJson: any }) =>
      entriesAPI.create(reportId, { source_id: sourceId, entry_json: entryJson }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
      setShowAddEntryModal(false);
    },
  });
  
  const updateEntryMutation = useMutation({
    mutationFn: ({ entryId, sourceId, entryJson }: { entryId: number; sourceId: string; entryJson: any }) =>
      entriesAPI.update(reportId, entryId, { source_id: sourceId, entry_json: entryJson }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
      setEditingEntry(null);
    },
  });
  
  const deleteEntryMutation = useMutation({
    mutationFn: (entryId: number) => entriesAPI.delete(reportId, entryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
      setDeletingEntry(null);
    },
  });
  
  const updateReportMutation = useMutation({
    mutationFn: ({ name, description }: { name: string; description?: string }) =>
      reportsAPI.update(reportId, { name, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report', reportId] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setEditingReport(false);
      setEditReportName('');
      setEditReportDesc('');
    },
  });
  
  const deleteReportMutation = useMutation({
    mutationFn: () => reportsAPI.delete(reportId),
    onSuccess: () => {
      navigate('/');
    },
  });
  
  React.useEffect(() => {
    if (report) {
      setEditReportName(report.name);
      setEditReportDesc(report.description || '');
    }
  }, [report]);
  
  // Update URL when table state changes
  const handleStateChange = (newState: Partial<TableURLState>) => {
    const updated = { ...tableState, ...newState };
    setTableState(updated);
    
    const params = serializeTableState(updated);
    setSearchParams(params);
  };
  
  const handleAddEntry = (sourceId: string, entryJson: any) => {
    createEntryMutation.mutate({ sourceId, entryJson });
  };
  
  const handleEditEntry = (entryId: number, entry: any) => {
    setEditingEntry({ id: entryId, entry });
  };
  
  const handleUpdateEntry = (sourceId: string, entryJson: any) => {
    if (editingEntry) {
      updateEntryMutation.mutate({ entryId: editingEntry.id, sourceId, entryJson });
    }
  };
  
  const handleDeleteEntry = (entryId: number) => {
    setDeletingEntry(entryId);
  };
  
  if (reportLoading) {
    return (
      <div className="report-detail-loading">
        <div className="spinner"></div>
        <p>Loading report...</p>
      </div>
    );
  }
  
  if (!report) {
    return (
      <div className="report-detail-error">
        <p>Report not found</p>
      </div>
    );
  }
  
  return (
    <div className="report-detail-layout">
      <Sidebar />
      
      <div className="report-detail-main">
        <div className="breadcrumb">
          <Link to="/" className="breadcrumb-link">Reports</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">{report.name}</span>
        </div>
        
        <div className="report-detail-header">
          <div className="report-detail-info">
            <h2>{report.name}</h2>
            {report.description && (
              <p className="text-muted">{report.description}</p>
            )}
          </div>
          <div className="report-detail-actions">
            <ShareButton url={generateShareURL(window.location.href.split('?')[0], tableState)} />
            {isAdmin && (
              <>
                <button 
                  className="btn btn-sm"
                  onClick={() => setEditingReport(true)}
                  title="Edit report"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                </button>
                <button 
                  className="btn btn-sm"
                  onClick={() => setDeletingReport(true)}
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
        
        <SmartTable
          reportId={reportId}
          columnsConfig={report.columns || []}
          entries={entriesData?.data || []}
          totalEntries={entriesData?.meta.total || 0}
          currentPage={tableState.page || 1}
          perPage={tableState.per_page || 25}
          loading={entriesLoading}
          urlState={tableState}
          onStateChange={handleStateChange}
          canAddEntry={isAdmin}
          onAddEntry={() => setShowAddEntryModal(true)}
          onManageColumns={isAdmin ? () => setShowManageColumnsModal(true) : undefined}
          canEditEntry={isAdmin}
          onEditEntry={handleEditEntry}
          onDeleteEntry={handleDeleteEntry}
        />
        
        <AddEntryModal
          isOpen={showAddEntryModal}
          onClose={() => setShowAddEntryModal(false)}
          onSubmit={handleAddEntry}
          isPending={createEntryMutation.isPending}
          columnsConfig={report?.columns || []}
        />
        
        {editingEntry && (
          <AddEntryModal
            isOpen={!!editingEntry}
            onClose={() => setEditingEntry(null)}
            onSubmit={handleUpdateEntry}
            isPending={updateEntryMutation.isPending}
            initialData={{
              sourceId: editingEntry.entry.source_id,
              entryJson: editingEntry.entry.entry_json,
            }}
            title="Edit Entry"
            columnsConfig={report?.columns || []}
          />
        )}
        
        {showManageColumnsModal && (
          <ManageReportDialog
            reportId={reportId}
            onClose={() => setShowManageColumnsModal(false)}
          />
        )}
        
        {editingReport && (
          <Modal
            isOpen={editingReport}
            onClose={() => {
              setEditingReport(false);
              setEditReportName(report.name);
              setEditReportDesc(report.description || '');
            }}
            title="Edit Report"
            size="md"
            footer={
              <>
                <button 
                  className="btn" 
                  onClick={() => {
                    setEditingReport(false);
                    setEditReportName(report.name);
                    setEditReportDesc(report.description || '');
                  }}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    updateReportMutation.mutate({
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
            isOpen={deletingReport}
            onClose={() => setDeletingReport(false)}
            onConfirm={() => {
              deleteReportMutation.mutate();
            }}
            title="Delete Report"
            message={`Are you sure you want to delete "${report.name}"? This action cannot be undone.`}
            confirmText="Delete"
            cancelText="Cancel"
            variant="danger"
            isPending={deleteReportMutation.isPending}
          />
        )}
        
        {deletingEntry && (
          <ConfirmDialog
            isOpen={!!deletingEntry}
            onClose={() => setDeletingEntry(null)}
            onConfirm={() => {
              deleteEntryMutation.mutate(deletingEntry);
            }}
            title="Delete Entry"
            message="Are you sure you want to delete this entry? This action cannot be undone."
            confirmText="Delete"
            cancelText="Cancel"
            variant="danger"
            isPending={deleteEntryMutation.isPending}
          />
        )}
      </div>
    </div>
  );
}

