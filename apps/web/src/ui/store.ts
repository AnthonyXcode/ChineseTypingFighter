import { create } from 'zustand';
import { createAppState, type AppState } from '@ctf/engine';

export const useApp = create<AppState>(createAppState);
