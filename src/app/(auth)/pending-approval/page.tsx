"use client";

export default function PendingApprovalPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-slate-50">
      <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-slate-100 p-8 text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
          <svg className="h-10 w-10 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        
        <h2 className="text-2xl font-bold text-slate-900">حسابك قيد المراجعة</h2>
        
        <p className="text-slate-600">
          تم إنشاء حسابك بنجاح. يتم حالياً مراجعة صورتك ومستند الهوية من قبل الإدارة. سيتم إرسال رسالة لك فور تفعيل حسابك، أو سيتم تفعيله فور إتمام عملية الدفع.
        </p>

        <div className="pt-4 border-t border-slate-100">
             <button
                suppressHydrationWarning
                onClick={() => {
                   document.cookie = "sb-access-token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT";
                   window.location.href = '/login';
                }}
                className="text-sm font-semibold text-blue-600 hover:text-blue-800"
              >
                تسجيل الخروج والعودة لتسجيل الدخول
              </button>
        </div>
      </div>
    </div>
  );
}
