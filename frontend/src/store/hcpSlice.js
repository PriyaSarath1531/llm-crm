import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE = 'http://localhost:8000/api';

export const fetchHcps = createAsyncThunk('hcp/fetchHcps', async (_, { rejectWithValue }) => {
  try {
    const response = await fetch(`${API_BASE}/hcps`);
    if (!response.ok) throw new Error('Failed to fetch HCP directory.');
    return await response.json();
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const fetchHcpDetail = createAsyncThunk('hcp/fetchHcpDetail', async (id, { rejectWithValue }) => {
  try {
    const response = await fetch(`${API_BASE}/hcps/${id}`);
    if (!response.ok) throw new Error('Failed to fetch HCP details.');
    return await response.json();
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

const hcpSlice = createSlice({
  name: 'hcp',
  initialState: {
    hcpList: [],
    selectedHcp: null,
    loading: false,
    error: null,
  },
  reducers: {
    setSelectedHcp: (state, action) => {
      state.selectedHcp = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch HCPs
      .addCase(fetchHcps.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHcps.fulfilled, (state, action) => {
        state.loading = false;
        state.hcpList = action.payload;
        // Default select first HCP if none is selected
        if (!state.selectedHcp && action.payload.length > 0) {
          state.selectedHcp = action.payload[0];
        }
      })
      .addCase(fetchHcps.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch HCP Detail
      .addCase(fetchHcpDetail.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchHcpDetail.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedHcp = action.payload;
      })
      .addCase(fetchHcpDetail.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setSelectedHcp } = hcpSlice.actions;
export default hcpSlice.reducer;
