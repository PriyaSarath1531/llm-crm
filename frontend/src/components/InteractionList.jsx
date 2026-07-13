import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { startEditInteraction } from '../store/interactionSlice';
import { Edit2, Calendar, FileText, CheckCircle2, ChevronRight, CornerDownRight } from 'lucide-react';

export default function InteractionList() {
  const dispatch = useDispatch();
  const { recentLogs, loading, editingInteractionId } = useSelector((state) => state.interaction);
  const { selectedHcp } = useSelector((state) => state.hcp);

  if (loading) {
    return (
      <div style={{ color: 'var(--text-secondary)', padding: '10px', fontSize: '13px' }}>
        Loading historical interactions...
      </div>
    );
  }

  const getSentimentEmoji = (sentiment) => {
    switch (sentiment) {
      case 'Positive': return '😊';
      case 'Negative': return '😟';
      default: return '😐';
    }
  };

  const getSentimentBorder = (sentiment) => {
    switch (sentiment) {
      case 'Positive': return 'rgba(16, 185, 129, 0.2)';
      case 'Negative': return 'rgba(239, 68, 68, 0.2)';
      default: return 'rgba(79, 172, 254, 0.2)';
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', animation: 'fadeInUp 0.4s ease-out' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '10px' }}>
        <Calendar size={18} style={{ color: 'var(--color-primary)' }} />
        <h3 style={{ fontSize: '14px', fontWeight: '700' }}>
          Interaction Logs for {selectedHcp ? selectedHcp.name : 'Selected HCP'}
        </h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '280px', overflowY: 'auto' }}>
        {recentLogs.map((log) => {
          const isEditing = editingInteractionId === log.id;
          return (
            <div
              key={log.id}
              style={{
                background: isEditing ? 'rgba(0, 242, 254, 0.05)' : 'rgba(255, 255, 255, 0.01)',
                border: '1px solid',
                borderColor: isEditing ? 'var(--color-primary)' : 'var(--border-glass)',
                padding: '14px',
                borderRadius: 'var(--radius-sm)',
                transition: 'all var(--transition-fast)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-primary)' }}>
                    {new Date(log.date).toLocaleDateString()} at {new Date(log.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span style={{ fontSize: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', color: 'var(--text-secondary)', padding: '2px 8px', borderRadius: '12px' }}>
                    {log.channel}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      background: getSentimentBorder(log.sentiment),
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span>{getSentimentEmoji(log.sentiment)}</span>
                    <span style={{ color: '#fff', fontSize: '10px', fontWeight: '600' }}>{log.sentiment}</span>
                  </span>
                </div>
                
                <button
                  onClick={() => dispatch(startEditInteraction(log))}
                  className="btn-secondary"
                  disabled={isEditing}
                  style={{ padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '4px' }}
                >
                  <Edit2 size={10} />
                  Edit Entry
                </button>
              </div>

              {log.summary && (
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '8px', fontStyle: 'italic', background: 'rgba(0,0,0,0.1)', padding: '8px', borderRadius: '4px', borderLeft: '3px solid var(--color-primary)' }}>
                  {log.summary}
                </div>
              )}

              {log.notes && (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  <strong>Notes:</strong> {log.notes}
                </div>
              )}

              {/* Follow-up tasks nested */}
              {log.follow_ups && log.follow_ups.length > 0 && (
                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Follow-ups scheduled:</div>
                  {log.follow_ups.map((fu, fIdx) => (
                    <div key={fIdx} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--text-secondary)', paddingLeft: '8px' }}>
                      <CornerDownRight size={12} style={{ color: 'var(--color-secondary)' }} />
                      <span style={{ textDecoration: fu.status === 'Completed' ? 'line-through' : 'none', color: fu.status === 'Completed' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                        {fu.action_item}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        (due {new Date(fu.due_date).toLocaleDateString()})
                      </span>
                      <span style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '4px', background: fu.status === 'Completed' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)', color: fu.status === 'Completed' ? 'var(--color-success)' : 'var(--color-warning)' }}>
                        {fu.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {recentLogs.length === 0 && (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', border: '1px dashed var(--border-glass)', borderRadius: 'var(--radius-sm)' }}>
            No previous interactions found for this HCP.
          </div>
        )}
      </div>
    </div>
  );
}
