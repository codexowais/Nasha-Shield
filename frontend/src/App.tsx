/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Layout } from "./components/ui/Layout";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CrisisPage } from "./pages/CrisisPage";
import { VoiceAnalysisPage } from "./pages/VoiceAnalysisPage";
import { HealthIntelligencePage } from "./pages/HealthIntelligencePage";
import { JournalPage } from "./pages/JournalPage";
import { RecoveryPage } from "./pages/RecoveryPage";
import { SignInPage } from "./pages/SignInPage";
import { SignUpPage } from "./pages/SignUpPage";
import { AuthProvider, useAuth } from "./lib/auth";
import { AnimatePresence, motion } from "motion/react";
import React from "react";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background-base flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-3 border-primary/20 border-t-primary animate-spin" />
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/signin" replace />;
  }
  
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public Routes */}
        <Route 
          path="/" 
          element={
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.8, ease: "circOut" }}
            >
              <LandingPage />
            </motion.div>
          } 
        />
        <Route 
          path="/signin" 
          element={
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <SignInPage />
            </motion.div>
          } 
        />
        <Route 
          path="/signup" 
          element={
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <SignUpPage />
            </motion.div>
          } 
        />
        
        {/* Protected Platform Routes */}
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute>
              <PageWrapper><Layout><DashboardPage /></Layout></PageWrapper>
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/crisis" 
          element={
            <ProtectedRoute>
              <PageWrapper><Layout><CrisisPage /></Layout></PageWrapper>
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/voice-analysis" 
          element={
            <ProtectedRoute>
              <PageWrapper><Layout><VoiceAnalysisPage /></Layout></PageWrapper>
            </ProtectedRoute>
          } 
        />
        <Route
          path="/health-intelligence"
          element={
            <ProtectedRoute>
              <PageWrapper><Layout><HealthIntelligencePage /></Layout></PageWrapper>
            </ProtectedRoute>
          }
        />
        <Route 
          path="/journal" 
          element={
            <PageWrapper><Layout><JournalPage /></Layout></PageWrapper>
          } 
        />
        <Route 
          path="/recovery" 
          element={
            <PageWrapper><Layout><RecoveryPage /></Layout></PageWrapper>
          } 
        />
        
        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AnimatePresence>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="h-full w-full"
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AnimatedRoutes />
      </Router>
    </AuthProvider>
  );
}
