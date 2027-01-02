import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  X,
  ShieldCheck,
  CreditCard,
  Truck,
  CheckCircle2,
  Lock,
  ArrowRight,
  Phone,
  Mail,
  User,
  MapPin,
  Compass,
  Loader2,
  Printer,
  FileText,
  AlertCircle,
} from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useCurrency } from "../../context/CurrencyContext";
import { useAuth } from "../../context/AuthContext";
import {
  Order,
  fetchPaystackConfig,
  createOrder,
  verifyPaystackPayment,
  initializePaystackTransaction,
} from "../../lib/api";
import {
  GHANA_REGIONS,
  getCitiesForRegion,
  formatGhanaDigitalAddress,
  isValidGhanaDigitalAddress,
} from "../../lib/ghanaLocations";
import { LocationPickerModal } from "../checkout/LocationPickerModal";

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        currency?: string;
        ref: string;
        metadata?: Record<string, any>;
        callback: (response: { reference: string; status?: string }) => void;
        onClose: () => void;
      }) => { openIframe: () => void };
    };
  }
}

const DEFAULT_REGION = "Greater Accra";
const DEFAULT_CITY = getCitiesForRegion(DEFAULT_REGION)[0];

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatGhsFromCents(cents: number): string {
  return `GH₵ ${(Number(cents || 0) / 100).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function openOfficialReceiptWindow(ord: Order) {
  const popup = window.open("", "_blank", "width=820,height=920");
  if (!popup) return false;

  const issuedAt = new Date(ord.createdAt || Date.now()).toLocaleString("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const rows = (ord.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(item.name)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">
            ${escapeHtml(item.brand)} · Size: ${escapeHtml(item.sizeLabel)}${item.sellerStore ? ` · ${escapeHtml(item.sellerStore)}` : ""}
          </div>
        </td>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">${escapeHtml(item.qty)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatGhsFromCents(item.unitPriceCents)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${formatGhsFromCents(item.unitPriceCents * item.qty)}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Official Receipt — ${escapeHtml(ord.orderNo)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #f8fafc;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 36px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .brand {
      font-size: 28px;
      font-weight: 900;
      letter-spacing: -0.04em;
    }
    .brand span { color: #c8a24a; }
    .badge {
      display: inline-block;
      margin-top: 6px;
      padding: 4px 10px;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-radius: 999px;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 24px;
      font-size: 12px;
      line-height: 1.6;
    }
    .box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
    }
    .label {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 6px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      margin-bottom: 20px;
    }
    thead th {
      text-align: left;
      padding: 10px;
      font-size: 10px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #475569;
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
    }
    .totals {
      width: 280px;
      margin-left: auto;
      font-size: 13px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      color: #475569;
    }
    .totals-row.grand {
      border-top: 2px solid #0f172a;
      margin-top: 6px;
      padding-top: 10px;
      font-size: 16px;
      font-weight: 900;
      color: #0f172a;
    }
    .legal {
      margin-top: 28px;
      padding-top: 16px;
      border-top: 1px dashed #cbd5e1;
      font-size: 11px;
      color: #64748b;
      line-height: 1.6;
    }
    .actions {
      text-align: center;
      margin-top: 20px;
    }
    .btn {
      padding: 10px 20px;
      border: 0;
      border-radius: 8px;
      background: #0f172a;
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: 0; box-shadow: none; padding: 16px; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">CYYBRID<span>.</span></div>
        <div style="font-size:12px;color:#475569;margin-top:4px;">Official Electronic Payment Receipt</div>
        <div class="badge">Payment Verified</div>
      </div>
      <div style="text-align:right;font-size:12px;line-height:1.6;">
        <div><strong>Receipt / Order:</strong> ${escapeHtml(ord.orderNo)}</div>
        <div><strong>Tracking Code:</strong> ${escapeHtml(ord.trackingCode)}</div>
        <div><strong>Issued:</strong> ${escapeHtml(issuedAt)}</div>
        ${ord.paystackRef ? `<div><strong>Paystack Ref:</strong> ${escapeHtml(ord.paystackRef)}</div>` : ""}
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="label">Billed &amp; Shipped To</div>
        <div style="font-weight:700;font-size:13px;">${escapeHtml(ord.customerName)}</div>
        <div>${escapeHtml(ord.phone)}</div>
        <div>${escapeHtml(ord.email)}</div>
        <div style="margin-top:4px;">${escapeHtml(ord.address)}</div>
        <div>${escapeHtml(ord.city)}, ${escapeHtml(ord.region)}</div>
        ${ord.postalCode ? `<div><strong>GhanaPost GPS:</strong> ${escapeHtml(ord.postalCode)}</div>` : ""}
      </div>
      <div class="box">
        <div class="label">Payment &amp; Dispatch Details</div>
        <div><strong>Method:</strong> ${escapeHtml((ord.paymentMethod || "paystack").toUpperCase())}</div>
        <div><strong>Payment Status:</strong> ${escapeHtml((ord.paymentStatus || "paid").toUpperCase())}</div>
        <div><strong>Order Status:</strong> ${escapeHtml((ord.status || "confirmed").toUpperCase())}</div>
        <div><strong>Est. Delivery:</strong> ${escapeHtml(ord.estimatedDelivery)}</div>
        ${ord.deliveryNotes ? `<div style="margin-top:4px;"><strong>Notes:</strong> ${escapeHtml(ord.deliveryNotes)}</div>` : ""}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item Description</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Unit Price</th>
          <th style="text-align:right;">Line Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span>Subtotal</span>
        <span>${formatGhsFromCents(ord.subtotalCents)}</span>
      </div>
      <div class="totals-row">
        <span>Delivery &amp; Insurance</span>
        <span>${ord.shippingCents === 0 ? "COMPLIMENTARY" : formatGhsFromCents(ord.shippingCents)}</span>
      </div>
      ${
        ord.discountCents > 0
          ? `<div class="totals-row" style="color:#047857;">
              <span>Discount</span>
              <span>-${formatGhsFromCents(ord.discountCents)}</span>
            </div>`
          : ""
      }
      <div class="totals-row grand">
        <span>Total Paid</span>
        <span>${formatGhsFromCents(ord.totalCents)}</span>
      </div>
    </div>

    <div class="legal">
      <strong>Terms, Returns &amp; Consumer Notice:</strong> This electronic receipt confirms verified payment received by CYYBRID.
      All goods are covered by our 7-day inspection and return window for unworn, unopened items in original packaging with proof of purchase.
      Perishable, personal-care, and unsealed fragrance items may be excluded for hygiene reasons unless delivered damaged or incorrect.
      For courier support or warranty claims, quote your Order Reference (${escapeHtml(ord.orderNo)}) on our tracking page.
    </div>

    <div class="actions">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
  </div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

export function CheckoutModal() {
  const {
    cart,
    isCheckoutOpen,
    closeCheckout,
    clearCart,
    subtotalCents,
    shippingCents,
    discountCents,
    totalCents,
  } = useCart();
  const { formatPrice } = useCurrency();
  const { user, addRewardPoints } = useAuth();

  const initialRegion =
    user?.addresses?.[0]?.region && GHANA_REGIONS.includes(user.addresses[0].region)
      ? user.addresses[0].region
      : DEFAULT_REGION;
  const initialCities = getCitiesForRegion(initialRegion);
  const initialCity =
    user?.addresses?.[0]?.city && initialCities.includes(user.addresses[0].city)
      ? user.addresses[0].city
      : initialCities[0];

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    address: user?.addresses?.[0]?.street || "",
    region: initialRegion,
    city: initialCity,
    digitalAddress: user?.addresses?.[0]?.digitalAddress || "",
    deliveryNotes: "",
  });

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [paystackConfig, setPaystackConfig] = useState<{
    loaded: boolean;
    enabled: boolean;
    publicKey: string;
    currency: string;
  }>({
    loaded: false,
    enabled: false,
    publicKey: "",
    currency: "GHS",
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const cityOptions = useMemo(() => getCitiesForRegion(formData.region), [formData.region]);

  useEffect(() => {
    if (!isCheckoutOpen) return;
    let active = true;
    fetchPaystackConfig().then((cfg) => {
      if (!active) return;
      setPaystackConfig({
        loaded: true,
        enabled: Boolean(cfg.enabled || cfg.publicKey),
        publicKey: cfg.publicKey || "",
        currency: cfg.currency || "GHS",
      });
    });
    return () => {
      active = false;
    };
  }, [isCheckoutOpen]);

  useEffect(() => {
    if (user) {
      const nextRegion =
        user.addresses?.[0]?.region && GHANA_REGIONS.includes(user.addresses[0].region)
          ? user.addresses[0].region
          : undefined;
      setFormData((prev) => {
        const region = nextRegion || prev.region || DEFAULT_REGION;
        const cities = getCitiesForRegion(region);
        const preferredCity = user.addresses?.[0]?.city;
        const city =
          preferredCity && cities.includes(preferredCity)
            ? preferredCity
            : cities.includes(prev.city)
            ? prev.city
            : cities[0];
        return {
          ...prev,
          name: user.name || prev.name,
          email: user.email || prev.email,
          phone: user.phone || prev.phone,
          address: user.addresses?.[0]?.street || prev.address,
          region,
          city,
          digitalAddress: user.addresses?.[0]?.digitalAddress || prev.digitalAddress,
        };
      });
    }
  }, [user]);

  if (!isCheckoutOpen) return null;

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    if (name === "region") {
      const cities = getCitiesForRegion(value);
      setFormData((prev) => ({
        ...prev,
        region: value,
        city: cities[0] || "",
      }));
      return;
    }
    if (name === "digitalAddress") {
      setFormData((prev) => ({
        ...prev,
        digitalAddress: formatGhanaDigitalAddress(value),
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLocationPicked = (loc: { address: string; city: string; region: string }) => {
    const matchedRegion =
      GHANA_REGIONS.find((r) => r.toLowerCase() === loc.region.trim().toLowerCase()) ||
      formData.region ||
      DEFAULT_REGION;
    const validCities = getCitiesForRegion(matchedRegion);
    const matchedCity =
      validCities.find((c) => c.toLowerCase() === loc.city.trim().toLowerCase()) ||
      validCities[0] ||
      loc.city;

    setFormData((prev) => ({
      ...prev,
      address: loc.address,
      region: matchedRegion,
      city: matchedCity,
    }));
    success("Location Verified", `${loc.address}, ${matchedCity} pinned for delivery.`);
  };

  const finalizeVerifiedOrder = async (reference: string) => {
    try {
      const verification = await verifyPaystackPayment(reference);
      if (!verification.verified) {
        error(
          "Payment Not Verified",
          verification.error || `Transaction status: ${verification.status || "unverified"}. No order was placed.`
        );
        return;
      }

      const orderPayload = {
        customerName: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim() || formData.digitalAddress.trim().toUpperCase(),
        city: formData.city,
        region: formData.region,
        postalCode: formData.digitalAddress.trim().toUpperCase(),
        deliveryNotes: formData.deliveryNotes.trim(),
        subtotalCents,
        shippingCents,
        discountCents,
        totalCents,
        currency: paystackConfig.currency || "GHS",
        paymentStatus: "paid",
        paymentMethod: verification.channel ? `paystack (${verification.channel})` : "paystack",
        paystackRef: verification.reference || reference,
        acceptedTermsAt: new Date().toISOString(),
        items: cart.map((item) => ({
          productId: item.productId,
          sellerId: item.sellerId,
          sellerStore: item.sellerStore,
          name: item.name,
          brand: item.brand,
          category: item.category,
          sizeLabel: item.sizeLabel,
          image: item.image,
          qty: item.qty,
          unitPriceCents: item.unitPriceCents,
        })),
      };

      const res = await createOrder(orderPayload);
      setCompletedOrder(res.order);
      clearCart();
      const earnedPoints = Math.max(10, Math.floor(totalCents / 10000));
      addRewardPoints(earnedPoints);
      success("Order Confirmed", `Payment verified. Receipt ${res.order.orderNo} is ready.`);
    } catch (err: any) {
      error(
        "Order Finalization Issue",
        err?.message ||
          `Payment ref ${reference} was received, but saving the order failed. Please contact support with this reference.`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePaystackPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      error("Cart Empty", "Please add at least one item before checking out.");
      return;
    }
    if (!formData.name.trim() || !formData.phone.trim()) {
      error("Missing Details", "Please fill in your full name and phone number.");
      return;
    }
    if (!formData.region || !formData.city) {
      error("Select Delivery Location", "Please choose your Region and City / Town.");
      return;
    }
    if (!formData.digitalAddress.trim() || !isValidGhanaDigitalAddress(formData.digitalAddress)) {
      error("Valid GhanaPost GPS Required", "Please enter your GhanaPost GPS digital address (e.g. GA-183-8164).");
      return;
    }
    if (!acceptedTerms) {
      error("Terms Required", "Please accept the Terms of Sale, Privacy Policy & Return Policy to continue.");
      return;
    }

    const emailForPaystack = formData.email.trim() || "customer@cyybrid.local";
    const reference = `CYYBRID_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // 1. Primary path: Inline Paystack popup when publicKey is available
    if (paystackConfig.publicKey && window.PaystackPop) {
      setIsProcessing(true);
      try {
        const handler = window.PaystackPop.setup({
          key: paystackConfig.publicKey,
          email: emailForPaystack,
          amount: Math.round(totalCents),
          currency: paystackConfig.currency || "GHS",
          ref: reference,
          metadata: {
            custom_fields: [
              { display_name: "Customer Name", variable_name: "customer_name", value: formData.name.trim() },
              { display_name: "Phone", variable_name: "phone", value: formData.phone.trim() },
              { display_name: "Region", variable_name: "region", value: formData.region },
              { display_name: "City", variable_name: "city", value: formData.city },
            ],
          },
          callback: (response) => {
            void finalizeVerifiedOrder(response.reference || reference);
          },
          onClose: () => {
            setIsProcessing(false);
            info("Payment Cancelled", "You closed the payment window. No charge was completed.");
          },
        });
        handler.openIframe();
        return;
      } catch (err: any) {
        setIsProcessing(false);
        error("Paystack Popup Error", err?.message || "Could not launch Paystack checkout.");
        return;
      }
    }

    // 2. Fallback path: Server-side Paystack redirect initialization when secret key is configured
    if (paystackConfig.enabled) {
      setIsProcessing(true);
      try {
        const init = await initializePaystackTransaction({
          email: emailForPaystack,
          amountCents: Math.round(totalCents),
          reference,
          callbackUrl: `${window.location.origin}/track`,
          metadata: {
            customerName: formData.name.trim(),
            phone: formData.phone.trim(),
            region: formData.region,
            city: formData.city,
            digitalAddress: formData.digitalAddress.trim().toUpperCase(),
          },
        });
        sessionStorage.setItem(
          "cyybrid_pending_paystack",
          JSON.stringify({ reference: init.reference, formData, subtotalCents, shippingCents, discountCents, totalCents })
        );
        window.location.href = init.authorizationUrl;
        return;
      } catch (err: any) {
        setIsProcessing(false);
        error("Payment Initialization Failed", err?.message || "Could not start Paystack payment.");
        return;
      }
    }

    // 3. Not configured yet on server
    error(
      "Paystack Keys Missing",
      "Admin must add PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY in Vercel Environment Variables to accept live payments."
    );
  };

  const handlePrintReceipt = () => {
    if (!completedOrder) return;
    const ok = openOfficialReceiptWindow(completedOrder);
    if (!ok) {
      error("Popup Blocked", "Please allow popups for this site to print or save your official receipt.");
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
        <div className="relative w-full max-w-2xl bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
          {/* Close Button */}
          <button
            type="button"
            onClick={closeCheckout}
            aria-label="Close checkout"
            className="absolute top-4 right-4 z-20 p-2 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {completedOrder ? (
            /* Order Confirmation & Receipt Screen */
            <div className="p-6 sm:p-10 text-center space-y-6 overflow-y-auto">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
                <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>

              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">
                  Paystack Payment Verified &amp; Official Receipt Ready
                </span>
                <h2 className="text-2xl sm:text-3xl font-black font-heading text-slate-950 mt-3">
                  Thank You, {completedOrder.customerName}!
                </h2>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Your order is confirmed and saved. You can print or save your official receipt below or track courier dispatch in real time.
                </p>
              </div>

              {/* Order & Receipt Details Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 max-w-lg mx-auto text-left space-y-2.5 font-mono text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="text-slate-500 uppercase">Order Reference</span>
                  <span className="text-slate-900 font-bold">{completedOrder.orderNo}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="text-slate-500 uppercase">Tracking Code</span>
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    {completedOrder.trackingCode}
                  </span>
                </div>
                {completedOrder.paystackRef && (
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                    <span className="text-slate-500 uppercase">Paystack Ref</span>
                    <span className="text-slate-800 truncate max-w-[220px]">{completedOrder.paystackRef}</span>
                  </div>
                )}
                <div className="flex justify-between items-start pb-2 border-b border-slate-200 gap-3">
                  <span className="text-slate-500 uppercase shrink-0">Destination</span>
                  <span className="text-slate-800 text-right">
                    {completedOrder.address}, {completedOrder.city}, {completedOrder.region}
                    {completedOrder.postalCode ? ` (${completedOrder.postalCode})` : ""}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="text-slate-500 uppercase">Amount Paid</span>
                  <span className="text-slate-950 font-black">{formatGhsFromCents(completedOrder.totalCents)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 uppercase">Estimated Delivery</span>
                  <span className="text-slate-900 font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    {completedOrder.estimatedDelivery}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center max-w-lg mx-auto">
                <button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="px-5 py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs font-mono uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md flex-1"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeCheckout();
                    navigate(`/track?order=${completedOrder.orderNo}`);
                  }}
                  className="px-5 py-3.5 bg-slate-950 text-white font-bold text-xs font-mono uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-black transition-colors shadow-lg flex-1"
                >
                  <Truck className="w-4 h-4 text-emerald-400" />
                  <span>Track Courier</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeCheckout();
                  navigate("/shop");
                }}
                className="text-xs font-mono font-bold text-slate-500 hover:text-slate-900 underline"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            /* Checkout Form */
            <form onSubmit={handlePaystackPayment} className="flex flex-col flex-1 overflow-y-auto">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50 shrink-0">
                <div className="flex items-center gap-3 pr-8">
                  <div className="p-2.5 rounded-xl bg-slate-900 text-white">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-lg text-slate-950">
                      Secure Checkout
                    </h3>
                    <p className="text-xs text-slate-500">
                      Select your Ghana region &amp; city, review terms, and pay securely via Paystack.
                    </p>
                  </div>
                </div>
              </div>

              {/* Form Fields */}
              <div className="p-5 sm:p-6 space-y-5 flex-1 overflow-y-auto">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-heading">
                      1. Delivery Details
                    </h4>
                    <button
                      type="button"
                      onClick={() => setMapPickerOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-full border border-indigo-200 transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Pin on Map</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleInputChange}
                          placeholder="Kwame Mensah"
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Email (for Receipt) *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          name="email"
                          required
                          value={formData.email}
                          onChange={handleInputChange}
                          placeholder="you@example.com"
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Phone Number (Courier Call / SMS) *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          name="phone"
                          required
                          value={formData.phone}
                          onChange={handleInputChange}
                          placeholder="024 123 4567"
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all font-mono"
                        />
                      </div>
                    </div>

                    {/* Cascading Region -> City / Town */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Region *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <select
                          name="region"
                          required
                          value={formData.region}
                          onChange={handleInputChange}
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                        >
                          {GHANA_REGIONS.map((region) => (
                            <option key={region} value={region}>
                              {region}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        City / Town *
                      </label>
                      <select
                        name="city"
                        required
                        value={formData.city}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                      >
                        {cityOptions.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        GhanaPost GPS *
                      </label>
                      <input
                        type="text"
                        name="digitalAddress"
                        required
                        maxLength={12}
                        autoCapitalize="characters"
                        value={formData.digitalAddress}
                        onChange={handleInputChange}
                        placeholder="GA-183-8164"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Street Address &amp; Landmark (Optional)
                      </label>
                      <input
                        type="text"
                        name="address"
                        value={formData.address}
                        onChange={handleInputChange}
                        placeholder="House No. / Street / Nearest Landmark"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Delivery Instructions (Optional)
                    </label>
                    <input
                      type="text"
                      name="deliveryNotes"
                      value={formData.deliveryNotes}
                      onChange={handleInputChange}
                      placeholder="Call at gate / Leave at reception"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                {/* Payment Method Box */}
                <div className="pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2 font-heading">
                    2. Payment Method
                  </h4>
                  <div className="p-4 rounded-2xl border-2 border-slate-900 bg-slate-50/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full border-4 border-slate-900 bg-white shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-950">
                          Paystack — Mobile Money, Visa &amp; Mastercard
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {paystackConfig.publicKey
                            ? "Instant encrypted checkout with official electronic receipt."
                            : paystackConfig.enabled
                            ? "Redirects securely to Paystack hosted checkout."
                            : "Awaiting Paystack API keys in Vercel environment settings."}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-md border border-slate-200 shrink-0">
                      <ShieldCheck
                        className={`w-3.5 h-3.5 ${
                          paystackConfig.enabled ? "text-emerald-600" : "text-amber-500"
                        }`}
                      />
                      <span>{paystackConfig.enabled ? "Secured" : "Setup"}</span>
                    </div>
                  </div>
                  {paystackConfig.loaded && !paystackConfig.enabled && (
                    <div
                      role="status"
                      className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Online payments require <code className="font-mono font-bold">PAYSTACK_PUBLIC_KEY</code> and{" "}
                        <code className="font-mono font-bold">PAYSTACK_SECRET_KEY</code> to be configured in Vercel Environment Variables.
                      </span>
                    </div>
                  )}
                </div>

                {/* Cart Order Summary */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Order Subtotal ({cart.reduce((sum, i) => sum + i.qty, 0)} items)</span>
                    <span className="font-mono font-bold text-slate-900">{formatPrice(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Delivery ({formData.city}, {formData.region})</span>
                    <span className="font-mono font-bold text-emerald-600">
                      {shippingCents === 0 ? "COMPLIMENTARY" : formatPrice(shippingCents)}
                    </span>
                  </div>
                  {discountCents > 0 && (
                    <div className="flex justify-between text-xs text-emerald-600 font-semibold">
                      <span>Discount Applied</span>
                      <span className="font-mono">-{formatPrice(discountCents)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-slate-950 pt-2 border-t border-slate-200">
                    <span>Total Due</span>
                    <span className="font-heading font-black text-slate-950 text-base">
                      {formatPrice(totalCents)}
                    </span>
                  </div>
                </div>

                {/* Legal Terms Acceptance */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer hover:border-slate-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-950"
                  />
                  <span className="text-[11px] text-slate-600 leading-relaxed">
                    I agree to the CYYBRID.{" "}
                    <Link
                      to="/faq"
                      onClick={closeCheckout}
                      className="font-bold text-slate-900 underline hover:text-amber-700"
                    >
                      Terms of Sale, Privacy Policy &amp; Return Policy
                    </Link>{" "}
                    and understand an official electronic receipt will be issued upon verified payment.
                  </span>
                </label>
              </div>

              {/* Footer Submit Button */}
              <div className="p-5 sm:p-6 border-t border-slate-100 bg-slate-50/50 shrink-0">
                <button
                  type="submit"
                  disabled={isProcessing || cart.length === 0}
                  className="w-full py-4 bg-slate-950 hover:bg-black text-white font-bold text-xs font-mono uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 shadow-xl disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Processing Payment...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-emerald-400" />
                      <span>Pay {formatPrice(totalCents)} Securely</span>
                      <FileText className="w-4 h-4 opacity-70" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Mapbox / Location Picker Modal */}
      <LocationPickerModal
        isOpen={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        onSelectLocation={handleLocationPicked}
      />
    </>
  );
}
