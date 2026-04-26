"use client";

import { useEffect } from "react";
import SupportChatWidget from "./SupportChatWidget";
import { useSupport } from "@/hooks/useSupport";

interface SupportWidgetControllerProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadChange: (count: number) => void;
}

export function SupportWidgetController({
  isOpen,
  onClose,
  onUnreadChange,
}: SupportWidgetControllerProps) {
  const support = useSupport();

  useEffect(() => {
    onUnreadChange(support.unreadCount);
  }, [onUnreadChange, support.unreadCount]);

  return (
    <SupportChatWidget
      isOpen={isOpen}
      onClose={onClose}
      supportProps={support}
    />
  );
}
