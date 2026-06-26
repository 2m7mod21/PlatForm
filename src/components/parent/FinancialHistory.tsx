"use client";

import React from 'react';
import { 
  Wallet, 
  ArrowUpRight, 
  ArrowDownLeft, 
  FileText, 
  Download, 
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  Smartphone,
  BookOpen
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Transaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'purchase' | 'refund';
  amount: number;
  date: string;
  description: string;
  status: 'paid' | 'pending' | 'rejected';
}

interface Invoice {
  id: string;
  courseTitle: string;
  thumbnail: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending' | 'refunded';
}

interface BookOrder {
  id: string;
  itemName: string;
  quantity: number;
  price: number;
  status: string;
  date: string;
}

interface FinancialHistoryProps {
  balance: number;
  transactions: Transaction[];
  invoices: Invoice[];
  bookOrders: BookOrder[];
}

export function FinancialHistory({ balance, transactions, invoices, bookOrders }: FinancialHistoryProps) {
  
  const generateInvoiceData = (invoice: Invoice) => {
    // This is a placeholder for generating a printable HTML or similar
    // For now, we use the browser's print functionality for the current window or a new window
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <div dir="rtl" style="font-family: sans-serif; padding: 40px;">
          <h1 style="text-align: center; color: #f59e0b;">منصة مانسا التعليمية</h1>
          <h2 style="text-align: center;">إيصال شراء / Purchase Receipt</h2>
          <hr />
          <p><strong>رقم الإيصال:</strong> ${invoice.id}</p>
          <p><strong>التاريخ:</strong> ${invoice.date}</p>
          <p><strong>الحالة:</strong> ${invoice.status === 'completed' ? 'تم الدفع بنجاح' : 'معلق'}</p>
          <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
            <thead>
              <tr style="background: #f8fafc;">
                <th style="padding: 12px; border: 1px solid #e2e8f0; text-align: right;">البيان</th>
                <th style="padding: 12px; border: 1px solid #e2e8f0; text-align: left;">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 12px; border: 1px solid #e2e8f0;">${invoice.courseTitle}</td>
                <td style="padding: 12px; border: 1px solid #e2e8f0; text-align: left;">${invoice.amount} ج.م</td>
              </tr>
            </tbody>
          </table>
          <div style="margin-top: 30px; text-align: left;">
            <h3>إجمالي المبلغ: ${invoice.amount} ج.م</h3>
          </div>
          <p style="text-align: center; margin-top: 50px; color: #64748b;">شكراً لاختياركم منصة مانسا!</p>
        </div>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  return (
    <div className="space-y-8" dir="rtl">
      <div className="flex items-center justify-between px-2">
         <h3 className="text-xl font-black text-white flex items-center gap-3">
            المحفظة والعمليات المالية <Wallet className="w-5 h-5 text-amber-500" />
         </h3>
      </div>

      <div className="grid md:grid-cols-12 gap-6">
        {/* Wallet Card */}
        <div className="md:col-span-4 bg-gradient-to-br from-amber-600 to-amber-400 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-amber-500/20 relative overflow-hidden group">
           <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-[60px] rounded-full group-hover:scale-150 transition-transform duration-1000" />
           <div className="relative z-10 space-y-8">
              <div className="flex items-center justify-between">
                 <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">رصيد الطالب الحالي</span>
                 <CreditCard className="w-5 h-5 opacity-40" />
              </div>
              <div className="space-y-1">
                 <div className="flex items-baseline gap-2">
                    <h2 className="text-5xl font-black tabular-nums">{balance.toLocaleString()}</h2>
                    <span className="text-sm font-black opacity-60 uppercase tracking-widest">ج.م</span>
                 </div>
                 <p className="opacity-60 text-[10px] font-bold">يمكن استخدام هذا الرصيد في الكورسات والمكتبة</p>
              </div>
              <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                 <div className="flex -space-x-4">
                    <div className="w-8 h-8 rounded-full bg-white/20 border-2 border-amber-500" />
                    <div className="w-8 h-8 rounded-full bg-white/10 border-2 border-amber-500" />
                 </div>
                 <span className="text-[10px] font-black uppercase opacity-60">نظام دفع آمن ✅</span>
              </div>
           </div>
        </div>

        {/* Recent Transactions */}
        <div className="md:col-span-8 bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden">
           <div className="px-8 py-5 border-b border-slate-800 flex items-center justify-between">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">عمليات الشحن <ArrowUpRight className="w-3 h-3" /></h4>
           </div>
           <div className="max-h-[300px] overflow-y-auto no-scrollbar">
              <table className="w-full text-right">
                 <tbody className="divide-y divide-[var(--border)] font-medium">
                    {transactions.map((tr) => (
                       <tr key={tr.id} className="group hover:bg-slate-800/30 transition-colors">
                          <td className="px-8 py-4">
                             <div className="flex items-center gap-4">
                                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", 
                                   tr.status === 'paid' ? "bg-emerald-500/10 text-emerald-500" : 
                                   tr.status === 'pending' ? "bg-amber-500/10 text-amber-500" : "bg-rose-500/10 text-rose-500"
                                )}>
                                   {tr.type === 'deposit' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                                </div>
                                <div>
                                   <p className="text-xs font-black text-white">{tr.description}</p>
                                   <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{tr.date}</p>
                                </div>
                             </div>
                          </td>
                          <td className="px-6 py-4 text-left">
                             <span className={cn("font-black text-sm tabular-nums", 
                                tr.type === 'deposit' ? "text-emerald-500" : "text-rose-500"
                             )}>
                                {tr.type === 'deposit' ? '+' : '-'}{tr.amount} ج.م
                             </span>
                          </td>
                       </tr>
                    ))}
                    {transactions.length === 0 && (
                       <tr>
                          <td className="px-8 py-20 text-center opacity-30">
                             <Smartphone className="w-10 h-10 mx-auto mb-3" />
                             <p className="text-[10px] font-black text-slate-400">لا يوجد سجل مدفوعات</p>
                          </td>
                       </tr>
                    )}
                 </tbody>
              </table>
           </div>
        </div>
      </div>

      {/* Invoices Section */}
      <div className="space-y-4 pt-4">
         <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">فواتير الكورسات والكتب <div className="h-px flex-1 bg-slate-800" /></h4>
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {invoices.map((inv) => (
               <div key={inv.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 hover:border-amber-500/30 transition-all group">
                  <div className="flex gap-4">
                     <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-800 shrink-0">
                        {inv.thumbnail ? <img src={inv.thumbnail} alt="" className="w-full h-full object-cover" /> : <BookOpen className="w-8 h-8 text-slate-700 m-4" />}
                     </div>
                     <div className="flex-1 min-w-0">
                        <h5 className="font-black text-xs text-white line-clamp-2 leading-tight">{inv.courseTitle}</h5>
                        <p className="text-[10px] font-bold text-slate-500 mt-1 uppercase tracking-widest">{inv.date}</p>
                     </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                     <div className="space-y-1">
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">المبلغ المدفوع</p>
                        <p className="text-sm font-black text-white">{inv.amount} ج.م</p>
                     </div>
                     <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => generateInvoiceData(inv)}
                        className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-white transition-all gap-2 text-[10px] font-black"
                     >
                        <Download className="w-3.5 h-3.5" /> تحميل إيصال
                     </Button>
                  </div>
               </div>
            ))}
            {bookOrders.map((order) => (
               <div key={order.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 hover:border-blue-500/30 transition-all group">
                  <div className="flex gap-4">
                     <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 shrink-0">
                        <FileText className="w-8 h-8" />
                     </div>
                     <div className="flex-1 min-w-0">
                        <h5 className="font-black text-xs text-white line-clamp-2 leading-tight">طلب كتب: {order.itemName}</h5>
                        <p className="text-[10px] font-bold text-slate-500 mt-1 uppercase tracking-widest">{order.date}</p>
                     </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                     <div className="space-y-1">
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">الحالة: {order.status}</p>
                        <p className="text-sm font-black text-white">{order.price} ج.م</p>
                     </div>
                  </div>
               </div>
            ))}
         </div>
         {invoices.length === 0 && bookOrders.length === 0 && (
            <div className="py-20 text-center bg-slate-900/50 border border-slate-800 border-dashed rounded-[3rem] opacity-30">
               <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
               <p className="font-black text-slate-400 text-xs">لا توجد فواتير أو طلبات متاحة</p>
            </div>
         )}
      </div>
    </div>
  );
}
