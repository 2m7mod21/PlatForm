'use client';
import { useEffect } from 'react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Error caught in boundary:', error);
  }, [error]);

  return (
    <div className="flex min-h-[400px] w-full flex-col items-center justify-center space-y-6 rounded-[2rem] border-2 border-red-100 dark:border-red-900/30 bg-red-50 dark:bg-red-950/20 p-10 text-center">
      <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
        <svg className="w-10 h-10 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
        </svg>
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-red-800 dark:text-red-300">حدث خطأ أثناء تحميل الصفحة</h2>
        <p className="text-red-600 dark:text-red-400 text-sm font-medium max-w-md">يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً.</p>
      </div>
      <button
        onClick={() => reset()}
        className="px-8 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl text-sm font-black transition-all hover:-translate-y-1 shadow-lg shadow-red-600/20"
      >
        إعادة المحاولة
      </button>
    </div>
  );
}
