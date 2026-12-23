import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Platform,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import Toast from 'react-native-toast-message';
import {
  ClientMembershipPayoutResponse,
  ClientPayoutInvoice,
  fetchClientInvoiceDocument,
  resolvePayoutInvoiceUrl,
} from '@/api/clientApi';
import GradientDivider from '@/components/GradientDivider';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const hasB2 = i + 1 < bytes.length;
    const hasB3 = i + 2 < bytes.length;
    const b2 = hasB2 ? bytes[i + 1] : 0;
    const b3 = hasB3 ? bytes[i + 2] : 0;

    const triplet = (b1 << 16) | (b2 << 8) | b3;
    output += BASE64_CHARS[(triplet >> 18) & 0x3f];
    output += BASE64_CHARS[(triplet >> 12) & 0x3f];
    output += hasB2 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    output += hasB3 ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return output;
};

const buildPdfViewerHtml = (base64Pdf: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #F1F5F9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .page-wrap {
      width: 100%;
      max-width: 780px;
      background: #FFFFFF;
      border-radius: 10px;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
      overflow: hidden;
    }
    canvas { width: 100%; height: auto; display: block; }
    #status {
      margin-top: 40px;
      color: #475569;
      font-size: 14px;
      font-weight: 600;
      text-align: center;
    }
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
</head>
<body>
  <div id="status">Rendering invoice...</div>
  <div id="pages"></div>
  <script>
    (async function () {
      const statusEl = document.getElementById('status');
      const pagesEl = document.getElementById('pages');
      try {
        if (!window.pdfjsLib) {
          statusEl.textContent = 'Preview unavailable offline.';
          return;
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const raw = atob(${JSON.stringify(base64Pdf)});
        const len = raw.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = raw.charCodeAt(i);
        const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
        statusEl.style.display = 'none';
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const vp = page.getViewport({ scale: 2.0 });
          const wrap = document.createElement('div');
          wrap.className = 'page-wrap';
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          wrap.appendChild(canvas);
          pagesEl.appendChild(wrap);
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        }
      } catch (e) {
        statusEl.textContent = 'Unable to render PDF preview.';
      }
    })();
  </script>
