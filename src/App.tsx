import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router";
import { AuthProvider } from "./context/AuthContext";
import { LedgerProvider } from "./context/LedgerContext";
import { ActiveTimerProvider } from "./context/ActiveTimerContext";
import { AuthModal } from "./components/AuthModal";
import { ConfirmProvider, ToastProvider } from "./components/ui";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LedgerProvider>
          <ActiveTimerProvider>
            <ToastProvider>
              <ConfirmProvider>
                <RouterProvider router={router} />
                <AuthModal />
              </ConfirmProvider>
            </ToastProvider>
          </ActiveTimerProvider>
        </LedgerProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

