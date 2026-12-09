"use client";

import { createContext, useContext, type ReactNode } from "react";

import { getMessages, isRtl, type Locale, type Messages } from ".";

type I18n = { locale: Locale; t: Messages; rtl: boolean };

const Context = createContext<I18n>({ locale: "en", t: getMessages("en"), rtl: false });

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <Context.Provider value={{ locale, t: getMessages(locale), rtl: isRtl(locale) }}>
      {children}
    </Context.Provider>
  );
}

/** Client components read messages here. Server components use getT(). */
export function useI18n(): I18n {
  return useContext(Context);
}