</body>
</html>
`;

export const getInvoiceDisplayMeta = (type?: string) => {
  const normalized = (type || '').toLowerCase();
  if (normalized === 'gym_invoice') {
    return {
      title: 'Gym Invoice',
      subtitle: 'Club membership tax invoice',
      icon: 'business-outline' as const,
      iconBg: '#FFEAEF',
      iconColor: '#E23744',
    };
  }
  if (normalized === 'fitfob_receipt') {
    return {
      title: 'FitFob Receipt',
      subtitle: 'Platform payment receipt',
      icon: 'receipt-outline' as const,
      iconBg: '#EEF2FF',
      iconColor: '#4F46E5',
    };
  }
  return {
    title: 'Payment Document',
    subtitle: 'Official transaction document',
    icon: 'document-text-outline' as const,
    iconBg: '#F1F5F9',
    iconColor: '#334155',
  };
};

export const getStatusBadgeStyle = (status?: string) => {
  const normalized = (status || '').toLowerCase();
  if (normalized === 'paid' || normalized === 'active' || normalized === 'ready') {
    return {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-700',
      label: normalized.toUpperCase(),
    };
  }
  if (normalized === 'pending' || normalized === 'processing' || normalized === 'paused') {
    return {
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-700',
      label: normalized.toUpperCase(),
    };
  }
  if (normalized === 'failed' || normalized === 'expired' || normalized === 'cancelled') {
    return {
      bg: 'bg-red-50 border-red-200',
      text: 'text-red-600',
      label: normalized.toUpperCase(),
    };
  }
  return {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
    label: (normalized || 'UNKNOWN').toUpperCase(),
  };
};

export const formatPaidAt = (paidAt?: string | null) => {
  if (!paidAt) return 'N/A';
  try {
    const d = new Date(paidAt);
    if (isNaN(d.getTime())) return paidAt;
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return paidAt;
  }
};

export const formatShortDate = (dateStr?: string | null) => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

export const formatPayoutPlanName = (plan?: string) => {
  if (!plan) return '';
  const clean = plan.toLowerCase().replace(/_/g, ' ').trim();
  if (clean === 'twelve months' || clean === '12 months' || clean === 'annual') {
    return '12 Months Plan';
  }
  if (clean === 'six months' || clean === '6 months') return '6 Months Plan';
  if (clean === 'three months' || clean === '3 months') return '3 Months Plan';
  if (clean === 'monthly' || clean === '1 month' || clean === 'one month') {
    return 'Monthly Plan';
  }
  return (
    clean
      .split(' ')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') + (clean.endsWith('plan') ? '' : ' Plan')
  );
};

export interface InvoiceViewerModalProps {
  visible: boolean;
  invoice: ClientPayoutInvoice | null;
  onClose: () => void;
}

/**
 * Fetches and previews an authenticated payout invoice/receipt inside an in-app modal.
 */
export function InvoiceViewerModal({ visible, invoice, onClose }: InvoiceViewerModalProps) {
  const insets = useSafeAreaInsets();

  const {
    data: docResult,
    isLoading: loading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['client-invoice-doc', invoice?.id, invoice?.downloadUrl],
    queryFn: () => fetchClientInvoiceDocument(invoice!.downloadUrl, invoice!.id),
    enabled: visible && Boolean(invoice),
    retry: 1,
  });

  const viewerSource = useMemo<{ html?: string; uri?: string } | null>(() => {
    if (!docResult) return null;
    if (docResult.redirectUrl) {
      return { uri: docResult.redirectUrl };
    }
    if (docResult.contentType.includes('text/html') && docResult.textContent) {
      return { html: docResult.textContent };
    }
    if (docResult.textContent && !docResult.contentType.includes('application/pdf')) {
      return {
        html: `<html><body style="font-family:sans-serif;padding:20px;white-space:pre-wrap;">${docResult.textContent}</body></html>`,
      };
    }
    if (docResult.bytes.length > 0) {
      const b64 = uint8ArrayToBase64(docResult.bytes);
      if (Platform.OS === 'ios') {
        return { uri: `data:application/pdf;base64,${b64}` };
      }
      return { html: buildPdfViewerHtml(b64) };
    }
    return null;
  }, [docResult]);

  const errorMsg = useMemo(() => {
    if (error) {
      const err: any = error;
      return (
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Unable to load invoice.'
      );
    }
    if (docResult && !viewerSource) {
      return 'Invoice file is empty.';
    }
    return null;
  }, [error, docResult, viewerSource]);

  const handleCopyNumber = async () => {
    if (!invoice?.number) return;
    await Clipboard.setStringAsync(invoice.number);
    Toast.show({
      type: 'success',
      text1: 'Copied Invoice Number',
      text2: invoice.number,
    });
  };

  const handleShareDetails = async () => {
    if (!invoice) return;
    const meta = getInvoiceDisplayMeta(invoice.type);
    const fullUrl = resolvePayoutInvoiceUrl(invoice.downloadUrl, invoice.id);
    try {
      await Share.share({
        title: `${meta.title} - ${invoice.number}`,
        message: `${meta.title}\nInvoice No: ${invoice.number}\nDownload: ${fullUrl}`,
      });
    } catch {}
  };

  if (!invoice) return null;
  const meta = getInvoiceDisplayMeta(invoice.type);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: '#FFFFFF',
          paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 12),
          paddingBottom: Math.max(insets.bottom, 12),
        }}>
        {/* Top Bar */}
        <View className="flex-row items-center justify-between border-b border-slate-100 px-4 py-3">
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
            <Ionicons name="close" size={20} color="#0F172A" />
          </TouchableOpacity>

          <View className="flex-1 px-3">
            <Text numberOfLines={1} className="text-center font-bold text-sm text-slate-900">
              {meta.title}
            </Text>
            <TouchableOpacity
              onPress={handleCopyNumber}
              activeOpacity={0.7}
              className="flex-row items-center justify-center mt-0.5">
              <Text numberOfLines={1} className="font-mono text-[11px] text-slate-500">
                {invoice.number}
              </Text>
              <Ionicons name="copy-outline" size={11} color="#64748B" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleShareDetails}
            activeOpacity={0.7}
            className="h-9 w-9 items-center justify-center rounded-full bg-rose-50">
            <Ionicons name="share-outline" size={18} color="#E23744" />
          </TouchableOpacity>
        </View>

        {/* Body */}
        <View className="flex-1 bg-slate-100">
          {loading ? (
            <View className="flex-1 items-center justify-center px-6">
              <ActivityIndicator size="large" color="#E23744" />
              <Text className="mt-3 text-xs font-semibold text-slate-500">
                Loading {meta.title}...
              </Text>
            </View>
          ) : errorMsg ? (
            <View className="flex-1 items-center justify-center px-6">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-red-50 mb-3">
                <Ionicons name="alert-circle-outline" size={28} color="#E23744" />
              </View>
              <Text className="font-bold text-base text-slate-900 text-center">
                Could not open invoice
              </Text>
              <Text className="mt-1.5 text-xs text-slate-500 text-center leading-5">
                {errorMsg}
              </Text>
              <TouchableOpacity
                onPress={() => refetch()}
                activeOpacity={0.85}
                className="mt-5 rounded-xl bg-[#E23744] px-5 py-2.5">
                <Text className="font-bold text-xs text-white">Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : viewerSource ? (
            <WebView
              source={viewerSource.html ? { html: viewerSource.html } : { uri: viewerSource.uri! }}
              style={{ flex: 1, backgroundColor: '#F1F5F9' }}
              originWhitelist={['*']}
              javaScriptEnabled
              scalesPageToFit
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export interface ClientPayoutCardProps {
  payout?: ClientMembershipPayoutResponse;
  membershipId: string;
  clubName?: string;
  planName?: string;
  membershipStatus?: string;
  endDate?: string | null;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onOpenInvoice: (invoice: ClientPayoutInvoice) => void;
}

/**
 * Displays a purchased membership's payout status, payment timestamp, and invoice/receipt download links,
 * visually separating active passes from archived expired memberships.
 */
export function ClientPayoutCard({
  payout,
  membershipId,
  clubName,
  planName,
  membershipStatus,
  endDate,
  isLoading = false,
  isError = false,
  onRetry,
  onOpenInvoice,
}: ClientPayoutCardProps) {
  const resolvedMembershipStatus = (
    payout?.membershipStatus && payout.membershipStatus !== 'unknown'
      ? payout.membershipStatus
      : membershipStatus || ''
  ).toLowerCase();
  const isExpired =
    resolvedMembershipStatus === 'expired' || resolvedMembershipStatus === 'cancelled';
  const isPaused = resolvedMembershipStatus === 'paused';

  const paymentStyle = getStatusBadgeStyle(payout?.paymentStatus);
  const memberStyle = getStatusBadgeStyle(resolvedMembershipStatus || payout?.membershipStatus);
  const invoices = payout?.invoices || [];
  const formattedPlan = formatPayoutPlanName(planName);
  const formattedEndDate = formatShortDate(endDate);

  const handleCopyMembershipId = async () => {
    if (!membershipId) return;
    await Clipboard.setStringAsync(membershipId);
    Toast.show({
      type: 'success',
      text1: 'Copied Membership ID',
      text2: membershipId,
    });
  };

  return (
    <View
      className={`mb-3.5 overflow-hidden rounded-2xl border ${
        isExpired
          ? 'border-slate-200 bg-slate-50/90'
          : isPaused
            ? 'border-amber-200/80 bg-white shadow-xs'
            : 'border-emerald-200/80 bg-white shadow-xs'
      }`}>
      {/* Top Status Banner Strip: Clearly separates Active vs Expired */}
      {isExpired ? (
        <View className="flex-row items-center justify-between border-b border-slate-200/80 bg-slate-200/60 px-4 py-2">
          <View className="flex-row items-center gap-1.5">
            <Ionicons name="time-outline" size={13} color="#475569" />
            <Text className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
              {resolvedMembershipStatus === 'cancelled'
                ? 'Cancelled Membership'
                : 'Expired Membership'}
            </Text>
          </View>
          {formattedEndDate ? (
            <Text className="text-[11px] font-semibold text-slate-500">
              Ended {formattedEndDate}
            </Text>
          ) : null}
        </View>
      ) : resolvedMembershipStatus ? (
        <View
          className={`flex-row items-center justify-between border-b px-4 py-1.5 ${
            isPaused
              ? 'border-amber-100 bg-amber-50/70'
              : 'border-emerald-100 bg-emerald-50/60'
          }`}>
          <View className="flex-row items-center gap-1.5">
            <View
              className={`h-2 w-2 rounded-full ${
                isPaused ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
            <Text
              className={`text-[10.5px] font-bold uppercase tracking-wider ${
                isPaused ? 'text-amber-700' : 'text-emerald-700'
              }`}>
              {isPaused ? 'Paused Pass' : 'Active Pass'}
            </Text>
          </View>
          {formattedEndDate ? (
            <Text className="text-[11px] font-semibold text-slate-500">
              Valid till {formattedEndDate}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View className="p-4">
        {/* Header Row */}
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-2">
            <Text
              numberOfLines={1}
              className={`font-bold text-[15.5px] ${
                isExpired ? 'text-slate-600' : 'text-slate-900'
              }`}>
              {clubName || 'Membership Purchase'}
            </Text>
            {formattedPlan ? (
              <Text
                numberOfLines={1}
                className={`mt-0.5 text-xs font-medium ${
                  isExpired ? 'text-slate-400' : 'text-slate-500'
                }`}>
                {formattedPlan}
              </Text>
            ) : null}
          </View>

          {payout && !payout.notFound ? (
            <View className="flex-row items-center gap-1.5">
              <View className={`rounded-full border px-2.5 py-0.5 ${paymentStyle.bg}`}>
                <Text className={`text-[10px] font-bold ${paymentStyle.text}`}>
                  {paymentStyle.label}
                </Text>
              </View>
              <View
                className={`rounded-full border px-2.5 py-0.5 ${
                  isExpired
                    ? 'border-slate-300 bg-slate-200/80'
                    : memberStyle.bg
                }`}>
                <Text
                  className={`text-[10px] font-bold ${
                    isExpired ? 'text-slate-600' : memberStyle.text
                  }`}>
                  {memberStyle.label}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Meta Box: Membership ID + Paid At */}
        <View
          className={`mt-3 rounded-xl border px-3.5 py-2.5 ${
            isExpired
              ? 'border-slate-200/80 bg-white/80'
              : 'border-slate-100 bg-slate-50/80'
          }`}>
          <TouchableOpacity
            onPress={handleCopyMembershipId}
            activeOpacity={0.75}
            className="flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Membership ID
              </Text>
              <Text
                className={`font-mono text-xs font-semibold mt-0.5 ${
                  isExpired ? 'text-slate-600' : 'text-slate-800'
                }`}>
                {payout?.membershipId || membershipId}
              </Text>
            </View>
            <Ionicons
              name="copy-outline"
              size={15}
              color={isExpired ? '#64748B' : '#E23744'}
            />
          </TouchableOpacity>

          {payout?.paidAt ? (
            <View className="mt-2 flex-row items-center justify-between border-t border-slate-200/70 pt-2">
              <Text className="text-[11px] font-medium text-slate-500">Paid On</Text>
              <Text
                className={`text-[11.5px] font-semibold ${
                  isExpired ? 'text-slate-600' : 'text-slate-800'
                }`}>
                {formatPaidAt(payout.paidAt)}
              </Text>
            </View>
          ) : null}
        </View>

        <View className="my-3">
          <GradientDivider />
        </View>

        {/* Invoices List / States */}
        {isLoading && !payout ? (
          <View className="flex-row items-center justify-center py-3">
            <ActivityIndicator size="small" color="#E23744" />
            <Text className="ml-2 text-xs font-medium text-slate-500">
              Loading invoices & receipts...
            </Text>
          </View>
        ) : isError && !payout ? (
          <View className="flex-row items-center justify-between rounded-xl bg-red-50/70 px-3 py-2.5">
            <Text className="flex-1 pr-2 text-xs font-medium text-red-600">
              Could not load payout details.
            </Text>
            {onRetry ? (
              <TouchableOpacity
                onPress={onRetry}
                activeOpacity={0.8}
                className="rounded-lg bg-white border border-red-200 px-3 py-1">
                <Text className="text-xs font-bold text-[#E23744]">Retry</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : payout?.notFound ? (
          <Text className="py-1 text-center text-xs text-slate-400">
            No online invoice available for this membership yet.
          </Text>
        ) : invoices.length === 0 ? (
          <Text className="py-1 text-center text-xs text-slate-400">
            No invoices generated yet for this membership.
          </Text>
        ) : (
          <View className="gap-2">
            <Text className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              {isExpired ? `Archived Invoices (${invoices.length})` : `Invoices & Receipts (${invoices.length})`}
            </Text>

            {invoices.map((inv) => {
              const meta = getInvoiceDisplayMeta(inv.type);
              const invStatus = getStatusBadgeStyle(inv.status);
              const isReady = (inv.status || '').toLowerCase() === 'ready';

              return (
                <TouchableOpacity
                  key={inv.id}
                  onPress={() => isReady && onOpenInvoice(inv)}
                  disabled={!isReady}
                  activeOpacity={0.8}
                  className={`flex-row items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2.5 ${
                    isExpired ? 'bg-white/90' : 'bg-white'
                  } ${isReady ? '' : 'opacity-60'}`}>
                  <View className="flex-row items-center flex-1 pr-2">
                    <View
                      style={{
                        backgroundColor: isExpired ? '#E2E8F0' : meta.iconBg,
                      }}
                      className="mr-2.5 h-9 w-9 items-center justify-center rounded-lg">
                      <Ionicons
                        name={meta.icon}
                        size={17}
                        color={isExpired ? '#475569' : meta.iconColor}
                      />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text
                          numberOfLines={1}
                          className={`font-bold text-xs ${
                            isExpired ? 'text-slate-700' : 'text-slate-900'
                          }`}>
                          {meta.title}
                        </Text>
                        <View className={`rounded-full border px-1.5 py-0.5 ${invStatus.bg}`}>
                          <Text className={`text-[9px] font-bold ${invStatus.text}`}>
                            {invStatus.label}
                          </Text>
                        </View>
                      </View>
                      <Text numberOfLines={1} className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {inv.number}
                      </Text>
                    </View>
                  </View>

                  <View
                    className={`flex-row items-center rounded-lg px-2.5 py-1.5 ${
                      isExpired
                        ? 'border border-slate-200 bg-slate-100'
                        : 'bg-[#FFEAEF]'
                    }`}>
                    <Ionicons
                      name="download-outline"
                      size={14}
                      color={isExpired ? '#475569' : '#E23744'}
                    />
                    <Text
                      className={`ml-1 font-bold text-[11px] ${
                        isExpired ? 'text-slate-700' : 'text-[#E23744]'
                      }`}>
                      View
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}
