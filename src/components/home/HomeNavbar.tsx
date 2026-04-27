"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export function HomeNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav>
      <Link href="/" className="nav-logo">أ. <span>سامي</span></Link>
      
      <div className="mobile-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
        {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
      </div>

      <ul className={`nav-links ${mobileMenuOpen ? 'active' : ''}`}>
        <li><a href="#about" onClick={() => setMobileMenuOpen(false)}>عن المدرس</a></li>
        <li><a href="#features" onClick={() => setMobileMenuOpen(false)}>المميزات</a></li>
        <li><a href="#courses" onClick={() => setMobileMenuOpen(false)}>الكورسات</a></li>
        <li><a href="#contact" onClick={() => setMobileMenuOpen(false)}>تواصل</a></li>
        
        {/* Mobile Actions */}
        <li className="nav-actions-mobile">
          <Link href="/login" className="btn-ghost" style={{ textAlign: 'center' }}>تسجيل الدخول</Link>
          <Link href="/register" className="btn-primary" style={{ textAlign: 'center' }}>إنشاء حساب</Link>
        </li>
      </ul>

      <div className="nav-actions">
        <Link href="/login" className="btn-ghost">تسجيل الدخول</Link>
        <Link href="/register" className="btn-primary">إنشاء حساب</Link>
      </div>
    </nav>
  );
}
