import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  updateFormField,
  toggleTopic,
  addFollowUp,
  updateFollowUpField,
  removeFollowUp,
  submitInteraction,
  updateInteraction,
  cancelEdit,
  resetForm
} from '../store/interactionSlice';
import { Save, Plus, Trash2, Calendar, FileText, Heart, X, Sparkles } from 'lucide-react';

const TOPIC_OPTIONS = [
  'Product Efficacy',
  'Safety & Side Effects',
  'Pricing & Access',
  'Clinical Trials',
  'Sample Request',
  'General Update'
];

export default function StructuredForm() {
  const dispatch = useDispatch();
  const { selectedHcp } = useSelector((state) => state.hcp);
  const { formData, submitStatus, error, editingInteractionId } = useSelector((state) => state.interaction);

  const handleFieldChange = (field, value) => {
    dispatch(updateFormField({ field, value }));
  };

  const handleFollowUpChange = (index, field, value) => {
    dispatch(updateFollowUpField({ index, field, value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedHcp) {
      alert("Please select an HCP first.");
      return;
    }

    const payload = {
      ...formData,
      hcp_id: selectedHcp.id
    };

    if (editingInteractionId) {
      dispatch(updateInteraction({ interactionId: editingInteractionId, formData: payload }))
        .unwrap()
        .then(() => {
          alert("Interaction log updated successfully!");
        });
    } else {
      dispatch(submitInteraction(payload))
        .unwrap()
        .then(() => {
          alert("Interaction log saved successfully!");
        });
    }
  };

  const getSentimentColor = (sentiment) => {
    switch (sentiment) {
      case 'Positive': return 'var(--color-success)';
      case 'Negative': return 'var(--color-danger)';
      default: return 'var(--color-secondary)';
    }
  };

  return (
    <div className="glass-panel form-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', animation: 'fadeInUp 0.4s ease-out' }}>
      
      {/* Form Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-glass)', background: 'rgba(255,255,255,0.01)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={20} style={{ color: 'var(--color-primary)' }} />
          <h2 style={{ fontSize: '15px', fontWeight: '700' }}>
            {editingInteractionId ? 'Edit Interaction Entry' : 'Log Structured Interaction'}
          </h2>
        </div>
        {editingInteractionId && (
          <button onClick={() => dispatch(cancelEdit())} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: 'var(--radius-sm)', color: 'var(--color-danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            <X size={12} />
            Cancel Edit
          </button>
        )}
      </div>

      {/* Scrollable Form Body */}
      <form onSubmit={handleSubmit} style={{ flex: 1, padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Date and Channel row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <label><Calendar size={12} style={{ marginRight: '4px', display: 'inline' }} /> Date & Time</label>
            <input
              type="datetime-local"
              required
              value={formData.date}
              onChange={(e) => handleFieldChange('date', e.target.value)}
            />
          </div>

          <div>
            <label>Interaction Channel</label>
            <select
              value={formData.channel}
              onChange={(e) => handleFieldChange('channel', e.target.value)}
            >
              <option value="In-person">In-person Visit</option>
              <option value="Virtual">Virtual Meeting</option>
              <option value="Email">Email Thread</option>
              <option value="Phone">Phone Call</option>
            </select>
          </div>
        </div>

        {/* Discussion Topics Multi-selector */}
        <div>
          <label>Discussion Topics Tagged</label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
            {TOPIC_OPTIONS.map((topic) => {
              const isActive = formData.topics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => dispatch(toggleTopic(topic))}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '16px',
                    fontSize: '11px',
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                    background: isActive ? 'var(--gradient-clinical)' : 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid',
                    borderColor: isActive ? 'transparent' : 'var(--border-glass)',
                    color: isActive ? '#000' : 'var(--text-secondary)',
                    fontWeight: isActive ? '700' : 'normal',
                  }}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>

        {/* Raw transcript notes */}
        <div>
          <label>Raw Meeting Notes / Transcript</label>
          <textarea
            rows="3"
            placeholder="Type detailed meeting notes here or let the AI Chat extract them..."
            value={formData.notes}
            onChange={(e) => handleFieldChange('notes', e.target.value)}
            style={{ fontSize: '13px' }}
          />
        </div>

        {/* AI summary and sentiment box */}
        <div className="glass-panel" style={{ padding: '16px', background: 'rgba(0, 242, 254, 0.01)', borderColor: 'rgba(0, 242, 254, 0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} /> AI Extraction & Insights
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Sentiment:</span>
              <span style={{ fontWeight: '700', color: getSentimentColor(formData.sentiment) }}>
                {formData.sentiment}
              </span>
            </div>
          </div>

          <label style={{ fontSize: '11px', textTransform: 'none', fontWeight: 'normal', color: 'var(--text-muted)', marginBottom: '4px' }}>AI-Generated Summary</label>
          <textarea
            rows="2"
            placeholder="AI Summary will generate here..."
            value={formData.summary}
            onChange={(e) => handleFieldChange('summary', e.target.value)}
            style={{ background: 'rgba(0,0,0,0.2)', fontSize: '12.5px', borderStyle: 'dashed' }}
          />
        </div>

        {/* Follow-up action items list */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <label style={{ marginBottom: 0 }}>Follow-up Action Checklist</label>
            <button
              type="button"
              onClick={() => dispatch(addFollowUp())}
              className="btn-secondary"
              style={{ padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '4px' }}
            >
              <Plus size={12} /> Add Task
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {formData.follow_ups.map((item, index) => (
              <div key={index} style={{ display: 'flex', gap: '10px', alignItems: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-glass)', padding: '10px', borderRadius: 'var(--radius-sm)' }}>
                <input
                  type="text"
                  placeholder="e.g., Email dosing guide"
                  value={item.action_item}
                  required
                  onChange={(e) => handleFollowUpChange(index, 'action_item', e.target.value)}
                  style={{ flex: 2, padding: '6px 10px', fontSize: '12.5px' }}
                />
                
                <input
                  type="date"
                  value={item.due_date}
                  required
                  onChange={(e) => handleFollowUpChange(index, 'due_date', e.target.value)}
                  style={{ flex: 1.2, padding: '6px 10px', fontSize: '12.5px' }}
                />

                <select
                  value={item.status}
                  onChange={(e) => handleFollowUpChange(index, 'status', e.target.value)}
                  style={{ flex: 1, padding: '6px 10px', fontSize: '12.5px' }}
                >
                  <option value="Pending">Pending</option>
                  <option value="Completed">Completed</option>
                </select>

                <button
                  type="button"
                  onClick={() => dispatch(removeFollowUp(index))}
                  style={{ background: 'transparent', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', padding: '4px' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            
            {formData.follow_ups.length === 0 && (
              <div style={{ padding: '16px', border: '1px dashed var(--border-glass)', borderRadius: 'var(--radius-sm)', textCenter: 'center', color: 'var(--text-muted)', fontSize: '12.5px', textAlign: 'center' }}>
                No follow-up action items created.
              </div>
            )}
          </div>
        </div>

        {error && (
          <div style={{ color: 'var(--color-danger)', fontSize: '13px', background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.15)', padding: '10px', borderRadius: 'var(--radius-sm)' }}>
            Error: {error}
          </div>
        )}

        {/* Form Submit */}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitStatus === 'loading' || !selectedHcp}
          style={{ padding: '12px', fontSize: '15px', marginTop: '10px' }}
        >
          {submitStatus === 'loading' ? (
            <span>Saving log...</span>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
              <Save size={18} />
              {editingInteractionId ? 'Update Interaction Entry' : 'Log Interaction & Follow-ups'}
            </span>
          )}
        </button>
      </form>
    </div>
  );
}
