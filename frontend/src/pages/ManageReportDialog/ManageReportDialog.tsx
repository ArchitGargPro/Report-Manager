import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { reportsAPI, columnsAPI, Column } from '@/services/api';
import { Modal } from '@/components/Modal/Modal';
import './ManageReportDialog.css';

interface ManageReportDialogProps {
  reportId: number;
  onClose: () => void;
}

export function ManageReportDialog({ reportId, onClose }: ManageReportDialogProps) {
  const queryClient = useQueryClient();
  const [columns, setColumns] = useState<Column[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [showAddColumnForm, setShowAddColumnForm] = useState(false);
  const [newColumn, setNewColumn] = useState<Partial<Column>>({
    label: '',
    key_path: '',
    type: 'string',
    format: '',
    order: columns.length + 1,
    hidden: false,
    filterable: true,
    single_value: true,
  });
  
  const { data: report, isLoading } = useQuery({
    queryKey: ['report', reportId],
    queryFn: () => reportsAPI.get(reportId),
  });
  
  // Initialize columns when report data loads
  React.useEffect(() => {
    if (report?.columns) {
      setColumns([...report.columns].sort((a, b) => a.order - b.order));
    }
  }, [report]);
  
  const updateMutation = useMutation({
    mutationFn: async (cols: Column[]) => {
      // Update each column
      for (const col of cols) {
        await columnsAPI.update(reportId, col.id, {
          label: col.label,
          type: col.type,
          format: col.format,
          order: col.order,
          hidden: col.hidden,
          filterable: col.filterable,
          single_value: col.single_value,
          width: col.width,
          pinned: col.pinned,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report', reportId] });
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
      setHasChanges(false);
      onClose();
    },
  });
  
  const deleteMutation = useMutation({
    mutationFn: (columnId: number) => columnsAPI.delete(reportId, columnId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report', reportId] });
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
    },
  });
  
  const createMutation = useMutation({
    mutationFn: (data: Partial<Column>) => columnsAPI.create(reportId, data),
    onSuccess: (newCol) => {
      const updatedColumns = [...columns, newCol].sort((a, b) => a.order - b.order);
      setColumns(updatedColumns);
      setShowAddColumnForm(false);
      const maxOrder = updatedColumns.length > 0 ? Math.max(...updatedColumns.map(c => c.order)) : 0;
      setNewColumn({
        label: '',
        key_path: '',
        type: 'string',
        format: '',
        order: maxOrder + 1,
        hidden: false,
        filterable: true,
        single_value: true,
      });
      queryClient.invalidateQueries({ queryKey: ['report', reportId] });
      queryClient.invalidateQueries({ queryKey: ['entries', reportId] });
    },
  });
  
  const handleColumnChange = (index: number, field: keyof Column, value: any) => {
    const updated = [...columns];
    updated[index] = { ...updated[index], [field]: value };
    setColumns(updated);
    setHasChanges(true);
  };
  
  const handleDelete = (index: number) => {
    const col = columns[index];
    if (confirm(`Delete column "${col.label}"?`)) {
      deleteMutation.mutate(col.id);
      const updated = columns.filter((_, i) => i !== index);
      setColumns(updated);
    }
  };
  
  const handleSave = () => {
    updateMutation.mutate(columns);
  };
  
  const handleAddColumn = () => {
    if (!newColumn.label || !newColumn.key_path) {
      alert('Please provide both label and key path');
      return;
    }
    const maxOrder = columns.length > 0 ? Math.max(...columns.map(c => c.order)) : 0;
    createMutation.mutate({
      ...newColumn,
      order: maxOrder + 1,
    });
  };
  
  if (isLoading) {
    return (
      <Modal isOpen={true} onClose={onClose} title="Manage Columns">
        <div className="manage-columns-loading">
          <div className="spinner"></div>
        </div>
      </Modal>
    );
  }
  
  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={<span className="manage-columns-title">Manage Columns - {report?.name}</span>}
      size="xl"
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!hasChanges || updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </>
      }
    >
      <div className="manage-columns-content">
        {columns.length === 0 && !showAddColumnForm ? (
          <div className="manage-columns-empty-state">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="7" height="7"></rect>
              <rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect>
              <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
            <h3>No columns configured</h3>
            <p>This report doesn't have any columns yet. Add your first column to start displaying data.</p>
            <button className="btn btn-primary btn-icon-text" onClick={() => setShowAddColumnForm(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Add Column
            </button>
          </div>
        ) : (
          <>
            <div className="manage-columns-header">
              <h4>Columns ({columns.length})</h4>
              <button 
                className="btn btn-primary btn-sm btn-icon-text" 
                onClick={() => setShowAddColumnForm(true)}
                disabled={showAddColumnForm}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Add Column
              </button>
            </div>
            
            {showAddColumnForm && (
              <div className="add-column-form">
                <h4>Add New Column</h4>
                <div className="add-column-fields">
                  <div className="form-group">
                    <label>Label *</label>
                    <input
                      type="text"
                      className="input"
                      value={newColumn.label}
                      onChange={(e) => setNewColumn({ ...newColumn, label: e.target.value })}
                      placeholder="e.g. Headline"
                    />
                  </div>
                  <div className="form-group">
                    <label>Key Path *</label>
                    <input
                      type="text"
                      className="input"
                      value={newColumn.key_path}
                      onChange={(e) => setNewColumn({ ...newColumn, key_path: e.target.value })}
                      placeholder="e.g. entry.values[attribute.name=headline].value"
                    />
                    <small className="text-muted">Dot notation path to the value in entry JSON</small>
                  </div>
                  <div className="form-group">
                    <label>Type</label>
                    <select
                      className="input"
                      value={newColumn.type}
                      onChange={(e) => setNewColumn({ ...newColumn, type: e.target.value as Column['type'] })}
                    >
                      <option value="string">String</option>
                      <option value="number">Number</option>
                      <option value="boolean">Boolean</option>
                      <option value="datetime">DateTime</option>
                      <option value="date">Date</option>
                      <option value="time">Time</option>
                      <option value="array">Array</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Format</label>
                    <input
                      type="text"
                      className="input"
                      value={newColumn.format || ''}
                      onChange={(e) => setNewColumn({ ...newColumn, format: e.target.value })}
                      placeholder={
                        newColumn.type === 'datetime' || newColumn.type === 'date' || newColumn.type === 'time'
                          ? 'e.g. dd/MM/yyyy HH:mm (default: dd/MM/yyyy HH:mm for datetime, dd/MM/yyyy for date, HH:mm for time)'
                          : newColumn.type === 'number'
                          ? 'e.g. currency, percent'
                          : newColumn.type === 'string'
                          ? 'e.g. uppercase, lowercase, capitalize'
                          : 'e.g. currency, percent, date_format'
                      }
                    />
                    {(newColumn.type === 'datetime' || newColumn.type === 'date' || newColumn.type === 'time') && (
                      <small className="text-muted">
                        Date format tokens: dd (day), MM (month), yyyy (year), HH (24h hour), mm (minutes)
                      </small>
                    )}
                  </div>
                  <div className="form-group-row">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newColumn.hidden || false}
                        onChange={(e) => setNewColumn({ ...newColumn, hidden: e.target.checked })}
                      />
                      Hidden
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newColumn.filterable || false}
                        onChange={(e) => setNewColumn({ ...newColumn, filterable: e.target.checked })}
                      />
                      Filterable
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newColumn.single_value || false}
                        onChange={(e) => setNewColumn({ ...newColumn, single_value: e.target.checked })}
                      />
                      Single Value
                    </label>
                  </div>
                  <div className="add-column-actions">
                    <button 
                      className="btn" 
                      onClick={() => {
                        setShowAddColumnForm(false);
                        const maxOrder = columns.length > 0 ? Math.max(...columns.map(c => c.order)) : 0;
                        setNewColumn({
                          label: '',
                          key_path: '',
                          type: 'string',
                          format: '',
                          order: maxOrder + 1,
                          hidden: false,
                          filterable: true,
                          single_value: true,
                        });
                      }}
                    >
                      Cancel
                    </button>
                    <button 
                      className="btn btn-primary" 
                      onClick={handleAddColumn}
                      disabled={createMutation.isPending || !newColumn.label || !newColumn.key_path}
                    >
                      {createMutation.isPending ? 'Adding...' : 'Add Column'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {columns.length > 0 && (
              <div className="manage-columns-table-wrapper">
                <table className="manage-columns-table">
                  <thead>
                    <tr>
                      <th>Label</th>
                      <th>Key Path</th>
                      <th>Type</th>
                      <th>Format</th>
                      <th>Order</th>
                      <th>Hidden</th>
                      <th>Filterable</th>
                      <th>Single Value</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {columns.map((col, index) => (
                      <tr key={col.id}>
                        <td>
                          <input
                            type="text"
                            className="input"
                            value={col.label}
                            onChange={(e) => handleColumnChange(index, 'label', e.target.value)}
                          />
                        </td>
                        <td>
                          <span className="text-xs text-muted">{col.key_path}</span>
                        </td>
                        <td>
                          <select
                            className="input"
                            value={col.type}
                            onChange={(e) => handleColumnChange(index, 'type', e.target.value)}
                          >
                            <option value="string">String</option>
                            <option value="number">Number</option>
                            <option value="boolean">Boolean</option>
                            <option value="datetime">DateTime</option>
                            <option value="date">Date</option>
                            <option value="time">Time</option>
                            <option value="array">Array</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="input"
                            value={col.format || ''}
                            onChange={(e) => handleColumnChange(index, 'format', e.target.value)}
                            placeholder={
                              col.type === 'datetime' || col.type === 'date' || col.type === 'time'
                                ? 'e.g. dd/MM/yyyy HH:mm'
                                : col.type === 'number'
                                ? 'e.g. currency, percent'
                                : col.type === 'string'
                                ? 'e.g. uppercase, lowercase'
                                : 'e.g. currency'
                            }
                            title={
                              col.type === 'datetime' || col.type === 'date' || col.type === 'time'
                                ? 'Date format: dd (day), MM (month), yyyy (year), HH (24h hour), mm (minutes). Default: dd/MM/yyyy HH:mm for datetime, dd/MM/yyyy for date, HH:mm for time'
                                : undefined
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="input"
                            value={col.order}
                            onChange={(e) => handleColumnChange(index, 'order', parseInt(e.target.value, 10))}
                            style={{ width: '60px' }}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={col.hidden}
                            onChange={(e) => handleColumnChange(index, 'hidden', e.target.checked)}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={col.filterable}
                            onChange={(e) => handleColumnChange(index, 'filterable', e.target.checked)}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={col.single_value}
                            onChange={(e) => handleColumnChange(index, 'single_value', e.target.checked)}
                          />
                        </td>
                        <td>
                          <button
                            className="btn-icon"
                            onClick={() => handleDelete(index)}
                            title="Delete column"
                          >
                            🗑️
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

