import { createContext } from 'react';

export interface MyApplicationsContextValue {
  jobIds: string[];
  internshipIds: string[];
  loading: boolean;
  hasAppliedJob: (id: string) => boolean;
  hasAppliedInternship: (id: string) => boolean;
  markJobApplied: (id: string) => void;
  markInternshipApplied: (id: string) => void;
  refresh: () => Promise<void>;
}

export const MyApplicationsContext =
  createContext<MyApplicationsContextValue | null>(null);
