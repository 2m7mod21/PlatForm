"use client";

import { useEffect } from "react";

/**
 * ClientGuards component
 * This component was previously used for basic content protection (disabling context menu, F12, etc.)
 * Protections have been removed as per user request.
 */
export function ClientGuards() {
  useEffect(() => {
    // Content protection listeners removed
  }, []);

  return null;
}
