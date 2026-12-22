"use client";

import { useEffect } from "react";

export const QUIZ_HOME_NAVIGATION = "kotoba:quiz-home-navigation";

export function useQuizHomeExitGuard(onNavigate: () => boolean) {
  useEffect(() => {
    const handleNavigation = (event: Event) => {
      if (!onNavigate()) event.preventDefault();
    };
    window.addEventListener(QUIZ_HOME_NAVIGATION, handleNavigation);
    return () => window.removeEventListener(QUIZ_HOME_NAVIGATION, handleNavigation);
  }, [onNavigate]);
}
