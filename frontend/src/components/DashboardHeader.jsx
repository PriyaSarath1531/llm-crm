import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { setSelectedHcp } from '../store/hcpSlice';
import { fetchRecentLogs, updateFormField } from '../store/interactionSlice';
import { User, Search, MapPin, Phone, Mail, Award, CheckSquare, Calendar } from 'lucide-react';

export default function DashboardHeader() {
  const dispatch = useDispatch();
  const { hcpList, selectedHcp } = useSelector((state) => state.hcp);
  const { recentLogs } = useSelector((state) => state.interaction);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (selectedHcp) {
      dispatch(fetchRecentLogs(selectedHcp.id));
      dispatch(updateFormField({ field: 'hcp_id', value: selectedHcp.id }));
    }
  }, [selectedHcp, dispatch]);

  const filteredHcps = hcpList.filter((hcp) =>
    hcp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    hcp.specialty.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelectHcp = (hcp) => {
    dispatch(setSelectedHcp(hcp));
    setSearchTerm('');
    setShowDropdown(false);
  };

  // Compute analytics metrics
  const activeFollowUps = recentLogs.reduce((acc, log) => {
    const pending = log.follow_ups.filter((f) => f.status === 'Pending').length;
    return acc + pending;
  }, 0);

  const lastChannel = recentLogs.length > 0 ? recentLogs[0].channel : 'N/A';
  const lastDate = recentLogs.length > 0 ? new Date(recentLogs[0].date).toLocaleDateString() : 'Never';

  return (
    <header className="glass-panel header-container" style={{ padding: '20px', animation: 'fadeInUp 0.4s ease-out' }}>
      <div className="header-top" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Branding & Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', position: 'relative' }}>
          <div className="logo" style={{ background: 'var(--gradient-clinical)', padding: '10px 14px', borderRadius: 'var(--radius-sm)', color: '#000', fontWeight: '800', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={20} />
            <span>AI-CRM</span>
          </div>
          
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', padding: '4px 8px' }}>
              <Search size={16} style={{ color: 'var(--text-secondary)', marginRight: '8px' }} />
              <input
                type="text"
                placeholder={selectedHcp ? `Active: ${selectedHcp.name}` : "Search HCP directory..."}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                style={{ background: 'transparent', border: 'none', padding: '6px', width: '220px', boxShadow: 'none' }}
              />
            </div>

            {showDropdown && filteredHcps.length > 0 && (
              <div className="dropdown-menu" style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-secondary)', border: '1px solid var(--border-glow)', borderRadius: 'var(--radius-sm)', marginTop: '8px', zIndex: 100, maxHeight: '200px', overflowY: 'auto', boxShadow: 'var(--shadow-md)' }}>
                {filteredHcps.map((hcp) => (
                  <div
                    key={hcp.id}
                    onClick={() => handleSelectHcp(hcp)}
                    className="dropdown-item"
                    style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background var(--transition-fast)' }}
                    onMouseEnter={(e) => (e.target.style.background = 'rgba(0, 242, 254, 0.08)')}
                    onMouseLeave={(e) => (e.target.style.background = 'transparent')}
                  >
                    <div style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '13px' }}>{hcp.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{hcp.specialty} • {hcp.clinic_name}</div>
                  </div>
                ))}
              </div>
            )}
            
            {showDropdown && (
              <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 90 }} onClick={() => setShowDropdown(false)} />
            )}
          </div>
        </div>

        {/* Analytics mini cards */}
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div className="mini-card" style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', padding: '10px 16px' }}>
            <Calendar size={18} style={{ color: 'var(--color-primary)' }} />
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Last Meeting</div>
              <div style={{ fontSize: '13px', fontWeight: '700' }}>{lastDate} <span style={{ color: 'var(--color-secondary)', fontWeight: 'normal', fontSize: '11px' }}>({lastChannel})</span></div>
            </div>
          </div>

          <div className="mini-card" style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', padding: '10px 16px' }}>
            <CheckSquare size={18} style={{ color: activeFollowUps > 0 ? 'var(--color-warning)' : 'var(--color-success)' }} />
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Follow-ups</div>
              <div style={{ fontSize: '13px', fontWeight: '700' }}>{activeFollowUps} Action Items</div>
            </div>
          </div>
        </div>
      </div>

      {/* Selected HCP Profile Details Bar */}
      {selectedHcp && (
        <div className="hcp-profile-bar" style={{ display: 'flex', alignItems: 'center', gap: '24px', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.05)', flexWrap: 'wrap', fontSize: '13px', color: 'var(--text-secondary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={16} style={{ color: 'var(--color-primary)' }} />
            <span style={{ color: 'var(--text-primary)', fontWeight: '600' }}>{selectedHcp.name}</span>
            <span style={{ fontSize: '11px', background: 'rgba(0, 242, 254, 0.1)', color: 'var(--color-primary)', padding: '2px 8px', borderRadius: '12px' }}>{selectedHcp.specialty}</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={14} />
            <span>{selectedHcp.clinic_name}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Mail size={14} />
            <span>{selectedHcp.email}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Phone size={14} />
            <span>{selectedHcp.phone}</span>
          </div>
        </div>
      )}
    </header>
  );
}
