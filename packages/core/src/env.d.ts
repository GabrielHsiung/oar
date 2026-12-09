/**
 * core 允許使用的全域（網頁、Node、React Native 都有）。
 * tsconfig 不載入 DOM，所以用到別的瀏覽器 API 會直接編譯失敗——這是刻意的。
 */
declare function setTimeout(handler: () => void, timeout?: number): unknown;
declare function clearTimeout(id: unknown): void;
