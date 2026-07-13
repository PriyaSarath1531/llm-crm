import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchHcps } from './store/hcpSlice';
import DashboardHeader from './components/DashboardHeader';
import ChatInterface from './components/ChatInterface';
import StructuredForm from './components/StructuredForm';
import InteractionList from './components/InteractionList';
import { ShieldAlert } from 'lucide-react';

export default function App() {
  const dispatch = useDispatch();
  const { error: hcpError, loading: hcpLoading } = useSelector((state) => state.hcp);

  useEffect(() => {
    dispatch(fetchHcps());
  }, [dispatch]);

  return (
    <div className="app-container">
      {/* Header component */}
      <DashboardHeader />

      {hcpLoading && (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--color-primary)' }} className="glow-text">
          Initializing CRM directory...
        </div>
      )}

      {hcpError && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--color-danger)', borderRadius: 'var(--radius-sm)', padding: '16px', color: 'var(--color-danger)' }}>
          <ShieldAlert size={20} />
          <div>
            <strong>CRM Offline:</strong> Make sure the FastAPI Python backend is running on http://localhost:8000.
          </div>
        </div>
      )}

      {/* Main split grid */}
      <div className="dashboard-grid">
        
        {/* Left Side: AI Chat Assistant */}
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          <ChatInterface />
        </div>

        {/* Right Side: Form & Previous Logs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
          <StructuredForm />
          <InteractionList />
        </div>

      </div>
    </div>
  );
}
