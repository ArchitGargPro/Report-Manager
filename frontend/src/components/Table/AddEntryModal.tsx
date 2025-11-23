import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/Modal/Modal';
import { Column } from '@/services/api';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import './AddEntryModal.css';

interface AddEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (sourceId: string, entryJson: any) => void;
  isPending?: boolean;
  initialData?: {
    sourceId: string;
    entryJson: any;
  };
  title?: string;
  columnsConfig?: Column[];
}

export function AddEntryModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  isPending = false,
  initialData,
  title = 'Add New Entry',
  columnsConfig = []
}: AddEntryModalProps) {
  const [useJsonInput, setUseJsonInput] = useState(false);
  const [sourceId, setSourceId] = useState(initialData?.sourceId || '');
  const [jsonInput, setJsonInput] = useState(initialData ? JSON.stringify(initialData.entryJson, null, 2) : '{}');
  const [jsonError, setJsonError] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, any>>({});
  const [dateValues, setDateValues] = useState<Record<string, Date | null | Date[]>>({});
  
  useEffect(() => {
    if (initialData) {
      setSourceId(initialData.sourceId);
      setJsonInput(JSON.stringify(initialData.entryJson, null, 2));
      
      // Populate field values from initial data
      const values: Record<string, any> = {};
      const dates: Record<string, Date | null> = {};
      
      columnsConfig.forEach(col => {
        const value = resolveValue(initialData.entryJson, col.key_path);
        
        // Handle arrays when single_value is false
        if (!col.single_value && Array.isArray(value)) {
          if (col.type === 'datetime' || col.type === 'date' || col.type === 'time') {
            // Parse array of date strings
            const parsedDates = value.map((v: any) => {
              if (!v) return null;
              try {
                const date = typeof v === 'string' ? new Date(v) : v instanceof Date ? v : new Date(v);
                return !isNaN(date.getTime()) ? date : null;
              } catch {
                return null;
              }
            }).filter((d: Date | null): d is Date => d !== null);
            dates[col.key_path] = parsedDates.length > 0 ? parsedDates : [];
          } else {
            values[col.key_path] = value;
          }
        } else if ((col.type === 'datetime' || col.type === 'date' || col.type === 'time') && value) {
          try {
            // Parse ISO date string properly - handle full ISO with time
            let date: Date | null = null;
            if (typeof value === 'string') {
              // Handle ISO format: "2025-11-09T18:30:00+00:00" or "2025-11-09T18:30:00Z"
              // Parse as ISO string to preserve time information
              let parsed: Date;
              try {
                parsed = new Date(value);
                // Validate the parsed date
                if (!isNaN(parsed.getTime()) && parsed instanceof Date) {
                  dates[col.key_path] = parsed;
                } else {
                  dates[col.key_path] = null;
                }
              } catch (e) {
                dates[col.key_path] = null;
              }
            } else if (value instanceof Date) {
              if (!isNaN(value.getTime())) {
                dates[col.key_path] = value;
              } else {
                dates[col.key_path] = null;
              }
            } else {
              try {
                const parsed = new Date(value);
                if (!isNaN(parsed.getTime())) {
                  dates[col.key_path] = parsed;
                } else {
                  dates[col.key_path] = null;
                }
              } catch (e) {
                dates[col.key_path] = null;
              }
            }
          } catch (e) {
            dates[col.key_path] = null;
          }
        } else {
          values[col.key_path] = value !== null && value !== undefined ? value : '';
        }
      });
      
      setFieldValues(values);
      setDateValues(dates);
    } else {
      setSourceId('');
      setJsonInput('{}');
      setFieldValues({});
      setDateValues({});
    }
  }, [initialData, isOpen, columnsConfig]);
  
  // Resolve value from entry_json using path resolver utility
  const resolveValue = (obj: any, path: string): any => {
    if (!obj || !path) return null;
    
    // Handle EAV paths like "values[attribute.name=applicant].value"
    if (path.includes('[') && path.includes(']')) {
      const match = path.match(/^(.+?)\[([^\]]+)\](.+)?$/);
      if (match) {
        const [, basePath, filter, restPath] = match;
        let current = obj;
        
        // Navigate to base path
        if (basePath) {
          const baseParts = basePath.split('.');
          for (const part of baseParts) {
            if (current === null || current === undefined) return null;
            current = current[part];
          }
        }
        
        // Handle array filter
        if (Array.isArray(current)) {
          const filterMatch = filter.match(/^attribute\.name=(.+)$/);
          if (filterMatch) {
            const attrName = filterMatch[1];
            const found = current.find((item: any) => item.attribute?.name === attrName);
            if (found && restPath) {
              const restParts = restPath.replace(/^\./, '').split('.');
              let result = found;
              for (const part of restParts) {
                if (result === null || result === undefined) return null;
                result = result[part];
              }
              return result;
            }
            return found;
          }
        }
      }
    }
    
    // Handle simple dot notation paths
    const parts = path.split('.');
    let current = obj;
    for (const part of parts) {
      if (current === null || current === undefined) return null;
      if (Array.isArray(current)) {
        current = current[0]?.[part];
      } else {
        current = current[part];
      }
    }
    return current;
  };
  
  // Set nested value properly handling EAV paths
  const setNestedValue = (obj: any, path: string, value: any): any => {
    const result = JSON.parse(JSON.stringify(obj)); // Deep clone
    let current = result;
    
    // Handle EAV paths like "values[attribute.name=applicant].value"
    if (path.includes('[') && path.includes(']')) {
      const match = path.match(/^(.+?)\[([^\]]+)\](.+)?$/);
      if (match) {
        const [, basePath, filter, restPath] = match;
        
        // Navigate to base path
        if (basePath) {
          const baseParts = basePath.split('.');
          for (const part of baseParts) {
            if (!current[part] || typeof current[part] !== 'object') {
              current[part] = {};
            }
            current = current[part];
          }
        }
        
        // Handle array filter
        const filterMatch = filter.match(/^attribute\.name=(.+)$/);
        if (filterMatch && Array.isArray(current)) {
          const attrName = filterMatch[1];
          let found = current.find((item: any) => item.attribute?.name === attrName);
          
          if (!found) {
            found = { attribute: { name: attrName }, value: null };
            current.push(found);
          }
          
          if (restPath) {
            const restParts = restPath.replace(/^\./, '').split('.');
            let target = found;
            for (let i = 0; i < restParts.length - 1; i++) {
              const part = restParts[i];
              if (!target[part] || typeof target[part] !== 'object') {
                target[part] = {};
              }
              target = target[part];
            }
            target[restParts[restParts.length - 1]] = value;
          } else {
            found.value = value;
          }
          return result;
        }
      }
    }
    
    // Handle simple dot notation paths
    const parts = path.split('.');
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part] || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part];
    }
    
    current[parts[parts.length - 1]] = value;
    return result;
  };
  
  const handleFieldChange = (keyPath: string, value: any) => {
    setFieldValues(prev => ({ ...prev, [keyPath]: value }));
  };
  
  const handleDateChange = (keyPath: string, date: Date | null) => {
    setDateValues(prev => ({ ...prev, [keyPath]: date }));
  };
  
  const handleArrayItemAdd = (keyPath: string, column: Column) => {
    if (column.type === 'datetime' || column.type === 'date' || column.type === 'time') {
      setDateValues(prev => {
        const current = prev[keyPath] || [];
        const array = Array.isArray(current) ? current : [];
        return { ...prev, [keyPath]: [...array, null] };
      });
    } else {
      setFieldValues(prev => {
        const current = prev[keyPath] || [];
        const array = Array.isArray(current) ? current : [];
        const defaultValue = column.type === 'number' ? 0 : column.type === 'boolean' ? false : '';
        return { ...prev, [keyPath]: [...array, defaultValue] };
      });
    }
  };
  
  const handleArrayItemRemove = (keyPath: string, index: number) => {
    if (dateValues[keyPath] && Array.isArray(dateValues[keyPath])) {
      setDateValues(prev => {
        const array = prev[keyPath] as Date[];
        return { ...prev, [keyPath]: array.filter((_, i) => i !== index) };
      });
    } else {
      setFieldValues(prev => {
        const array = prev[keyPath];
        if (Array.isArray(array)) {
          return { ...prev, [keyPath]: array.filter((_, i) => i !== index) };
        }
        return prev;
      });
    }
  };
  
  const handleArrayItemChange = (keyPath: string, index: number, value: any) => {
    if (dateValues[keyPath] && Array.isArray(dateValues[keyPath])) {
      setDateValues(prev => {
        const array = [...(prev[keyPath] as Date[])];
        array[index] = value;
        return { ...prev, [keyPath]: array };
      });
    } else {
      setFieldValues(prev => {
        const array = prev[keyPath] || [];
        const newArray = Array.isArray(array) ? [...array] : [];
        newArray[index] = value;
        return { ...prev, [keyPath]: newArray };
      });
    }
  };
  
  // Convert date-fns format to react-datepicker format
  // react-datepicker format tokens: d, dd, M, MM, yyyy, H, HH, h, hh, m, mm, a, aa, A, AA
  // date-fns format tokens: d, dd, M, MM, yyyy, H, HH, h, hh, m, mm, a, aa, A, AA
  // They're compatible, but react-datepicker is case-sensitive
  const getDatePickerFormat = (format: string | undefined, type: string): string => {
    // For time type, always use time format only
    if (type === 'time') {
      return format && format.trim() ? format.trim() : 'HH:mm';
    }
    
    if (format && format.trim()) {
      // Use format as-is since tokens are compatible
      // But ensure proper case for react-datepicker
      return format.trim();
    }
    
    // Default formats based on type (react-datepicker format)
    // Use lowercase 'd' and 'M' for single digits, 'dd' and 'MM' for zero-padded
    if (type === 'date') {
      return 'dd/MM/yyyy';
    } else {
      return 'dd/MM/yyyy HH:mm';
    }
  };
  
  const getPlaceholderText = (type: string): string => {
    if (type === 'time') {
      return 'Select time';
    } else if (type === 'date') {
      return 'Select date';
    } else {
      return 'Select date and time';
    }
  };
  
  const buildEntryJson = (): any => {
    let entryJson: any = {};
    
    columnsConfig.forEach(col => {
      if (col.type === 'datetime' || col.type === 'date' || col.type === 'time') {
        const date = dateValues[col.key_path];
        if (date) {
          if (Array.isArray(date)) {
            // Handle array of dates
            const isoStrings = date
              .filter((d): d is Date => d !== null && d instanceof Date && !isNaN(d.getTime()))
              .map(d => d.toISOString());
            if (isoStrings.length > 0) {
              entryJson = setNestedValue(entryJson, col.key_path, isoStrings);
            }
          } else if (date instanceof Date && !isNaN(date.getTime())) {
            // Save date/time in ISO format (full ISO string)
            // This preserves both date and time information
            const isoString = date.toISOString();
            entryJson = setNestedValue(entryJson, col.key_path, isoString);
          }
        }
      } else {
        const value = fieldValues[col.key_path];
        if (value !== undefined && value !== null && value !== '') {
          // Handle arrays - filter out empty values
          if (Array.isArray(value)) {
            const filtered = value.filter(v => v !== null && v !== undefined && v !== '');
            if (filtered.length > 0) {
              entryJson = setNestedValue(entryJson, col.key_path, filtered);
            }
          } else {
            entryJson = setNestedValue(entryJson, col.key_path, value);
          }
        }
      }
    });
    
    return entryJson;
  };
  
  const handleSubmit = () => {
    try {
      let entryJson: any;
      
      if (useJsonInput) {
        entryJson = JSON.parse(jsonInput);
        if (!sourceId.trim()) {
          setJsonError('Source ID is required');
          return;
        }
      } else {
        entryJson = buildEntryJson();
        // Source ID will be generated on backend if not provided
      }
      
      onSubmit(sourceId || '', entryJson);
      
      if (!initialData) {
        setSourceId('');
        setJsonInput('{}');
        setFieldValues({});
        setDateValues({});
        setUseJsonInput(false);
      }
      setJsonError('');
    } catch (e) {
      setJsonError('Invalid JSON format');
    }
  };
  
  const handleJsonChange = (value: string) => {
    setJsonInput(value);
    setJsonError('');
  };
  
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={isPending || (useJsonInput && !sourceId.trim())}
          >
            {isPending ? (initialData ? 'Updating...' : 'Adding...') : (initialData ? 'Update Entry' : 'Add Entry')}
          </button>
        </>
      }
    >
      <div className="add-entry-form">
        <div className="form-toggle">
          <button
            className={`btn btn-sm ${useJsonInput ? '' : 'btn-primary'}`}
            onClick={() => setUseJsonInput(false)}
          >
            Form Fields
          </button>
          <span className="form-toggle-separator">OR</span>
          <button
            className={`btn btn-sm ${useJsonInput ? 'btn-primary' : ''}`}
            onClick={() => setUseJsonInput(true)}
          >
            JSON Input
          </button>
        </div>
        
        {useJsonInput ? (
          <>
            <div className="form-group">
              <label htmlFor="source-id">Source ID *</label>
              <input
                id="source-id"
                type="text"
                className="input"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                placeholder="e.g., entry-123"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="entry-json">Entry Data (JSON) *</label>
              <textarea
                id="entry-json"
                className="input json-editor"
                value={jsonInput}
                onChange={(e) => handleJsonChange(e.target.value)}
                placeholder='{"headline": "Example", "values": []}'
                rows={12}
              />
              {jsonError && (
                <span className="error-message">{jsonError}</span>
              )}
            </div>
          </>
        ) : (
          <>
            {columnsConfig.length === 0 ? (
              <p className="text-muted">No columns configured for this report. Use JSON input instead.</p>
            ) : (
              <>
                {columnsConfig.map((col) => {
                  const isArray = !col.single_value;
                  const currentValue = (col.type === 'datetime' || col.type === 'date' || col.type === 'time') 
                    ? dateValues[col.key_path] 
                    : fieldValues[col.key_path];
                  const arrayValue = isArray && Array.isArray(currentValue) ? currentValue : (isArray ? [] : null);
                  
                  return (
                    <div key={col.id} className="form-group">
                      <label htmlFor={`field-${col.id}`}>
                        {col.label} {
                          col.type === 'datetime' ? '(Date & Time)' :
                          col.type === 'date' ? '(Date)' :
                          col.type === 'time' ? '(Time)' : ''
                        }
                        {isArray && <span className="text-muted"> (Multiple values)</span>}
                      </label>
                      
                      {isArray ? (
                        <div className="array-input-container">
                          {arrayValue && arrayValue.length > 0 && arrayValue.map((item: any, index: number) => (
                            <div key={index} className="array-item-row">
                              {(col.type === 'datetime' || col.type === 'date' || col.type === 'time') ? (
                                <DatePicker
                                  selected={item || null}
                                  onChange={(date) => {
                                    if (date && date instanceof Date && !isNaN(date.getTime())) {
                                      handleArrayItemChange(col.key_path, index, date);
                                    } else {
                                      handleArrayItemChange(col.key_path, index, null);
                                    }
                                  }}
                                  dateFormat={getDatePickerFormat(col.format, col.type)}
                                  className="input"
                                  placeholderText={getPlaceholderText(col.type)}
                                  isClearable
                                  strictParsing={false}
                                  showPopperArrow={false}
                                  showTimeSelect={col.type === 'datetime' || col.type === 'time'}
                                  showTimeSelectOnly={col.type === 'time'}
                                  timeIntervals={15}
                                  timeFormat="HH:mm"
                                  timeCaption="Time"
                                />
                              ) : col.type === 'number' ? (
                                <input
                                  type="number"
                                  className="input"
                                  value={item || ''}
                                  onChange={(e) => handleArrayItemChange(col.key_path, index, e.target.value ? parseFloat(e.target.value) : '')}
                                  placeholder={`Enter ${col.label.toLowerCase()}`}
                                />
                              ) : col.type === 'boolean' ? (
                                <label className="checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={item || false}
                                    onChange={(e) => handleArrayItemChange(col.key_path, index, e.target.checked)}
                                  />
                                  <span>{col.label}</span>
                                </label>
                              ) : (
                                <input
                                  type="text"
                                  className="input"
                                  value={item || ''}
                                  onChange={(e) => handleArrayItemChange(col.key_path, index, e.target.value)}
                                  placeholder={`Enter ${col.label.toLowerCase()}`}
                                />
                              )}
                              <button
                                type="button"
                                className="btn-icon btn-sm"
                                onClick={() => handleArrayItemRemove(col.key_path, index)}
                                title="Remove"
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <line x1="18" y1="6" x2="6" y2="18"></line>
                                  <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleArrayItemAdd(col.key_path, col)}
                          >
                            + Add {col.label}
                          </button>
                        </div>
                      ) : (
                        <>
                          {(col.type === 'datetime' || col.type === 'date' || col.type === 'time') ? (
                            <DatePicker
                              id={`field-${col.id}`}
                              selected={dateValues[col.key_path] || null}
                              onChange={(date) => {
                                // Ensure date is valid before setting
                                if (date && date instanceof Date && !isNaN(date.getTime())) {
                                  handleDateChange(col.key_path, date);
                                } else {
                                  handleDateChange(col.key_path, null);
                                }
                              }}
                              dateFormat={getDatePickerFormat(col.format, col.type)}
                              className="input"
                              placeholderText={getPlaceholderText(col.type)}
                              isClearable
                              strictParsing={false}
                              showPopperArrow={false}
                              showTimeSelect={col.type === 'datetime' || col.type === 'time'}
                              showTimeSelectOnly={col.type === 'time'}
                              timeIntervals={15}
                              timeFormat="HH:mm"
                              timeCaption="Time"
                            />
                          ) : col.type === 'number' ? (
                            <input
                              id={`field-${col.id}`}
                              type="number"
                              className="input"
                              value={fieldValues[col.key_path] || ''}
                              onChange={(e) => handleFieldChange(col.key_path, e.target.value ? parseFloat(e.target.value) : '')}
                              placeholder={`Enter ${col.label.toLowerCase()}`}
                            />
                          ) : col.type === 'boolean' ? (
                            <label className="checkbox-label">
                              <input
                                type="checkbox"
                                checked={fieldValues[col.key_path] || false}
                                onChange={(e) => handleFieldChange(col.key_path, e.target.checked)}
                              />
                              <span>{col.label}</span>
                            </label>
                          ) : (
                            <input
                              id={`field-${col.id}`}
                              type="text"
                              className="input"
                              value={fieldValues[col.key_path] || ''}
                              onChange={(e) => handleFieldChange(col.key_path, e.target.value)}
                              placeholder={`Enter ${col.label.toLowerCase()}`}
                            />
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </>
        )}
        
        <div className="form-hint">
          <p className="text-sm text-muted">
            {useJsonInput 
              ? 'Enter the entry data as JSON. Include fields like headline, description, url, run_link_info, and values array.'
              : 'Fill in the fields above. Source ID will be auto-generated if left empty. All fields are optional.'}
          </p>
        </div>
      </div>
    </Modal>
  );
}
