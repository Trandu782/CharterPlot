'use client';

import { create } from 'zustand';
import type { ChartViewMode } from './schema';

export type MobileTab = 'controls' | 'formula' | 'guide';

interface VisualizerUiState {
  activeVarKey: string | null;
  formulaMode: 'symbolic' | 'values';
  activeStepId: string | null;
  activeOverlays: string[];
  desktopPinned: boolean;
  mobilePinned: boolean;
  mobileTab: MobileTab;
  viewMode: ChartViewMode;

  setActiveVarKey: (varKey: string | null) => void;
  setFormulaMode: (mode: 'symbolic' | 'values') => void;
  setActiveStep: (stepId: string | null, overlays?: string[]) => void;
  setDesktopPinned: (pinned: boolean) => void;
  setMobilePinned: (pinned: boolean) => void;
  setMobileTab: (tab: MobileTab) => void;
  setViewMode: (mode: ChartViewMode) => void;
  resetForVisualizer: () => void;
}

export const useVisualizerUiStore = create<VisualizerUiState>((set) => ({
  activeVarKey: null,
  formulaMode: 'symbolic',
  activeStepId: null,
  activeOverlays: [],
  desktopPinned: true,
  mobilePinned: false,
  mobileTab: 'controls',
  viewMode: 'primary-2d',

  setActiveVarKey: (activeVarKey) => set({ activeVarKey }),
  setFormulaMode: (formulaMode) => set({ formulaMode }),
  setActiveStep: (activeStepId, overlays) =>
    set((state) => ({
      activeStepId,
      activeOverlays: overlays ?? state.activeOverlays,
    })),
  setDesktopPinned: (desktopPinned) => set({ desktopPinned }),
  setMobilePinned: (mobilePinned) => set({ mobilePinned }),
  setMobileTab: (mobileTab) => set({ mobileTab }),
  setViewMode: (viewMode) => set({ viewMode }),
  resetForVisualizer: () =>
    set({
      activeVarKey: null,
      formulaMode: 'symbolic',
      activeStepId: null,
      activeOverlays: [],
      mobileTab: 'controls',
      viewMode: 'primary-2d',
    }),
}));
