"use client";

import React from "react";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";

export function HomeFooter() {
  const [year, setYear] = React.useState<number>(2026);

  React.useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer id="contact">
      <div className="footer-grid-container" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '40px', maxWidth: '1280px', margin: '0 auto' }}>
        <div className="footer-col">
          <Link href="/" className="nav-logo" style={{ marginBottom: '24px' }}>منصة <span>عيون الصقر</span></Link>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.8', fontWeight: 600, maxWidth: '280px' }}>
            منصة تعليمية متخصصة في تدريس اللغة العربية للمرحلة الثانوية بأحدث الوسائل التعليمية.
          </p>
        </div>

        <div className="footer-col">
          <h4 style={{ color: 'var(--text)', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>روابط سريعة</h4>
          <ul style={{ listStyle: 'none' }}>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الرئيسية</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#about" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>عن المدرس</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#courses" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الكورسات</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 style={{ color: 'var(--text)', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>الدعم</h4>
          <ul style={{ listStyle: 'none' }}>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الأسئلة الشائعة</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>سياسة الخصوصية</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>شروط الاستخدام</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 style={{ color: 'var(--text)', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>تواصل معنا</h4>
          <ul style={{ listStyle: 'none' }}>
            <li className="contact-li" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', fontWeight: 700, fontSize: '0.9rem' }}>
              <Phone size={18} style={{ color: 'var(--accent)' }} /> <span>+20 123 456 789</span>
            </li>
            <li className="contact-li" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', fontWeight: 700, fontSize: '0.9rem' }}>
              <Mail size={18} style={{ color: 'var(--accent)' }} /> <span>support@teacher-sami.com</span>
            </li>
          </ul>
        </div>
      </div>

      <div style={{ marginTop: '80px', paddingTop: '30px', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 700 }}>
          جميع الحقوق محفوظة © {year} • تم التطوير بواسطة <a href="https://facebook.com/2m7mod21" target="_blank" className="footer-mahmoud" style={{ direction: 'ltr', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span>&lt;/ Developed By Mahmoud &gt;</span>
            <span className="custom-wink-face">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="10" r="0.5" fill="currentColor" />
                <circle cx="16" cy="10" r="0.5" fill="currentColor" className="wink-eye" />
                <path d="M8 16c2 1.5 6 1.5 8 0" />
              </svg>
            </span>
          </a>
        </p>
      </div>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 700, marginTop: '8px' }}>Mahmoud-verify-2026</p>
    </footer>
  );
}
