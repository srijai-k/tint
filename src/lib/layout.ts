import { createContext, useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

// Two layouts: the phone one, a single column, and on a computer's browser a
// wide one with a sidebar on the left and the page laid out in columns.
export const SIDE = 248; // sidebar width
export const WIDE_MAX = 1240; // widest a page gets
export const WIDE_PAD = 40; // page margin on a computer

export const isWide = (width: number) => Platform.OS === 'web' && width >= 1000;

const web = Platform.OS === 'web' && typeof localStorage !== 'undefined';

// The old design mode kept its edits in this browser; they are not used any more.
if (web) localStorage.removeItem('tint.design.v1');

// The sidebar can be closed; the choice is remembered in this browser.
let sideOpen = web ? localStorage.getItem('tint.sidebar') !== 'closed' : true;
const subs = new Set<() => void>();
export function setSidebarOpen(v: boolean) {
  sideOpen = v;
  if (web) localStorage.setItem('tint.sidebar', v ? 'open' : 'closed');
  subs.forEach((l) => l());
}
export function useSidebarOpen() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => sideOpen,
    () => sideOpen,
  );
}

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const open = useSidebarOpen();
  const wide = isWide(width);
  const side = wide && open ? SIDE : 0;
  const pageW = wide ? Math.min(width - side, WIDE_MAX) - WIDE_PAD * 2 : Math.min(width, 520) - 40;
  const page = wide ? { maxWidth: WIDE_MAX, paddingHorizontal: WIDE_PAD } : null;
  return { wide, width, height, pageW, page };
}

// How far the app is pushed right by the sidebar (0 when there is none), so
// pages that open over it can fit beside it.
export const ShellLeft = createContext(0);
