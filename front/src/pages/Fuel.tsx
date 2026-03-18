import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FuelEntry, Vehicle, Driver, User } from '@/types';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '@/contexts/ConfirmContext';
import { Droplets, Plus, Edit, Trash2, Camera, Loader2, Sparkles, Search, CheckCircle2, XCircle, MoreVertical, Gauge, Coins, MapPin, ShieldCheck, Clock, ClipboardList, Filter, X, Upload, Eye, Calendar, TrendingUp, CreditCard, Fuel, AlertCircle, ChevronRight, Activity, Users, Car, BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAuth } from '@/contexts/AuthContext';
import { fuelService } from '@/services/fuelService';
import { parseFuelTicketText } from '@/lib/ocrUtils';
import Tesseract from 'tesseract.js';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from '@/components/ui/sheet';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, formatDateFr } from '@/lib/utils';
import { apiClient } from '@/lib/api';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

// As requested by user: exact column order and naming
// Date, Heure, Numero_Ticket, Precedent_KM, Actuel_KM, KM_parcouru, 
// Distance_possible_QTEacheter_km, Distance_possible_QTErestant_km, 
// GO_PU_AR_L, Ancien_Solde, Solde_Ticket, Difference_Solde, 
// Montant_Recharger, Montant_Ristourne, Bonus_Recharge_Carte, 
// Total_Acheter, Montant_Transaction_Annuler, Cout_au_Km, 
// Nouveau_Solde, QTE_Restant, QTE_Recharger, QTE_Acheter, 
// Capacite_Reservoir_L, Statut_Carburant, Alerte, Consommation_L_100km

const STATION_OPTIONS = [
  "Karenjy (Ankidona)",
  "Vohibola (Antarandolo)",
  "Miregnina (Ampasambazaha)",
  "Autre"
];

