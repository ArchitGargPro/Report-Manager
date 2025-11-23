import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ColumnState {
  order: number;
  width?: number;
  hidden: boolean;
  pinned?: 'left' | 'right' | null;
}

interface UIState {
  // Column configurations per report
  columnStates: Record<number, Record<string, ColumnState>>; // reportId -> columnKey -> state
  
  // Sidebar state
  sidebarCollapsed: boolean;
  
  // Actions
  setColumnState: (reportId: number, columnKey: string, state: Partial<ColumnState>) => void;
  setColumnOrder: (reportId: number, columnKeys: string[]) => void;
  setColumnWidth: (reportId: number, columnKey: string, width: number) => void;
  setColumnHidden: (reportId: number, columnKey: string, hidden: boolean) => void;
  setColumnPinned: (reportId: number, columnKey: string, pinned: 'left' | 'right' | null) => void;
  resetColumnStates: (reportId: number) => void;
  
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      columnStates: {},
      sidebarCollapsed: false,
      
      setColumnState: (reportId, columnKey, state) => {
        set((prev) => ({
          columnStates: {
            ...prev.columnStates,
            [reportId]: {
              ...prev.columnStates[reportId],
              [columnKey]: {
                ...prev.columnStates[reportId]?.[columnKey],
                ...state,
              },
            },
          },
        }));
      },
      
      setColumnOrder: (reportId, columnKeys) => {
        set((prev) => {
          const newStates = { ...prev.columnStates[reportId] };
          columnKeys.forEach((key, index) => {
            newStates[key] = {
              ...newStates[key],
              order: index,
            };
          });
          return {
            columnStates: {
              ...prev.columnStates,
              [reportId]: newStates,
            },
          };
        });
      },
      
      setColumnWidth: (reportId, columnKey, width) => {
        get().setColumnState(reportId, columnKey, { width });
      },
      
      setColumnHidden: (reportId, columnKey, hidden) => {
        get().setColumnState(reportId, columnKey, { hidden });
      },
      
      setColumnPinned: (reportId, columnKey, pinned) => {
        get().setColumnState(reportId, columnKey, { pinned });
      },
      
      resetColumnStates: (reportId) => {
        set((prev) => {
          const newStates = { ...prev.columnStates };
          delete newStates[reportId];
          return { columnStates: newStates };
        });
      },
      
      setSidebarCollapsed: (collapsed) => {
        set({ sidebarCollapsed: collapsed });
      },
      
      toggleSidebar: () => {
        set((prev) => ({ sidebarCollapsed: !prev.sidebarCollapsed }));
      },
    }),
    {
      name: 'ggpanel-ui-storage',
    }
  )
);

