import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { updateFormFromAgent } from './interactionSlice';

const API_BASE = 'http://localhost:8000/api';

export const sendMessageToAgent = createAsyncThunk(
  'chat/sendMessageToAgent',
  async ({ message, chatHistory, currentHcpId, formData }, { dispatch, rejectWithValue }) => {
    try {
      // Map Redux chat history to match api structure
      const apiChatHistory = chatHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Sanitize form data to handle empty string fields that fail Pydantic validation
      const sanitizedFormData = formData ? {
        ...formData,
        hcp_id: formData.hcp_id === '' ? null : parseInt(formData.hcp_id, 10),
        follow_ups: (formData.follow_ups || []).map((f) => ({
          ...f,
          due_date: f.due_date === '' ? null : f.due_date,
        })),
      } : null;

      const payload = {
        message,
        chat_history: apiChatHistory,
        current_hcp_id: currentHcpId,
        form_data: sanitizedFormData,
      };

      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error('Agent connection error.');
      
      const data = await response.json();
      
      // Update form state if backend agent says it extracted fields
      if (data.form_data) {
        dispatch(updateFormFromAgent(data.form_data));
      }
      
      return {
        reply: data.response,
        suggestions: data.suggestions || [],
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messages: [
      {
        role: 'assistant',
        content: "Hi! I am your AI CRM Sales Assistant. Tell me about your HCP interaction (e.g. 'Met Dr. Sarah today and discussed safety and efficacy') and I'll fill in the log for you.",
      },
    ],
    suggestions: ['Search HCP "Sarah"', 'Show Dr. Sarah\'s history', 'Help me log a virtual meeting'],
    loading: false,
    error: null,
  },
  reducers: {
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    clearChat: (state) => {
      state.messages = [
        {
          role: 'assistant',
          content: "Hi! I am your AI CRM Sales Assistant. Tell me about your HCP interaction (e.g. 'Met Dr. Sarah today and discussed safety and efficacy') and I'll fill in the log for you.",
        },
      ];
      state.suggestions = ['Search HCP "Sarah"', 'Show Dr. Sarah\'s history', 'Help me log a virtual meeting'];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessageToAgent.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sendMessageToAgent.fulfilled, (state, action) => {
        state.loading = false;
        state.messages.push({
          role: 'assistant',
          content: action.payload.reply,
        });
        state.suggestions = action.payload.suggestions;
      })
      .addCase(sendMessageToAgent.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { addMessage, clearChat } = chatSlice.actions;
export default chatSlice.reducer;
