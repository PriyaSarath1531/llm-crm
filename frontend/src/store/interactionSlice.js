import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE = 'http://localhost:8000/api';

const getInitialFormState = () => ({
  hcp_id: '',
  date: new Date().toISOString().substring(0, 16),
  channel: 'In-person',
  notes: '',
  summary: '',
  sentiment: 'Neutral',
  topics: [],
  follow_ups: [],
});

export const fetchRecentLogs = createAsyncThunk(
  'interaction/fetchRecentLogs',
  async (hcpId, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE}/hcps/${hcpId}/history`);
      if (!response.ok) throw new Error('Failed to fetch interaction history.');
      return await response.json();
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const submitInteraction = createAsyncThunk(
  'interaction/submitInteraction',
  async (formData, { rejectWithValue, dispatch }) => {
    try {
      const response = await fetch(`${API_BASE}/interactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hcp_id: parseInt(formData.hcp_id),
          date: new Date(formData.date).toISOString(),
          channel: formData.channel,
          notes: formData.notes,
          summary: formData.summary,
          sentiment: formData.sentiment,
          topics: formData.topics,
          follow_ups: (formData.follow_ups || []).map((f) => ({
            ...f,
            due_date: f.due_date === '' ? null : f.due_date,
          })),
        }),
      });

      if (!response.ok) throw new Error('Failed to save interaction log.');
      const data = await response.json();
      
      // Refresh the history list for the HCP
      dispatch(fetchRecentLogs(formData.hcp_id));
      
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const updateInteraction = createAsyncThunk(
  'interaction/updateInteraction',
  async ({ interactionId, formData }, { rejectWithValue, dispatch }) => {
    try {
      const response = await fetch(`${API_BASE}/interactions/${interactionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hcp_id: parseInt(formData.hcp_id),
          date: new Date(formData.date).toISOString(),
          channel: formData.channel,
          notes: formData.notes,
          summary: formData.summary,
          sentiment: formData.sentiment,
          topics: formData.topics,
          follow_ups: (formData.follow_ups || []).map((f) => ({
            ...f,
            due_date: f.due_date === '' ? null : f.due_date,
          })),
        }),
      });

      if (!response.ok) throw new Error('Failed to update interaction log.');
      const data = await response.json();
      
      // Refresh the history list
      dispatch(fetchRecentLogs(formData.hcp_id));
      
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const interactionSlice = createSlice({
  name: 'interaction',
  initialState: {
    formData: getInitialFormState(),
    recentLogs: [],
    loading: false,
    submitStatus: 'idle',
    error: null,
    editingInteractionId: null,
  },
  reducers: {
    updateFormField: (state, action) => {
      const { field, value } = action.payload;
      state.formData[field] = value;
    },
    updateFormFromAgent: (state, action) => {
      const agentData = action.payload;
      // Merge values extracted by agent
      if (agentData.hcp_id) state.formData.hcp_id = agentData.hcp_id;
      if (agentData.channel) state.formData.channel = agentData.channel;
      if (agentData.notes) state.formData.notes = agentData.notes;
      if (agentData.summary) state.formData.summary = agentData.summary;
      if (agentData.sentiment) state.formData.sentiment = agentData.sentiment;
      if (agentData.topics) state.formData.topics = agentData.topics;
      if (agentData.follow_ups) {
        state.formData.follow_ups = agentData.follow_ups.map(f => ({
          action_item: f.action_item,
          due_date: f.due_date ? f.due_date.substring(0, 10) : '',
          status: f.status || 'Pending'
        }));
      }
    },
    toggleTopic: (state, action) => {
      const topic = action.payload;
      if (state.formData.topics.includes(topic)) {
        state.formData.topics = state.formData.topics.filter((t) => t !== topic);
      } else {
        state.formData.topics.push(topic);
      }
    },
    addFollowUp: (state) => {
      state.formData.follow_ups.push({
        action_item: '',
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
        status: 'Pending',
      });
    },
    updateFollowUpField: (state, action) => {
      const { index, field, value } = action.payload;
      if (state.formData.follow_ups[index]) {
        state.formData.follow_ups[index][field] = value;
      }
    },
    removeFollowUp: (state, action) => {
      state.formData.follow_ups = state.formData.follow_ups.filter((_, idx) => idx !== action.payload);
    },
    startEditInteraction: (state, action) => {
      const interaction = action.payload;
      state.editingInteractionId = interaction.id;
      state.formData = {
        hcp_id: interaction.hcp_id,
        date: new Date(interaction.date).toISOString().substring(0, 16),
        channel: interaction.channel,
        notes: interaction.notes,
        summary: interaction.summary,
        sentiment: interaction.sentiment,
        topics: interaction.topics.map(t => t.topic_name),
        follow_ups: interaction.follow_ups.map(f => ({
          action_item: f.action_item,
          due_date: f.due_date ? f.due_date.substring(0, 10) : '',
          status: f.status
        })),
      };
    },
    cancelEdit: (state) => {
      state.editingInteractionId = null;
      state.formData = getInitialFormState();
    },
    resetForm: (state) => {
      state.formData = getInitialFormState();
      state.submitStatus = 'idle';
      state.editingInteractionId = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Recent Logs
      .addCase(fetchRecentLogs.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchRecentLogs.fulfilled, (state, action) => {
        state.loading = false;
        state.recentLogs = action.payload;
      })
      .addCase(fetchRecentLogs.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Submit Interaction
      .addCase(submitInteraction.pending, (state) => {
        state.submitStatus = 'loading';
      })
      .addCase(submitInteraction.fulfilled, (state) => {
        state.submitStatus = 'success';
        state.formData = getInitialFormState();
      })
      .addCase(submitInteraction.rejected, (state, action) => {
        state.submitStatus = 'failed';
        state.error = action.payload;
      })
      // Update Interaction
      .addCase(updateInteraction.pending, (state) => {
        state.submitStatus = 'loading';
      })
      .addCase(updateInteraction.fulfilled, (state) => {
        state.submitStatus = 'success';
        state.formData = getInitialFormState();
        state.editingInteractionId = null;
      })
      .addCase(updateInteraction.rejected, (state, action) => {
        state.submitStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const {
  updateFormField,
  updateFormFromAgent,
  toggleTopic,
  addFollowUp,
  updateFollowUpField,
  removeFollowUp,
  startEditInteraction,
  cancelEdit,
  resetForm,
} = interactionSlice.actions;

export default interactionSlice.reducer;
