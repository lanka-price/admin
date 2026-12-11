"use client";

import React, { useState } from "react";
import {
  Settings,
  Database,
  RefreshCw,
  Zap,
  HardDrive,
  Shield,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Play,
  Terminal,
  Cpu,
  Server,
  Layers,
  Lock,
  RotateCcw,
} from "lucide-react";

interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  user: string;
  status: "SUCCESS" | "WARNING" | "INFO";
  details: string;
}

export default function SystemActions() {
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: "LOG-9081",
      timestamp: "2026-08-28 10:15:22",
      action: "Database Cache Flush",
      user: "Admin (AP)",
      status: "SUCCESS",
      details: "Purged Redis analytics cache and re-indexed market summary tables.",
    },
    {
      id: "LOG-9080",
      timestamp: "2026-08-28 06:30:15",
      action: "Scraper Daemon Trigger",
      user: "Automated Daemon",
      status: "SUCCESS",
      details: "Executed HARTI_WEEKLY extraction job for date 2026-08-28.",
    },
    {
      id: "LOG-9079",
      timestamp: "2026-08-27 19:40:11",
      action: "ML Prediction Re-Run",
      user: "System Overseer",
      status: "SUCCESS",
      details: "Generated 7-day horizon price baseline models for 18 monitored markets.",
    },
    {
      id: "LOG-9078",
      timestamp: "2026-08-26 14:02:00",
      action: "Manual Price Record Ingest",
      user: "Admin (AP)",
      status: "INFO",
      details: "Inserted manual wholesale price line for Red Carrot (Rs. 340/kg).",
    },
  ]);

  const triggerAction = (actionName: string, message: string) => {
    setIsProcessing(actionName);
    setActionSuccessMessage(null);

    setTimeout(() => {
      setIsProcessing(null);
      setActionSuccessMessage(message);
      const newLog: AuditLogEntry = {
        id: `LOG-${Math.floor(Math.random() * 9000 + 1000)}`,
        timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
        action: actionName,
        user: "Admin (AP)",
        status: "SUCCESS",
        details: message,
      };
      setAuditLogs((prev) => [newLog, ...prev]);

      setTimeout(() => setActionSuccessMessage(null), 4000);
    }, 1200);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="amz-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h1 className="text-base font-bold text-amazon-primary flex items-center gap-2">
            <Settings className="w-5 h-5 text-amazon-navy" />
            System Administration, Health & Action Utilities
          </h1>
          <p className="text-xs text-amazon-secondary">
            Execute database re-indexing, cache invalidation, ML prediction triggers, and inspect system health.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs bg-blue-50 text-amazon-blue border border-blue-200 font-semibold px-2.5 py-1 rounded-amz flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            Security Level: HIGH (Admin Authenticated)
          </span>
        </div>
      </div>

      {/* Action Notification Alert */}
      {actionSuccessMessage && (
        <div className="amz-card p-3 bg-emerald-50 border-emerald-300 flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* Admin Action Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="amz-card p-4 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-amazon-border pb-2 mb-2">
              <span className="font-bold text-xs text-amazon-primary flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4 text-amazon-orange" />
                Cache & Index Control
              </span>
            </div>
            <p className="text-xs text-amazon-secondary">
              Flush Redis query cache and rebuild frontend summary views for immediate market price update.
            </p>
          </div>
          <button
            onClick={() => triggerAction("Flush Cache", "System analytics cache successfully cleared and re-indexed.")}
            disabled={isProcessing === "Flush Cache"}
            className="btn-primary w-full text-xs"
          >
            {isProcessing === "Flush Cache" ? "Processing..." : "Purge & Flush Cache"}
          </button>
        </div>

        {/* Card 2 */}
        <div className="amz-card p-4 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-amazon-border pb-2 mb-2">
              <span className="font-bold text-xs text-amazon-primary flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amazon-blue" />
                Commodity Alias Matcher
              </span>
            </div>
            <p className="text-xs text-amazon-secondary">
              Run fuzzy matching algorithm to link unmapped scrape raw names to canonical Commodity IDs.
            </p>
          </div>
          <button
            onClick={() => triggerAction("Re-index Aliases", "Commodity alias matcher linked 14 raw unmapped items.")}
            disabled={isProcessing === "Re-index Aliases"}
            className="btn-secondary w-full text-xs"
          >
            {isProcessing === "Re-index Aliases" ? "Processing..." : "Re-Index Commodity Aliases"}
          </button>
        </div>

        {/* Card 3 */}
        <div className="amz-card p-4 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-amazon-border pb-2 mb-2">
              <span className="font-bold text-xs text-amazon-primary flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-purple-600" />
                ML Prediction Engine
              </span>
            </div>
            <p className="text-xs text-amazon-secondary">
              Execute 7-day horizon forecasting models (ARIMA & XGBoost baselines) across all 18 markets.
            </p>
          </div>
          <button
            onClick={() => triggerAction("Run ML Forecasting", "ML Prediction pipeline generated 126 forward forecast rows.")}
            disabled={isProcessing === "Run ML Forecasting"}
            className="btn-cta w-full text-xs"
          >
            {isProcessing === "Run ML Forecasting" ? "Executing ML Models..." : "Trigger ML Forecasting Pipeline"}
          </button>
        </div>

        {/* Card 4 */}
        <div className="amz-card p-4 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-amazon-border pb-2 mb-2">
              <span className="font-bold text-xs text-amazon-primary flex items-center gap-1.5">
                <Database className="w-4 h-4 text-emerald-600" />
                Database Seed & Backup
              </span>
            </div>
            <p className="text-xs text-amazon-secondary">
              Create PostgreSQL database snapshot or re-seed default market & commodity registry fixtures.
            </p>
          </div>
          <button
            onClick={() => triggerAction("Create DB Backup", "PostgreSQL database snapshot exported: lankaprice_backup_20260828.sql")}
            disabled={isProcessing === "Create DB Backup"}
            className="btn-secondary w-full text-xs"
          >
            {isProcessing === "Create DB Backup" ? "Exporting..." : "Export SQL DB Backup"}
          </button>
        </div>
      </div>

      {/* Infrastructure Diagnostics & System Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Diagnostics (1 col) */}
        <div className="amz-card p-4 space-y-3">
          <div className="border-b border-amazon-border pb-2">
            <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
              <Server className="w-4 h-4 text-amazon-navy" />
              Infrastructure Diagnostics
            </h2>
            <p className="text-xs text-amazon-secondary">
              Real-time monitoring of underlying database pool and background workers.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center p-2 bg-[#F7F8F8] rounded border border-amazon-border-light">
              <span className="text-amazon-secondary">PostgreSQL Connection Pool</span>
              <span className="font-bold text-emerald-700">12 / 50 Active (18ms)</span>
            </div>

            <div className="flex justify-between items-center p-2 bg-[#F7F8F8] rounded border border-amazon-border-light">
              <span className="text-amazon-secondary">Supabase Realtime Pub/Sub</span>
              <span className="font-bold text-amazon-blue">84 Mobile App Clients</span>
            </div>

            <div className="flex justify-between items-center p-2 bg-[#F7F8F8] rounded border border-amazon-border-light">
              <span className="text-amazon-secondary">Python Scraper Worker Pool</span>
              <span className="font-bold text-emerald-700">4 / 4 Daemon Threads Online</span>
            </div>

            <div className="flex justify-between items-center p-2 bg-[#F7F8F8] rounded border border-amazon-border-light">
              <span className="text-amazon-secondary">PDF Raw Storage (data/raw)</span>
              <span className="font-bold text-amazon-primary font-mono">1.42 GB / 50 GB</span>
            </div>
          </div>
        </div>

        {/* Audit Log Timeline (2 cols) */}
        <div className="lg:col-span-2 amz-card p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-amazon-border pb-2">
            <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-amazon-orange" />
              Administrative Audit Log Timeline
            </h2>
            <span className="text-xs text-amazon-secondary font-mono">Immutable Log</span>
          </div>

          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>Log ID</th>
                  <th>Timestamp</th>
                  <th>Action Triggered</th>
                  <th>Initiator</th>
                  <th>Status</th>
                  <th>Execution Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono text-xs font-bold text-amazon-primary">{log.id}</td>
                    <td className="font-mono text-xs text-amazon-secondary whitespace-nowrap">{log.timestamp}</td>
                    <td className="font-semibold text-amazon-primary">{log.action}</td>
                    <td className="text-amazon-blue font-medium">{log.user}</td>
                    <td>
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded">
                        {log.status}
                      </span>
                    </td>
                    <td className="text-xs text-amazon-secondary">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
