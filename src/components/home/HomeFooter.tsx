"use client";

import React from "react";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";

export function HomeFooter() {
  return (
    <footer id="contact">
      <div className="footer-grid-container" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '40px', maxWidth: '1280px', margin: '0 auto' }}>
        <div className="footer-col">
          <Link href="/" className="nav-logo" style={{ marginBottom: '24px' }}>أ. <span>سامي</span></Link>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.8', fontWeight: 600, maxWidth: '280px' }}>
            منصة تعليمية متخصصة في تدريس مادة الرياضيات للمرحلة الإعدادية والثانوية بأحدث الوسائل التعليمية.
          </p>
        </div>
        
        <div className="footer-col">
          <h4 style={{ color: '#fff', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>روابط سريعة</h4>
          <ul style={{ listStyle: 'none' }}>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الرئيسية</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#about" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>عن المدرس</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#courses" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الكورسات</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 style={{ color: '#fff', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>الدعم</h4>
          <ul style={{ listStyle: 'none' }}>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>الأسئلة الشائعة</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>سياسة الخصوصية</a></li>
            <li style={{ marginBottom: '12px' }}><a href="#" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}>شروط الاستخدام</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 style={{ color: '#fff', fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>تواصل معنا</h4>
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
          جميع الحقوق محفوظة © {new Date().getFullYear()} • تم التطوير بواسطة <a href="https://facebook.com/2m7mod21" target="_blank" className="footer-mahmoud">محمود</a>
        </p>
      </div>
    </footer>
  );
}
