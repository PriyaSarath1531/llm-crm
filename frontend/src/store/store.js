import { configureStore } from '@reduxjs/toolkit';
import hcpReducer from './hcpSlice';
import chatReducer from './chatSlice';
import interactionReducer from './interactionSlice';

export const store = configureStore({
  reducer: {
    hcp: hcpReducer,
    chat: chatReducer,
    interaction: interactionReducer,
  },
});

export default store;
