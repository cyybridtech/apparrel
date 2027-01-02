import React, { useState, useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Lock,
  Plus,
  RefreshCw,
  Package,
  Truck,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit,
  ExternalLink,
  ShieldCheck,
  Search,
  SlidersHorizontal,
  ArrowRight,
  LogOut,
  KeyRound,
  Eye,
  Check,
  Zap,
  Clock,
  DollarSign,
  ChevronRight,
  Layers,
  History,
  Boxes,
  Sparkles,
  Phone,
  MapPin,
  FileText,
  Copy,
  Image as ImageIcon,
  Minus,
  X,
  Store,
  Users,
  CreditCard,
  Building2,
  Send,
  UserCheck,
  Mail,
  Navigation,
  UserPlus,
  ToggleLeft,
  ToggleRight,
  LayoutDashboard,
  Menu,
  User as UserIcon,
  Upload,
} from "lucide-react";
import {
  fetchSellerProducts,
  saveSellerProduct,
  deleteSellerProduct,
  restockSellerProduct,
  fetchSellerOrders,
  updateSellerOrderStatus,
  fetchSellerAnalytics,
  fetchAdminOverview,
  triggerSellerPayout,
  fetchAuditLogs,
  fetchInventoryLogs,
  fetchAdminTeam,
  addAdminTeamMember,
  updateAdminTeamMember,
  deleteAdminTeamMember,
  fetchAdminSlides,
  createAdminSlide,
  updateAdminSlide,
  deleteAdminSlide,
  HeroSlideItem,
  completeSecuritySetup,
  authLogin,
  fetchCurrentUser,
  Product,
  Order,
  SellerAnalytics,
  SuperAdminOverview,
  SellerPayout,
  AuditLog,
  InventoryLog,
  Seller,
  User,
  TeamMember,
} from "../lib/api";
import { useToast } from "../context/ToastContext";
import { formatPrice, formatDateTime } from "../lib/utils";

const ORDER_STAGES: { key: Order["status"]; label: string }[] = [
  { key: "confirmed", label: "1. Confirmed / Paid" },
  { key: "processing", label: "2. Packaging & QC" },
  { key: "dispatched", label: "3. Dispatched" },
  { key: "in_transit", label: "4. In Transit" },
  { key: "out_for_delivery", label: "5. Out for Delivery" },
  { key: "delivered", label: "6. Delivered" },
];

const CATEGORY_SIZE_PRESETS: Record<
  string,
  { label: string; hint: string; defaults: string[]; options: string[] }
> = {
  sneakers: {
    label: "Shoe Sizes (EU)",
    hint: "Select or customize EU footwear sizes.",
    defaults: ["EU 40", "EU 41", "EU 42", "EU 43", "EU 44"],
    options: ["EU 36", "EU 37", "EU 38", "EU 39", "EU 40", "EU 41", "EU 42", "EU 43", "EU 44", "EU 45", "EU 46"],
  },
  tops: {
    label: "Apparel / Dress Sizes",
    hint: "Standard clothing & dress sizes.",
    defaults: ["S", "M", "L", "XL"],
    options: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16"],
  },
  perfumes: {
    label: "Fragrance Volumes (ml)",
    hint: "Bottle sizes in milliliters.",
    defaults: ["50ml", "100ml"],
    options: ["30ml", "50ml", "75ml", "100ml", "150ml", "200ml"],
  },
  "body-sprays": {
    label: "Body Spray Volumes (ml)",
    hint: "Can / bottle volumes in milliliters.",
    defaults: ["150ml", "200ml"],
    options: ["100ml", "150ml", "200ml", "250ml"],
  },
  watches: {
    label: "Case Sizes (mm)",
    hint: "Watch dial diameters or One Size.",
    defaults: ["40mm", "42mm"],
    options: ["34mm", "36mm", "38mm", "40mm", "42mm", "44mm", "One Size"],
  },
  bags: {
    label: "Bag Sizes",
    hint: "Choose bag dimensions or One Size.",
    defaults: ["One Size"],
    options: ["Mini", "Small", "Medium", "Large", "Weekender", "One Size"],
  },
  tech: {
    label: "Edition / Capacity",
    hint: "Select model edition or storage capacity.",
    defaults: ["Standard"],
    options: ["Standard", "Pro", "Max", "64GB", "128GB", "256GB", "512GB", "One Size"],
  },
};

function getDefaultSizesForCategory(category: string): { label: string; stock: number }[] {
  const preset = CATEGORY_SIZE_PRESETS[category];
  if (!preset) return [{ label: "One Size", stock: 10 }];
  return preset.defaults.map((label) => ({ label, stock: 10 }));
}

