"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import arFusha from "@/i18n/ar.json";
import arAmmiya from "@/i18n/ar-ammiya.json";
import en from "@/i18n/en.json";

type Locale = "ar" | "en";
type Dialect = "fusha" | "ammiya";

interface LanguageContextType {
  locale: Locale;
  dialect: Dialect;
  setLocale: (locale: Locale) => void;
  setDialect: (dialect: Dialect) => void;
  t: (path: string) => string;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// Translations moved to t function for dynamic dialect support

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [locale, setLocale] = useState<Locale>("ar");
  const [dialect, setDialect] = useState<Dialect>("fusha");

  useEffect(() => {
    const savedLocale = localStorage.getItem("app-locale") as Locale;
    const savedDialect = localStorage.getItem("app-dialect") as Dialect;
    
    if (savedLocale && (savedLocale === "ar" || savedLocale === "en")) {
      setLocale(savedLocale);
    }
    if (savedDialect && (savedDialect === "fusha" || savedDialect === "ammiya")) {
      setDialect(savedDialect);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("app-locale", locale);
    localStorage.setItem("app-dialect", dialect);
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
  }, [locale, dialect]);

  const t = (path: string): string => {
    const keys = path.split(".");
    const translations: Record<Locale, any> = { 
      ar: dialect === "ammiya" ? arAmmiya : arFusha, 
      en 
    };
    let value = translations[locale];

    for (const key of keys) {
      if (value && value[key] !== undefined) {
        value = value[key];
      } else {
        // Fallback to Arabic if English is missing
        let fallback = translations["ar"];
        for (const fKey of keys) {
          if (fallback && fallback[fKey] !== undefined) {
            fallback = fallback[fKey];
          } else {
            return path;
          }
        }
        return fallback;
      }
    }

    return typeof value === "string" ? value : path;
  };

  const isRTL = locale === "ar";

  return (
    <LanguageContext.Provider value={{ locale, dialect, setLocale, setDialect, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};
