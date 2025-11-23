import axios from 'axios';

const API_BASE_URL = '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    
    if (token) {
      // Ensure headers object exists
      if (!config.headers) {
        config.headers = {} as any;
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('ggpanel-auth-storage');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Types
export interface User {
  id: number;
  uid: string;
  name: string;
  role: string;
  created_at: string;
}

export interface Report {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  owner_id?: number;
  public: boolean;
  meta?: any;
  columns?: Column[];
}

export interface ReportListItem {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  preview_columns: string[];
  entry_count: number;
}

export interface Column {
  id: number;
  report_id: number;
  key_path: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'datetime' | 'date' | 'time' | 'array';
  format?: string;
  order: number;
  width?: number;
  pinned?: 'left' | 'right' | null;
  hidden: boolean;
  filterable: boolean;
  single_value: boolean;
  filter_ui?: {
    ops: string[];
    min?: number;
    max?: number;
    suggestions?: string[];
  };
}

export interface Entry {
  id: number;
  source_id: string;
  cell_value_map: Record<string, any>;
  entry_json: any;
}

export interface FilterParam {
  key: string;
  op: 'eq' | 'ne' | 'lt' | 'gt' | 'lte' | 'gte' | 'in' | 'contains';
  value: any;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

// Auth API
export const authAPI = {
  login: async (uid: string, password: string) => {
    const response = await api.post('/auth/login', { uid, password });
    return response.data;
  },
  
  register: async (uid: string, name: string, password: string, role: string = 'user') => {
    const response = await api.post('/auth/register', { uid, name, password, role });
    return response.data;
  },
};

// Reports API
export const reportsAPI = {
  list: async (params: {
    page?: number;
    per_page?: number;
    search?: string;
    sort?: string;
  }) => {
    const response = await api.get<PaginatedResponse<ReportListItem>>('/reports', { params });
    return response.data;
  },
  
  get: async (reportId: number) => {
    const response = await api.get<Report>(`/reports/${reportId}`);
    return response.data;
  },
  
  create: async (data: {
    name: string;
    description?: string;
    public?: boolean;
    meta?: any;
  }) => {
    const response = await api.post<Report>('/reports', data);
    return response.data;
  },
  
  update: async (reportId: number, data: Partial<Report>) => {
    const response = await api.put<Report>(`/reports/${reportId}`, data);
    return response.data;
  },
  
  delete: async (reportId: number) => {
    const response = await api.delete(`/reports/${reportId}`);
    return response.data;
  },
};

// Entries API
export const entriesAPI = {
  list: async (reportId: number, params: {
    page?: number;
    per_page?: number;
    sort?: string;
    filters?: FilterParam[];
    columns?: string[];
  }) => {
    const queryParams: any = {
      page: params.page,
      per_page: params.per_page,
      sort: params.sort,
    };
    
    if (params.filters && params.filters.length > 0) {
      queryParams.filters = JSON.stringify(params.filters);
    }
    
    if (params.columns && params.columns.length > 0) {
      queryParams.columns = params.columns.join(',');
    }
    
    const response = await api.get<PaginatedResponse<Entry>>(`/reports/${reportId}/entries`, {
      params: queryParams,
    });
    return response.data;
  },
  
  create: async (reportId: number, data: {
    source_id: string;
    entry_json: any;
  }) => {
    const response = await api.post(`/reports/${reportId}/entries`, data);
    return response.data;
  },
  
  update: async (reportId: number, entryId: number, data: {
    source_id: string;
    entry_json: any;
  }) => {
    const response = await api.put(`/reports/${reportId}/entries/${entryId}`, data);
    return response.data;
  },
  
  delete: async (reportId: number, entryId: number) => {
    const response = await api.delete(`/reports/${reportId}/entries/${entryId}`);
    return response.data;
  },
};

// Columns API
export const columnsAPI = {
  create: async (reportId: number, data: Partial<Column>) => {
    const response = await api.post<Column>(`/reports/${reportId}/columns`, data);
    return response.data;
  },
  
  update: async (reportId: number, columnId: number, data: Partial<Column>) => {
    const response = await api.put<Column>(`/reports/${reportId}/columns/${columnId}`, data);
    return response.data;
  },
  
  delete: async (reportId: number, columnId: number) => {
    const response = await api.delete(`/reports/${reportId}/columns/${columnId}`);
    return response.data;
  },
};

// Admin API
export const adminAPI = {
  bulkUpload: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post('/admin/bulk-upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};

export default api;

