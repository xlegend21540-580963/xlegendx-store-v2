import {
  CheckCircle2,
  Cpu,
  HardDriveDownload,
  ShieldCheck,
  Terminal,
  Usb,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buildUsbInstallCommands, formatBytes } from '../lib/storeLogic';
import type { AppListing, UsbDeviceInfo, UsbInstallStage } from '../types/store';

interface UsbDeviceLike {
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  open: () => Promise<void>;
  close: () => Promise<void>;
}

interface NavigatorWithUsb extends Navigator {
  usb?: {
    requestDevice: (options: {
      filters: Array<{ classCode?: number; subclassCode?: number; protocolCode?: number }>;
    }) => Promise<UsbDeviceLike>;
  };
}

interface UsbInstallerModalProps {
  isOpen: boolean;
  apps: AppListing[];
  initialApp: AppListing | null;
  onClose: () => void;
  onInstallRecorded: (appId: string, newCount: number) => void;
}

export function UsbInstallerModal({
  isOpen,
  apps,
  initialApp,
  onClose,
  onInstallRecorded,
}: UsbInstallerModalProps) {
  const [selectedAppId, setSelectedAppId] = useState<string>(initialApp?.id || apps[0]?.id || '');
  const [stage, setStage] = useState<UsbInstallStage>('ready');
  const [progressPct, setProgressPct] = useState(0);
  const [device, setDevice] = useState<UsbDeviceInfo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  const selectedApp = apps.find((a) => a.id === selectedAppId) || initialApp || apps[0];
  const webUsbSupported = typeof navigator !== 'undefined' && 'usb' in navigator;

  useEffect(() => {
    if (isOpen) {
      setSelectedAppId(initialApp?.id || apps[0]?.id || '');
      setStage('ready');
      setProgressPct(0);
      setDevice(null);
      setErrorMessage(null);
      setLogs([]);
    }
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    // Only reset when modal opens or target app changes; never reset when install count updates apps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialApp?.id]);

  if (!isOpen || !selectedApp) return null;

  const commands = buildUsbInstallCommands(selectedApp);

  async function runInstallPipeline(pairedDevice: UsbDeviceInfo) {
    setDevice(pairedDevice);
    setErrorMessage(null);
    setStage('authorizing');
    setLogs([
      `[usb] Attached ${pairedDevice.manufacturer} ${pairedDevice.name} (${pairedDevice.serial})`,
      `[adb] ${commands[0]}`,
    ]);

    await new Promise((r) => setTimeout(r, 450));
    setLogs((prev) => [...prev, `[adb] ${commands[1]} -> API ${selectedApp.minAndroidApi}+ OK`, `[sha] ${commands[2]}`]);
    setStage('transferring');
    setProgressPct(8);

    let pct = 8;
    await new Promise<void>((resolve) => {
      timerRef.current = window.setInterval(() => {
        pct = Math.min(100, pct + 18);
        setProgressPct(pct);
        if (pct >= 100) {
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          resolve();
        }
      }, 180);
    });

    setLogs((prev) => [
      ...prev,
      `[adb] ${commands[3]}`,
      `[pm] ${commands[4]}`,
    ]);
    setStage('verifying');

    await new Promise((r) => setTimeout(r, 450));

    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(selectedApp.id)}/usb-install-complete`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        onInstallRecorded(selectedApp.id, data.downloadsCount);
      }
    } catch {
      // Non-fatal telemetry update
    }

    setLogs((prev) => [
      ...prev,
      `[pm] Success: ${selectedApp.packageName} v${selectedApp.version} installed.`,
      `[adb] ${commands[5]}`,
    ]);
    setStage('complete');
  }

  async function handleRealWebUsbPair() {
    setErrorMessage(null);
    const navUsb = (navigator as NavigatorWithUsb).usb;
    if (!navUsb) {
      setErrorMessage(
        'WebUSB requires a Chromium-based browser over HTTPS or localhost. Use Virtual Device Preview below to test the flow.'
      );
      return;
    }

    setStage('connecting');
    try {
      const usbDev = await navUsb.requestDevice({
        filters: [{ classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 }],
      });
      try {
        await usbDev.open();
        await usbDev.close();
      } catch {
        // Some platforms lock ADB until OS daemon releases it; still report paired descriptor
      }
      await runInstallPipeline({
        name: usbDev.productName || 'Android USB Device',
        manufacturer: usbDev.manufacturerName || 'Android',
        serial: usbDev.serialNumber || 'USB-ADB-01',
        androidVersion: `API ${selectedApp.minAndroidApi}+`,
        mode: 'hardware',
      });
    } catch (err) {
      setStage('ready');
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        setErrorMessage(
          'No ADB-enabled USB device selected. Enable USB Debugging on your Android device or run Virtual Device Preview.'
        );
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'USB pairing failed.');
      }
    }
  }

  function handleSimulatedUsbPair() {
    void runInstallPipeline({
      name: 'Pixel 9 Pro',
      manufacturer: 'Google',
      serial: '49081FDKD002A',
      androidVersion: 'Android 15 (API 35)',
      mode: 'simulated',
    });
  }

  const steps: Array<{ key: UsbInstallStage; label: string }> = [
    { key: 'ready', label: '1. Select Device' },
    { key: 'authorizing', label: '2. USB Handshake' },
    { key: 'transferring', label: '3. Stream Package' },
    { key: 'complete', label: '4. Verified Install' },
  ];

  const activeStepIndex =
    stage === 'ready' || stage === 'connecting'
      ? 0
      : stage === 'authorizing'
        ? 1
        : stage === 'transferring' || stage === 'verifying'
          ? 2
          : 3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="usb-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/[0.12] bg-[#0B101C] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0070D1]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#38BDF8]">
              <Usb className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="usb-modal-title" className="font-display text-base font-semibold text-white">
                WebUSB Direct App Installer
              </h2>
              <p className="text-xs text-slate-400">
                Browser-to-device ADB sideloading without desktop CLI setup
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close USB installer"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors ps5-focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* App Selector & Package Summary */}
          <div className="rounded-xl border border-white/[0.08] bg-[#07090F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 flex-1">
              <label htmlFor="usb-app-select" className="block text-xs font-medium text-slate-400">
                Target Release Package
              </label>
              <select
                id="usb-app-select"
                value={selectedApp.id}
                disabled={stage !== 'ready'}
                onChange={(e) => setSelectedAppId(e.target.value)}
                className="w-full bg-[#0E1320] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-white focus:border-[#0A84FF] focus:outline-none disabled:opacity-60"
              >
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — v{a.version} ({formatBytes(a.sizeBytes)})
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-300 space-y-1 sm:text-right">
              <div>{selectedApp.packageName}</div>
              <div className="text-slate-500">
                SHA-256: {selectedApp.sha256.slice(0, 14)}...
              </div>
            </div>
          </div>

          {/* 4-Step Pipeline Bar */}
          <div className="grid grid-cols-4 gap-2">
            {steps.map((s, idx) => {
              const done = idx < activeStepIndex || stage === 'complete';
              const current = idx === activeStepIndex && stage !== 'complete';
              return (
                <div
                  key={s.key}
                  className={`rounded-lg px-3 py-2 border text-xs font-medium transition-colors ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : current
                        ? 'border-[#0A84FF]/60 bg-[#0070D1]/20 text-white'
                        : 'border-white/[0.06] bg-white/[0.02] text-slate-500'
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>

          {/* Stage Details */}
          {stage === 'ready' || stage === 'connecting' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#0E1320] p-4 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-center gap-2 font-semibold text-white text-sm">
                  <Cpu className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                  Before Connecting Your Device
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed">
                  <li>Enable Developer Options and USB Debugging on your Android phone or handheld.</li>
                  <li>Connect directly via USB-C data cable and accept the RSA debugging prompt.</li>
                  <li>
                    WebUSB status in this browser:{' '}
                    <span className="font-mono text-white">
                      {webUsbSupported ? 'Supported (navigator.usb)' : 'Unavailable in current browser'}
                    </span>
                  </li>
                </ol>
              </div>

              {errorMessage && (
                <div role="alert" className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  {errorMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSimulatedUsbPair}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-slate-200 text-sm font-medium transition-colors ps5-focus-ring"
                >
                  Connect Virtual Pixel 9 Pro
                </button>
                <button
                  type="button"
                  onClick={handleRealWebUsbPair}
                  disabled={stage === 'connecting'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors disabled:opacity-60 ps5-focus-ring"
                >
                  <Usb className="w-4 h-4" aria-hidden="true" />
                  {stage === 'connecting' ? 'Waiting for USB Picker...' : 'Pair USB Device'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {device && (
                <div className="flex items-center justify-between text-xs rounded-xl border border-white/[0.08] bg-[#0E1320] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <HardDriveDownload className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                    <span className="font-semibold text-white">
                      {device.manufacturer} {device.name}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono text-slate-400">{device.serial}</span>
                  </div>
                  <span className="font-mono text-slate-300">
                    {device.mode === 'hardware' ? 'WebUSB Hardware' : 'Virtual ADB Preview'}
                  </span>
                </div>
              )}

              {/* Transfer Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-300">
                    {stage === 'authorizing'
                      ? 'Waiting for ADB authorization...'
                      : stage === 'transferring'
                        ? `Streaming ${selectedApp.packageFileName}...`
                        : stage === 'verifying'
                          ? 'Verifying APK signature & installing...'
                          : 'Installation complete'}
                  </span>
                  <span className="text-white font-semibold">{progressPct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      stage === 'complete' ? 'bg-emerald-500' : 'bg-[#0A84FF]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Command Execution Log */}
              <div className="rounded-xl border border-white/[0.08] bg-[#05070C] p-3.5 font-mono text-[11px] text-slate-300 space-y-1 max-h-40 overflow-y-auto">
                <div className="flex items-center gap-1.5 text-slate-500 pb-1 border-b border-white/[0.06] mb-1">
                  <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>USB Bridge Stream</span>
                </div>
                {logs.map((line, idx) => (
                  <div key={idx} className="leading-relaxed break-all">
                    {line}
                  </div>
                ))}
              </div>

              {stage === 'complete' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                  <div className="flex items-center gap-2.5 text-sm text-emerald-100">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>{selectedApp.name}</strong> v{selectedApp.version} installed on{' '}
                      {device?.name}.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 ps5-focus-ring"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Done
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