export function AdminPortalPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem("cyybrid_user");
      return saved ? JSON.parse(saved) : null;
    } catch {}
    return null;
  });
  const [sessionVerified, setSessionVerified] = useState(false);

  // Login form state (Accepts Username or Email)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // First-time Security Setup state for Sellers
  const [secEmail, setSecEmail] = useState("");
  const [secPhone, setSecPhone] = useState("");
  const [secPassword, setSecPassword] = useState("");
  const [secConfirmPassword, setSecConfirmPassword] = useState("");
  const [secError, setSecError] = useState("");
  const [secLoading, setSecLoading] = useState(false);
  const [showSecPassword, setShowSecPassword] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "overview" | "team" | "restock" | "products" | "orders" | "slideshow" | "audit" | "profile"
  >("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [slides, setSlides] = useState<HeroSlideItem[]>([]);
  const [slideMode, setSlideMode] = useState<"product" | "custom">("product");
  const [slideProductSearch, setSlideProductSearch] = useState("");
  const [slideTitle, setSlideTitle] = useState("");
  const [slideImageUrl, setSlideImageUrl] = useState("");
  const [slideLinkUrl, setSlideLinkUrl] = useState("/shop");
  const [slideSaving, setSlideSaving] = useState(false);
  const [slideUploading, setSlideUploading] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [sellerAnalytics, setSellerAnalytics] = useState<SellerAnalytics | null>(null);
  const [adminOverview, setAdminOverview] = useState<SuperAdminOverview | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLog[]>([]);
  const [restockSearch, setRestockSearch] = useState("");
  const [restockCategory, setRestockCategory] = useState("all");
  const [restockLowOnly, setRestockLowOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Delivery Edit Modal
  const [editingDeliveryOrder, setEditingDeliveryOrder] = useState<Order | null>(null);
  const [courierName, setCourierName] = useState("");
  const [courierPhone, setCourierPhone] = useState("");
  const [courierVehicle, setCourierVehicle] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState<Order["status"]>("processing");
  const [deliveryLoading, setDeliveryLoading] = useState(false);

  // Add / Edit Product Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Team Member Modal (Add / Edit) - Admin sets Name & Username
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<TeamMember | null>(null);
  const [teamFormName, setTeamFormName] = useState("");
  const [teamFormUsername, setTeamFormUsername] = useState("");
  const [teamFormPhone, setTeamFormPhone] = useState("");
  const [teamFormStore, setTeamFormStore] = useState("");
  const [teamFormCategory, setTeamFormCategory] = useState("Footwear & Sneakers");
  const [teamFormRole, setTeamFormRole] = useState("Footwear Specialist");
  const [teamFormCommission, setTeamFormCommission] = useState(5);
  const [teamFormBank, setTeamFormBank] = useState("MTN Mobile Money");
  const [teamFormAccount, setTeamFormAccount] = useState("");
  const [teamLoading, setTeamLoading] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    storeName: string;
    username: string;
    password: string;
  } | null>(null);

  // Payout Modal
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [selectedSellerForPayout, setSelectedSellerForPayout] = useState<any>(null);
  const [payoutAmountGhs, setPayoutAmountGhs] = useState<string>("");
  const [payoutNote, setPayoutNote] = useState<string>("");
  const [payoutLoading, setPayoutLoading] = useState(false);

  // Product Form State (starts blank for new products)
  const [formName, setFormName] = useState("");
  const [formBrand, setFormBrand] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formSubCategory, setFormSubCategory] = useState("General");
  const [formDescription, setFormDescription] = useState("");
  const [formPriceCents, setFormPriceCents] = useState(0);
  const [formCompareAtCents, setFormCompareAtCents] = useState<number | undefined>(undefined);
  const [formColorway, setFormColorway] = useState("");
  const [formBadge, setFormBadge] = useState("");
  const [formGender, setFormGender] = useState("Unisex");
  const [formSku, setFormSku] = useState("");
  const [formImages, setFormImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [saveAndContinue, setSaveAndContinue] = useState(false);

  const handleLocalImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        if (!file.type.startsWith("image/")) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Could not read file."));
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("Invalid image file."));
            img.onload = () => {
              const maxDim = 1000;
              const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
              const w = Math.max(1, Math.round(img.width * scale));
              const h = Math.max(1, Math.round(img.height * scale));
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              if (!ctx) return resolve(String(reader.result));
              ctx.drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL("image/jpeg", 0.82));
            };
            img.src = String(reader.result);
          };
          reader.readAsDataURL(file);
        });
        uploaded.push(dataUrl);
      }
      if (uploaded.length > 0) {
        setFormImages((prev) => [...uploaded, ...prev.filter(Boolean)].slice(0, 6));
        success("Image Uploaded", `${uploaded.length} photo${uploaded.length > 1 ? "s" : ""} ready to publish.`);
      }
    } catch (err: any) {
      error("Upload Failed", err.message || "Could not process image.");
    } finally {
      setImageUploading(false);
    }
  };
  const [formSizes, setFormSizes] = useState<{ label: string; stock: number }[]>([
    { label: "Standard", stock: 15 },
  ]);

  const { success, error, info } = useToast();

  const isAuthenticated = Boolean(sessionVerified && currentUser && (currentUser.role === "admin" || currentUser.role === "seller"));

  const loadPortalData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      if (currentUser.role === "admin") {
        const [overview, prods, ords, audLogs, invLogs, team, adminSlides] = await Promise.all([
          fetchAdminOverview().catch(() => null),
          fetchSellerProducts().catch(() => []),
          fetchSellerOrders().catch(() => []),
          fetchAuditLogs().catch(() => []),
          fetchInventoryLogs().catch(() => []),
          fetchAdminTeam().catch(() => []),
          fetchAdminSlides().catch(() => []),
        ]);
        if (overview) setAdminOverview(overview);
        setProducts(prods);
        setOrders(ords);
        setAuditLogs(audLogs);
        setInventoryLogs(invLogs);
        setTeamMembers(team);
        setSlides(adminSlides);
      } else {
        const [analytics, prods, ords, invLogs] = await Promise.all([
          fetchSellerAnalytics(currentUser.sellerId).catch(() => null),
          fetchSellerProducts(currentUser.sellerId).catch(() => []),
          fetchSellerOrders(currentUser.sellerId).catch(() => []),
          fetchInventoryLogs().catch(() => []),
        ]);
        if (analytics) setSellerAnalytics(analytics);
        setProducts(prods);
        setOrders(ords);
        setInventoryLogs(invLogs);
      }
    } catch (err: any) {
      console.error("Failed to load portal data", err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (sessionVerified && isAuthenticated) {
      loadPortalData();
    }
  }, [currentUser, sessionVerified]);

  useEffect(() => {
    let mounted = true;
    const token = localStorage.getItem("cyybrid_session_token");
    if (!token) {
      setCurrentUser(null);
      setSessionVerified(true);
      return () => {
        mounted = false;
      };
    }
    fetchCurrentUser()
      .then((user) => {
        if (!mounted) return;
        if (user && (user.role === "admin" || user.role === "seller")) {
          setCurrentUser(user);
          localStorage.setItem("cyybrid_user", JSON.stringify(user));
        } else {
          setCurrentUser(null);
          localStorage.removeItem("cyybrid_user");
        }
      })
      .finally(() => {
        if (mounted) setSessionVerified(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleLoginSubmit = async () => {
    if (!loginEmail || !loginPass) {
      setLoginError("Please enter your email and password.");
      return;
    }

    setLoginLoading(true);
    setLoginError("");

    try {
      const res = await authLogin(loginEmail, loginPass);
      if (res.success && res.user) {
        if (res.user.role !== "admin" && res.user.role !== "seller") {
          setLoginError("Your account does not have management permissions.");
          return;
        }
        setCurrentUser(res.user);
        success("Access Granted", `Welcome back, ${res.user.name}.`);
      }
    } catch (err: any) {
      setLoginError(err.message || "Invalid credentials. Please verify your email and password.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("cyybrid_session_token");
    localStorage.removeItem("cyybrid_role");
    localStorage.removeItem("cyybrid_seller_id");
    localStorage.removeItem("cyybrid_user");
    setCurrentUser(null);
    info("Signed Out", "Portal session terminated safely.");
  };

  // ─── Team Management Handlers ───────────────────────────────────

  const openAddTeamModal = (memberToEdit?: TeamMember) => {
    if (memberToEdit) {
      setEditingTeamMember(memberToEdit);
      setTeamFormName(memberToEdit.name);
      setTeamFormUsername(memberToEdit.username || memberToEdit.name.toLowerCase().replace(/[^a-z0-9_]/g, ""));
      setTeamFormPhone(memberToEdit.phone || "");
      setTeamFormStore(memberToEdit.storeName);
      setTeamFormCategory(memberToEdit.categorySpecialty);
      setTeamFormRole(memberToEdit.memberRole);
      setTeamFormCommission(Math.round((memberToEdit.commissionRate || 0.05) * 100));
      setTeamFormBank(memberToEdit.payoutBank || "MTN Mobile Money");
      setTeamFormAccount(memberToEdit.payoutAccount || "");
    } else {
      setEditingTeamMember(null);
      setTeamFormName("");
      setTeamFormUsername("");
      setTeamFormPhone("");
      setTeamFormStore("");
      setTeamFormCategory("Footwear & Sneakers");
      setTeamFormRole("Footwear Specialist");
      setTeamFormCommission(5);
      setTeamFormBank("MTN Mobile Money");
      setTeamFormAccount("");
    }
    setIsTeamModalOpen(true);
  };

  const handleSaveTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = teamFormUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!teamFormName.trim() || !cleanUsername) {
      error("Missing Required Fields", "Please provide both Full Name and Username.");
      return;
    }

    setTeamLoading(true);
    try {
      const payload = {
        name: teamFormName.trim(),
        username: cleanUsername,
        phone: teamFormPhone.trim() || undefined,
        storeName: teamFormStore.trim() || `${teamFormName.trim()}'s Store`,
        categorySpecialty: teamFormCategory,
        memberRole: "Seller",
        commissionRate: teamFormCommission / 100,
        payoutBank: teamFormBank,
        payoutAccount: teamFormAccount.trim() || teamFormPhone.trim() || "",
      };

      if (editingTeamMember) {
        const res = await updateAdminTeamMember(editingTeamMember.id, payload);
        if (res.success) {
          success("Seller Updated", `Profile for ${teamFormName} updated.`);
          setIsTeamModalOpen(false);
          loadPortalData();
        }
      } else {
        const res = await addAdminTeamMember(payload);
        if (res.success) {
          const initialPass = typeof res.temporaryPassword === "string" ? res.temporaryPassword : cleanUsername;
          setCreatedCredentials({
            name: teamFormName.trim(),
            storeName: payload.storeName,
            username: cleanUsername,
            password: initialPass,
          });
          success("Seller Created", `Share username & initial password "${cleanUsername}" with ${teamFormName.trim()}.`);
          setIsTeamModalOpen(false);
          loadPortalData();
        }
      }
    } catch (err: any) {
      error("Operation Failed", err.message);
    } finally {
      setTeamLoading(false);
    }
  };

  const handleToggleMemberStatus = async (member: TeamMember) => {
    const nextStatus = member.status === "active" ? "suspended" : "active";
    try {
      const res = await updateAdminTeamMember(member.id, { status: nextStatus });
      if (res.success) {
        setTeamMembers((prev) =>
          prev.map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m))
        );
        success("Status Updated", `${member.name} is now ${nextStatus}.`);
      }
    } catch (err: any) {
      error("Update Failed", err.message);
    }
  };

  const handleDeleteTeamMember = async (member: TeamMember) => {
    if (!window.confirm(`Are you sure you want to remove ${member.name} and their seller account from the platform?`)) return;
    try {
      const res = await deleteAdminTeamMember(member.id);
      if (res.success) {
        setTeamMembers((prev) => prev.filter((m) => m.id !== member.id));
        success("Member Removed", `${member.name} was removed from the team.`);
      }
    } catch (err: any) {
      error("Delete Failed", err.message);
    }
  };

  const copyCredentials = (member: TeamMember) => {
    const un = member.username || member.name.toLowerCase().replace(/[^a-z0-9_]/g, "");
    const text = `CYYBRID SELLER LOGIN\nPortal: /admin\nUsername: ${un}\nStore: ${member.storeName}\n\nTemporary passwords are only shown once when an account is created. Contact the administrator to reset access.`;
    navigator.clipboard.writeText(text);
    success("Copied to Clipboard", `Login credentials for ${member.name} (@${un}) copied.`);
  };

  const handleCompleteSecuritySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError("");

    if (secPhone.replace(/\D/g, "").length < 7) {
      setSecError("Please enter a valid phone number to receive your SMS verification code.");
      return;
    }
    if (secEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(secEmail.trim())) {
      setSecError("Please enter a valid email address or leave it blank.");
      return;
    }
    if (!secPassword || secPassword.length < 8) {
      setSecError("Choose a password with at least 8 characters.");
      return;
    }
    if (secPassword !== secConfirmPassword) {
      setSecError("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setSecLoading(true);
    try {
      const res = await completeSecuritySetup({
        phone: secPhone.trim(),
        email: secEmail.trim() || undefined,
        password: secPassword,
      });

      if (res.success && res.user) {
        const updatedUser = { ...res.user, mustSetPassword: false };
        setCurrentUser(updatedUser);
        localStorage.setItem("cyybrid_user", JSON.stringify(updatedUser));
        localStorage.setItem("cyybrid_user_session_v3", JSON.stringify(updatedUser));
        success(
          "Account Activated",
          `Welcome, ${res.user.name}! Your SMS verification code is queued for ${secPhone.trim()}.`
        );
      }
    } catch (err: any) {
      setSecError(err.message || "Failed to activate your account.");
    } finally {
      setSecLoading(false);
    }
  };

  // ─── Inventory & Delivery Handlers ──────────────────────────────

  const handleQuickRestock = async (productId: number, sizeLabel: string, amount: number) => {
    try {
      const res = await restockSellerProduct(productId, sizeLabel, amount, "Fast Stock Adjustment");
      if (res.success) {
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? res.product : p))
        );
        success("Restock Applied", `${res.product.name} (${sizeLabel}) +${amount} units.`);
      }
    } catch (err: any) {
      error("Restock Failed", err.message);
    }
  };

  const openDeliveryModal = (order: Order) => {
    setEditingDeliveryOrder(order);
    setCourierName(order.courierName || "Cyybrid Express Dispatch");
    setCourierPhone(order.courierPhone || "+233 24 555 8901");
    setCourierVehicle(order.courierVehicle || "Motorbike #GH-412");
    setTrackingCode(order.trackingCode);
    setDeliveryStatus(order.status);
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeliveryOrder) return;

    setDeliveryLoading(true);
    try {
      const res = await updateSellerOrderStatus(editingDeliveryOrder.id, deliveryStatus, {
        courierName,
        courierPhone,
        courierVehicle,
        trackingCode,
      });
      if (res.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === editingDeliveryOrder.id ? res.order : o))
        );
        success("Delivery Updated", `Order #${editingDeliveryOrder.orderNo} dispatched with courier ${courierName}.`);
        setEditingDeliveryOrder(null);
      }
    } catch (err: any) {
      error("Update Failed", err.message);
    } finally {
      setDeliveryLoading(false);
    }
  };

  const openAddModal = (prodToEdit?: Product, duplicate = false) => {
    if (prodToEdit) {
      setEditingProduct(duplicate ? null : prodToEdit);
      setFormName(duplicate ? `${prodToEdit.name} (Copy)` : prodToEdit.name);
      setFormBrand(prodToEdit.brand || "");
      setFormCategory(prodToEdit.category || "");
      setFormSubCategory(prodToEdit.subCategory || "General");
      setFormDescription(prodToEdit.description || "");
      setFormPriceCents(prodToEdit.priceCents || 0);
      setFormCompareAtCents(prodToEdit.compareAtCents);
      setFormColorway(prodToEdit.colorway || "");
      setFormBadge(prodToEdit.badge || "");
      setFormGender(prodToEdit.gender || "Unisex");
      setFormSku(duplicate ? `SKU-${Date.now().toString(36).toUpperCase()}` : prodToEdit.sku);
      setFormImages(duplicate ? [] : prodToEdit.images || []);
      setImageUrlInput("");
      setFormSizes((prodToEdit.sizes || []).map((s) => ({ ...s })));
    } else {
      setEditingProduct(null);
      setFormName("");
      setFormBrand("");
      setFormCategory("");
      setFormSubCategory("General");
      setFormDescription("");
      setFormPriceCents(0);
      setFormCompareAtCents(undefined);
      setFormColorway("");
      setFormBadge("");
      setFormGender("Unisex");
      setFormSku(`SKU-${Date.now().toString(36).toUpperCase()}`);
      setFormImages([]);
      setImageUrlInput("");
      setFormSizes([]);
    }
    setSaveAndContinue(false);
    setIsAddModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const validImages = formImages.map((img) => img.trim()).filter((img) => img.length > 0);
    if (!formName.trim()) {
      error("Missing Name", "Please enter a product title.");
      return;
    }
    if (!formCategory) {
      error("Category Required", "Please choose a category so the right sizes load.");
      return;
    }
    if (formPriceCents <= 0) {
      error("Price Required", "Please enter a selling price greater than 0.");
      return;
    }
    if (formSizes.length === 0) {
      error("Size Required", "Please add at least one size variant.");
      return;
    }
    if (validImages.length === 0) {
      error("Photo Required", "Please upload a product photo or add an image URL before publishing.");
      return;
    }

    try {
      const payload = {
        name: formName.trim(),
        brand: formBrand.trim(),
        category: formCategory,
        subCategory: formSubCategory,
        description: formDescription,
        priceCents: formPriceCents,
        compareAtCents: formCompareAtCents || undefined,
        images: validImages,
        colorway: formColorway.trim(),
        badge: formBadge.trim(),
        gender: formGender,
        sku: formSku,
        sizes: formSizes,
      };

      const res = await saveSellerProduct(payload, Boolean(editingProduct), editingProduct?.id);
      if (res.success) {
        success("Product Saved", `"${formName}" saved to marketplace catalog.`);
        loadPortalData();
        if (saveAndContinue && !editingProduct) {
          // Keep category, brand, and size structure ready for fast bulk entry
          setFormName("");
          setFormDescription("");
          setFormColorway("");
          setFormImages([]);
          setImageUrlInput("");
          setFormSku(`SKU-${Date.now().toString(36).toUpperCase()}`);
          setSaveAndContinue(false);
        } else {
          setIsAddModalOpen(false);
        }
      }
    } catch (err: any) {
      error("Save Failed", err.message);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm("Are you sure you want to remove this product from the marketplace?")) return;
    try {
      const res = await deleteSellerProduct(id);
      if (res.success) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        success("Product Removed", "The item was deleted.");
      }
    } catch (err: any) {
      error("Delete Failed", err.message);
    }
  };

  const handleDispatchPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSellerForPayout) return;

    const amountGhs = parseFloat(payoutAmountGhs);
    if (isNaN(amountGhs) || amountGhs <= 0) {
      error("Invalid Amount", "Please enter a valid payout amount.");
      return;
    }

    setPayoutLoading(true);
    try {
      const amountCents = Math.round(amountGhs * 100);
      const res = await triggerSellerPayout(selectedSellerForPayout.id, amountCents, payoutNote);
      if (res.success) {
        success("Payout Dispatched", res.message);
        setIsPayoutModalOpen(false);
        loadPortalData();
      }
    } catch (err: any) {
      error("Payout Error", err.message);
    } finally {
      setPayoutLoading(false);
    }
  };

  // ─── UNIFIED SIGN-IN REDIRECT (NO DUPLICATE LOGIN SCREEN) ─────────
  if (!sessionVerified) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-slate-950 animate-spin" />
        <span className="text-xs font-semibold">Verifying your workspace access...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/signin" state={{ from: "/admin" }} replace />;
  }

  // ─── FIRST-TIME SELLER ONBOARDING (PHONE REQUIRED + PASSWORD + OPTIONAL EMAIL) ───
  if (currentUser && currentUser.mustSetPassword) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
        <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-neutral-200 p-7 sm:p-10 space-y-6 relative z-10 animate-fadeIn">
          <div className="space-y-2 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-widest text-[#e5c675]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>First-Time Seller Setup</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-black pt-1">
              Activate Your Seller Account
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-sm mx-auto leading-relaxed">
              Welcome, <strong className="text-black">{currentUser.name}</strong>. Add your phone number, set your private password, and optionally link an email.
            </p>
          </div>

          <form onSubmit={handleCompleteSecuritySetup} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-neutral-800 mb-1.5">
                Contact Phone Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={secPhone}
                  onChange={(e) => setSecPhone(e.target.value)}
                  placeholder="+233 24 000 0000"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 pl-10 text-sm text-black focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              <p className="text-[11px] text-neutral-400 mt-1">
                Required — your SMS verification &amp; order alert code will be sent here.
              </p>
            </div>

            <div>
              <label className="block font-bold text-neutral-800 mb-1.5">
                New Private Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showSecPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={secPassword}
                  onChange={(e) => setSecPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 pl-10 pr-10 text-sm text-black focus:bg-white focus:outline-none focus:border-black"
                />
                <button
                  type="button"
                  onClick={() => setShowSecPassword(!showSecPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black"
                  aria-label="Toggle password visibility"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-neutral-800 mb-1.5">
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showSecPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={secConfirmPassword}
                  onChange={(e) => setSecConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 pl-10 text-sm text-black focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-bold text-neutral-800">
                  Email Address
                </label>
                <span className="text-[11px] font-medium text-neutral-400">Optional</span>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={secEmail}
                  onChange={(e) => setSecEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 pl-10 text-sm text-black focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              <p className="text-[11px] text-neutral-400 mt-1">
                If added, your welcome code &amp; alerts will also be sent by email.
              </p>
            </div>

            {secError && (
              <p className="text-xs text-rose-700 font-medium flex items-center gap-1.5 p-3 rounded-xl bg-rose-50 border border-rose-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{secError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={secLoading}
              className="w-full py-3.5 rounded-xl bg-black hover:bg-neutral-800 text-white flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.12em] transition-colors disabled:opacity-60"
            >
              <span>{secLoading ? "Activating Account..." : "Activate & Open Seller Center"}</span>
              <ArrowRight className="w-4 h-4 text-[#e5c675]" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-center text-xs text-neutral-500 hover:text-black pt-1 font-medium"
            >
              Cancel &amp; Sign Out
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isAdminRole = currentUser?.role === "admin";
  const navItems: {
    id: "overview" | "team" | "restock" | "products" | "orders" | "slideshow" | "audit" | "profile";
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    adminOnly?: boolean;
  }[] = [
    {
      id: "overview",
      label: isAdminRole ? "Overview" : "Dashboard",
      subtitle: isAdminRole ? "Revenue, seller balances, and platform health." : "Your store sales, stock alerts, and net earnings.",
      icon: LayoutDashboard,
    },
    {
      id: "slideshow",
      label: "Slideshow & Ads",
      subtitle: "Choose products or upload custom ads for the homepage banner.",
      icon: ImageIcon,
      badge: slides.length,
      adminOnly: true,
    },
    {
      id: "restock",
      label: "Inventory & Restock",
      subtitle: "Quick size-by-size stock adjustments and low-stock monitoring.",
      icon: Boxes,
    },
    {
      id: "products",
      label: "Products",
      subtitle: "Create, edit, price, and manage catalog items.",
      icon: Package,
      badge: products.length,
    },
    {
      id: "orders",
      label: "Orders & Dispatch",
      subtitle: "Track fulfillment stages and assign courier riders.",
      icon: Truck,
      badge: orders.length,
    },
    {
      id: "team",
      label: "Sellers & Team",
      subtitle: "Manage seller stores, commissions, and payout accounts.",
      icon: Users,
      badge: teamMembers.length,
      adminOnly: true,
    },
    {
      id: "audit",
      label: "Audit & Security",
      subtitle: "Chronological log of admin, seller, and system actions.",
      icon: History,
      adminOnly: true,
    },
    {
      id: "profile",
      label: "My Profile",
      subtitle: "Your workspace identity, contact details, and role access.",
      icon: UserIcon,
    },
  ];
  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdminRole);
  const currentMeta = visibleNav.find((item) => item.id === activeTab) || visibleNav[0];

  const selectTab = (id: typeof activeTab) => {
    setActiveTab(id);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f6f6f5] text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* ─── Dedicated Obsidian Command Sidebar ────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-black text-white border-r border-neutral-800 flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen shrink-0 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Workspace Brand */}
        <div className="h-16 px-5 border-b border-neutral-900 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="font-heading font-black text-xl tracking-[0.06em] uppercase text-white">
              CYYBRID<span className="text-[#c8a24a]">.</span>
            </span>
            <span className="text-[9px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-neutral-900 text-[#e5c675] border border-neutral-800">
              {isAdminRole ? "ADMIN" : "SELLER"}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-900 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Workspace navigation">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
            Control Center
          </div>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? "bg-white text-black shadow-xs"
                    : "text-neutral-300 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? "text-black" : "text-neutral-400"}`} />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                      active ? "bg-black/10 text-black" : "bg-neutral-900 text-neutral-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Identity & Quick Exit */}
        <div className="p-3 border-t border-neutral-900 space-y-2">
          <button
            type="button"
            onClick={() => selectTab("profile")}
            className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 hover:border-[#c8a24a] transition-colors text-left"
          >
            <span className="w-8 h-8 rounded-full bg-neutral-800 text-[#e5c675] flex items-center justify-center font-heading font-black text-xs shrink-0">
              {(currentUser?.name || "A").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{currentUser?.name}</div>
              <div className="text-[10px] text-neutral-400 truncate">
                {currentUser?.email || currentUser?.phone}
              </div>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              to="/"
              className="flex items-center justify-center gap-1.5 py-2 rounded-md border border-neutral-800 text-[11px] font-semibold text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 py-2 rounded-md border border-neutral-800 text-[11px] font-semibold text-rose-400 hover:bg-rose-950/40 hover:border-rose-900 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ─── Right Workspace Column ────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 -ml-2 rounded-md text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open workspace menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-heading font-black text-base sm:text-lg text-slate-950 truncate">
                {currentMeta.label}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                loadPortalData();
              }}
              disabled={isRefreshing}
              className="p-2 text-slate-600 hover:text-slate-950 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("products");
                openAddModal();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-neutral-800 text-white text-xs font-bold transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#e5c675]" />
              <span className="hidden sm:inline">Add Product</span>
            </button>
          </div>
        </header>

        {/* ─── Main Content ─────────────────────────────────────────── */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-20">
        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-8 animate-fadeIn">
            {currentUser?.role === "admin" && adminOverview ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Total Marketplace GMV
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {formatPrice(adminOverview.totalGmvCents)}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Cyybrid 5% Platform Revenue
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-emerald-600 font-mono">
                      {formatPrice(adminOverview.totalPlatformRevenueCents)}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Active Team Sellers
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {teamMembers.length || adminOverview.totalSellersCount}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Total Orders Placed
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {adminOverview.totalOrdersCount}
                    </div>
                  </div>
                </div>

                {/* Sellers Financials */}
                <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-heading font-bold text-lg text-slate-950">
                        Sellers Financial Ledger & Balances
                      </h3>
                      <p className="text-xs text-slate-500">Live earnings breakdown per team member.</p>
                    </div>

                    <button
                      onClick={() => setActiveTab("team")}
                      className="text-xs font-bold text-slate-900 hover:underline flex items-center gap-1"
                    >
                      <span>Manage Team Members</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                          <th className="pb-3">Seller</th>
                          <th className="pb-3">Store Name</th>
                          <th className="pb-3">Category Specialty</th>
                          <th className="pb-3">Sales GMV</th>
                          <th className="pb-3">Available Balance</th>
                          <th className="pb-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {adminOverview.sellerStats.map((seller) => (
                          <tr key={seller.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-4 font-bold text-slate-950">{seller.name}</td>
                            <td className="py-4 text-slate-700">{seller.storeName}</td>
                            <td className="py-4 text-slate-600">{seller.categorySpecialty}</td>
                            <td className="py-4 font-mono font-bold text-slate-900">
                              {formatPrice(seller.totalSalesGmvCents)}
                            </td>
                            <td className="py-4 font-mono font-bold text-emerald-600 text-sm">
                              {formatPrice(seller.balanceCents)}
                            </td>
                            <td className="py-4 text-right">
                              <button
                                onClick={() => {
                                  setSelectedSellerForPayout(seller);
                                  setPayoutAmountGhs((seller.balanceCents / 100).toFixed(2));
                                  setPayoutNote(`Settlement for ${seller.storeName}`);
                                  setIsPayoutModalOpen(true);
                                }}
                                className="px-3.5 py-1.5 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl"
                              >
                                Settle Payout
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : sellerAnalytics ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Store Gross Sales
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                    {formatPrice(sellerAnalytics.totalGmvCents)}
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Available Balance (95% Net)
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black text-emerald-600 font-mono">
                    {formatPrice(sellerAnalytics.balanceCents)}
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Total Disbursed
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                    {formatPrice(sellerAnalytics.totalPaidCents)}
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Total Orders
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                    {sellerAnalytics.totalOrders}
                  </div>
                </div>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 rounded-3xl bg-white border border-slate-200/80 p-6 animate-pulse space-y-3">
                    <div className="h-3 w-24 rounded bg-slate-200" />
                    <div className="h-7 w-32 rounded bg-slate-200" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Catalog Products
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {products.length}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Inventory Value
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-emerald-600 font-mono">
                      {formatPrice(products.reduce((sum, p) => sum + p.priceCents * (p.totalStock || 0), 0))}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {isAdminRole ? "Active Sellers" : "Low Stock Items"}
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {isAdminRole ? teamMembers.length : products.filter((p) => p.totalStock <= 5).length}
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Orders Tracked
                    </div>
                    <div className="text-2xl sm:text-3xl font-heading font-black text-slate-950 font-mono">
                      {orders.length}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => selectTab("products")}
                    className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-black transition-colors text-left space-y-1"
                  >
                    <div className="text-sm font-black font-heading text-slate-950">Manage Products</div>
                    <div className="text-xs text-slate-500">Add, edit, price, and organize your catalog.</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("restock")}
                    className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-black transition-colors text-left space-y-1"
                  >
                    <div className="text-sm font-black font-heading text-slate-950">Inventory &amp; Restock</div>
                    <div className="text-xs text-slate-500">Adjust stock levels per size variant in 1 click.</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab(isAdminRole ? "team" : "orders")}
                    className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-black transition-colors text-left space-y-1"
                  >
                    <div className="text-sm font-black font-heading text-slate-950">
                      {isAdminRole ? "Sellers & Team" : "Orders & Dispatch"}
                    </div>
                    <div className="text-xs text-slate-500">
                      {isAdminRole
                        ? "View seller stores, commissions, and payout accounts."
                        : "Track fulfillment stages and courier details."}
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TEAM & SELLERS MANAGEMENT TAB (SUPER ADMIN ONLY) ─── */}
        {activeTab === "team" && currentUser?.role === "admin" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="font-heading font-bold text-xl text-slate-950">Sellers &amp; Team Hub</h2>
                <p className="text-xs text-slate-500">
                  Manage active seller stores, commissions, payout accounts, and login access.
                </p>
              </div>

              <button
                onClick={() => openAddTeamModal()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold transition-colors shadow-xs"
              >
                <UserPlus className="w-4 h-4 text-[#e5c675]" />
                <span>Add Seller</span>
              </button>
            </div>

            {/* Live Sellers Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Sellers</span>
                <div className="text-2xl font-heading font-black font-mono text-slate-950 mt-1">
                  {teamMembers.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Stores</span>
                <div className="text-2xl font-heading font-black font-mono text-emerald-600 mt-1">
                  {teamMembers.filter((m) => m.status === "active").length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Suspended</span>
                <div className="text-2xl font-heading font-black font-mono text-rose-600 mt-1">
                  {teamMembers.filter((m) => m.status !== "active").length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Products Listed</span>
                <div className="text-2xl font-heading font-black font-mono text-slate-950 mt-1">
                  {products.length}
                </div>
              </div>
            </div>

            {teamMembers.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
                <Users className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="font-bold text-slate-900 text-sm">No Team Members Added Yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Click the "Add Team Member" button above to register your first team member or seller.
                </p>
                <button
                  onClick={() => openAddTeamModal()}
                  className="btn-primary text-xs py-2 px-5 rounded-full inline-block mt-2"
                >
                  Add First Team Member
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teamMembers.map((member) => (
                  <div
                    key={member.id}
                    className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4 relative"
                  >
                    <div>
                      {/* Top status */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-800">
                          {member.memberRole || "Specialist"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                            member.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {member.status}
                        </span>
                      </div>

                      {/* Profile details */}
                      <div className="flex items-center gap-3.5 mt-4">
                        <div className="w-12 h-12 rounded-2xl bg-slate-950 text-white font-bold text-base flex items-center justify-center font-heading shrink-0">
                          {member.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading font-black text-sm text-slate-950 truncate">
                            {member.name}
                          </h3>
                          <div className="text-xs text-slate-700 font-bold font-mono truncate">
                            @{member.username || member.email.split("@")[0]}
                          </div>
                          <div className="text-[11px] text-slate-500 font-semibold truncate">
                            {member.storeName}
                          </div>
                          {member.mustSetPassword ? (
                            <span className="inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              First-Time Setup Pending
                            </span>
                          ) : (
                            <span className="inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              Active & Configured
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Metrics & bank */}
                      <div className="grid grid-cols-2 gap-2 mt-4 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Specialty
                          </span>
                          <span className="font-semibold text-slate-800 line-clamp-1">
                            {member.categorySpecialty}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Platform Cut
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {Math.round((member.commissionRate || 0.05) * 100)}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Payout Bank
                          </span>
                          <span className="font-semibold text-slate-800 truncate block">
                            {member.payoutBank || "MTN MoMo"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Payout Number
                          </span>
                          <span className="font-mono text-slate-700 truncate block">
                            {member.payoutAccount || member.phone}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
                      <button
                        onClick={() => copyCredentials(member)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold flex items-center gap-1"
                        title="Copy login details"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Login Info</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleToggleMemberStatus(member)}
                          className={`p-1.5 rounded-lg ${
                            member.status === "active"
                              ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                          title={member.status === "active" ? "Suspend Account" : "Activate Account"}
                        >
                          {member.status === "active" ? (
                            <ToggleRight className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <ToggleLeft className="w-4 h-4 text-slate-400" />
                          )}
                        </button>

                        <button
                          onClick={() => openAddTeamModal(member)}
                          className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg"
                          title="Edit Profile"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleDeleteTeamMember(member)}
                          className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg"
                          title="Delete Member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVENTORY & RESTOCK TAB */}
        {activeTab === "restock" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-xl text-slate-950">Inventory Restock</h2>
                <p className="text-xs text-slate-500">Manage size variant stock levels.</p>
              </div>

              <button
                onClick={() => openAddModal()}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {/* Fast Search & Filter Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={restockSearch}
                  onChange={(e) => setRestockSearch(e.target.value)}
                  placeholder="Search by product name, brand, or SKU..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              <select
                value={restockCategory}
                onChange={(e) => setRestockCategory(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-black"
              >
                <option value="all">All Categories</option>
                <option value="perfumes">Perfumes</option>
                <option value="sneakers">Footwear &amp; Sneakers</option>
                <option value="tops">Streetwear &amp; Apparel</option>
                <option value="watches">Watches</option>
                <option value="tech">Tech &amp; Audio</option>
                <option value="bags">Bags</option>
                <option value="body-sprays">Body Sprays</option>
              </select>
              <button
                type="button"
                onClick={() => setRestockLowOnly((prev) => !prev)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                  restockLowOnly
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-white text-slate-700 border-slate-200 hover:border-black"
                }`}
              >
                Low Stock Only
              </button>
            </div>

            {(() => {
              const q = restockSearch.trim().toLowerCase();
              const filtered = products.filter((prod) => {
                if (restockCategory !== "all" && prod.category !== restockCategory) return false;
                if (restockLowOnly && prod.totalStock > 10) return false;
                if (!q) return true;
                return (
                  prod.name.toLowerCase().includes(q) ||
                  prod.brand.toLowerCase().includes(q) ||
                  prod.sku.toLowerCase().includes(q)
                );
              });

              if (filtered.length === 0) {
                return (
                  <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-2">
                    <Boxes className="w-9 h-9 text-slate-300 mx-auto" />
                    <h3 className="font-heading font-bold text-sm text-slate-900">
                      {products.length === 0 ? "No products in inventory yet" : "No matching products found"}
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {products.length === 0
                        ? "Add your first product and it will automatically appear here."
                        : "Try clearing your search or category filter."}
                    </p>
                  </div>
                );
              }

              return (
            <div className="space-y-4">
              {filtered.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={prod.images[0]}
                      alt={prod.name}
                      className="w-20 h-20 rounded-2xl object-cover bg-slate-50 border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-500 font-bold">{prod.sku}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${prod.totalStock <= 5 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                          {prod.totalStock} in stock
                        </span>
                      </div>
                      <h3 className="font-heading font-bold text-base text-slate-950 truncate">{prod.name}</h3>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono font-bold text-slate-900">{formatPrice(prod.priceCents)}</span>
                        <button
                          type="button"
                          onClick={() => openAddModal(prod)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-black"
                        >
                          <Edit className="w-3 h-3" />
                          <span>Edit / Add Sizes</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 w-full lg:w-auto">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {prod.sizes.map((sz) => (
                        <div key={sz.label} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="font-bold text-slate-800">{sz.label}</span>
                            <span className="font-mono font-bold text-slate-900">{sz.stock}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(prod.id, sz.label, -1)}
                              className="py-1 text-[10px] font-bold bg-white border border-slate-200 rounded text-rose-600 hover:bg-rose-50"
                              title="Remove 1"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(prod.id, sz.label, 5)}
                              className="py-1 text-[10px] font-bold bg-white border border-slate-200 rounded text-slate-800 hover:bg-slate-100"
                            >
                              +5
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(prod.id, sz.label, 10)}
                              className="py-1 text-[10px] font-bold bg-white border border-slate-200 rounded text-slate-800 hover:bg-slate-100"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(prod.id, sz.label, 25)}
                              className="py-1 text-[10px] font-bold bg-slate-900 text-white rounded hover:bg-black"
                            >
                              +25
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
              );
            })()}
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === "products" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-xl text-slate-950">Catalog Products</h2>
                <p className="text-xs text-slate-500">Edit or publish products.</p>
              </div>

              <button
                onClick={() => openAddModal()}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="pb-3">Product</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Total Stock</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <img src={prod.images[0]} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                          <div>
                            <div className="font-bold text-slate-950">{prod.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{prod.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 uppercase text-slate-600 font-medium">{prod.category}</td>
                      <td className="py-3.5 font-mono font-bold">{formatPrice(prod.priceCents)}</td>
                      <td className="py-3.5 font-mono font-bold">{prod.totalStock}</td>
                      <td className="py-3.5 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => openAddModal(prod, true)}
                          className="p-1.5 text-slate-500 hover:text-black hover:bg-slate-100 rounded-lg"
                          title="Duplicate product"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openAddModal(prod)}
                          className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg"
                          title="Edit product"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS & DELIVERY DISPATCH TAB */}
        {activeTab === "orders" && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h2 className="font-heading font-bold text-xl text-slate-950">Orders & Delivery Dispatch</h2>
              <p className="text-xs text-slate-500">
                Manage order fulfillment, assign couriers, and track live status.
              </p>
            </div>

            {orders.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-500">
                No orders placed yet. As customers checkout, orders appear here in real time.
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div key={order.id} className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-black text-base text-slate-950">{order.orderNo}</span>
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">
                            {order.trackingCode}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            {order.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          Recipient: <strong className="text-slate-800">{order.customerName}</strong> ({order.phone}) •{" "}
                          {order.address}, {order.city}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[10px] text-slate-400">Total</div>
                          <div className="font-mono font-black text-sm text-slate-950">{formatPrice(order.totalCents)}</div>
                        </div>

                        <button
                          onClick={() => openDeliveryModal(order)}
                          className="px-3.5 py-1.5 bg-slate-950 hover:bg-black text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Manage Delivery</span>
                        </button>
                      </div>
                    </div>

                    {/* Delivery & Courier Assigned */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                      <div>
                        <span className="text-slate-400 font-medium block text-[10px]">Courier Name</span>
                        <strong className="text-slate-900">{order.courierName || "Fleet Courier"}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block text-[10px]">Courier Phone</span>
                        <strong className="text-slate-900">{order.courierPhone || "Unassigned"}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block text-[10px]">Vehicle / Dispatch</span>
                        <strong className="text-slate-900">{order.courierVehicle || "Motorbike Dispatch"}</strong>
                      </div>
                    </div>

                    {/* Items */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-2.5">
                          <img src={item.image} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-xs text-slate-900 truncate">{item.name}</div>
                            <div className="text-[10px] text-slate-500">
                              Size: {item.sizeLabel} • Qty: {item.qty}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SLIDESHOW & ADS MANAGER TAB (SUPER ADMIN ONLY) */}
        {activeTab === "slideshow" && isAdminRole && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-heading font-bold text-xl text-slate-950">Homepage Slideshow &amp; Ads</h2>
                <p className="text-xs text-slate-500">
                  Pick products from your catalog or upload custom advertisements to show on the main page slider.
                </p>
              </div>
              <Link
                to="/"
                target="_blank"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:border-black self-start"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview Homepage</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Add New Slide Panel */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 h-fit">
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSlideMode("product")}
                    className={`py-2 rounded-lg text-xs font-bold transition-all ${
                      slideMode === "product" ? "bg-white text-black shadow-xs" : "text-slate-500 hover:text-black"
                    }`}
                  >
                    Pick Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideMode("custom")}
                    className={`py-2 rounded-lg text-xs font-bold transition-all ${
                      slideMode === "custom" ? "bg-white text-black shadow-xs" : "text-slate-500 hover:text-black"
                    }`}
                  >
                    Custom Ad
                  </button>
                </div>

                {slideMode === "product" ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={slideProductSearch}
                        onChange={(e) => setSlideProductSearch(e.target.value)}
                        placeholder="Search products to feature..."
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-black"
                      />
                    </div>
                    <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                      {products
                        .filter((p) => {
                          const q = slideProductSearch.trim().toLowerCase();
                          if (!q) return true;
                          return p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
                        })
                        .slice(0, 30)
                        .map((prod) => {
                          const alreadyAdded = slides.some((s) => s.productId === prod.id);
                          return (
                            <div
                              key={prod.id}
                              className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 bg-slate-50/60"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={prod.images[0]}
                                  alt={prod.name}
                                  className="w-11 h-11 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">{prod.name}</div>
                                  <div className="text-[10px] text-slate-500 truncate">{prod.brand} · {formatPrice(prod.priceCents)}</div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={slideSaving || alreadyAdded}
                                onClick={async () => {
                                  setSlideSaving(true);
                                  try {
                                    const res = await createAdminSlide({
                                      slideType: "product",
                                      productId: prod.id,
                                      title: prod.name,
                                      imageUrl: prod.images[0] || "",
                                      linkUrl: `/product/${prod.slug}`,
                                      sortOrder: slides.length,
                                      active: true,
                                    });
                                    setSlides((prev) => [...prev, res.slide]);
                                    success("Added to Slideshow", `"${prod.name}" is now on the homepage slider.`);
                                  } catch (err: any) {
                                    error("Failed", err.message);
                                  } finally {
                                    setSlideSaving(false);
                                  }
                                }}
                                className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                  alreadyAdded
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-black text-white hover:bg-neutral-800"
                                }`}
                              >
                                {alreadyAdded ? "Added" : "Add"}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <form
                    className="space-y-3.5 text-xs"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!slideTitle.trim() || !slideImageUrl.trim()) {
                        error("Missing Info", "Enter an ad name and upload or paste an image.");
                        return;
                      }
                      setSlideSaving(true);
                      try {
                        const res = await createAdminSlide({
                          slideType: "custom",
                          productId: null,
                          title: slideTitle.trim(),
                          imageUrl: slideImageUrl.trim(),
                          linkUrl: slideLinkUrl.trim() || "/shop",
                          sortOrder: slides.length,
                          active: true,
                        });
                        setSlides((prev) => [...prev, res.slide]);
                        setSlideTitle("");
                        setSlideImageUrl("");
                        setSlideLinkUrl("/shop");
                        success("Ad Slide Published", "Your custom advertisement is live on the homepage.");
                      } catch (err: any) {
                        error("Failed", err.message);
                      } finally {
                        setSlideSaving(false);
                      }
                    }}
                  >
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Slide / Ad Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={slideTitle}
                        onChange={(e) => setSlideTitle(e.target.value)}
                        placeholder="e.g. Weekend Perfume Sale"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-black"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Picture <span className="text-rose-500">*</span>
                      </label>
                      <label className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center cursor-pointer hover:border-black mb-2">
                        <Upload className="w-4 h-4 text-slate-500" />
                        <span className="text-[11px] font-bold text-slate-800">
                          {slideUploading ? "Uploading..." : "Upload banner from device"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setSlideUploading(true);
                            const reader = new FileReader();
                            reader.onload = () => {
                              const img = new Image();
                              img.onload = () => {
                                const maxW = 1400;
                                const scale = Math.min(1, maxW / img.width);
                                const canvas = document.createElement("canvas");
                                canvas.width = Math.max(1, Math.round(img.width * scale));
                                canvas.height = Math.max(1, Math.round(img.height * scale));
                                const ctx = canvas.getContext("2d");
                                if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                                setSlideImageUrl(ctx ? canvas.toDataURL("image/jpeg", 0.82) : String(reader.result));
                                setSlideUploading(false);
                              };
                              img.onerror = () => setSlideUploading(false);
                              img.src = String(reader.result);
                            };
                            reader.onerror = () => setSlideUploading(false);
                            reader.readAsDataURL(file);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <input
                        type="url"
                        value={slideImageUrl.startsWith("data:") ? "" : slideImageUrl}
                        onChange={(e) => setSlideImageUrl(e.target.value)}
                        placeholder="Or paste image URL (https://...)"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white focus:outline-none focus:border-black"
                      />
                      {slideImageUrl && (
                        <div className="mt-2 relative aspect-[21/9] rounded-xl overflow-hidden border border-slate-200 bg-neutral-950">
                          <img src={slideImageUrl} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 py-2 text-white font-bold text-xs truncate">
                            {slideTitle || "Ad title preview"}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Link When Tapped <span className="text-slate-400 font-normal">Optional</span>
                      </label>
                      <input
                        type="text"
                        value={slideLinkUrl}
                        onChange={(e) => setSlideLinkUrl(e.target.value)}
                        placeholder="/shop or /shop?category=perfumes"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white focus:outline-none focus:border-black"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={slideSaving || slideUploading}
                      className="w-full py-3 rounded-xl bg-black hover:bg-neutral-800 text-white font-bold transition-colors disabled:opacity-60"
                    >
                      {slideSaving ? "Saving..." : "Add Ad Slide"}
                    </button>
                  </form>
                )}
              </div>

              {/* Right: Active Slideshow List */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-sm text-slate-950">
                    Current Slides ({slides.length})
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {slides.length === 0
                      ? "Showing featured products until you add slides."
                      : "Displayed on homepage in this order."}
                  </span>
                </div>

                {slides.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
                    <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">No custom slides yet</p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Pick products on the left or upload a custom ad banner to control exactly what visitors see on the homepage.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {slides.map((slide, idx) => (
                      <div
                        key={slide.id}
                        className={`bg-white border rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center gap-3 ${
                          slide.active ? "border-slate-200" : "border-slate-200 opacity-60"
                        }`}
                      >
                        <img
                          src={slide.imageUrl}
                          alt={slide.title}
                          className="w-full sm:w-32 aspect-[16/9] rounded-xl object-cover bg-neutral-900 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                              #{idx + 1} · {slide.slideType === "product" ? "Product" : "Ad"}
                            </span>
                            {!slide.active && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                Hidden
                              </span>
                            )}
                          </div>
                          <h4 className="font-heading font-bold text-sm text-slate-950 truncate">{slide.title}</h4>
                          <p className="text-[11px] font-mono text-slate-400 truncate">{slide.linkUrl}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await updateAdminSlide(slide.id, { active: !slide.active });
                                setSlides((prev) => prev.map((s) => (s.id === slide.id ? res.slide : s)));
                              } catch (err: any) {
                                error("Update Failed", err.message);
                              }
                            }}
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                            title={slide.active ? "Hide slide" : "Show slide"}
                          >
                            {slide.active ? <ToggleRight className="w-4 h-4 text-emerald-600" /> : <ToggleLeft className="w-4 h-4 text-slate-400" />}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteAdminSlide(slide.id);
                                setSlides((prev) => prev.filter((s) => s.id !== slide.id));
                                success("Removed", "Slide removed from homepage.");
                              } catch (err: any) {
                                error("Delete Failed", err.message);
                              }
                            }}
                            className="p-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600"
                            title="Delete slide"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* AUDIT TAB */}
        {activeTab === "audit" && currentUser?.role === "admin" && (
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs overflow-x-auto space-y-4">
            <h2 className="font-heading font-bold text-lg text-slate-950">Security Audit Trail</h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3">Actor</th>
                  <th className="pb-3">Action</th>
                  <th className="pb-3">Target</th>
                  <th className="pb-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-2.5 font-bold text-slate-900">{log.actor}</td>
                    <td className="py-2.5 font-semibold text-slate-800">{log.action}</td>
                    <td className="py-2.5 text-slate-700">{log.target}</td>
                    <td className="py-2.5 text-slate-600 max-w-md">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* PROFILE TAB (Consistent Workspace Profile View) */}
        {activeTab === "profile" && currentUser && (
          <div className="space-y-6 animate-fadeIn">
            <div className="bg-black text-white rounded-2xl p-6 sm:p-8 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <span className="w-16 h-16 rounded-2xl bg-neutral-900 border border-neutral-800 text-[#e5c675] flex items-center justify-center font-heading font-black text-2xl shrink-0">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-800 text-[#e5c675] text-[10px] font-mono font-bold uppercase tracking-widest">
                    <ShieldCheck className="w-3 h-3" />
                    {isAdminRole ? "SUPER ADMIN" : "SELLER ACCOUNT"}
                  </span>
                  <h2 className="font-heading font-black text-2xl text-white mt-1.5">
                    {currentUser.name}
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {currentUser.email || "No email linked"} {currentUser.phone ? `• ${currentUser.phone}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Link
                  to="/account"
                  className="px-4 py-2.5 rounded-lg border border-neutral-700 text-xs font-bold text-white hover:border-[#c8a24a] hover:text-[#e5c675] transition-colors"
                >
                  Buyer Profile View
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Username
                </span>
                <p className="text-sm font-mono font-bold text-slate-950">
                  @{currentUser.username || currentUser.name.toLowerCase().replace(/\s+/g, ".")}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Email Address
                </span>
                <p className="text-sm font-bold text-slate-950 break-all">
                  {currentUser.email || "Not provided"}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Phone Number
                </span>
                <p className="text-sm font-bold text-slate-950">
                  {currentUser.phone || "Not provided"}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Access Level
                </span>
                <p className="text-sm font-bold text-slate-950 capitalize">
                  {currentUser.role}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Assigned Store
                </span>
                <p className="text-sm font-bold text-slate-950">
                  {currentUser.sellerStore || (isAdminRole ? "All Platform Stores" : "Unassigned")}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Region
                </span>
                <p className="text-sm font-bold text-slate-950">
                  {[currentUser.city, currentUser.region].filter(Boolean).join(", ") || "Accra, Greater Accra"}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
      </div>

      {/* ─── ADD / EDIT TEAM MEMBER MODAL ─── */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-black text-base text-slate-950">
                  {editingTeamMember ? `Edit Team Member: ${editingTeamMember.name}` : "Add Team Member / Seller"}
                </h3>
                <p className="text-xs text-slate-500">Provision dedicated store and seller dashboard access.</p>
              </div>
              <button onClick={() => setIsTeamModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-950">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeamMember} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Full Legal Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={teamFormName}
                    onChange={(e) => {
                      setTeamFormName(e.target.value);
                      if (!editingTeamMember && !teamFormUsername) {
                        setTeamFormUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""));
                      }
                      if (!editingTeamMember && !teamFormStore) {
                        setTeamFormStore(`${e.target.value.trim()}'s Store`);
                      }
                    }}
                    placeholder="e.g. Kwame Mensah"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Assigned Username <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={teamFormUsername}
                    onChange={(e) => setTeamFormUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                    placeholder="e.g. kwame"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>
              </div>

              {/* Security onboarding note */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-[11px] text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold text-emerald-950">High-Security First-Time Setup</strong>
                  Seller logs in with Username: <code className="font-mono font-bold bg-emerald-100 px-1 rounded">{teamFormUsername || "username"}</code> and Password: <code className="font-mono font-bold bg-emerald-100 px-1 rounded">{teamFormUsername || "username"}</code>. Upon login, they will be prompted to set their private email & secure password.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Store / Brand Name</label>
                  <input
                    type="text"
                    required
                    value={teamFormStore}
                    onChange={(e) => setTeamFormStore(e.target.value)}
                    placeholder="e.g. Kicks & Soles Hub"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Phone (Optional)</label>
                  <input
                    type="tel"
                    value={teamFormPhone}
                    onChange={(e) => setTeamFormPhone(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category Specialty</label>
                <select
                  value={teamFormCategory}
                  onChange={(e) => setTeamFormCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black font-semibold"
                >
                  <option value="Footwear & Sneakers">Footwear &amp; Sneakers</option>
                  <option value="Watches & Horology">Watches &amp; Horology</option>
                  <option value="Streetwear & Apparel">Streetwear &amp; Apparel</option>
                  <option value="Electronics & Audio">Electronics &amp; Audio</option>
                  <option value="Leather & Travel Bags">Leather &amp; Travel Bags</option>
                  <option value="Perfumes & Fragrances">Perfumes &amp; Fragrances</option>
                  <option value="Body Sprays & Grooming">Body Sprays &amp; Grooming</option>
                  <option value="General Catalog">General Catalog (All Categories)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Platform Commission (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={teamFormCommission}
                    onChange={(e) => setTeamFormCommission(parseInt(e.target.value || "5", 10))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payout Method / Bank</label>
                  <select
                    value={teamFormBank}
                    onChange={(e) => setTeamFormBank(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                  >
                    <option value="MTN Mobile Money">MTN Mobile Money</option>
                    <option value="Telecel Cash">Telecel Cash</option>
                    <option value="Access Bank Ghana">Access Bank Ghana</option>
                    <option value="Ecobank Ghana">Ecobank Ghana</option>
                    <option value="GCB Bank">GCB Bank</option>
                    <option value="Stanbic Bank Ghana">Stanbic Bank Ghana</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payout Account / MoMo No.</label>
                <input
                  type="text"
                  value={teamFormAccount}
                  onChange={(e) => setTeamFormAccount(e.target.value)}
                  placeholder="0244129902"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setIsTeamModalOpen(false)} className="px-4 py-2 font-bold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={teamLoading} className="btn-primary py-2 px-5 font-bold">
                  {teamLoading ? "Saving..." : editingTeamMember ? "Save Changes" : "Create Team Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── SELLER CREATED CREDENTIALS CARD ─── */}
      {createdCredentials && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base text-black">Seller Account Ready</h3>
                  <p className="text-xs text-neutral-500">{createdCredentials.storeName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2">
                <span className="text-neutral-500 font-semibold">Sign-In Link</span>
                <span className="font-mono font-bold text-black">/signin</span>
              </div>
              <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2">
                <span className="text-neutral-500 font-semibold">Username</span>
                <span className="font-mono font-bold text-black">{createdCredentials.username}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 font-semibold">Initial Password</span>
                <span className="font-mono font-bold text-black">{createdCredentials.password}</span>
              </div>
            </div>

            <p className="text-[11px] text-neutral-500 leading-relaxed">
              On first sign-in, <strong className="text-black">{createdCredentials.name}</strong> will be prompted to enter their <strong className="text-black">phone number</strong> (for SMS verification), create a <strong className="text-black">new password</strong>, and optionally add an <strong className="text-black">email</strong>.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const text = `CYYBRID SELLER LOGIN\nSign in: https://apparrel.vercel.app/signin\nUsername: ${createdCredentials.username}\nInitial Password: ${createdCredentials.password}\n\nOn first sign-in, enter your phone number and set your private password.`;
                  try {
                    await navigator.clipboard.writeText(text);
                    success("Copied", "Seller credentials copied to clipboard.");
                  } catch {
                    window.prompt("Copy seller credentials:", text);
                  }
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold"
              >
                <Copy className="w-3.5 h-3.5 text-[#e5c675]" />
                <span>Copy Details</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-black"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELIVERY DISPATCH MODAL */}
      {editingDeliveryOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-black text-base text-slate-950">
                  Update Delivery Dispatch
                </h3>
                <p className="text-xs text-slate-500">{editingDeliveryOrder.orderNo}</p>
              </div>
              <button
                onClick={() => setEditingDeliveryOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-950 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fulfillment Status</label>
                <select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-950"
                >
                  {ORDER_STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Courier Driver Name</label>
                <input
                  type="text"
                  required
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Samuel Adjei"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Courier Phone Number</label>
                <input
                  type="text"
                  required
                  value={courierPhone}
                  onChange={(e) => setCourierPhone(e.target.value)}
                  placeholder="+233 24 000 0000"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Dispatch Vehicle / ID</label>
                <input
                  type="text"
                  value={courierVehicle}
                  onChange={(e) => setCourierVehicle(e.target.value)}
                  placeholder="e.g. Motorbike #GH-412"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tracking Code</label>
                <input
                  type="text"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDeliveryOrder(null)}
                  className="px-4 py-2 font-bold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deliveryLoading}
                  className="btn-primary py-2 px-5 font-bold"
                >
                  {deliveryLoading ? "Saving..." : "Save Delivery Dispatch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRODUCT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-black text-lg text-slate-950">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Published products are saved directly to your live database catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Product Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Court Heritage 85 Retro High"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Brand <span className="text-slate-400 font-normal">Optional</span>
                  </label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Versace, Nike, ARMAF"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formCategory}
                    onChange={(e) => {
                      const nextCategory = e.target.value;
                      setFormCategory(nextCategory);
                      if (!editingProduct && nextCategory) {
                        setFormSizes(getDefaultSizesForCategory(nextCategory));
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  >
                    <option value="">Select a category...</option>
                    <option value="sneakers">Footwear &amp; Sneakers</option>
                    <option value="watches">Watches &amp; Horology</option>
                    <option value="tops">Streetwear, Dresses &amp; Apparel</option>
                    <option value="tech">Electronics &amp; Audio</option>
                    <option value="bags">Leather &amp; Travel Bags</option>
                    <option value="perfumes">Perfumes &amp; Fragrances</option>
                    <option value="body-sprays">Body Sprays &amp; Grooming</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Selling Price (GH₵) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={formPriceCents > 0 ? formPriceCents / 100 : ""}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value || "0");
                      setFormPriceCents(val > 0 ? Math.round(val * 100) : 0);
                    }}
                    placeholder="Enter price"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Old / Compare Price (GH₵) <span className="text-slate-400 font-normal">Optional</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formCompareAtCents ? formCompareAtCents / 100 : ""}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value || "0");
                      setFormCompareAtCents(val > 0 ? Math.round(val * 100) : undefined);
                    }}
                    placeholder="For showing a discount"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Color / Scent Note <span className="text-slate-400 font-normal">Optional</span>
                  </label>
                  <input
                    type="text"
                    value={formColorway}
                    onChange={(e) => setFormColorway(e.target.value)}
                    placeholder="e.g. Black, Gold, or Vanilla & Oud"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Highlight Tag <span className="text-slate-400 font-normal">Optional</span>
                  </label>
                  <select
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  >
                    <option value="">None</option>
                    <option value="NEW">New</option>
                    <option value="BESTSELLER">Best Seller</option>
                    <option value="POPULAR">Popular</option>
                    <option value="LIMITED">Limited</option>
                    <option value="ON SALE">On Sale</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Material, fit, craftsmanship, or key highlights..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-black resize-none"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700">
                    Product Photos <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Upload from device or paste URL (up to 6)
                  </span>
                </div>

                {/* Local File Picker */}
                <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center cursor-pointer transition-colors hover:border-black hover:bg-neutral-50">
                  <Upload className="w-5 h-5 text-slate-500" />
                  <span className="text-xs font-bold text-slate-800">
                    {imageUploading ? "Processing image..." : "Click to upload from your phone or computer"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    JPG, PNG, or WebP · automatically optimized for fast loading
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={imageUploading}
                    className="hidden"
                    onChange={(e) => {
                      handleLocalImageUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>

                {/* Preview Gallery */}
                {formImages.filter(Boolean).length > 0 && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {formImages.filter(Boolean).map((imgUrl, idx) => (
                      <div key={idx} className="group relative aspect-square rounded-lg border border-slate-200 bg-slate-50 overflow-hidden">
                        <img src={imgUrl} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setFormImages(formImages.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        {idx === 0 && (
                          <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] font-bold text-white text-center py-0.5">
                            Cover
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Optional Image URL Input */}
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste an image URL (https://...)"
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = imageUrlInput.trim();
                      if (!trimmed) return;
                      setFormImages((prev) => [trimmed, ...prev.filter(Boolean)].slice(0, 6));
                      setImageUrlInput("");
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:border-black"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block font-bold text-slate-700">
                      {CATEGORY_SIZE_PRESETS[formCategory]?.label || "Sizes & Opening Stock"}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {CATEGORY_SIZE_PRESETS[formCategory]?.hint || "Add sizes and opening stock quantities."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const preset = CATEGORY_SIZE_PRESETS[formCategory];
                      const nextOption = preset?.options.find((opt) => !formSizes.some((s) => s.label === opt)) || "Custom";
                      setFormSizes([...formSizes, { label: nextOption, stock: 10 }]);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-black hover:underline shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Size</span>
                  </button>
                </div>

                {/* Quick 1-click size chips for the selected category */}
                {CATEGORY_SIZE_PRESETS[formCategory] && (
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_SIZE_PRESETS[formCategory].options.map((option) => {
                      const exists = formSizes.some((s) => s.label === option);
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            if (exists) {
                              if (formSizes.length > 1) {
                                setFormSizes(formSizes.filter((s) => s.label !== option));
                              }
                            } else {
                              setFormSizes([...formSizes, { label: option, stock: 10 }]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                            exists
                              ? "bg-black text-white border-black"
                              : "bg-white text-slate-600 border-slate-200 hover:border-black hover:text-black"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {formSizes.map((sz, idx) => (
                    <div key={idx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={sz.label}
                        onChange={(e) => {
                          const updated = [...formSizes];
                          updated[idx].label = e.target.value;
                          setFormSizes(updated);
                        }}
                        className="w-full min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-900"
                        placeholder="Size"
                      />
                      <input
                        type="number"
                        min="0"
                        value={sz.stock}
                        onChange={(e) => {
                          const updated = [...formSizes];
                          updated[idx].stock = Math.max(0, parseInt(e.target.value || "0", 10));
                          setFormSizes(updated);
                        }}
                        className="w-14 shrink-0 bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-center font-mono font-bold text-[11px]"
                      />
                      {formSizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setFormSizes(formSizes.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          aria-label="Remove size"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                {!editingProduct && (
                  <button
                    type="submit"
                    onClick={() => setSaveAndContinue(true)}
                    className="px-4 py-2.5 rounded-xl border border-black bg-white hover:bg-slate-50 text-black font-bold transition-colors"
                  >
                    Save &amp; Add Another
                  </button>
                )}
                <button
                  type="submit"
                  onClick={() => setSaveAndContinue(false)}
                  className="px-6 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white font-bold transition-colors"
                >
                  {editingProduct ? "Save Changes" : "Publish Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAYOUT MODAL */}
      {isPayoutModalOpen && selectedSellerForPayout && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-heading font-black text-base text-slate-950">Settle Seller Payout</h3>
              <button onClick={() => setIsPayoutModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-950">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDispatchPayout} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[10px]">Seller Destination</span>
                <strong className="text-slate-900 text-sm">
                  {selectedSellerForPayout.name} ({selectedSellerForPayout.paystackSubaccount})
                </strong>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payout Amount (GH₵)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payoutAmountGhs}
                  onChange={(e) => setPayoutAmountGhs(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-slate-950"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setIsPayoutModalOpen(false)} className="px-4 py-2 font-bold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={payoutLoading} className="btn-primary py-2 px-5 font-bold">
                  {payoutLoading ? "Processing..." : "Confirm & Settle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
