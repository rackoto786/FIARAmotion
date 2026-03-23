import React, { useState, useEffect } from 'react';
import { MissionCard } from '@/components/missions/MissionCard';
import { Mission, Vehicle, Driver } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Search, Check, X, Clock, Play, Plus, Trash2, History, Filter, AlertCircle, Truck, FileText, ArrowRight, ChevronLeft, ChevronRight, Layers, Activity, CalendarDays, Car, User as UserIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn, formatDateFr } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import { StatsCard } from '@/components/dashboard/StatsCard';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MissionKPI } from '@/components/missions/MissionKPI';
import { CheckCircle2, XCircle, ClipboardList } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useConfirm } from '@/contexts/ConfirmContext';
const Missions: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const hasPermission = (permission: string) => {
    if (!user?.role) return false;
    if (user.role === 'admin') return true;
    const userPermissions = (user as any)?.permissions || [];
    return userPermissions.includes(permission);
  };

  const canViewHistory = ['admin', 'technician', 'collaborator', 'direction', 'driver'].includes(user?.role || '');

  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingMission, setEditingMission] = useState<Mission | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isCrDialogOpen, setIsCrDialogOpen] = useState(false);
  const [crText, setCrText] = useState('');
  const [crKmDepart, setCrKmDepart] = useState<number | ''>('');
  const [crKmRetour, setCrKmRetour] = useState<number | ''>('');
  const [crMissionnaireRetour, setCrMissionnaireRetour] = useState('');
  const [crHeureRetour, setCrHeureRetour] = useState('');
  const [crExplicationRetard, setCrExplicationRetard] = useState('');

  const crKmParcouru = (typeof crKmRetour === 'number' && typeof crKmDepart === 'number' && crKmRetour >= crKmDepart) 
    ? crKmRetour - crKmDepart 
    : 0;

  const isKmInvalid = typeof crKmRetour === 'number' && typeof crKmDepart === 'number' && crKmRetour <= crKmDepart;

  useEffect(() => {
    if (isCrDialogOpen && selectedMission) {
      setCrKmDepart(selectedMission.kilometrageDepart ?? '');
      setCrKmRetour(selectedMission.kilometrageRetour ?? '');
      setCrMissionnaireRetour(selectedMission.missionnaireRetour ?? '');
      setCrHeureRetour(floatHourToString(selectedMission.heureRetour));
      setCrText(selectedMission.compteRendu ?? '');
      setCrExplicationRetard(selectedMission.explicationRetard ?? '');
    }
  }, [isCrDialogOpen, selectedMission]);



  // Helper to convert float hour to HH:MM string
  const floatHourToString = (h: number | undefined): string => {
    if (h === undefined || h === null) return '';
    const hours = Math.floor(h);
    const minutes = Math.round((h - hours) * 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  // Helper to convert HH:MM string to float
  const stringToFloatHour = (s: string): number => {
    if (!s) return 0;
    const [hours, minutes] = s.split(':').map(Number);
    return hours + (minutes / 60);
  };

  const [formState, setFormState] = useState<{
    missionnaire: string;
    vehiculeId: string;
    conducteurId: string;
    dateDebut: string; // YYYY-MM-DD
    dateFin: string; // YYYY-MM-DD
    heureDepart: string; // HH:MM
    heureRetour: string; // HH:MM
    lieuDepart: string;
    lieuDestination: string;
    state: Mission['state'];
    titre: string;
    nombreMissionnaires: number;
    priorite: 'Haute' | 'Moyenne' | 'Basse' | 'Critique';
    trajet: string;
    description: string;
    destinations: string[];
    numeroOm: string;
    zone: 'ville' | 'periferie';
  }>({
    missionnaire: '',
    nombreMissionnaires: 1,
    vehiculeId: '',
    conducteurId: '',
    dateDebut: '',
    dateFin: '',
    heureDepart: '',
    heureRetour: '',
    lieuDepart: 'CAMPUS',
    lieuDestination: '',
    state: 'nouveau',
    titre: '',
    priorite: 'Moyenne',
    trajet: '',
    description: '',
    destinations: [''],
    numeroOm: '',
    zone: 'ville',
  });

  const queryClient = useQueryClient();

  const { data: missions = [], isLoading } = useQuery<Mission[]>({
    queryKey: ['missions'],
    queryFn: async () => {
      const res = await apiClient.get<Mission[]>('/missions');
      return res.data;
    },
  });

  const { data: vehicles = [], isLoading: isLoadingVehicles } = useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await apiClient.get<Vehicle[]>('/vehicles');
      return res.data;
    },
  });

  const { data: drivers = [], isLoading: isLoadingDrivers } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => {
      const res = await apiClient.get<Driver[]>('/drivers');
      return res.data;
    },
  });

  const createOrUpdateMutation = useMutation({
    mutationFn: async (data: any) => {
      setSubmitError(null);
      const isUpdate = !!data.id;

      // Transform backend payload
      const payload = {
        ...data,
        kilometrageDepart: parseInt(data.kilometrageDepart || '0'),
        kilometrageRetour: parseInt(data.kilometrageRetour || '0'),
        heureDepart: stringToFloatHour(data.heureDepart),
        heureRetour: stringToFloatHour(data.heureRetour),
        priorite: data.priorite,
        distancePrevue: data.distancePrevue,
        // Always recalculate trajet and lieuDestination from destinations array if it exists
        trajet: Array.isArray(data.destinations) && data.destinations.length > 0
          ? [data.lieuDepart, ...data.destinations.filter((d: string) => d.trim())].join(' --> ')
          : data.trajet,
        lieuDestination: Array.isArray(data.destinations) && data.destinations.length > 0
          ? data.destinations[data.destinations.length - 1]
          : data.lieuDestination,
        numeroOm: data.zone === 'periferie' ? data.numeroOm : '',
        zone: data.zone,
      };

      const url = isUpdate
        ? `/missions/${data.id}`
        : '/missions';

      const res = isUpdate
        ? await apiClient.put(url, payload)
        : await apiClient.post(url, payload);

      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      toast({
        title: '✔ Action réussie',
        description: variables.id ? 'Mission mise à jour' : 'Mission créée',
        variant: "default",
        className: "bg-green-500 text-white"
      });
      resetForm(); // Clean up form state
      setIsEditOpen(false);
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || error?.message || 'Une erreur est survenue';
      setSubmitError(message);
      toast({
        title: 'Erreur',
        description: message,
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (missionId: string) => {
      await apiClient.delete(`/missions/${missionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      toast({ title: '✔ Action réussie', description: 'Mission supprimée avec succès', variant: "default", className: "bg-green-500 text-white" });
    },
  });

  const handleStart = async (mission: Mission) => {
    try {
      await apiClient.patch(`/missions/${mission.id}`, { state: 'en_cours' });
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      toast({
        title: 'Mission démarrée',
        description: `La mission ${mission.reference} est maintenant en cours.`,
        className: "bg-blue-500 text-white"
      });
    } catch (err: any) {
      toast({ title: 'Erreur', description: err.message, variant: 'destructive' });
    }
  };

  const handleFinish = async (mission: Mission) => {
    try {
      await apiClient.patch(`/missions/${mission.id}`, { state: 'archive' });
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      toast({
        title: '✔ Mission archivée',
        description: `La mission ${mission.reference} a été archivée avec succès.`,
        className: "bg-green-500 text-white"
      });
    } catch (err: any) {
      toast({ title: 'Erreur', description: err.message, variant: 'destructive' });
    }
  };

  const handleSaveCr = async () => {
    if (!selectedMission) return;
    const plannedHour = selectedMission.heureRetour || 0;
    const actualHour = stringToFloatHour(crHeureRetour);
    const isLate = actualHour > (plannedHour + 1);

    try {
      await apiClient.patch(`/missions/${selectedMission.id}`, { 
        compteRendu: crText,
        explicationRetard: isLate ? crExplicationRetard : '',
        kilometrageDepart: crKmDepart === '' ? 0 : crKmDepart,
        kilometrageRetour: crKmRetour === '' ? 0 : crKmRetour,
        missionnaireRetour: crMissionnaireRetour,
        heureRetour: actualHour
      });
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      toast({
        title: '✔ CR enregistré',
        description: `Le Compte Rendu de la mission a été enregistré.`,
        className: "bg-green-500 text-white"
      });
      setIsCrDialogOpen(false);
      setIsViewOpen(false);
    } catch (err: any) {
      toast({ title: 'Erreur', description: err.message, variant: 'destructive' });
    }
  };

  const updateStatus = async (mission: Mission, newState: Mission['state']) => {
    try {
      await createOrUpdateMutation.mutateAsync({
        ...mission,
        state: newState,
        // Keep other float/date conversions if passing whole object back?
        // Or better, just PATCH state? api/missions supports PATCH? 
        // The mutation uses PUT usually.
        heureDepart: floatHourToString(mission.heureDepart),
        heureRetour: floatHourToString(mission.heureRetour),
      });
    } catch (e) {
      // Toast handled by mutation
    }
  };



  const generateMissionPDF = (mission: Mission, vehicle?: Vehicle) => {
    const doc = new jsPDF();
    doc.setFillColor(41, 128, 185);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.text("RAPPORT DE MISSION", 105, 25, { align: "center" });
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    const startY = 50;

    autoTable(doc, {
      startY: startY,
      head: [['Détails de la Mission', '']],
      body: [
        ['Référence', mission.reference],
        ['État', mission.state.toUpperCase()],
        ['N° OM', mission.numeroOm || '-'],
        ['Missionnaire', mission.missionnaire || '-'],
        ['Missionnaire (Retour)', mission.missionnaireRetour || '-'],
        ['Date de Début', `${formatDateFr(mission.dateDebut)} à ${floatHourToString(mission.heureDepart)}`],
        ['Date de Fin', `${formatDateFr(mission.dateFin)} à ${floatHourToString(mission.heureRetour)}`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 5 },
      columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Véhicule et Trajet', '']],
      body: [
        ['Véhicule', vehicle ? `${vehicle.marque} ${vehicle.modele} (${vehicle.immatriculation})` : 'Inconnu'],
        ['Lieu de Départ', mission.lieuDepart],
        ['Destination', mission.lieuDestination],
        ['Kilométrage Départ', `${mission.kilometrageDepart} km`],
        ['Kilométrage Retour', `${mission.kilometrageRetour || '-'} km`],
        ['Distance Parcourue', `${mission.kilometreParcouru || 0} km`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 5 },
      columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
    });

    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.text(`Page ${i} / ${pageCount}`, 105, 287, { align: "center" });
      doc.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 200, 287, { align: "right" });
    }
    doc.save(`Mission_${mission.reference}.pdf`);
  };



  const handleCancelMission = async (mission: Mission) => {
    const confirmed = await confirm({
      title: "Annuler la mission",
      description: "Voulez-vous vraiment annuler cette mission ?",
      confirmText: "Annuler la mission",
      variant: "destructive"
    });
    if (!confirmed) return;
    try {
      await createOrUpdateMutation.mutateAsync({
        ...mission,
        state: 'annule',
        heureDepart: floatHourToString(mission.heureDepart),
        heureRetour: floatHourToString(mission.heureRetour),
      });
    } catch (e) {
      // Toast handled by mutation
    }
  };


  const addDestination = () => {
    setFormState(prev => ({ ...prev, destinations: [...prev.destinations, ''] }));
  };

  const removeDestination = (index: number) => {
    setFormState(prev => {
      const newDest = [...prev.destinations];
      newDest.splice(index, 1);
      return { ...prev, destinations: newDest.length > 0 ? newDest : [''] };
    });
  };

  const updateDestination = (index: number, val: string) => {
    setFormState(prev => {
      const newDest = [...prev.destinations];
      newDest[index] = val;
      return { ...prev, destinations: newDest };
    });
  };


  const resetForm = () => {
    const today = new Date().toISOString().split('T')[0];
    setFormState({
      missionnaire: user?.name || '',
      nombreMissionnaires: 1,
      vehiculeId: '',
      conducteurId: '',
      dateDebut: today,
      dateFin: today,
      heureDepart: '08:00',
      heureRetour: '18:00',
      lieuDepart: 'CAMPUS',
      lieuDestination: '',
      state: 'nouveau',
      titre: '',
      priorite: 'Moyenne',
      trajet: '',
      description: '',
      destinations: [''],
      numeroOm: '',
      zone: 'ville',
    });
    setEditingMission(null);
    setSubmitError(null);
  };

  const openCreateDialog = () => {
    resetForm();
    // For driver: pre-fill conducteurId with their own driver record
    // User.email = matricule, User.profileEmail = actual email, Driver.email = actual email
    if (isDriver) {
      // Improved matching logic: normalize names and try multiple combinations
      const normalize = (s: string) => s.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/_.*$/, "").trim();
      const userName = normalize(user?.name || '');
      
      const driverRecord = drivers.find(d => {
        const profilEmail = (user as any)?.profileEmail;
        if (profilEmail && d.email === profilEmail) return true;
        
        const driverFullNom = normalize(d.nom + ' ' + d.prenom);
        const driverFullPrenom = normalize(d.prenom + ' ' + d.nom);
        
        return driverFullNom === userName || driverFullPrenom === userName || normalize(d.nom) === userName || normalize(d.prenom) === userName;
      });

      if (driverRecord) {
        setFormState(prev => ({ ...prev, conducteurId: driverRecord.id }));
      }
    }
    setIsEditOpen(true);
  };

  const openEditDialog = (mission: Mission) => {
    setEditingMission(mission);
    setSubmitError(null);
    setFormState({
      missionnaire: mission.missionnaire || '',
      nombreMissionnaires: mission.nombreMissionnaires || 1,
      vehiculeId: mission.vehiculeId,
      conducteurId: mission.conducteurId,
      dateDebut: mission.dateDebut ? new Date(mission.dateDebut).toISOString().split('T')[0] : '',
      dateFin: mission.dateFin ? new Date(mission.dateFin).toISOString().split('T')[0] : '',
      heureDepart: floatHourToString(mission.heureDepart),
      heureRetour: floatHourToString(mission.heureRetour),
      lieuDepart: mission.lieuDepart,
      lieuDestination: mission.lieuDestination,
      state: mission.state,
      titre: mission.titre || '',
      priorite: (mission.priorite === 'Faible' ? 'Basse' : mission.priorite) || 'Moyenne',
      trajet: mission.trajet || '',
      description: mission.description || '',
      destinations: (() => {
        const steps = mission.trajet
          ? mission.trajet.split(' --> ').filter((d: string) => d !== (mission.lieuDepart || 'CAMPUS'))
          : [mission.lieuDestination || ''];
        return steps.length > 0 ? steps : [''];
      })(),
      numeroOm: mission.numeroOm || '',
      zone: mission.zone || 'ville',
    });
    setIsEditOpen(true);
  };

  const handleTitleChange = (title: string) => {
    let priority: 'Haute' | 'Moyenne' | 'Basse' | 'Critique' = 'Moyenne';
    const lowerTitle = title.toLowerCase();

    // Priority 5: Faible (The long list)
    const faibleKeywords = [
      'edp', 'ort', 'dvp', 'visite stagiaire',
      'visite personne ressource', 'forum de metier', 'mission tana',
      'achat', 'intervenant', 'aller en ville', 'urgent', 'depannage', 'dépannage'
    ];

    if (lowerTitle.includes('bailleur') || lowerTitle.includes('bayeur')) {
      priority = 'Critique';
    } else if (lowerTitle.includes('ca')) {
      priority = 'Haute';
    } else if (lowerTitle.includes('dmm')) {
      priority = 'Moyenne';
    } else if (lowerTitle.includes('visiteur')) {
      priority = 'Basse';
    } else if (faibleKeywords.some(k => lowerTitle.includes(k))) {
      priority = 'Basse';
    }

    setFormState(prev => ({
      ...prev,
      titre: title,
      priorite: priority
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation côté client (Seulement pour admin/tech car grisé pour les autres)
    const lastDestination = formState.destinations[formState.destinations.length - 1]?.trim();
    if (isAdminOrTech && !formState.vehiculeId) {
      setSubmitError('Veuillez sélectionner un véhicule.');
      return;
    }
    if (isAdminOrTech && !formState.conducteurId) {
      setSubmitError('Veuillez sélectionner un chauffeur.');
      return;
    }
    if (!formState.lieuDepart?.trim()) {
      setSubmitError('Veuillez renseigner le point de départ.');
      return;
    }
    if (isAdminOrTech && !lastDestination) {
      setSubmitError('Veuillez renseigner au moins une destination.');
      return;
    }
    if (formState.zone === 'periferie' && !formState.numeroOm?.trim()) {
      setSubmitError('Le numéro OM est obligatoire pour une mission en périphérie.');
      return;
    }

    setSubmitError(null);
    createOrUpdateMutation.mutate({
      ...formState,
      id: editingMission?.id
    });
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterTime, setFilterTime] = useState<string>('');
  const [filterVehicle, setFilterVehicle] = useState<string>('all');

  // Role-based flags
  const isDriver = user?.role === 'driver';
  const isCollaborator = user?.role === 'collaborator';
  const isAdmin = user?.role === 'admin';
  const isDirection = user?.role === 'direction';
  const isTechnician = user?.role === 'technician';
  const isAdminOrTech = isAdmin || isTechnician;

  // Bloquer nouvelle mission supprimé à la demande de l'utilisateur
  const hasActiveMission = false;

  // Find current driver record if any (Memoized for performance)
  const currentDriver = React.useMemo(() => {
    if (!isDriver || !drivers.length) return null;
    const normalize = (s: string) => s.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/_.*$/, "").trim();
    const userName = normalize(user?.name || '');
    const profilEmail = (user as any)?.profileEmail;

    return drivers.find(d => {
      if (profilEmail && d.email === profilEmail) return true;
      const driverFullNom = normalize(d.nom + ' ' + d.prenom);
      const driverFullPrenom = normalize(d.prenom + ' ' + d.nom);
      return driverFullNom === userName || driverFullPrenom === userName || normalize(d.nom) === userName || normalize(d.prenom) === userName;
    });
  }, [isDriver, drivers, user?.name, (user as any)?.profileEmail]);

  // Reset pagination when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, searchTerm, filterDate, filterTime, filterVehicle]);

  // Filter Logic
  const filteredMissions = missions.filter(mission => {
    // 1. Role-based filtering (Sync with KPIs)
    // Driver sees missions where they are the driver OR missions they created
    if (isDriver && (mission.conducteurId !== currentDriver?.id && mission.createdById !== user?.id)) return false;
    if (isCollaborator && mission.createdById !== user?.id) return false;

    // 2. Status/Tab filtering
    const matchesStatus = filterStatus === 'all'
      ? true
      : filterStatus === 'historique'
        ? mission.state === 'archive'
        : filterStatus === 'nouveau'
          ? ['nouveau'].includes(mission.state)
          : filterStatus === 'planifie'
            ? mission.state === 'planifie'
            : mission.state === filterStatus;

    // 3. Other filters
    const matchesDate = !filterDate || (mission.dateDebut && mission.dateDebut.toString().startsWith(filterDate));
    const matchesTime = !filterTime || floatHourToString(mission.heureDepart) === filterTime;
    const matchesVehicle = filterVehicle === 'all' || mission.vehiculeId === filterVehicle;

    return matchesStatus && matchesDate && matchesTime && matchesVehicle;
  }).filter(mission => {
    if (!searchTerm) return true;
    const lower = searchTerm.toLowerCase();
    // Search in ref, missionnaire, destination, or vehicle license
    const v = vehicles.find(v => v.id === mission.vehiculeId);
    return (
      mission.reference.toLowerCase().includes(lower) ||
      (mission.missionnaire || '').toLowerCase().includes(lower) ||
      (mission.lieuDestination || '').toLowerCase().includes(lower) ||
      (v?.immatriculation || '').toLowerCase().includes(lower)
    );
  });

  const [sortBy, setSortBy] = useState<'createdAt' | 'dateDebut' | 'reference' | 'titre'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Calculate pagination
  const sortedMissions = [...filteredMissions].sort((a, b) => {
    let valA: any, valB: any;

    switch (sortBy) {
      case 'createdAt':
        valA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        valB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        break;
      case 'dateDebut':
        valA = new Date(a.dateDebut).getTime();
        valB = new Date(b.dateDebut).getTime();
        break;
      case 'reference':
        valA = a.reference.toLowerCase();
        valB = b.reference.toLowerCase();
        break;
      case 'titre':
        valA = (a.titre || '').toLowerCase();
        valB = (b.titre || '').toLowerCase();
        break;
      default:
        valA = 0;
        valB = 0;
    }

    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedMissions.length / itemsPerPage);
  const currentMissions = sortedMissions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Tabs structure
  // Tabs structure with icons
  const tabs = [
    { id: 'all', label: 'Toutes', icon: Layers },
    { id: 'nouveau', label: 'En attente', icon: Clock },
    { id: 'planifie', label: 'Planifiées', icon: CalendarDays },
    { id: 'en_cours', label: 'En cours', icon: Activity },
    { id: 'termine', label: 'Terminées', icon: CheckCircle2 },
    { id: 'annule', label: 'Annulées', icon: XCircle },
    { id: 'rejeter', label: 'Rejetées', icon: XCircle },
    { id: 'historique', label: 'Archives', icon: History },
  ];

  // KPI Calculations based on role (using flags defined above)
  const missionsForStats = missions.filter(m => {
    if (isDriver) return m.conducteurId === currentDriver?.id || m.createdById === user?.id;
    if (isCollaborator) return m.createdById === user?.id;
    return true; // admin, technician, direction see all
  });

  const stats = {
    pending: missionsForStats.filter(m => ['nouveau', 'planifie'].includes(m.state)).length,
    accepted: missionsForStats.filter(m => ['en_cours', 'termine', 'archive'].includes(m.state)).length,
    rejected: missionsForStats.filter(m => ['annule', 'rejeter'].includes(m.state)).length,
    total: missionsForStats.length
  };

  const kpiLabels = {
    pending: isDriver ? "Mes missions en attente" : isCollaborator ? "Mes demandes en attente" : "Demandes en attente",
    accepted: isDriver ? "Mes missions acceptées" : isCollaborator ? "Mes demandes acceptées" : "Demandes acceptées",
    rejected: isDriver ? "Mes missions rejetées/annulées" : isCollaborator ? "Mes demandes rejetées/annulées" : "Demandes rejetées/annulées",
    total: isDriver ? "Mes missions totales" : isCollaborator ? "Mes demandes totales" : "Total des demandes",
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex justify-between items-center bg-card/40 backdrop-blur-md p-4 rounded-2xl border border-border/50">
        <PageHeader title="Missions" description="Suivi et planification des déplacements" icon={Truck} />
        {/* Show New Mission button for Admin, Collaborator, Direction, Technician, and Driver */}
        {['admin', 'collaborator', 'direction', 'technician', 'driver'].includes(user?.role || '') && (
        <Button
          onClick={openCreateDialog}
          variant="outline"
          className="gap-2 rounded-full border-2 font-bold px-6 shadow-sm bg-transparent transition-all duration-300 border-[#43B02A] text-[#43B02A] hover:bg-[#43B02A] hover:text-white"
        >
          <Plus className="h-4 w-4" /> Nouvelle mission
        </Button>
        )}
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MissionKPI
          title={kpiLabels.pending}
          value={stats.pending}
          subtitle="À valider"
          icon={Clock}
          variant="pending"
        />
        <MissionKPI
          title={kpiLabels.accepted}
          value={stats.accepted}
          subtitle="Validées"
          icon={CheckCircle2}
          variant="accepted"
        />
        <MissionKPI
          title={kpiLabels.rejected}
          value={stats.rejected}
          subtitle="Annulées"
          icon={XCircle}
          variant="rejected"
        />
        <MissionKPI
          title={kpiLabels.total}
          value={stats.total}
          subtitle="Archives"
          icon={ClipboardList}
          variant="total"
        />
      </div>

      <div className="flex flex-col space-y-4 lg:flex-row lg:items-center lg:justify-between lg:space-y-0 bg-white/40 dark:bg-zinc-900/40 backdrop-blur-xl p-1.5 rounded-2xl border-0 shadow-2xl shadow-black/5 dark:shadow-none transition-all duration-500 vision-3d">
        {/* Custom Tabs - Exceptional Redesign (Slightly smaller) */}
        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-xl">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = filterStatus === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2 text-xs font-bold capitalize rounded-xl transition-all duration-500 relative overflow-hidden group border-0 outline-none",
                  isActive
                    ? "bg-slate-900 text-white shadow-[0_8px_20px_-6px_rgba(15,23,42,0.4)] dark:bg-white dark:text-slate-900 dark:shadow-[0_8px_20px_-6px_rgba(255,255,255,0.1)] scale-105 z-10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-800/60 hover:scale-105"
                )}
              >
                <Icon className={cn(
                  "h-3.5 w-3.5 transition-all duration-500",
                  isActive ? "scale-110 rotate-3" : "group-hover:rotate-6 text-slate-400 dark:text-slate-500 group-hover:text-slate-900 dark:group-hover:text-white"
                )} />

                <span className="relative z-10">{tab.label}</span>

                {isActive && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -rotate-45 translate-x-[-100%] animate-[shimmer_2s_infinite] pointer-events-none" />
                )}

                {!isActive && (
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-primary/40 rounded-full transition-all duration-500 group-hover:w-1/2" />
                )}
              </button>
            );
          })}
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="N° Mission, chauffeur..."
              className="pl-9 h-10 bg-slate-50 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 focus:bg-white dark:focus:bg-zinc-900 transition-colors rounded-lg"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" className={cn(
                "h-10 w-10 rounded-lg border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-primary hover:border-primary/50 dark:hover:border-primary/50 dark:bg-zinc-800",
                (filterDate !== '' || filterTime !== '' || filterVehicle !== 'all') && "bg-primary/5 border-primary/20 text-primary"
              )}>
                <Filter className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4" align="end">
              {/* Reusing existing filter content */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold leading-none">Filtres Avancés</h4>
                  <Button variant="ghost" size="sm" onClick={() => { setFilterDate(''); setFilterTime(''); setFilterVehicle('all'); }} className="h-8 text-xs">
                    Effacer
                  </Button>
                </div>
                <div className="space-y-3 pt-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase opacity-50">Véhicule</Label>
                    <Select value={filterVehicle} onValueChange={setFilterVehicle}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Tous" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous</SelectItem>
                        {vehicles.map(v => (<SelectItem key={v.id} value={v.id}>{v.immatriculation}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold uppercase opacity-50">Date</Label>
                      <Input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="h-9" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold uppercase opacity-50">Heure</Label>
                      <Input type="time" value={filterTime} onChange={(e) => setFilterTime(e.target.value)} className="h-9" />
                    </div>
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-tighter hidden sm:inline">Tri:</span>
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger className="h-7 border-0 bg-transparent shadow-none focus:ring-0 text-xs font-bold w-[140px] px-1">
                <SelectValue placeholder="Trier par" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt" className="text-xs">Date de création</SelectItem>
                <SelectItem value="dateDebut" className="text-xs">Date de mission</SelectItem>
                <SelectItem value="reference" className="text-xs">Référence</SelectItem>
                <SelectItem value="titre" className="text-xs">Titre</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-slate-400 hover:text-primary"
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            >
              <ArrowRight className={cn("h-3.5 w-3.5 transition-transform duration-300", sortOrder === 'desc' ? "rotate-90" : "-rotate-90")} />
            </Button>
          </div>
        </div>
      </div>

      {/* Planned Missions Calendar View */}
      {filterStatus === 'planifie' ? (
        (() => {
          // Group planified missions by date
          const planifiedMissions = filteredMissions.filter((m) => m.state === 'planifie');
          const byDate: Record<string, typeof planifiedMissions> = {};
          planifiedMissions.forEach((m) => {
            const day = m.dateDebut ? m.dateDebut.toString().slice(0, 10) : 'Sans date';
            if (!byDate[day]) byDate[day] = [];
            byDate[day].push(m);
          });
          const sortedDates = Object.keys(byDate).sort();
          return (
            <div className="space-y-6">
              {sortedDates.length === 0 ? (
                <div className="text-center py-16 bg-slate-50 dark:bg-zinc-900/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-zinc-800">
                  <CalendarDays className="h-12 w-12 mx-auto text-slate-300 dark:text-zinc-700 mb-3" />
                  <h3 className="text-lg font-bold text-slate-600 dark:text-slate-400">Aucune mission planifiée</h3>
                  <p className="text-sm text-slate-400 mt-1">Planifiez une mission depuis la liste ou les détails d'une mission.</p>
                </div>
              ) : (
                sortedDates.map((date) => {
                  const [year, month, day] = date.split('-');
                  const dateLabel = new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
                  return (
                    <div key={date}>
                      {/* Date heading */}
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-blue-600 text-white font-black text-sm shadow-md shadow-blue-600/30 flex-shrink-0">
                          {day}
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('fr-FR', { weekday: 'long' })}</p>
                          <p className="font-bold text-slate-800 dark:text-white capitalize">{new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                        </div>
                        <div className="ml-auto">
                          <span className="px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs font-bold">
                            {byDate[date].length} mission{byDate[date].length > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      {/* Mission cards for this date */}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 pl-14">
                        {byDate[date].map((mission) => {
                          const vehicle = vehicles.find(v => v.id === mission.vehiculeId);
                          const driver = drivers.find(d => d.id === mission.conducteurId);
                          return (
                            <div
                              key={mission.id}
                              className="group relative bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-4 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/10 transition-all duration-200 cursor-pointer"
                              onClick={() => { setSelectedMission(mission); setIsViewOpen(true); }}
                            >
                              {/* Left accent bar */}
                              <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-blue-500" />

                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded">{mission.reference}</span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Planifiée</span>
                                  </div>
                                  <h4 className="font-bold text-slate-900 dark:text-white truncate">{mission.titre || "Sans titre"}</h4>
                                  <p className="text-xs text-slate-500 mt-0.5 truncate">{mission.missionnaire}</p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold text-sm">
                                    <Clock className="h-3.5 w-3.5" />
                                    {floatHourToString(mission.heureDepart)}
                                  </div>
                                  <p className="text-[10px] text-slate-400 mt-0.5">→ {floatHourToString(mission.heureRetour)}</p>
                                </div>
                              </div>

                              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-2 gap-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                                  <Car className="h-3 w-3 flex-shrink-0" />
                                  <span className="truncate">{vehicle ? `${vehicle.marque} (${vehicle.immatriculation})` : 'Véhicule N/A'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                                  <UserIcon className="h-3 w-3 flex-shrink-0" />
                                  <span className="truncate">{driver ? `${driver.prenom} ${driver.nom}` : 'Chauffeur N/A'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 col-span-2 min-w-0">
                                  <MapPin className="h-3 w-3 flex-shrink-0" />
                                  <span className="truncate">{mission.lieuDepart} → {mission.lieuDestination}</span>
                                </div>
                              </div>

                              {isAdminOrTech && (
                                <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    size="sm"
                                    className="flex-1 h-8 text-xs bg-orange-500 hover:bg-orange-600 text-white"
                                    onClick={(e) => { e.stopPropagation(); updateStatus(mission, 'en_cours'); }}
                                  >
                                    <Play className="h-3 w-3 mr-1" /> Démarrer
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Separator */}
                      <div className="mt-4 border-t border-dashed border-slate-200 dark:border-zinc-800" />
                    </div>
                  );
                })
              )}
            </div>
          );
        })()
      ) : (
        <>
          <div className="space-y-2">
            {currentMissions.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 dark:bg-zinc-900/50 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
                  <MapPin className="h-6 w-6 text-slate-400 dark:text-zinc-500" />
                </div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-slate-200">Aucune mission trouvée</h3>
                <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">Essayez de modifier vos filtres ou créez une nouvelle mission.</p>
              </div>
            ) : (
              currentMissions.map((mission) => {
                const isCreator = user?.id === mission.createdById;
                const canManage = isAdminOrTech || isCreator;

                return (
                  <MissionCard
                    key={mission.id}
                    mission={mission}
                    vehicle={vehicles.find(v => v.id === mission.vehiculeId)}
                    driver={drivers.find(d => d.id === mission.conducteurId)}
                    onDetails={() => { setSelectedMission(mission); setIsViewOpen(true); }}
                    onEdit={isAdminOrTech ? () => openEditDialog(mission) : undefined}
                    onDelete={isAdminOrTech ? async (m) => {
                      const confirmed = await confirm({
                        title: "Supprimer la mission",
                        description: "Êtes-vous sûr de vouloir supprimer cette mission ?",
                        confirmText: "Supprimer",
                        variant: "destructive"
                      });
                      if (confirmed) deleteMutation.mutate(m.id);
                    } : undefined}
                    onCancel={isAdminOrTech ? (m) => handleCancelMission(m) : undefined}
                    onStart={isAdminOrTech && mission.state === 'planifie' ? handleStart : undefined}
                    onFinish={(isAdminOrTech && ['termine', 'en_cours'].includes(mission.state)) ? handleFinish : undefined}
                    onExportPDF={['termine', 'archive', 'annule'].includes(mission.state) ? (m) => generateMissionPDF(m, vehicles.find(v => v.id === m.vehiculeId)) : undefined}
                  />
                );
              })
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center gap-3 pt-6 border-t border-border/10">
              <p className="text-xs text-muted-foreground opacity-60">
                {filteredMissions.length} missions au total
              </p>
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="h-8 w-8 p-0 rounded-full bg-white dark:bg-zinc-900 dark:border-zinc-800 dark:text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-muted-foreground">Page {currentPage} sur {totalPages}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0 rounded-full bg-white dark:bg-zinc-900 dark:border-zinc-800 dark:text-slate-200"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Sheet */}
      <Sheet open={isEditOpen} onOpenChange={setIsEditOpen}>
        <SheetContent side="right" className="sm:max-w-[750px] w-full p-0 gap-0 bg-white dark:bg-zinc-950 overflow-y-auto custom-scrollbar border-l border-slate-200 dark:border-zinc-800 shadow-xl">
          <SheetHeader className="p-6 bg-slate-100 dark:bg-zinc-900 text-slate-900 dark:text-slate-100 rounded-t-lg border-b border-slate-200 dark:border-zinc-800">
            <SheetTitle className="text-xl font-bold flex flex-col gap-1">
              <span>{editingMission ? 'Modifier la mission' : 'Nouvelle Mission'}</span>
              <SheetDescription className="text-sm font-normal text-slate-500 dark:text-slate-400">
                {editingMission ? 'Mettez à jour les informations de la mission' : 'Créez une nouvelle mission de livraison'}
              </SheetDescription>
            </SheetTitle>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {submitError && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{submitError}</div>}

            {/* Section 1: Informations */}
            <div className="bg-blue-50/50 dark:bg-blue-900/10 p-5 rounded-xl border border-blue-100 dark:border-blue-900/20 space-y-4">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-semibold border-b border-blue-100 dark:border-blue-900/20 pb-2">
                <AlertCircle className="h-4 w-4" /> <span>Informations de la mission</span>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Titre de la mission *</Label>
                  <Select value={formState.titre} onValueChange={handleTitleChange}>
                    <SelectTrigger className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800">
                      <SelectValue placeholder="Sélectionner le titre" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bailleur">Bailleur</SelectItem>
                      <SelectItem value="EDP">EDP</SelectItem>
                      <SelectItem value="ORT">ORT</SelectItem>
                      <SelectItem value="DVP">DVP</SelectItem>
                      <SelectItem value="VISITE STAGIAIRE">VISITE STAGIAIRE</SelectItem>
                      <SelectItem value="VISITE personne ressource">VISITE personne ressource</SelectItem>
                      <SelectItem value="FORUM DE METIER">FORUM DE METIER</SelectItem>
                      <SelectItem value="MISSION TANA">MISSION TANA</SelectItem>
                      <SelectItem value="Achat">Achat</SelectItem>
                      <SelectItem value="Intervenant">Intervenant</SelectItem>
                      <SelectItem value="Aller en ville">Aller en ville</SelectItem>
                      <SelectItem value="Urgent">Urgent</SelectItem>
                      <SelectItem value="Dépannage">Dépannage</SelectItem>
                      <SelectItem value="CA">CA</SelectItem>
                      <SelectItem value="DMM">DMM</SelectItem>
                      <SelectItem value="VSI">VSI</SelectItem>
                      <SelectItem value="Visiteur">Visiteur</SelectItem>
                      <SelectItem value="Mini Forum">Mini Forum</SelectItem>
                      <SelectItem value="Observation RESCO">Observation RESCO</SelectItem>
                      <SelectItem value="Pôle">Pôle</SelectItem>
                      <SelectItem value="Autre">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Description de la mission</Label>
                  <Input
                    value={formState.description || ''}
                    onChange={e => setFormState({ ...formState, description: e.target.value })}
                    placeholder="Ex: Livraison de documents administratifs..."
                    className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 focus:ring-blue-500"
                  />
                </div>
                {isAdminOrTech && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-500 uppercase">Priorité (Automatique)</Label>
                    <Select value={formState.priorite} disabled>
                      <SelectTrigger className="bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-zinc-800 text-slate-500 opacity-100 cursor-not-allowed">
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Haute">Haute</SelectItem>
                        <SelectItem value="Moyenne">Moyenne</SelectItem>
                        <SelectItem value="Basse">Basse</SelectItem>
                        <SelectItem value="Critique">Critique</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Zone *</Label>
                  <Select
                    value={formState.zone}
                    onValueChange={(val: 'ville' | 'periferie') => setFormState({ ...formState, zone: val })}
                  >
                    <SelectTrigger className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800">
                      <SelectValue placeholder="Sélectionner la zone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ville">En ville(F1)</SelectItem>
                      <SelectItem value="periferie">Périphérie(En dehors de F1)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formState.zone === 'periferie' && (
                  <div className="space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                    <Label className="text-xs font-semibold text-slate-500 uppercase">Numéro OM * (Max 15 carac.)</Label>
                    <Input
                      value={formState.numeroOm}
                      onChange={e => setFormState({ ...formState, numeroOm: e.target.value.slice(0, 15) })}
                      placeholder="Ex: OM-2024-001"
                      maxLength={15}
                      className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 focus:ring-blue-500"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5 flex flex-col justify-end">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Nombre des missionnaires *</Label>
                  <Input
                    type="number"
                    min={1}
                    value={formState.nombreMissionnaires}
                    onChange={e => setFormState({ ...formState, nombreMissionnaires: parseInt(e.target.value) || 1 })}
                    className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 focus:ring-blue-500 h-10"
                    required
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Missionnaire(s) *</Label>
                  <Input
                    value={formState.missionnaire || ''}
                    onChange={e => setFormState({ ...formState, missionnaire: e.target.value })}
                    placeholder="Ex: Jean Dupont, Marie Martin"
                    className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Véhicule & Chauffeur */}
            <div className="bg-green-50/50 dark:bg-green-900/10 p-5 rounded-xl border border-green-100 dark:border-green-900/20 space-y-4">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-semibold border-b border-green-100 dark:border-green-900/20 pb-2">
                <Truck className="h-4 w-4" /> <span>Véhicule & Chauffeur</span>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Véhicule *</Label>
                  <Select value={formState.vehiculeId} onValueChange={v => setFormState({ ...formState, vehiculeId: v })}>
                    <SelectTrigger className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                    <SelectContent>
                      {vehicles.map(v => (<SelectItem key={v.id} value={v.id}>{v.immatriculation} - {v.marque}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Chauffeur *</Label>
                  {isDriver && formState.conducteurId ? (
                    <Input
                      value={(() => { const d = drivers.find(dr => dr.id === formState.conducteurId); return d ? `${d.prenom} ${d.nom}` : user?.name || ''; })()}
                      readOnly
                      className="bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-zinc-800 text-slate-500"
                    />
                  ) : (
                    <Select value={formState.conducteurId} onValueChange={v => setFormState({ ...formState, conducteurId: v })}>
                      <SelectTrigger className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                      <SelectContent>
                        {drivers.map(d => (<SelectItem key={d.id} value={d.id}>{d.prenom} {d.nom}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Téléphone du chauffeur</Label>
                  <Input
                    value={drivers.find(d => d.id === formState.conducteurId)?.telephone || ''}
                    readOnly
                    className="bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-zinc-800 text-slate-500"
                    placeholder="+261 34 ..."
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Itinéraire */}
            <div className="bg-orange-50/50 dark:bg-orange-900/10 p-5 rounded-xl border border-orange-100 dark:border-orange-900/20 space-y-4">
              <div className="flex items-center gap-2 text-orange-700 dark:text-orange-400 font-semibold border-b border-orange-100 dark:border-orange-900/20 pb-2">
                <MapPin className="h-4 w-4" /> <span>Itinéraire</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Point de départ *</Label>
                  <Input
                    value={formState.lieuDepart}
                    onChange={e => setFormState({ ...formState, lieuDepart: e.target.value })}
                    className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
                  />
                </div>

                <div className="space-y-3 md:col-span-2">
                  <Label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
                    Destinations / Étapes *
                  </Label>

                  <div className="space-y-3">
                    {formState.destinations.map((dest, index) => (
                      <div key={index} className="flex gap-2 group animate-in slide-in-from-left-2 duration-200">
                        <div className="relative flex-1">
                          <Input
                            value={dest}
                            onChange={(e) => updateDestination(index, e.target.value)}
                            placeholder={index === 0 ? "Première destination" : `Destination ${index + 1}`}
                            className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 pr-10"
                          />
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono opacity-30 select-none">
                            {index === formState.destinations.length - 1 ? 'Destination finale' : `Destination ${index + 1}`}
                          </div>
                        </div>

                        <div className="flex gap-1">
                          {formState.destinations.length > 1 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => removeDestination(index)}
                              className="h-10 w-10 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 border-slate-200 dark:border-zinc-800"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={addDestination}
                            className="h-10 w-10 text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/20 border-slate-200 dark:border-zinc-800 shadow-sm"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Planification & Distance */}
            <div className="bg-purple-50/50 dark:bg-purple-900/10 p-5 rounded-xl border border-purple-100 dark:border-purple-900/20 space-y-4">
              <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-semibold border-b border-purple-100 dark:border-purple-900/20 pb-2">
                <Clock className="h-4 w-4" /> <span>Planification & Distance</span>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Date de départ *</Label>
                  <Input type="date" value={formState.dateDebut} onChange={e => setFormState({ ...formState, dateDebut: e.target.value })} className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800" required />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Heure de départ *</Label>
                  <Input type="time" value={formState.heureDepart} onChange={e => setFormState({ ...formState, heureDepart: e.target.value })} className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800" required />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Date de retour *</Label>
                  <Input type="date" value={formState.dateFin} onChange={e => setFormState({ ...formState, dateFin: e.target.value })} className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800" required />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 uppercase">Arrivée estimée *</Label>
                  <Input type="time" value={formState.heureRetour} onChange={e => setFormState({ ...formState, heureRetour: e.target.value })} className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800" required />
                </div>

              </div>
            </div>

            <SheetFooter className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800 px-6 pb-6">
              <Button type="button" variant="outline" className="h-11 px-6 rounded-lg border-slate-200" onClick={() => setIsEditOpen(false)}>Annuler</Button>
              <Button type="submit" className="h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-lg shadow-blue-600/20">
                {editingMission ? 'Modifier la mission' : 'Créer la mission'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Details View Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedMission?.reference}</DialogTitle>
            <DialogDescription>
              Détails complets de la mission #{selectedMission?.reference}
            </DialogDescription>
          </DialogHeader>
          {selectedMission && (
            <div className="space-y-4">
              <StatusBadge status={selectedMission.state} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Missionnaire</Label>
                  <p>{selectedMission.missionnaire}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Véhicule</Label>
                  <p>{vehicles.find(v => v.id === selectedMission.vehiculeId)?.immatriculation || 'Inconnu'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Départ</Label>
                  <p>{selectedMission.lieuDepart} le {formatDateFr(selectedMission.dateDebut)} à {floatHourToString(selectedMission.heureDepart)}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Destination Finale</Label>
                  <p>{selectedMission.lieuDestination} le {formatDateFr(selectedMission.dateFin)} à {floatHourToString(selectedMission.heureRetour)}</p>
                </div>
                <div className="col-span-2">
                  <Label className="text-muted-foreground">Itinéraire / Trajet</Label>
                  <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-lg border border-slate-100 dark:border-zinc-800 mt-1">
                    <p className="text-sm font-medium whitespace-pre-wrap">{selectedMission.trajet || "Non spécifié"}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t mt-4">
                {isAdminOrTech && selectedMission.state === 'nouveau' && (
                  <>
                    <Button variant="destructive" onClick={() => {
                      updateStatus(selectedMission, 'rejeter');
                      setIsViewOpen(false);
                    }}>
                      Rejeter
                    </Button>
                    <Button onClick={() => {
                      updateStatus(selectedMission, 'planifie');
                      setIsViewOpen(false);
                    }}>
                      Planifier
                    </Button>
                  </>
                )}

                {['admin', 'technician'].includes(user?.role || '') && selectedMission.state === 'planifie' && (
                  <Button className="bg-orange-500 hover:bg-orange-600" onClick={() => {
                    updateStatus(selectedMission, 'en_cours');
                    setIsViewOpen(false);
                  }}>
                    <Play className="mr-2 h-4 w-4" /> Démarrer
                  </Button>
                )}



                {user?.id === selectedMission.createdById && selectedMission.state === 'en_cours' && selectedMission.cr_requis && (
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setIsCrDialogOpen(true)}>
                    <FileText className="mr-2 h-4 w-4" /> Saisir CR Mission
                  </Button>
                )}

                {/* Terminer & Archiver : admin/tech seulement */}
                {['admin', 'technician'].includes(user?.role || '') && (() => {
                  const crIsFilled = (selectedMission.kilometrageRetour && selectedMission.kilometrageRetour > 0) || !selectedMission.cr_requis;
                  
                  return ['termine', 'en_cours'].includes(selectedMission.state) && crIsFilled && (
                    <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => {
                      handleFinish(selectedMission);
                      setIsViewOpen(false);
                    }}>
                      <Check className="mr-2 h-4 w-4" /> Terminer & Archiver
                    </Button>
                  );
                })()}
                {['termine', 'archive', 'annule'].includes(selectedMission.state) && (
                  <Button variant="outline" className="border-blue-200 text-blue-600 hover:bg-blue-50" onClick={() => generateMissionPDF(selectedMission, vehicles.find(v => v.id === selectedMission.vehiculeId))}>
                    <FileText className="mr-2 h-4 w-4" /> Exporter PDF
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sheet CR Mission */}
      <Sheet open={isCrDialogOpen} onOpenChange={setIsCrDialogOpen}>
        <SheetContent side="right" className="sm:max-w-[500px] p-0 flex flex-col bg-white dark:bg-zinc-950">
          <SheetHeader className="p-6 border-b bg-slate-50/50 dark:bg-zinc-900/20">
            <div className="flex items-center gap-2 mb-1">
              <ClipboardList className="w-5 h-5 text-purple-600" />
              <SheetTitle className="text-xl font-bold">Rapport de Mission</SheetTitle>
            </div>
            <SheetDescription className="text-slate-500">
              {selectedMission?.reference} — Saisissez les informations finales
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* KM Fields in a row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">KM DÉPART *</Label>
                <Input 
                  type="number" 
                  value={crKmDepart} 
                  onChange={e => setCrKmDepart(e.target.value ? Number(e.target.value) : '')}
                  className="bg-slate-50/50 dark:bg-zinc-900/50 border-slate-200"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">KM RETOUR *</Label>
                <Input 
                  type="number" 
                  value={crKmRetour} 
                  onChange={e => setCrKmRetour(e.target.value ? Number(e.target.value) : '')} 
                  className={cn(
                    "bg-slate-50/50 dark:bg-zinc-900/50 border-slate-200",
                    isKmInvalid ? "border-red-500 focus-visible:ring-red-500" : ""
                  )}
                />
                {isKmInvalid && (
                  <p className="text-[10px] text-red-500 font-medium">Le retour doit être &gt; au départ</p>
                )}
              </div>
            </div>

            {/* Total KM Full Width */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">DISTANCE TOTALE PARCOURUE (KM)</Label>
              <Input 
                type="number" 
                value={crKmParcouru} 
                className="bg-slate-50 dark:bg-zinc-900 border-slate-100 font-semibold text-blue-600"
                readOnly 
              />
              <p className="text-[10px] text-slate-400 italic">Calculée automatiquement (Km retour - Km départ)</p>
            </div>
            
            {/* Hour Return Row */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">HEURE DE RETOUR EXACTE *</Label>
              <div className="relative group">
                <Input 
                  type="time" 
                  value={crHeureRetour} 
                  onChange={e => setCrHeureRetour(e.target.value)}
                  className={cn(
                    "h-12 text-lg font-medium bg-white dark:bg-zinc-950 pr-10",
                    (() => {
                      const plannedHour = selectedMission?.heureRetour || 0;
                      const actualHour = stringToFloatHour(crHeureRetour);
                      return actualHour >= (plannedHour + 1) ? "border-orange-400 ring-2 ring-orange-400/20" : "border-green-500 ring-2 ring-green-500/20";
                    })()
                  )}
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">MISSIONNAIRE AU RETOUR</Label>
              <Input 
                value={crMissionnaireRetour} 
                onChange={e => setCrMissionnaireRetour(e.target.value)}
                placeholder="Ex: Jean Dupont"
                className="bg-slate-50/50 dark:bg-zinc-900/50 border-slate-200"
              />
              <p className="text-[10px] text-slate-400 italic">Laisser identique si pas de changement</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Notes / Compte Rendu (Optionnel)</Label>
              <Textarea
                value={crText}
                onChange={(e) => setCrText(e.target.value)}
                placeholder="Saisissez les notes détaillées si nécessaire..."
                className="text-sm min-h-[100px] bg-slate-50/50 dark:bg-zinc-900/50 border-slate-200"
              />
            </div>

            {/* Delay Alert & Explanation Box */}
            {(() => {
              const plannedHour = selectedMission?.heureRetour || 0;
              const actualHour = stringToFloatHour(crHeureRetour);
              const isLate = actualHour >= (plannedHour + 1);
              const delayMin = Math.round((actualHour - plannedHour) * 60);
              
              if (isLate) {
                return (
                  <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800/30">
                      <div className="bg-amber-100 dark:bg-amber-800 p-2 rounded-full">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">
                        Retard détecté de <span className="font-bold">{delayMin} min</span> par rapport à l'arrivée estimée ({floatHourToString(plannedHour)}).
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-orange-600 uppercase tracking-wider flex items-center">
                        EXPLICATION DU RETARD *
                      </Label>
                      <Textarea
                        value={crExplicationRetard}
                        onChange={(e) => setCrExplicationRetard(e.target.value)}
                        placeholder="Expliquez la raison du retard (embouteillages, incident, détour...)"
                        className="border-orange-300 focus-visible:ring-orange-400 bg-orange-50/30 dark:bg-orange-950/20 text-sm min-h-[80px]"
                      />
                    </div>
                  </div>
                );
              }
              return null;
            })()}
          </div>

          <SheetFooter className="p-6 border-t bg-white dark:bg-zinc-950 flex flex-row gap-3">
            <Button variant="outline" onClick={() => setIsCrDialogOpen(false)} className="flex-1 h-12 rounded-full font-semibold">
              Annuler
            </Button>
            <Button 
              disabled={
                crKmRetour === '' || 
                crHeureRetour === '' || 
                isKmInvalid || 
                (() => {
                  const plannedHour = selectedMission?.heureRetour || 0;
                  const actualHour = stringToFloatHour(crHeureRetour);
                  return actualHour >= (plannedHour + 1) && !crExplicationRetard.trim();
                })()
              } 
              onClick={handleSaveCr} 
              className="flex-1 h-12 bg-purple-600 hover:bg-purple-700 text-white rounded-full font-bold shadow-lg shadow-purple-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              Valider & Archiver
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>


    </div>
  );
};

export default Missions;
