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
import { JournalPage } from "./pages/JournalPage";
import { RecoveryPage } from "./pages/RecoveryPage";
import { CrisisAlertBanner } from "./components/ui/CrisisAlertBanner";
import { AnimatePresence, motion } from "motion/react";
import React from "react";

function AnimatedRoutes() {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Landing Page is outside generic layout */}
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
        
        {/* Protected/Platform Routes inside LayoutWrapper */}
        <Route 
          path="/dashboard" 
          element={
            <PageWrapper>
              <Layout><DashboardPage /></Layout>
            </PageWrapper>
          } 
        />
        <Route 
          path="/crisis" 
          element={
            <PageWrapper>
              <Layout><CrisisPage /></Layout>
            </PageWrapper>
          } 
        />
        <Route 
          path="/voice-analysis" 
          element={
            <PageWrapper>
              <Layout><VoiceAnalysisPage /></Layout>
            </PageWrapper>
          } 
        />
        <Route 
          path="/journal" 
          element={
            <PageWrapper>
              <Layout><JournalPage /></Layout>
            </PageWrapper>
          } 
        />
        <Route 
          path="/recovery" 
          element={
            <PageWrapper>
              <Layout><RecoveryPage /></Layout>
            </PageWrapper>
          } 
        />
        
        {/* Default to landing */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AnimatePresence>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.05 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="h-full w-full"
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  return (
    <Router>
      <CrisisAlertBanner />
      <AnimatedRoutes />
    </Router>
  );
}


