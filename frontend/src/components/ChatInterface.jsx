import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { sendMessageToAgent, addMessage, clearChat } from '../store/chatSlice';
import { MessageSquare, Send, RefreshCw, Sparkles, User, BrainCircuit } from 'lucide-react';

export default function ChatInterface() {
  const dispatch = useDispatch();
  const { messages, suggestions, loading } = useSelector((state) => state.chat);
  const { selectedHcp } = useSelector((state) => state.hcp);
  const { formData } = useSelector((state) => state.interaction);
  const [inputValue, setInputValue] = useState('');
  const chatEndRef = useRef(null);

  // Auto scroll to latest chat messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = (textToSend) => {
    const text = textToSend || inputValue;
    if (!text.trim() || loading) return;

    // 1. Add user message locally
    dispatch(addMessage({ role: 'user', content: text }));
    if (!textToSend) setInputValue('');

    // 2. Dispatch to LangGraph agent endpoint
    dispatch(
      sendMessageToAgent({
        message: text,
        chatHistory: messages,
        currentHcpId: selectedHcp ? selectedHcp.id : null,
        formData: formData,
      })
    );
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to clear current chat history?")) {
      dispatch(clearChat());
    }
  };

  return (
    <div className="glass-panel chat-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', animation: 'fadeInUp 0.4s ease-out' }}>
      
      {/* Panel Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-glass)', background: 'rgba(255,255,255,0.01)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <BrainCircuit size={20} style={{ color: 'var(--color-primary)' }} />
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: '700' }}>AI Sales Assistant</h2>
            <div style={{ fontSize: '11px', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--color-success)', display: 'inline-block' }}></span>
              Agent State: Listening
            </div>
          </div>
        </div>
        <button onClick={handleReset} className="btn-secondary" style={{ padding: '6px 10px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: 'var(--radius-sm)' }}>
          <RefreshCw size={12} />
          Reset Chat
        </button>
      </div>

      {/* Message History list */}
      <div className="messages-list" style={{ flex: 1, padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {messages.map((msg, index) => {
          const isAssistant = msg.role === 'assistant';
          return (
            <div
              key={index}
              style={{
                display: 'flex',
                gap: '12px',
                alignSelf: isAssistant ? 'flex-start' : 'flex-end',
                maxWidth: '85%',
                flexDirection: isAssistant ? 'row' : 'row-reverse',
              }}
            >
              {/* Avatar icon */}
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isAssistant ? 'var(--gradient-clinical)' : 'rgba(255, 255, 255, 0.08)',
                  color: isAssistant ? '#000' : 'var(--text-primary)',
                  flexShrink: 0,
                  boxShadow: isAssistant ? 'var(--shadow-glow)' : 'none',
                }}
              >
                {isAssistant ? <Sparkles size={14} /> : <User size={14} />}
              </div>

              {/* Message Bubble */}
              <div
                style={{
                  background: isAssistant ? 'rgba(15, 23, 42, 0.8)' : 'var(--gradient-purple)',
                  border: isAssistant ? '1px solid var(--border-glass)' : 'none',
                  borderRadius: isAssistant ? '0px 14px 14px 14px' : '14px 0px 14px 14px',
                  padding: '12px 16px',
                  color: isAssistant ? 'var(--text-primary)' : '#fff',
                  fontSize: '13.5px',
                  lineHeight: '1.5',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {/* AI Typing loading state indicator */}
        {loading && (
          <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-start' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--gradient-clinical)', color: '#000', flexShrink: 0 }}>
              <Sparkles size={14} className="spin" />
            </div>
            <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-glass)', borderRadius: '0px 14px 14px 14px', padding: '12px 16px', display: 'flex', gap: '4px', alignItems: 'center' }}>
              <span className="dot-blink" style={{ width: '6px', height: '6px', background: 'var(--color-primary)', borderRadius: '50%' }}></span>
              <span className="dot-blink" style={{ width: '6px', height: '6px', background: 'var(--color-primary)', borderRadius: '50%', animationDelay: '0.2s' }}></span>
              <span className="dot-blink" style={{ width: '6px', height: '6px', background: 'var(--color-primary)', borderRadius: '50%', animationDelay: '0.4s' }}></span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Suggested chips and Input row */}
      <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border-glass)', background: 'rgba(0,0,0,0.15)' }}>
        
        {/* Suggestion Chips */}
        {suggestions.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '10px', marginBottom: '8px', flexWrap: 'nowrap' }} className="no-scrollbar">
            {suggestions.map((sug, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(sug)}
                className="btn-secondary"
                style={{
                  padding: '6px 12px',
                  borderRadius: '16px',
                  fontSize: '11px',
                  whiteSpace: 'nowrap',
                  borderColor: 'rgba(0, 242, 254, 0.15)',
                  background: 'rgba(0, 242, 254, 0.02)',
                  color: 'var(--color-primary)',
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = 'rgba(0, 242, 254, 0.08)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'rgba(0, 242, 254, 0.02)';
                }}
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {/* Input Text Area and Send */}
        <div style={{ display: 'flex', gap: '8px', position: 'relative' }}>
          <textarea
            rows="2"
            placeholder="Type meeting notes (e.g., 'Met Dr. Sarah, shared samples, follow up next Tuesday') or ask queries..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyPress}
            style={{
              resize: 'none',
              paddingRight: '48px',
              background: 'rgba(15, 23, 42, 0.9)',
              border: '1px solid var(--border-glass)',
            }}
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={loading || !inputValue.trim()}
            className="btn btn-primary"
            style={{
              position: 'absolute',
              right: '8px',
              bottom: '8px',
              width: '36px',
              height: '36px',
              padding: 0,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      {/* Styled css animation keyframes for chat components */}
      <style>{`
        @keyframes blink {
          50% { opacity: 0.3; transform: scale(0.8); }
        }
        .dot-blink {
          animation: blink 1.2s infinite;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}
