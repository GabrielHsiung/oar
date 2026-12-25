/**
 * 已經在某個分頁時再點一次分頁鈕（像 IG：回到最上面並重新整理）。
 * TabBar 發出；頁面自己訂閱要做什麼。
 */
type Fn = () => void;
const listeners = new Map<string, Set<Fn>>();

export function onTabReselect(name: string, fn: Fn): () => void {
  let set = listeners.get(name);
  if (!set) listeners.set(name, (set = new Set()));
  set.add(fn);
  return () => {
    set.delete(fn);
  };
}

export function emitTabReselect(name: string) {
  listeners.get(name)?.forEach((fn) => fn());
}