const FuelPage: React.FC = () => {
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isOcrDialogOpen, setIsOcrDialogOpen] = useState(false);
  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FuelEntry | null>(null);
  const [viewingEntry, setViewingEntry] = useState<FuelEntry | null>(null);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [otherStation, setOtherStation] = useState('');
  const pageSize = 20;

  // Filters
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [dateRange, setDateRange] = useState<{ start: string, end: string }>({ start: '', end: '' });
  const [filterHour, setFilterHour] = useState<string>('');
  const [filterStation, setFilterStation] = useState<string>('all');
  const [filterVehicle, setFilterVehicle] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [amountRange, setAmountRange] = useState<{ min: string, max: string }>({ min: '', max: '' });

    const exportToPDF = () => {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });

      const title = "HISTORIQUE DES CONSOMMATIONS CARBURANT";
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(title, 14, 15);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100);
      doc.text(`Généré le: ${new Date().toLocaleDateString('fr-FR')} | Filtres: ${filterVehicle !== 'all' ? vehicles.find(v => v.id === filterVehicle)?.immatriculation : 'Tous'}`, 14, 21);

      const tableHeaders = [
        ['DATE', 'VÉHICULE', 'TICKET #', 'KM PRÉC.', 'KM ACTUEL', 'DIST.', 'QTÉ (L)', 'PU', 'TOTAL (AR)', 'CONS.']
      ];

      const tableBody = filteredEntries.map(entry => [
        formatDateFr(entry.date),
        vehicles.find(v => v.id === entry.vehiculeId)?.immatriculation || '-', 
        entry.numeroTicket || '-',
        entry.precedentKm?.toLocaleString() || '0',
        entry.actuelKm?.toLocaleString() || '0',
        ((entry.actuelKm || 0) - (entry.precedentKm || 0)).toLocaleString(),
        entry.quantiteAchetee?.toFixed(2) || '0',
        entry.prixUnitaire?.toLocaleString() || '0',
        entry.totalAchete?.toLocaleString() || '0',
        entry.consommation100 ? `${entry.consommation100.toFixed(2)} L/100` : '-'
      ]);

      (autoTable as any)(doc, {
        head: tableHeaders,
        body: tableBody,
        startY: 28,
        theme: 'striped',
        styles: { 
          fontSize: 8, 
          cellPadding: 3,
          valign: 'middle'
        },
        headStyles: { 
          fillColor: [71, 85, 105], 
          textColor: 255,
          fontStyle: 'bold',
          halign: 'center'
        },
        columnStyles: {
          0: { cellWidth: 25 },
          1: { fontStyle: 'bold', cellWidth: 25 },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
          8: { halign: 'right', fontStyle: 'bold' },
          9: { halign: 'right' }
        },
        didParseCell: (data: any) => {
            if (data.section === 'body' && data.column.index >= 3) {
                data.cell.styles.halign = 'right';
            }
        }
      });

      doc.save(`Historique_Carburant_${new Date().toISOString().split('T')[0]}.pdf`);
    };

  const hasActiveFilters =
    filterType !== 'all' ||
    filterStatus !== 'all' ||
    dateRange.start !== '' ||
    dateRange.end !== '' ||
    filterStation !== 'all' ||
    filterVehicle !== 'all' ||
    amountRange.min !== '' ||
    amountRange.max !== '';

  const clearFilters = () => {
    setFilterType('all');
    setFilterStatus('all');
    setDateRange({ start: '', end: '' });
    setFilterStation('all');
    setFilterVehicle('all');
    setAmountRange({ min: '', max: '' });
    setSearch('');
    setCurrentPage(1);
  };

  const [formData, setFormData] = useState<Partial<FuelEntry>>({
    vehiculeId: '',
    demandeurId: '',
    date: new Date().toISOString().split('T')[0],
    heure: '',
    station: '',
    produit: 'Gasoil',

    // Metering
    precedentKm: 0,
    actuelKm: 0,
    kmParcouru: 0,

    // Ticket & Transactions
    numeroTicket: '',
    ticketImage: '',
    soldeTicket: 0,
    montantRecharge: 0,
    montantRistourne: 0,
    bonus: 0,
    montantTransactionAnnuler: 0,

    // Financials
    prixUnitaire: 0,
    ancienSolde: 0,
    totalAchete: 0,
    differenceSolde: 0,
    nouveauSolde: 0,

    // Quantities
    quantiteAchetee: 0,
    quantiteRechargee: 0,
    quantiteRestante: 0,
    capaciteReservoir: 0,

    // Efficiency
    coutAuKm: 0,
    consommation100: 0,
    distancePossible: 0, // from purchase
    distancePossibleRestant: 0, // from balance

    statut: 'en_attente',
    alerte: '',
  });

  const [activeTab, setActiveTab] = useState<'history' | 'fleet'>('history');
  const { user } = useAuth();

  const handleNewConsumption = (vehicleId?: string) => {
    setEditingEntry(null);
    setOtherStation('');
    const selectedVehicle = vehicleId ? vehicles.find(v => v.id === vehicleId) : null;
    const freshFormData: Partial<FuelEntry> = {
      vehiculeId: vehicleId || '',
      demandeurId: user?.id || '',
      date: new Date().toISOString().split('T')[0],
      heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      station: '',
      produit: 'Gasoil',
      precedentKm: 0,
      actuelKm: 0,
      kmParcouru: 0,
      numeroTicket: '',
      ticketImage: '',
      soldeTicket: 0,
      montantRecharge: 0,
      montantRistourne: 0,
      bonus: 0,
      montantTransactionAnnuler: 0,
      prixUnitaire: 0,
      ancienSolde: 0,
      totalAchete: 0,
      differenceSolde: 0,
      nouveauSolde: 0,
      quantiteAchetee: 0,
      quantiteRechargee: 0,
      quantiteRestante: 0,
      capaciteReservoir: 0,
      coutAuKm: 0,
      consommation100: 0,
      distancePossible: 0,
      distancePossibleRestant: 0,
      statut: 'en_attente',
      alerte: '',
    };

    if (vehicleId) {
      // Use global recap data for the MUST ACCURATE latest balance
      const recap = recapData.find(r => r.id === vehicleId);

      if (recap) {
        freshFormData.ancienSolde = recap.nouveauSolde || 0;
        freshFormData.precedentKm = recap.actuelKm || 0;
        freshFormData.prixUnitaire = (recap.derniereConsommation as any)?.prixUnitaire || 0;
      } else {
        // Fallback to entries if recap not found (though it should be)
        const latest = fuelEntries.find(e => e.vehiculeId === vehicleId);
        if (latest) {
          freshFormData.ancienSolde = latest.nouveauSolde || 0;
          freshFormData.precedentKm = latest.actuelKm || 0;
          freshFormData.prixUnitaire = latest.prixUnitaire || 0;
        }
      }

      const vehicle = vehicles.find(v => v.id === vehicleId);
      if (vehicle) {
        freshFormData.capaciteReservoir = vehicle.capacite_reservoir || 0;
      }
    }

    setFormData(freshFormData);
    setEditingEntry(null);
    setIsDialogOpen(true);
  };


  const { data: fuelEntries = [], isLoading } = useQuery({
    queryKey: ['fuelEntries', user?.role, user?.profileEmail || user?.email, filterStatus],
    queryFn: () => fuelService.getAll(user?.role, user?.profileEmail || user?.email, filterStatus),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
    staleTime: 0
  });

  const { data: recapData = [] } = useQuery({
    queryKey: ['fuelRecap'],
    queryFn: () => fuelService.getRecapData(),
    refetchInterval: 5000
  });

  const { data: vehicles = [] } = useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await apiClient.get<Vehicle[]>('/vehicles');
      return res.data;
    },
    refetchInterval: 60000,
  });

  const { data: drivers = [] } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => {
      const res = await apiClient.get<Driver[]>('/drivers');
      return res.data;
    },
    refetchInterval: 60000,
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await apiClient.get<User[]>('/users');
      return res.data;
    },
    refetchInterval: 60000,
  });




  // Calculation Effect
  useEffect(() => {
    const {
      actuelKm, precedentKm, prixUnitaire, montantRecharge,
      totalAchete, ancienSolde, soldeTicket, consommation100: manualConso
    } = formData;

    const updates: Partial<FuelEntry> = {};

    // 0. Sync Capacity from Vehicle
    if (formData.vehiculeId && vehicles.length > 0) {
      const selectedVehicle = vehicles.find((v: any) => v.id === formData.vehiculeId);
      if (selectedVehicle && selectedVehicle.capacite_reservoir !== formData.capaciteReservoir) {
        updates.capaciteReservoir = selectedVehicle.capacite_reservoir;
      }
    }

    // 1. KM Parcouru
    const kmParcouru = (actuelKm || 0) - (precedentKm || 0);
    if (kmParcouru !== formData.kmParcouru) updates.kmParcouru = kmParcouru;

    // 2. Qte Achetée & Rechargée
    const pu = prixUnitaire && prixUnitaire > 0 ? prixUnitaire : 0;

    if (pu > 0) {
      const qAchetee = (totalAchete || 0) / pu;
      if (Math.abs(qAchetee - (formData.quantiteAchetee || 0)) > 0.01) updates.quantiteAchetee = Number(qAchetee.toFixed(2));

      const qRechargee = (montantRecharge || 0) / pu;
      if (Math.abs(qRechargee - (formData.quantiteRechargee || 0)) > 0.01) updates.quantiteRechargee = Number(qRechargee.toFixed(2));
    }

    // 3. Difference Solde
    const diffSolde = (soldeTicket || 0) - (ancienSolde || 0);
    if (Math.abs(diffSolde - (formData.differenceSolde || 0)) > 0.01) updates.differenceSolde = diffSolde;

    // 4. Nouveau Solde (Updated Formula)
    const nSolde = (ancienSolde || 0) - (totalAchete || 0) + (montantRecharge || 0) + (formData.montantRistourne || 0) + (formData.montantTransactionAnnuler || 0);
    if (Math.abs(nSolde - (formData.nouveauSolde || 0)) > 0.01) updates.nouveauSolde = Number(nSolde.toFixed(2));

    // 5. Qte Restante (Updated Formula)
    if (pu > 0) {
      const qRestante = nSolde / pu;
      if (Math.abs(qRestante - (formData.quantiteRestante || 0)) > 0.01) updates.quantiteRestante = Number(qRestante.toFixed(2));
    }

    // 6. Conso 
    const qAcheteeActual = updates.quantiteAchetee !== undefined ? updates.quantiteAchetee : (formData.quantiteAchetee || 0);
    const conso = kmParcouru > 0 ? (qAcheteeActual * 100) / kmParcouru : 0;
    if (Math.abs(conso - (formData.consommation100 || 0)) > 0.01) updates.consommation100 = Number(conso.toFixed(2));

    // 7. Distance Possible (Updated Formulas)
    const appliedConso = conso > 0 ? conso : (manualConso || 0);
    if (appliedConso > 0) {
      const distPossible = (qAcheteeActual * 100) / appliedConso;
      if (Math.abs(distPossible - (formData.distancePossible || 0)) > 0.01) updates.distancePossible = Math.floor(distPossible);

      const qRestActual = updates.quantiteRestante !== undefined ? updates.quantiteRestante : (formData.quantiteRestante || 0);
      const distRestant = (qRestActual * 100) / appliedConso;
      if (Math.abs(distRestant - (formData.distancePossibleRestant || 0)) > 0.01) updates.distancePossibleRestant = Math.floor(distRestant);
    }

    // 8. Cout au KM (Updated Formula)
    if (kmParcouru > 0) {
      const coutKm = (totalAchete || 0) / kmParcouru;
      if (Math.abs(coutKm - (formData.coutAuKm || 0)) > 0.001) updates.coutAuKm = Number(coutKm.toFixed(3));
    }

    if (Object.keys(updates).length > 0) {
      setFormData(prev => ({ ...prev, ...updates }));
    }
  }, [
    formData.actuelKm, formData.precedentKm, formData.prixUnitaire,
    formData.montantRecharge, formData.totalAchete, formData.ancienSolde, formData.soldeTicket,
    formData.montantRistourne, formData.montantTransactionAnnuler,
    formData.vehiculeId, vehicles
  ]);

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      return editingEntry
        ? fuelService.update(editingEntry.id, data)
        : fuelService.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuelEntries'] });
      queryClient.invalidateQueries({ queryKey: ['fuelRecapData'] });
      queryClient.invalidateQueries({ queryKey: ['global-summary'] });
      setIsDialogOpen(false);
      setEditingEntry(null);
      toast({ title: '✔ Opération réussie', description: ' Carburant enregistré avec succès', className: "bg-green-500 text-white" });
      setTimeout(() => {
        window.location.reload();
      }, 500);
    },
    onError: (err: any) => toast({ title: 'Erreur', description: err.message, variant: 'destructive' })
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fuelService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuelEntries'] });
      queryClient.invalidateQueries({ queryKey: ['fuelRecapData'] });
      queryClient.invalidateQueries({ queryKey: ['global-summary'] });
      toast({ title: '✔ Opération réussie', description: 'Carburant supprimé avec succès', className: "bg-green-500 text-white" });
      setTimeout(() => {
        window.location.reload();
      }, 500);
    }
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string, status: 'valide' | 'rejete' }) => {
      return fuelService.update(id, { statut: status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuelEntries'] });
      queryClient.invalidateQueries({ queryKey: ['fuelRecapData'] });
      queryClient.invalidateQueries({ queryKey: ['global-summary'] });
      toast({ title: '✔ Statut mis à jour', description: 'La demande a été traitée.', className: "bg-green-500 text-white" });
      setTimeout(() => {
        window.location.reload();
      }, 500);
    },
    onError: (err: any) => toast({ title: 'Erreur', description: err.message, variant: 'destructive' })
  });

  const filteredEntries = useMemo(() => {
    return fuelEntries.filter(e => {
      // 1. Search Query
      const matchesSearch =
        e.numeroTicket?.toLowerCase().includes(search.toLowerCase()) ||
        e.station?.toLowerCase().includes(search.toLowerCase()) ||
        vehicles.find((v: any) => v.id === e.vehiculeId)?.immatriculation.toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      // 2. Type Filter (Voiture / Moto)
      if (filterType !== 'all') {
        const vehicle = vehicles.find((v: any) => v.id === e.vehiculeId);
        const vType = vehicle?.type_vehicule?.toLowerCase();
        if (filterType === 'voiture' && vType === 'moto') return false;
        if (filterType === 'moto' && vType !== 'moto') return false;
      }

      // 3. Date Range Filter
      if (dateRange.start && e.date < dateRange.start) return false;
      if (dateRange.end && e.date > dateRange.end) return false;

      // 4. Hour Filter
      if (filterHour && e.heure && !e.heure.includes(filterHour)) return false;

      // 5. Station Filter
      if (filterStation !== 'all' && e.station !== filterStation) return false;

      // 6. Vehicle Filter
      if (filterVehicle !== 'all' && e.vehiculeId !== filterVehicle) return false;

      // 7. Amount Range Filter (Total Achete)
      if (amountRange.min && (e.totalAchete || 0) < Number(amountRange.min)) return false;
      if (amountRange.max && (e.totalAchete || 0) > Number(amountRange.max)) return false;

      // 8. Status Filter (Client-side fallback)
      if (filterStatus !== 'all' && e.statut !== filterStatus) return false;

      return true;
    });
  }, [fuelEntries, vehicles, search, filterType, dateRange, filterHour, filterStation, filterVehicle, amountRange, filterStatus]);

  const totalPages = Math.ceil(filteredEntries.length / pageSize);
  const paginatedEntries = filteredEntries.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // KPI Calculations
  const kpis = useMemo(() => {
    const pending = fuelEntries.filter(e => e.statut === 'en_attente').length;
    const accepted = fuelEntries.filter(e => e.statut === 'valide').length;
    const rejected = fuelEntries.filter(e => e.statut === 'rejete').length;
    const total = fuelEntries.length;

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const soldeTotal = vehicles.reduce((acc, v) => {
      const vehicleEntries = fuelEntries.filter(e => e.vehiculeId === v.id);
      if (vehicleEntries.length === 0) return acc;
      const latestEntry = fuelEntries.find(e => e.vehiculeId === v.id);
      return acc + (latestEntry?.nouveauSolde || 0);
    }, 0);
    const consoMois = fuelEntries
      .filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })
      .reduce((acc, e) => acc + (e.quantiteAchetee || 0), 0);

    const vehiculesActifs = new Set(fuelEntries.map(e => e.vehiculeId)).size;
    const alertesRecharge = vehicles.filter(v => {
      const vehicleEntries = fuelEntries.filter(e => e.vehiculeId === v.id);
      if (vehicleEntries.length === 0) return false;
      const latest = fuelEntries.find(e => e.vehiculeId === v.id);
      const isLow = v.type_vehicule?.toLowerCase() === 'moto' ? (latest?.quantiteRestante || 0) < 5 : (latest?.quantiteRestante || 0) < 25;
      return isLow;
    }).length;

    return [
      { label: "SOLDE TOTAL CARTES", value: `${soldeTotal.toLocaleString()} Ar`, icon: CreditCard, variant: "primary" as const, subtitle: "+2.5%" },
      { label: "CONSOMMATION MOIS", value: `${consoMois.toLocaleString()} L`, icon: Droplets, variant: "warning" as const, subtitle: "-5.2%" },
      { label: "VÉHICULES ACTIFS", value: vehiculesActifs.toString(), icon: Fuel, variant: "success" as const, subtitle: "Stable" },
      { label: "ALERTES RECHARGE", value: alertesRecharge.toString(), icon: AlertCircle, variant: "danger" as const, subtitle: "+1" },
    ];
  }, [fuelEntries, vehicles]);

  // Chart Data Calculation (Last 6 months)
  const chartData = useMemo(() => {
    return Array.from({ length: 6 }).map((_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      const monthName = d.toLocaleString('fr-FR', { month: 'short' });
      const month = d.getMonth();
      const year = d.getFullYear();

      const montant = fuelEntries
        .filter(e => {
          const ed = new Date(e.date);
          return ed.getMonth() === month && ed.getFullYear() === year;
        })
        .reduce((acc, e) => acc + (e.totalAchete || 0), 0);

      return { name: monthName, montant };
    });
  }, [fuelEntries]);


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const errors: string[] = [];

    // Validation des champs obligatoires
    if (!formData.vehiculeId) errors.push("Véhicule");
    if (!formData.demandeurId) errors.push("Demandeur");
    if (!formData.date) errors.push("Date");
    if (!formData.heure) errors.push("Heure");
    // Validation des stations
    const finalStation = formData.station === "Autre" ? otherStation : formData.station;
    if (!finalStation) errors.push("Station");
    if (!formData.numeroTicket) errors.push("N° Ticket");

    // Validation des montants et kilométrage
    if (!formData.actuelKm) errors.push("Kilométrage Actuel");
    if (!formData.prixUnitaire || formData.prixUnitaire <= 0) errors.push("Prix Unitaire");
    if (!formData.totalAchete || formData.totalAchete <= 0) errors.push("Total Acheté");

    // Champs financiers
    if (formData.ancienSolde === undefined || formData.ancienSolde === null) errors.push("Ancien Solde");
    if (formData.soldeTicket === undefined || formData.soldeTicket === null) errors.push("Solde Ticket");

    if (errors.length > 0) {
      toast({
        title: "Champs obligatoires manquants",
        description: `Veuillez remplir : ${errors.join(', ')}`,
        variant: "destructive"
      });
      return;
    }

    saveMutation.mutate({
      ...formData,
      station: finalStation
    });
  };


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, ticketImage: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-card/40 backdrop-blur-md p-4 rounded-2xl border border-border/50">
        <PageHeader title="Gestion Carburant" description="Suivi détaillé selon vos spécifications" icon={Droplets} />
        <div className="flex gap-2">
          {user?.role !== 'direction' && (
            <>
              <Button variant="outline" onClick={() => setIsOcrDialogOpen(true)} className="gap-2 border-primary/20 text-primary hover:bg-primary/5 dark:bg-zinc-900/50">
                <Sparkles className="h-4 w-4" /> Saisie Rapide (IA)
              </Button>
              <Button onClick={() => handleNewConsumption()} className="gap-2 bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20">
                <Plus className="h-4 w-4" /> Nouvelle entrée
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi, idx) => (
          <StatsCard
            key={idx}
            title={kpi.label}
            value={kpi.value}
            subtitle={kpi.subtitle}
            icon={kpi.icon}
            variant={kpi.variant}
          />
        ))}
      </div>

      {/* Dashboard View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Chart */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 rounded-2xl border-border/50 shadow-sm bg-card/40 backdrop-blur-md">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-bold">Consommation Mensuelle (Ar)</h3>
                <p className="text-sm text-muted-foreground">Aperçu de l'évolution des dépenses</p>
              </div>
              <Select defaultValue="6months">
                <SelectTrigger className="w-[150px] bg-background/50 h-9 rounded-lg">
                  <SelectValue placeholder="Période" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6months">Derniers 6 mois</SelectItem>
                  <SelectItem value="12months">Derniers 12 mois</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorConso" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(value) => `${value}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.9)',
                      borderRadius: '12px',
                      border: 'none',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="montant"
                    stroke="#6366f1"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorConso)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Right Column: Quick Actions & Activity */}
        <div className="space-y-6">
          <Card className="p-6 rounded-2xl border-border/50 shadow-sm bg-card/40 backdrop-blur-md">
            <h3 className="text-lg font-bold mb-4">Actions Rapides</h3>
            <div className="space-y-3">
              {user?.role !== 'direction' && (
                <Button
                  onClick={() => handleNewConsumption()}
                  className="w-full justify-start gap-4 h-16 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 border-none transition-all group px-4"
                >
                  <div className="p-2.5 rounded-lg bg-indigo-600 text-white group-hover:scale-110 transition-transform shadow-md shadow-indigo-200 dark:shadow-none">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-sm">Nouvelle Consommation</div>
                    <div className="text-[10px] opacity-70">Enregistrer un plein véhicule</div>
                  </div>
                </Button>
              )}

              <Button
                variant="outline"
                onClick={() => navigate('/fuel/recharge')}
                className="w-full justify-start gap-4 h-16 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 border-none transition-all group px-4"
              >
                <div className="p-2.5 rounded-lg bg-emerald-600 text-white group-hover:scale-110 transition-transform shadow-md shadow-emerald-200 dark:shadow-none">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <div className="font-bold text-sm">Recharger une Carte</div>
                  <div className="text-[10px] opacity-70">Ajouter du solde sur une carte</div>
                </div>
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate('/fuel/recap')}
                className="w-full justify-start gap-4 h-16 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/30 border-none transition-all group px-4"
              >
                <div className="p-2.5 rounded-lg bg-rose-600 text-white group-hover:scale-110 transition-transform shadow-md shadow-rose-200 dark:shadow-none">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <div className="font-bold text-sm">Véhicules en Alerte</div>
                  <div className="text-[10px] opacity-70">Voir les cartes à faible solde</div>
                </div>
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate('/fuel/year-end')}
                className="w-full justify-start gap-4 h-16 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 border-none transition-all group px-4"
              >
                <div className="p-2.5 rounded-lg bg-indigo-600 text-white group-hover:scale-110 transition-transform shadow-md shadow-indigo-200 dark:shadow-none">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <div className="font-bold text-sm">Solde fin d'année</div>
                  <div className="text-[10px] opacity-70">Suivi budgétaire annuel</div>
                </div>
              </Button>
            </div>

            <div className="mt-8">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4">Dernière Activité</h4>
              <div className="space-y-4">
                {fuelEntries.slice(0, 3).map((e, idx) => (
                  <div key={idx} className="flex items-center justify-between group cursor-pointer" onClick={() => { setViewingEntry(e); setIsDetailsDialogOpen(true); }}>
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-muted/50 text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">{vehicles.find(v => v.id === e.vehiculeId)?.immatriculation || 'Inconnu'}</div>
                        <div className="text-[10px] text-muted-foreground">{formatDateFr(e.date)}</div>
                      </div>
                    </div>
                    <div className="text-xs font-bold text-right">
                      {e.totalAchete?.toLocaleString()} Ar
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-8">
        <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="space-y-6">
          <div className="flex items-center justify-between bg-white dark:bg-zinc-900 p-2 rounded-2xl border border-border/50 shadow-sm">
            <TabsList className="bg-transparent h-12 p-1 gap-2">
              <TabsTrigger
                value="history"
                className="rounded-xl px-8 h-10 font-bold data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all gap-2"
              >
                <Clock className="h-4 w-4" />
                Historique
              </TabsTrigger>
              <TabsTrigger
                value="fleet"
                className="rounded-xl px-8 h-10 font-bold data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all gap-2"
              >
                <Droplets className="h-4 w-4" />
                État du Parc
              </TabsTrigger>
            </TabsList>

            {activeTab === 'history' && (
              <div className="flex items-center gap-2 px-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-[200px] border-none bg-transparent h-8 focus-visible:ring-0 font-bold text-xs"
                />

                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="sm" className="relative h-8 rounded-lg gap-2 text-[10px] font-black hover:bg-slate-100 dark:hover:bg-zinc-800">
                      <Filter className="h-3.5 w-3.5" />
                      FILTRER
                      {hasActiveFilters && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-600 rounded-full border-2 border-white dark:border-zinc-900" />
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="w-[400px] sm:w-[540px] premium-scrollbar overflow-y-auto">
                    <SheetHeader className="pb-6 border-b">
                      <SheetTitle className="text-2xl font-black tracking-tight flex items-center gap-2">
                        <Filter className="h-6 w-6 text-indigo-600" />
                        Filtres Avancés
                      </SheetTitle>
                      <SheetDescription className="font-medium">
                        Affinez votre recherche dans l'historique des transactions.
                      </SheetDescription>
                    </SheetHeader>

                    <div className="py-8 space-y-8">
                      {/* Vehicle selection */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Véhicule</Label>
                        <Select value={filterVehicle} onValueChange={setFilterVehicle}>
                          <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold">
                            <SelectValue placeholder="Tous les véhicules" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tous les véhicules</SelectItem>
                            {vehicles.map(v => (
                              <SelectItem key={v.id} value={v.id}>{v.immatriculation} ({v.marque})</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Date Range */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Période (Intervalle)</Label>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold opacity-60">Du</p>
                            <Input
                              type="date"
                              value={dateRange.start}
                              onChange={e => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                              className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold opacity-60">Au</p>
                            <Input
                              type="date"
                              value={dateRange.end}
                              onChange={e => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                              className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Amount Range */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Montant (Intervalle)</Label>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold opacity-60">Min (Ar)</p>
                            <Input
                              type="number"
                              placeholder="0"
                              value={amountRange.min}
                              onChange={e => setAmountRange(prev => ({ ...prev, min: e.target.value }))}
                              className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold opacity-60">Max (Ar)</p>
                            <Input
                              type="number"
                              placeholder="1.000.000"
                              value={amountRange.max}
                              onChange={e => setAmountRange(prev => ({ ...prev, max: e.target.value }))}
                              className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Station selection */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Station Service</Label>
                        <Select value={filterStation} onValueChange={setFilterStation}>
                          <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold">
                            <SelectValue placeholder="Toutes les stations" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Toutes les stations</SelectItem>
                            {STATION_OPTIONS.map(s => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Vehicle Type selection */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Type de véhicule</Label>
                        <div className="flex gap-2">
                          {['all', 'voiture', 'moto'].map(t => (
                            <Button
                              key={t}
                              variant={filterType === t ? 'default' : 'outline'}
                              onClick={() => setFilterType(t)}
                              className={cn(
                                "flex-1 h-12 rounded-xl font-bold text-[10px] uppercase tracking-wider",
                                filterType === t && "bg-indigo-600 text-white shadow-lg shadow-indigo-200"
                              )}
                            >
                              {t === 'all' ? 'Tous' : t}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Status selection */}
                      <div className="space-y-3">
                        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Statut de validation</Label>
                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                          <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-900 border-none rounded-xl font-bold">
                            <SelectValue placeholder="Tous les statuts" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tous les statuts</SelectItem>
                            <SelectItem value="en_attente">En Attente</SelectItem>
                            <SelectItem value="valide">Validé</SelectItem>
                            <SelectItem value="rejete">Rejeté</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <SheetFooter className="border-t pt-6">
                      <Button
                        variant="ghost"
                        onClick={clearFilters}
                        disabled={!hasActiveFilters}
                        className="w-full h-12 rounded-xl font-black text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 gap-2"
                      >
                        <X className="h-4 w-4" />
                        REINITIALISER LES FILTRES
                      </Button>
                    </SheetFooter>
                  </SheetContent>
                </Sheet>

                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={exportToPDF}
                  className="h-8 rounded-lg gap-2 text-[10px] font-black hover:bg-indigo-50 dark:hover:bg-indigo-900/20 text-indigo-600"
                >
                  <Upload className="h-3.5 w-3.5 rotate-180" />
                  EXPORTER PDF
                </Button>
              </div>
            )}
          </div>

          <TabsContent value="history" className="space-y-6 border-none p-0 outline-none">
            <div className="rounded-[32px] border border-border/50 bg-white dark:bg-zinc-900 shadow-xl overflow-hidden">
              <div className="p-6 border-b border-border/40 flex justify-between items-center bg-zinc-50/50 dark:bg-zinc-800/20">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-3">
                    <h3 className="font-black text-lg tracking-tight">Journal des Transactions</h3>
                  </div>
                  <p className="text-[10px] text-muted-foreground uppercase font-black opacity-60">Historique complet des pleins & consommations</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
                    <Button
                      variant={filterType === 'all' ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setFilterType('all')}
                      className="h-8 rounded-lg text-[10px] font-black"
                    >TOUS</Button>
                    <Button
                      variant={filterType === 'voiture' ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setFilterType('voiture')}
                      className="h-8 rounded-lg text-[10px] font-black"
                    >AUTO</Button>
                    <Button
                      variant={filterType === 'moto' ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setFilterType('moto')}
                      className="h-8 rounded-lg text-[10px] font-black"
                    >MOTO</Button>
                  </div>
                </div>
              </div>
              <ScrollArea className="w-full">
                <div className="min-w-[1400px]">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b bg-zinc-50/30 dark:bg-zinc-900/30">
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Date</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Véhicule</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">N° Ticket</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Solde Initial</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Achat</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Nouveau Solde</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Quantité</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground">Statut</th>
                        <th className="p-4 text-left text-[9px] font-black uppercase text-muted-foreground text-right pr-12">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/20">
                      {isLoading ? (
                        <tr><td colSpan={9} className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" /><p className="mt-2 text-muted-foreground">Chargement des données...</p></td></tr>
                      ) : filteredEntries.length === 0 ? (
                        <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">Aucune donnée trouvée</td></tr>
                      ) : (
                        paginatedEntries.map((e, idx) => (
                          <tr key={idx} className="hover:bg-muted/30 transition-colors group">
                            <td className="p-4 py-5 text-sm font-bold opacity-80">{formatDateFr(e.date)}</td>
                            <td className="p-4 py-5">
                              <div className="flex items-center gap-2">
                                {vehicles.find(v => v.id === e.vehiculeId)?.type_vehicule?.toLowerCase() === 'moto'
                                  ? <Activity className="h-4 w-4 text-orange-500" />
                                  : <Fuel className="h-4 w-4 text-indigo-500" />}
                                <span className="font-black tracking-tight">{vehicles.find(v => v.id === e.vehiculeId)?.immatriculation || '—'}</span>
                              </div>
                            </td>
                            <td className="p-4 py-5 font-mono text-xs font-black opacity-60">#{e.numeroTicket || '---'}</td>
                            <td className="p-4 py-5 text-sm font-bold text-muted-foreground">{e.ancienSolde?.toLocaleString()} Ar</td>
                            <td className="p-4 py-5 text-sm font-black text-indigo-600">{e.totalAchete?.toLocaleString()} Ar</td>
                            <td className="p-4 py-5">
                              <span className="text-sm font-black text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                                {e.nouveauSolde?.toLocaleString()} Ar
                              </span>
                            </td>
                            <td className="p-4 py-5 text-xs font-black opacity-70">{e.quantiteAchetee?.toFixed(2)} L</td>
                            <td className="p-4 py-5">
                              <Badge variant={e.statut === 'valide' ? 'default' : e.statut === 'rejete' ? 'destructive' : 'outline'} className="rounded-lg text-[10px] font-black uppercase">
                                {e.statut}
                              </Badge>
                            </td>
                            <td className="p-4 py-5 text-right pr-6">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="rounded-xl border-border/50 shadow-xl">
                                  <DropdownMenuItem onClick={() => { setViewingEntry(e); setIsDetailsDialogOpen(true); }}>
                                    <Eye className="mr-2 h-4 w-4" /> Détails
                                  </DropdownMenuItem>
                                  {user?.role !== 'direction' && (
                                    <>
                                      <DropdownMenuItem onClick={() => {
                                        setEditingEntry(e);
                                        setFormData({ ...e });
                                        if (e.station && !STATION_OPTIONS.filter(s => s !== "Autre").includes(e.station)) {
                                          setFormData(prev => ({ ...prev, station: "Autre" }));
                                          setOtherStation(e.station);
                                        } else {
                                          setOtherStation('');
                                        }
                                        setIsDialogOpen(true);
                                      }}>
                                        <Edit className="mr-2 h-4 w-4" /> Modifier
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={async () => {
                                          const confirmed = await confirm({
                                            title: "Supprimer l'entrée",
                                            description: "Êtes-vous sûr de vouloir supprimer cette entrée ?",
                                            confirmText: "Supprimer",
                                            variant: "destructive"
                                          });
                                          if (confirmed) deleteMutation.mutate(e.id);
                                        }}
                                        className="text-red-500"
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              {totalPages > 1 && (
                <div className="p-4 border-t border-border/40 bg-zinc-50/30 dark:bg-zinc-900/30">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setCurrentPage(prev => Math.max(1, prev - 1));
                          }}
                          className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>

                      {[...Array(totalPages)].map((_, i) => {
                        const page = i + 1;
                        // Show first, last, and pages around current
                        if (
                          page === 1 ||
                          page === totalPages ||
                          (page >= currentPage - 1 && page <= currentPage + 1)
                        ) {
                          return (
                            <PaginationItem key={page}>
                              <PaginationLink
                                href="#"
                                isActive={currentPage === page}
                                onClick={(e) => {
                                  e.preventDefault();
                                  setCurrentPage(page);
                                }}
                                className="cursor-pointer"
                              >
                                {page}
                              </PaginationLink>
                            </PaginationItem>
                          );
                        } else if (
                          page === currentPage - 2 ||
                          page === currentPage + 2
                        ) {
                          return (
                            <PaginationItem key={page}>
                              <PaginationEllipsis />
                            </PaginationItem>
                          );
                        }
                        return null;
                      })}

                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setCurrentPage(prev => Math.min(totalPages, prev + 1));
                          }}
                          className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                  <div className="text-[10px] text-center text-muted-foreground mt-2 font-medium">
                    Affichage de {paginatedEntries.length} sur {filteredEntries.length} entrées
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="fleet" className="space-y-6 border-none p-0 outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {vehicles.map(v => {
                const recap = recapData.find(r => r.id === v.id);
                // Fallback to entries if recap not found
                const latest = recap || fuelEntries.find(e => e.vehiculeId === v.id);

                const isLow = recap ? recap.isLowFuel : (v.type_vehicule?.toLowerCase() === 'moto' ? (latest?.quantiteRestante || 0) < 5 : (latest?.quantiteRestante || 0) < 25);

                const unitPrice = recap?.prixUnitaire || (latest as any)?.prixUnitaire;

                return (
                  <Card key={v.id} className="group overflow-hidden border-none shadow-xl hover:shadow-2xl transition-all duration-300 rounded-[32px] bg-white dark:bg-zinc-900 border border-border/50">
                    <CardContent className="p-6 space-y-6">
                      <div className="flex items-start justify-between">
                        <div className={cn(
                          "p-3 rounded-2xl shadow-lg transition-transform group-hover:scale-110",
                          isLow ? "bg-red-500 text-white shadow-red-200" : "bg-indigo-600 text-white shadow-indigo-200"
                        )}>
                          <Car className="h-6 w-6" />
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Solde Actuel</p>
                          <p className={cn(
                            "text-xl font-black tabular-nums",
                            isLow ? "text-red-600" : "text-emerald-600"
                          )}>
                            {latest?.nouveauSolde?.toLocaleString() || 0} <span className="text-xs font-bold opacity-60">Ar</span>
                          </p>
                          {unitPrice > 0 && (
                            <div className="mt-1.5 flex justify-end">
                              <Badge variant="outline" className="text-[8px] font-black border-emerald-500/20 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-900/10 rounded-md py-0 px-1.5">
                                 {unitPrice.toLocaleString()} Ar/L
                              </Badge>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="rounded-lg border-border/60 text-[9px] px-2 py-0 font-bold uppercase">
                            {v.type_vehicule}
                          </Badge>
                          {isLow && (
                            <Badge variant="destructive" className="rounded-lg text-[9px] px-2 py-0 font-bold uppercase animate-pulse shadow-sm shadow-red-200">
                              ALERTE STOCK
                            </Badge>
                          )}
                        </div>
                        <h4 className="text-xl font-black tracking-tight">{v.immatriculation}</h4>
                        <p className="text-sm font-medium text-muted-foreground">{v.marque} {v.modele}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/40">
                        <div>
                          <p className="text-[9px] font-black uppercase text-muted-foreground mb-0.5">Stock Restant</p>
                          <p className={cn("text-sm font-black", isLow ? "text-red-600" : "text-indigo-600")}>
                            {latest?.quantiteRestante?.toFixed(1) || 0} <span className="text-[10px] opacity-60">L</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black uppercase text-muted-foreground mb-0.5">Kilométrage</p>
                          <p className="text-sm font-black text-slate-700 dark:text-slate-300">
                            {v.kilometrage_actuel?.toLocaleString() || 0} <span className="text-[10px] opacity-60">km</span>
                          </p>
                        </div>
                      </div>

                      {user?.role !== 'direction' && (
                        <Button
                          onClick={() => handleNewConsumption(v.id)}
                          className={cn(
                            "w-full h-12 rounded-2xl font-black text-[10px] uppercase tracking-wider transition-all active:scale-95 gap-2 shadow-lg",
                            isLow ? "bg-red-600 hover:bg-red-700 text-white shadow-red-200" : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200"
                          )}
                        >
                          <Plus className="h-4 w-4" />
                          Nouvelle Consommation
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* OCR Quick Fill Dialog */}
      <Dialog open={isOcrDialogOpen} onOpenChange={setIsOcrDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Saisie Rapide par IA
            </DialogTitle>
            <DialogDescription>
              Prenez en photo votre ticket de carburant pour extraire automatiquement les données.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl border-muted-foreground/25 hover:border-primary/50 transition-colors bg-muted/5">
            {isProcessingOcr ? (
              <div className="flex flex-col items-center gap-4 text-center">
                <Loader2 className="h-10 w-10 text-primary animate-spin" />
                <p className="text-sm font-medium">Analyse du ticket en cours...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="p-4 rounded-full bg-primary/10">
                  <Camera className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Glissez une photo ou cliquez ici</p>
                  <p className="text-xs text-muted-foreground">Format JPG ou PNG</p>
                </div>
                <Input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  id="ocr-upload"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;

                    setIsProcessingOcr(true);
                    try {
                      const { data: { text } } = await Tesseract.recognize(file, 'fra+eng', {
                        logger: m => console.log(m)
                      });

                      const results = parseFuelTicketText(text);

                      setFormData(prev => ({
                        ...prev,
                        ...results
                      }));

                      setIsOcrDialogOpen(false);
                      setIsDialogOpen(true);
                      toast({
                        title: "Analyse terminée",
                        description: "Les données ont été extraites avec succès.",
                        className: "bg-green-500 text-white"
                      });
                    } catch (err) {
                      console.error('OCR Error:', err);
                      toast({ title: "Erreur", description: "Impossible de lire le ticket.", variant: "destructive" });
                    } finally {
                      setIsProcessingOcr(false);
                    }
                  }}
                />
                <Button variant="outline" onClick={() => document.getElementById('ocr-upload')?.click()}>
                  Choisir une photo
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog >

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl h-[95vh] p-0 overflow-hidden bg-zinc-50 dark:bg-zinc-950 border-none rounded-[40px] shadow-2xl">
          <div className="flex flex-col h-full">
            <DialogHeader className="p-8 border-b border-border bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none">
                    <Plus className="h-6 w-6" />
                  </div>
                  <div>
                    <DialogTitle className="text-2xl font-black tracking-tight leading-tight">
                      {editingEntry ? 'Modifier la Consommation' : 'Nouvelle Consommation'}
                    </DialogTitle>
                    <DialogDescription className="text-sm font-medium opacity-70">
                      Saisie complète des données de ravitaillement
                    </DialogDescription>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsDialogOpen(false)} className="rounded-full">
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </DialogHeader>

            <div className="flex-1 min-h-0 relative overflow-hidden">
              <div className="absolute inset-0 overflow-y-auto premium-scrollbar bg-slate-50/50 dark:bg-zinc-950/50 p-8">
                <form onSubmit={handleSubmit}>
                  <div className="max-w-3xl mx-auto space-y-12 pb-24">

                    {/* Section 1: Identification */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 border-l-4 border-indigo-600 pl-4 py-1">
                        <h3 className="text-lg font-black tracking-tight">1. Identification</h3>
                        <Badge variant="outline" className="text-[10px] font-bold">REQUIS</Badge>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-border/50 shadow-sm transition-all hover:shadow-md">
                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <Fuel className="h-4 w-4 text-muted-foreground" />
                            Véhicule
                          </Label>
                          <Select value={formData.vehiculeId} onValueChange={v => {
                            const selectedVehicle = vehicles.find(veh => veh.id === v);
                            const recap = recapData.find(r => r.id === v);

                            setFormData(prev => ({
                              ...prev,
                              vehiculeId: v,
                              ancienSolde: recap?.nouveauSolde || 0,
                              precedentKm: recap?.actuelKm || 0,
                              prixUnitaire: (recap?.derniereConsommation as any)?.prixUnitaire || prev.prixUnitaire,
                              produit: selectedVehicle?.carburant?.toUpperCase() || prev.produit
                            }));
                          }}>
                            <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl">
                              <SelectValue placeholder="Sélectionner un véhicule" />
                            </SelectTrigger>
                            <SelectContent>
                              {vehicles.map((v: any) => (
                                <SelectItem key={v.id} value={v.id}>{v.immatriculation} ({v.marque})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-muted-foreground" />
                            Carte Carburant
                          </Label>
                          <Select value={formData.vehiculeId} onValueChange={v => {
                            const selectedVehicle = vehicles.find(veh => veh.id === v);
                            const recap = recapData.find(r => r.id === v);

                            setFormData(prev => ({
                              ...prev,
                              vehiculeId: v,
                              ancienSolde: recap?.nouveauSolde || 0,
                              precedentKm: recap?.actuelKm || 0,
                              prixUnitaire: (recap?.derniereConsommation as any)?.prixUnitaire || prev.prixUnitaire,
                              produit: selectedVehicle?.carburant?.toUpperCase() || prev.produit
                            }));
                          }}>
                            <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl">
                              <SelectValue placeholder="Sélectionner la carte" />
                            </SelectTrigger>
                            <SelectContent>
                              {vehicles.filter(v => !!v.num_nouvelle_carte_carburant).map((v: any) => (
                                <SelectItem key={v.id} value={v.id}>{v.num_nouvelle_carte_carburant} ({v.immatriculation})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            Demandeur
                          </Label>
                          <Select value={formData.demandeurId} onValueChange={v => setFormData({ ...formData, demandeurId: v })}>
                            <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl">
                              <SelectValue placeholder="Qui fait la demande ?" />
                            </SelectTrigger>
                            <SelectContent>
                              {users.map((u: any) => (
                                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            Station Service
                          </Label>
                          <Select value={formData.station} onValueChange={v => setFormData({ ...formData, station: v })}>
                            <SelectTrigger className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl">
                              <SelectValue placeholder="Lieu du plein" />
                            </SelectTrigger>
                            <SelectContent>
                              {STATION_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>

                        {formData.station === "Autre" && (
                          <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                            <Label className="text-sm font-bold flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-indigo-600" />
                              Préciser la station service
                            </Label>
                            <Input
                              value={otherStation}
                              onChange={e => setOtherStation(e.target.value)}
                              placeholder="Nom de la station..."
                              className="h-12 bg-indigo-50/50 dark:bg-indigo-900/10 border-indigo-200/50 rounded-xl font-bold"
                            />
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            Date & Heure
                          </Label>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              type="date"
                              value={formData.date}
                              onChange={e => setFormData({ ...formData, date: e.target.value })}
                              className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                            />
                            <Input
                              type="time"
                              value={formData.heure}
                              onChange={e => setFormData({ ...formData, heure: e.target.value })}
                              className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-2">
                            <ClipboardList className="h-4 w-4 text-muted-foreground" />
                            N° Ticket
                          </Label>
                          <Input
                            value={formData.numeroTicket}
                            onChange={e => setFormData({ ...formData, numeroTicket: e.target.value })}
                            placeholder="Ex: T-90882"
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Kilométrage */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 border-l-4 border-emerald-600 pl-4 py-1">
                        <h3 className="text-lg font-black tracking-tight">2. Kilométrage</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 rounded-3xl bg-emerald-500/5 border border-emerald-500/10">
                        <div className="space-y-2">
                          <Label className="text-xs font-black uppercase text-muted-foreground">Précédent (Km)</Label>
                            <Input
                              type="number"
                              step="any"
                              value={formData.precedentKm}
                            onChange={e => setFormData({ ...formData, precedentKm: Number(e.target.value) })}
                            className="h-12 bg-white dark:bg-zinc-800 border-none rounded-xl font-bold text-center"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-black uppercase text-emerald-600">Actuel (Km)</Label>
                            <Input
                              type="number"
                              step="any"
                              value={formData.actuelKm}
                            onChange={e => setFormData({ ...formData, actuelKm: Number(e.target.value) })}
                            className="h-12 bg-white dark:bg-zinc-800 border-2 border-emerald-500/20 rounded-xl font-black text-center text-lg"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-black uppercase text-muted-foreground">Parcouru (Km)</Label>
                          <div className="h-12 flex items-center justify-center bg-emerald-100/50 dark:bg-zinc-800 rounded-xl font-black text-emerald-600">
                            {formData.kmParcouru} km
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Gestion Financière */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 border-l-4 border-amber-600 pl-4 py-1">
                        <h3 className="text-lg font-black tracking-tight">3. Gestion Financière (Ar)</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-8 p-8 rounded-[40px] bg-white dark:bg-zinc-900 border border-border/50 shadow-xl transition-all hover:shadow-2xl">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Prix Unitaire (Ar/L) <span className="text-red-500">*</span></Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.prixUnitaire}
                            onChange={e => setFormData({ ...formData, prixUnitaire: Number(e.target.value) })}
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Ancien Solde</Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.ancienSolde}
                            onChange={e => setFormData({ ...formData, ancienSolde: Number(e.target.value) })}
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Solde Ticket</Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.soldeTicket}
                            onChange={e => setFormData({ ...formData, soldeTicket: Number(e.target.value) })}
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-indigo-600">Montant Recharge</Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.montantRecharge}
                            onChange={e => setFormData({ ...formData, montantRecharge: Number(e.target.value) })}
                            className="h-12 bg-indigo-50 dark:bg-indigo-900/10 border-indigo-200/50 rounded-xl font-black text-indigo-600"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Ristourne</Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.montantRistourne}
                            onChange={e => setFormData({ ...formData, montantRistourne: Number(e.target.value) })}
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Bonus Recharge</Label>
                          <Input
                            type="number"
                            step="any"
                            value={formData.bonus}
                            onChange={e => setFormData({ ...formData, bonus: Number(e.target.value) })}
                            className="h-12 bg-zinc-50 dark:bg-zinc-800 border-none rounded-xl font-bold"
                          />
                        </div>

                        <div className="md:col-span-2 space-y-2 p-6 rounded-3xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none">
                          <Label className="text-[10px] font-black uppercase opacity-80 tracking-[0.2em]">Montant Total Achat (Saisie Manuelle)</Label>
                          <div className="relative">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 font-black">Ar</div>
                            <Input
                              type="number"
                              step="any"
                              value={formData.totalAchete}
                              onChange={e => setFormData({ ...formData, totalAchete: Number(e.target.value) })}
                              className="h-14 pl-12 bg-white/10 border-white/20 rounded-2xl font-black text-white text-2xl placeholder:text-white/30 focus-visible:ring-white/50"
                              placeholder="0"
                            />
                          </div>
                          <div className="flex justify-between items-center px-1">
                            <span className="text-[10px] font-bold opacity-60">Cout au KM estimé</span>
                            <span className="text-xs font-black">{formData.coutAuKm?.toFixed(3)} Ar/Km</span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <Label className="text-[10px] font-black uppercase text-muted-foreground">Transactions & Écarts</Label>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label className="text-[9px] font-bold text-rose-600">Trans. Annulée</Label>
                              <Input
                                type="number"
                                step="any"
                                value={formData.montantTransactionAnnuler}
                                onChange={e => setFormData({ ...formData, montantTransactionAnnuler: Number(e.target.value) })}
                                className="h-10 bg-rose-50 dark:bg-rose-900/10 border-rose-200/50 rounded-xl font-bold text-rose-600 text-xs text-center"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label className="text-[9px] font-bold text-muted-foreground">Différence Ticket</Label>
                              <div className={cn(
                                "h-10 flex items-center justify-center rounded-xl font-black text-xs text-center",
                                (formData.differenceSolde || 0) === 0 ? "bg-zinc-100 dark:bg-zinc-800 text-muted-foreground" : "bg-orange-500/10 text-orange-600"
                              )}>
                                {formData.differenceSolde?.toLocaleString()} Ar
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 4: Volumes et Indicateurs */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 border-l-4 border-blue-600 pl-4 py-1">
                        <h3 className="text-lg font-black tracking-tight">4. Volumes & Indicateurs</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {[
                          { label: "Qte Achetée", value: formData.quantiteAchetee, unit: "L" },
                          { label: "Qte Rechargée", value: formData.quantiteRechargee, unit: "L" },
                          { label: "Qte Restante", value: formData.quantiteRestante, unit: "L", highlight: true },
                        ].map((item, idx) => (
                          <div key={idx} className={cn(
                            "p-4 rounded-2xl border flex flex-col items-center justify-center transition-all",
                            item.highlight ? "bg-blue-600 text-white border-none shadow-lg" : "bg-white dark:bg-zinc-900 border-border/50"
                          )}>
                            <p className={cn("text-[9px] font-black uppercase tracking-widest mb-1", !item.highlight && "text-muted-foreground")}>{item.label}</p>
                            <p className="text-xl font-black">{item.value?.toFixed(2)} <span className="text-[10px] font-bold opacity-70">{item.unit}</span></p>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-zinc-800 border-none flex items-center justify-between px-6">
                          <div className="space-y-0.5">
                            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Dist. possible QTE achetée</p>
                            <p className="text-lg font-black text-indigo-600">{formData.distancePossible?.toFixed(0)} <span className="text-xs font-bold opacity-60">km</span></p>
                          </div>
                          <Gauge className="h-5 w-5 text-indigo-400 opacity-20" />
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-zinc-800 border-none flex items-center justify-between px-6">
                          <div className="space-y-0.5">
                            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Dist. possible QTE restante</p>
                            <p className="text-lg font-black text-blue-600">{formData.distancePossibleRestant?.toFixed(0)} <span className="text-xs font-bold opacity-60">km</span></p>
                          </div>
                          <Gauge className="h-5 w-5 text-blue-400 opacity-20" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-3xl bg-amber-500/10 border border-amber-500/20 space-y-4 shadow-sm">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-black uppercase text-amber-600 tracking-[0.2em]">Consommation</p>
                            <TrendingUp className="h-4 w-4 text-amber-500" />
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-4xl font-black text-amber-600">{formData.consommation100?.toFixed(2)}</span>
                            <span className="text-sm font-bold text-amber-600/70">L/100km</span>
                          </div>
                        </div>

                        <div className="p-6 rounded-3xl bg-zinc-900 dark:bg-zinc-800 text-white space-y-4 shadow-xl">
                          <p className="text-xs font-black uppercase text-white/50 tracking-[0.2em]">Nouveau Solde Estimé</p>
                          <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-black text-emerald-400">{formData.nouveauSolde?.toLocaleString()}</span>
                            <span className="text-sm font-bold opacity-70">Ar</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Ticket Upload */}
                    <div className="space-y-4 pt-10 border-t">
                      <Label className="text-sm font-black uppercase tracking-widest text-muted-foreground">Justificatif Photo (Optionnel)</Label>
                      <div
                        className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-[40px] p-12 bg-white dark:bg-zinc-900/50 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-all cursor-pointer flex flex-col items-center justify-center gap-4 text-center group"
                        onClick={() => document.getElementById('ticket-upload-final')?.click()}
                      >
                        <div className="p-6 rounded-full bg-indigo-600/10 text-indigo-600 group-hover:scale-110 transition-transform shadow-sm">
                          <Camera className="h-10 w-10" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-black text-lg">Numériser le ticket</p>
                          <p className="text-xs text-muted-foreground opacity-60">Format JPG, PNG supporté</p>
                        </div>
                        <Input type="file" id="ticket-upload-final" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        {formData.ticketImage && (
                          <div className="mt-6 relative h-48 w-64 rounded-3xl overflow-hidden border-4 border-white dark:border-zinc-800 shadow-2xl ring-1 ring-border">
                            <img src={formData.ticketImage} className="h-full w-full object-cover" alt="Preview" />
                            <button type="button" onClick={(e) => { e.stopPropagation(); setFormData({ ...formData, ticketImage: '' }); }}
                              className="absolute top-2 right-2 p-2 bg-rose-600 text-white rounded-full shadow-lg hover:bg-rose-700 transition-colors">
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Form Actions */}
                    <div className="flex justify-end gap-6 pt-10 pb-20">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setIsDialogOpen(false)}
                        className="h-16 px-10 rounded-2xl font-bold tracking-tight hover:bg-zinc-200/50"
                      >
                        Annuler
                      </Button>
                      <Button
                        type="submit"
                        className="h-16 px-16 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xl shadow-2xl shadow-indigo-200 dark:shadow-none transition-all active:scale-95 gap-3"
                        disabled={saveMutation.isPending}
                      >
                        {saveMutation.isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : <CheckCircle2 className="h-7 w-7" />}
                        ENREGISTRER
                      </Button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 bg-background/95 backdrop-blur-xl border-border shadow-2xl rounded-2xl">
          <DialogHeader className="mb-6 border-b pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Eye className="h-6 w-6" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold">Détails de la Transaction</DialogTitle>
                  <DialogDescription>Récapitulatif complet de l'entrée carburant</DialogDescription>
                </div>
              </div>
              {viewingEntry && (
                <Badge variant={viewingEntry.statut === 'valide' ? 'default' : viewingEntry.statut === 'rejete' ? 'destructive' : 'outline'} className="h-7 px-4">
                  {viewingEntry.statut.toUpperCase()}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {viewingEntry && (
            <div className="space-y-8">
              {/* Section 1: Informations de base */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <ClipboardList className="h-3 w-3" /> Informations de base
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Date</p>
                      <p className="font-semibold">{formatDateFr(viewingEntry.date)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Heure</p>
                      <p className="font-semibold">{viewingEntry.heure || '-'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">N° Ticket</p>
                      <p className="font-semibold text-primary">{viewingEntry.numeroTicket || '-'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Station</p>
                      <p className="font-semibold">{viewingEntry.station || '-'}</p>
                    </div>
                  </div>
                  {viewingEntry.ticketImage && (
                    <div className="mt-4">
                      <p className="text-[10px] text-muted-foreground uppercase font-medium mb-1">Image du Ticket</p>
                      <div className="rounded-lg overflow-hidden border border-border/50 max-w-xs">
                        <img
                          src={viewingEntry.ticketImage}
                          alt="Ticket"
                          className="w-full h-auto object-contain max-h-48 cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => setPreviewImage(viewingEntry.ticketImage || null)}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <MapPin className="h-3 w-3" /> Véhicule & Demandeur
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Véhicule</p>
                      <p className="font-semibold">
                        {vehicles.find(v => v.id === viewingEntry.vehiculeId)?.immatriculation || 'Non spécifié'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Demandeur</p>
                      <p className="font-semibold">
                        {users.find(u => u.id === viewingEntry.demandeurId)?.name || 'Non spécifié'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Type</p>
                      <p className="font-semibold">
                        {vehicles.find(v => v.id === viewingEntry.vehiculeId)?.type_vehicule || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Produit</p>
                      <p className="font-semibold">{viewingEntry.produit}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Données kilométriques */}
              <div className="p-4 bg-blue-500/5 rounded-xl border border-blue-500/10 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-2">
                  <Gauge className="h-3 w-3" /> Données kilométriques & Distances
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                  <div className="bg-background/50 p-2 rounded-md">
                    <p className="text-[10px] text-muted-foreground uppercase font-medium mb-1">Précédent KM</p>
                    <p className="text-lg font-bold">{viewingEntry.precedentKm?.toLocaleString()}</p>
                  </div>
                  <div className="bg-background/50 p-2 rounded-md border border-blue-200 dark:border-blue-900 shadow-sm">
                    <p className="text-[10px] text-muted-foreground uppercase font-medium mb-1">Actuel KM</p>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{viewingEntry.actuelKm?.toLocaleString()}</p>
                  </div>
                  <div className="bg-blue-600/10 p-2 rounded-md">
                    <p className="text-[10px] text-blue-600/70 dark:text-blue-400/70 uppercase font-medium mb-1">KM Parcouru</p>
                    <p className="text-lg font-black text-blue-700 dark:text-blue-300">{viewingEntry.kmParcouru?.toLocaleString()}</p>
                  </div>
                  <div className="bg-background/50 p-2 rounded-md">
                    <p className="text-[10px] text-muted-foreground uppercase font-medium mb-1">P.U (Ar/L)</p>
                    <p className="text-lg font-bold">{viewingEntry.prixUnitaire?.toLocaleString()} Ar</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-3 bg-background/50 rounded-lg border border-border/50">
                    <span className="text-xs text-muted-foreground">Distance possible (QTE achetée)</span>
                    <span className="font-bold">{viewingEntry.distancePossible?.toFixed(0)} km</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/10">
                    <span className="text-xs text-primary/70">Distance possible (QTE restante)</span>
                    <span className="font-bold text-primary">{viewingEntry.distancePossibleRestant?.toFixed(0)} km</span>
                  </div>
                </div>
              </div>

              {/* Section 3: Gestion Financière */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Coins className="h-3 w-3" /> Gestion Financière
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-3">
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-xs text-muted-foreground">Ancien Solde</span>
                      <span className="text-sm font-medium">{viewingEntry.ancienSolde?.toLocaleString()} Ar</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-xs text-muted-foreground">Solde Ticket</span>
                      <span className="text-sm font-medium">{viewingEntry.soldeTicket?.toLocaleString()} Ar</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-xs text-muted-foreground">Différence Solde</span>
                      <span className={cn("text-sm font-bold", (viewingEntry.differenceSolde || 0) < 0 ? "text-red-500" : "text-green-500")}>
                        {viewingEntry.differenceSolde?.toLocaleString()} Ar
                      </span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-xs text-muted-foreground">Montant Rechargé</span>
                      <span className="text-sm font-medium">{viewingEntry.montantRecharge?.toLocaleString()} Ar</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-xs text-muted-foreground">Ristourne</span>
                      <span className="text-sm font-medium">{viewingEntry.montantRistourne?.toLocaleString()} Ar</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-xs text-muted-foreground">Bonus</span>
                      <span className="text-sm font-medium">{viewingEntry.bonus?.toLocaleString()} Ar</span>
                    </div>
                  </div>
                  <div className="p-4 bg-muted/30 rounded-xl space-y-4 text-center border-2 border-primary/20 bg-primary/5">
                    <div>
                      <p className="text-[10px] text-primary/70 uppercase font-black tracking-widest mb-1">Nouveau Solde</p>
                      <p className="text-2xl font-black text-primary">{viewingEntry.nouveauSolde?.toLocaleString()} <span className="text-xs">Ar</span></p>
                    </div>
                    <div className="pt-2 border-t border-primary/10">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Coût au KM</p>
                      <p className="text-sm font-bold">{viewingEntry.coutAuKm?.toFixed(3)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Volumes & Performance */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Volumes (L)</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-muted/20 border rounded-lg text-center">
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">QTE Rechargée</p>
                      <p className="font-bold">{viewingEntry.quantiteRechargee?.toFixed(2)} L</p>
                    </div>
                    <div className="p-3 bg-green-500/5 border border-green-500/20 rounded-lg text-center">
                      <p className="text-[10px] text-green-600/70 dark:text-green-400/70 uppercase mb-1">QTE Achetée</p>
                      <p className="font-bold text-green-600 dark:text-green-400">{viewingEntry.quantiteAchetee?.toFixed(2)} L</p>
                    </div>
                    <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded-lg text-center">
                      <p className="text-[10px] text-blue-600/70 dark:text-blue-400/70 uppercase mb-1">QTE Restante</p>
                      <p className="font-bold text-blue-600 dark:text-blue-400">{viewingEntry.quantiteRestante?.toFixed(2)} L</p>
                    </div>
                    <div className="p-3 bg-muted/20 border rounded-lg text-center">
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">Capacité</p>
                      <p className="font-bold">{viewingEntry.capaciteReservoir || '-'} L</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <ShieldCheck className="h-3 w-3" /> Performance & Alertes
                  </h3>
                  <div className="h-full flex flex-col gap-4">
                    <div className="flex-1 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex flex-col items-center justify-center">
                      <p className="text-[10px] text-amber-600 uppercase font-black tracking-widest mb-1">Consommation L/100km</p>
                      <p className="text-3xl font-black text-amber-500">{viewingEntry.consommation100?.toFixed(2)}</p>
                    </div>
                    {viewingEntry.alerte && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
                        <p className="text-[10px] text-red-600 uppercase font-bold mb-1 italic">Alerte</p>
                        <p className="text-xs text-red-500 font-medium">{viewingEntry.alerte}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t flex justify-end gap-3">
            {viewingEntry && (
              <Button
                variant="outline"
                size="lg"
                className="gap-2 border-primary/20 text-primary hover:bg-primary/5"
                onClick={() => {
                  // Open the PDF in a new tab/window which triggers download
                  window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/fuel/${viewingEntry.id}/pdf`, '_blank');
                }}
              >
                <Upload className="h-4 w-4 rotate-180" />
                Exporter PDF
              </Button>
            )}
            <Button size="lg" className="px-12 rounded-full font-bold shadow-xl shadow-primary/20" onClick={() => setIsDetailsDialogOpen(false)}>
              Fermer
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Year-End Balance Modal */}
      {/* Image Preview Modal */}
      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black/90 border-none shadow-2xl">
          <div className="relative w-full h-full flex items-center justify-center p-4">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-2 right-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors z-50"
            >
              <X className="h-6 w-6" />
            </button>
            {previewImage && (
              <img
                src={previewImage}
                alt="Aperçu Ticket"
                className="max-w-full max-h-[90vh] object-contain rounded-md"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div >
  );
};

export default FuelPage;
