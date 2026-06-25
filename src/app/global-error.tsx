'use client';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service like Sentry
    console.error('Global Error caught:', error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center space-y-6 bg-slate-50">
          <div className="space-y-2">
            <h1 className="text-4xl font-extrabold text-red-600">عذراً، حدث خطأ غير متوقع</h1>
            <p className="text-lg text-slate-600">نحن نعمل على إصلاح هذه المشكلة. يرجى المحاولة مرة أخرى لاحقاً.</p>
          </div>
          <button
            onClick={() => reset()}
            className="px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition"
          >
            إعادة المحاولة
          </button>
        </div>
      </body>
    </html>
  );
}
