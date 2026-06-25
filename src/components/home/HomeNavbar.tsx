"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function HomeNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav>
      <Link href="/" className="nav-logo">
        منصة <span>عيون الصقر</span>
      </Link>
      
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
          <div className="flex justify-center mb-4"><ThemeToggle /></div>
          <Link href="/login" className="btn-ghost text-center block mb-2">تسجيل الدخول</Link>
          <Link href="/register" className="btn-primary text-center block">إنشاء حساب</Link>
        </li>
      </ul>

      <div className="nav-actions">
        <ThemeToggle />
        <Link href="/login" className="btn-ghost">تسجيل الدخول</Link>
        <Link href="/register" className="btn-primary">إنشاء حساب</Link>
      </div>
    </nav>
  );
}
