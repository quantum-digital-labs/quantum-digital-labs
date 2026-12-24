import { useContext } from 'react';
import {
  MyApplicationsContext,
  type MyApplicationsContextValue,
} from './myApplicationsContext';

export function useMyApplications(): MyApplicationsContextValue {
  const context = useContext(MyApplicationsContext);
  if (!context) {
    throw new Error('useMyApplications must be used within MyApplicationsProvider');
  }
  return context;
}
